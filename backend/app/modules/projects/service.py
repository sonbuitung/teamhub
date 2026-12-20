"""
Tác dụng của file: Xử lý toàn bộ logic nghiệp vụ của phân hệ Dự án & Thành viên nhóm (ProjectService).
Bao gồm: thống kê Workspace, tìm kiếm/lọc danh mục dự án theo trạng thái & học kỳ, khởi tạo dự án mới
(kèm 4 cột Kanban mặc định và kênh chat #general), cập nhật/xóa dự án, tham gia bằng mã mời và phân quyền RBAC.
"""

from __future__ import annotations

import uuid
from typing import Any

from app.core.exceptions import ConflictError, NotFoundError, PermissionDeniedError
from app.core.security import Role, ensure_minimum_role
from app.db.base import (
    ChannelEntity,
    KanbanColumnEntity,
    ProjectEntity,
    ProjectMemberEntity,
)
from app.db.seed import DEFAULT_KANBAN_COLUMNS
from app.db.session import DatabaseStore, get_db_store, utc_now_iso
from app.modules.projects.schemas import (
    CreateProjectRequest,
    JoinByInviteCodeRequest,
    UpdateMemberRoleRequest,
    UpdateProjectRequest,
)


class ProjectService:
    """Dịch vụ nghiệp vụ quản lý Workspace, Danh mục dự án, Mã mời và Thành viên nhóm."""

    def __init__(self, store: DatabaseStore | None = None) -> None:
        self.store = store or get_db_store()

    def get_workspace_summary(self, workspace_id: str = "ktpm") -> dict[str, Any]:
        ws = self.store.workspaces.get(workspace_id)
        if ws is None:
            raise NotFoundError(f"Không tìm thấy không gian làm việc '{workspace_id}'.")
        return {
            "id": ws.id,
            "name": ws.name,
            "cohortTag": ws.cohort_tag,
            "memberCount": len(self.store.users),
            "projectCount": len([p for p in self.store.projects.values() if p.workspace_id == ws.id]),
        }

    # Lọc danh sách dự án theo từ khóa (tên, mô tả, nhãn), trạng thái (all ẩn archived; paused hiện archived) và học kỳ/cohort
    def list_projects(
        self,
        *,
        search: str = "",
        status: str = "all",
        cohort: str = "all",
        include_archived: bool = False,
    ) -> dict[str, Any]:
        keyword = search.strip().lower()
        normalized_status = status.strip().lower() or "all"
        normalized_cohort = cohort.strip().lower() or "all"

        filtered: list[dict[str, Any]] = []
        all_projects = list(self.store.projects.values())

        for project in all_projects:
            # Quy tắc hiển thị archived theo đặc tả PROJECT_CATALOG.md:
            # Mặc định 'all' ẩn dự án archived, trừ khi lọc trạng thái 'paused' hoặc bật include_archived
            if project.archived and not include_archived and normalized_status != "paused":
                continue

            if normalized_status not in {"all", ""} and project.status != normalized_status:
                continue

            if normalized_cohort not in {"all", "hk2", ""}:
                if normalized_cohort == "ktpm" and "ktpm" not in project.name.lower() and "hk" not in project.tag.lower():
                    continue
                elif normalized_cohort == "graduation" and "đồ án" not in project.tag.lower():
                    continue
                elif normalized_cohort not in {"ktpm", "graduation"} and normalized_cohort not in project.tag.lower():
                    continue

            if keyword:
                haystack = f"{project.name} {project.description} {project.tag} {project.code}".lower()
                if keyword not in haystack:
                    continue

            filtered.append(self.store.serialize_project_summary(project))

        # Tính toán 4 chỉ số thống kê trên trang Danh mục dự án
        visible_non_archived = [p for p in all_projects if not p.archived]
        active_count = sum(1 for p in all_projects if p.status == "active" and not p.archived)
        done_count = sum(1 for p in all_projects if p.status == "done")
        paused_count = sum(1 for p in all_projects if p.status == "paused" or p.archived)

        return {
            "items": filtered,
            "total": len(filtered),
            "metrics": {
                "totalProjects": len(visible_non_archived),
                "activeProjects": active_count,
                "completedProjects": done_count,
                "pausedOrArchivedProjects": paused_count,
            },
        }

    def get_project_detail(self, project_id: str) -> dict[str, Any]:
        project = self.store.projects.get(project_id)
        if project is None:
            raise NotFoundError(f"Không tìm thấy dự án '{project_id}'.")
        summary = self.store.serialize_project_summary(project)
        summary["members"] = self.list_project_members(project_id)
        return summary

    # Tạo dự án mới kèm mã mời duy nhất, 4 cột Kanban mặc định, kênh chat #general và quyền Owner cho người tạo
    def create_project(
        self,
        actor_id: str,
        payload: CreateProjectRequest | dict[str, Any],
    ) -> dict[str, Any]:
        req = (
            payload
            if isinstance(payload, CreateProjectRequest)
            else CreateProjectRequest.from_dict(payload)
        )
        project_id = f"project-{uuid.uuid4().hex[:8]}"
        code = "".join(ch for ch in req.name[:2].upper() if ch.isalnum()) or "PR"
        invite_code = f"INV-{code}-{uuid.uuid4().hex[:6].upper()}"

        project = ProjectEntity(
            id=project_id,
            workspace_id=req.workspace_id,
            name=req.name,
            code=code,
            description=req.description,
            status="active",
            status_label="Đang hoạt động",
            tag=req.tag,
            default_channel="#general",
            deadline=req.deadline,
            accent=req.accent,
            invite_code=invite_code,
            avatars=[1],
            archived=False,
            favorite=False,
            created_by=actor_id,
            created_at=utc_now_iso(),
        )
        self.store.projects[project.id] = project

        self.store.project_members[(project.id, actor_id)] = ProjectMemberEntity(
            project_id=project.id,
            user_id=actor_id,
            role=Role.OWNER.value,
            joined_at=utc_now_iso(),
        )

        self.store.kanban_columns[project.id] = [
            KanbanColumnEntity(
                id=f"col-{project.id}-{idx}",
                project_id=project.id,
                position=idx,
                key=col_key,
                title=col_title,
                accent_color=col_accent,
            )
            for idx, (col_key, col_title, col_accent) in enumerate(DEFAULT_KANBAN_COLUMNS)
        ]

        general_channel = ChannelEntity(
            id=f"chan-{project.id}-general",
            project_id=project.id,
            name="general",
            description=f"Kênh trao đổi chung của dự án {project.name}",
            is_direct=False,
            created_at=utc_now_iso(),
        )
        self.store.channels[general_channel.id] = general_channel
        self.store.persist()

        return self.store.serialize_project_summary(project)

    # Cập nhật thông tin dự án (yêu cầu quyền tối thiểu là Admin hoặc Owner của dự án)
    def update_project(
        self,
        project_id: str,
        actor_id: str,
        payload: UpdateProjectRequest | dict[str, Any],
    ) -> dict[str, Any]:
        project = self.store.projects.get(project_id)
        if project is None:
            raise NotFoundError(f"Không tìm thấy dự án '{project_id}'.")

        role = self.store.get_member_role(project_id, actor_id)
        if role is None:
            raise PermissionDeniedError("Bạn không phải thành viên của dự án này.")
        ensure_minimum_role(role, Role.ADMIN, action_label="chỉnh sửa dự án")

        req = (
            payload
            if isinstance(payload, UpdateProjectRequest)
            else UpdateProjectRequest.from_dict(payload)
        )
        if req.name is not None:
            project.name = req.name
        if req.description is not None:
            project.description = req.description
        if req.deadline is not None and req.deadline:
            project.deadline = req.deadline
        if req.tag is not None and req.tag:
            project.tag = req.tag
        if req.status is not None:
            project.status = req.status
            default_labels = {
                "active": "Đang hoạt động",
                "paused": "Tạm dừng",
                "done": "Đã hoàn thành",
            }
            project.status_label = req.status_label or default_labels[req.status]
        elif req.status_label is not None:
            project.status_label = req.status_label
        if req.archived is not None:
            project.archived = req.archived
        if req.favorite is not None:
            project.favorite = req.favorite

        self.store.persist()
        return self.store.serialize_project_summary(project)

    # Xóa dự án và toàn bộ dữ liệu liên quan (chỉ Trưởng nhóm / Owner mới có quyền xóa)
    def delete_project(self, project_id: str, actor_id: str) -> dict[str, Any]:
        project = self.store.projects.get(project_id)
        if project is None:
            raise NotFoundError(f"Không tìm thấy dự án '{project_id}'.")

        role = self.store.get_member_role(project_id, actor_id)
        if role is None:
            raise PermissionDeniedError("Bạn không phải thành viên của dự án này.")
        ensure_minimum_role(role, Role.OWNER, action_label="xóa dự án")

        del self.store.projects[project_id]
        self.store.kanban_columns.pop(project_id, None)
        for key in [k for k in self.store.project_members if k[0] == project_id]:
            del self.store.project_members[key]
        for tid in [t.id for t in self.store.tasks.values() if t.project_id == project_id]:
            del self.store.tasks[tid]
            self.store.task_comments.pop(tid, None)
        for cid in [c.id for c in self.store.channels.values() if c.project_id == project_id]:
            del self.store.channels[cid]
        for mid_msg in [m.id for m in self.store.messages.values() if m.project_id == project_id]:
            del self.store.messages[mid_msg]
        for mid in [m.id for m in self.store.meetings.values() if m.project_id == project_id]:
            del self.store.meetings[mid]
            for att_key in [k for k in self.store.meeting_attendees if k[0] == mid]:
                del self.store.meeting_attendees[att_key]
        for nid in [n.id for n in self.store.notifications.values() if n.project_id == project_id]:
            del self.store.notifications[nid]
        for tkey in [k for k in self.store.typing_states if k[0] == project_id]:
            del self.store.typing_states[tkey]

        self.store.persist()
        return {"deleted": True, "projectId": project_id}

    # Tham gia vào dự án bằng mã mời (Invitation Code) theo đặc tả mục 5.1
    def join_project_by_invite_code(
        self,
        actor_id: str,
        payload: JoinByInviteCodeRequest | dict[str, Any],
    ) -> dict[str, Any]:
        req = (
            payload
            if isinstance(payload, JoinByInviteCodeRequest)
            else JoinByInviteCodeRequest.from_dict(payload)
        )
        matched_project = next(
            (p for p in self.store.projects.values() if p.invite_code.upper() == req.invite_code),
            None,
        )
        if matched_project is None:
            raise NotFoundError(f"Mã mời '{req.invite_code}' không hợp lệ hoặc đã hết hạn.")

        membership_key = (matched_project.id, actor_id)
        if membership_key in self.store.project_members:
            raise ConflictError("Bạn đã là thành viên của dự án này.")

        self.store.project_members[membership_key] = ProjectMemberEntity(
            project_id=matched_project.id,
            user_id=actor_id,
            role=Role.MEMBER.value,
            joined_at=utc_now_iso(),
        )
        self.store.persist()
        return self.store.serialize_project_summary(matched_project)

    def list_project_members(self, project_id: str) -> list[dict[str, Any]]:
        if project_id not in self.store.projects:
            raise NotFoundError(f"Không tìm thấy dự án '{project_id}'.")
        result: list[dict[str, Any]] = []
        for member in self.store.get_project_members(project_id):
            user = self.store.users.get(member.user_id)
            if user:
                result.append(
                    {
                        "userId": user.id,
                        "email": user.email,
                        "fullName": user.full_name,
                        "initials": user.initials,
                        "role": member.role,
                        "isOnline": user.is_online,
                        "joinedAt": member.joined_at,
                    }
                )
        return result

    # Thay đổi vai trò của một thành viên trong dự án (yêu cầu quyền Owner)
    def update_member_role(
        self,
        project_id: str,
        actor_id: str,
        target_user_id: str,
        payload: UpdateMemberRoleRequest | dict[str, Any],
    ) -> dict[str, Any]:
        if project_id not in self.store.projects:
            raise NotFoundError(f"Không tìm thấy dự án '{project_id}'.")

        actor_role = self.store.get_member_role(project_id, actor_id)
        if actor_role is None:
            raise PermissionDeniedError("Bạn không phải thành viên của dự án này.")
        ensure_minimum_role(actor_role, Role.OWNER, action_label="phân quyền thành viên")

        member = self.store.project_members.get((project_id, target_user_id))
        if member is None:
            raise NotFoundError(f"Người dùng '{target_user_id}' không thuộc dự án '{project_id}'.")

        req = (
            payload
            if isinstance(payload, UpdateMemberRoleRequest)
            else UpdateMemberRoleRequest.from_dict(payload)
        )
        member.role = req.role
        self.store.persist()
        user = self.store.users.get(target_user_id)
        return {
            "projectId": project_id,
            "userId": target_user_id,
            "fullName": user.full_name if user else target_user_id,
            "role": member.role,
        }

    # Xóa thành viên khỏi dự án (Owner/Admin có thể xóa thành viên khác; thành viên có thể tự rời dự án)
    def remove_member(self, project_id: str, actor_id: str, target_user_id: str) -> dict[str, Any]:
        if project_id not in self.store.projects:
            raise NotFoundError(f"Không tìm thấy dự án '{project_id}'.")

        actor_role = self.store.get_member_role(project_id, actor_id)
        if actor_role is None:
            raise PermissionDeniedError("Bạn không phải thành viên của dự án này.")
        if actor_id != target_user_id:
            ensure_minimum_role(actor_role, Role.ADMIN, action_label="xóa thành viên")

        target = self.store.project_members.get((project_id, target_user_id))
        if target is None:
            raise NotFoundError(f"Người dùng '{target_user_id}' không thuộc dự án '{project_id}'.")

        owners = [m for m in self.store.get_project_members(project_id) if m.role == Role.OWNER.value]
        if target.role == Role.OWNER.value and len(owners) <= 1:
            raise PermissionDeniedError("Không thể xóa Trưởng nhóm duy nhất của dự án.")

        del self.store.project_members[(project_id, target_user_id)]
        self.store.persist()
        return {"removed": True, "projectId": project_id, "userId": target_user_id}

    # Tạo lại mã mời mới cho dự án (chỉ Owner hoặc Admin)
    def regenerate_invite_code(self, project_id: str, actor_id: str) -> dict[str, Any]:
        project = self.store.projects.get(project_id)
        if project is None:
            raise NotFoundError(f"Không tìm thấy dự án '{project_id}'.")

        actor_role = self.store.get_member_role(project_id, actor_id)
        if actor_role is None:
            raise PermissionDeniedError("Bạn không phải thành viên của dự án này.")
        ensure_minimum_role(actor_role, Role.ADMIN, action_label="tạo lại mã mời")

        project.invite_code = f"INV-{project.code}-{uuid.uuid4().hex[:6].upper()}"
        self.store.persist()
        return {"projectId": project_id, "inviteCode": project.invite_code}


def get_project_service() -> ProjectService:
    return ProjectService(get_db_store())
