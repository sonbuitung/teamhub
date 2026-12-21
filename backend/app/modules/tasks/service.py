"""
Tác dụng của file: Xử lý toàn bộ logic nghiệp vụ của phân hệ Bảng công việc Kanban & Danh sách (TaskService).
Hỗ trợ tùy chỉnh cột trạng thái, tạo/sửa/xóa task, lọc theo từ khóa/ưu tiên/người phụ trách,
kéo thả chuyển cột & sắp xếp lại vị trí không gây xung đột, quản lý bình luận và phát sự kiện đồng bộ qua PubSubBroker.
"""

from __future__ import annotations

import uuid
from dataclasses import asdict
from typing import Any

from app.core.exceptions import NotFoundError, ValidationError
from app.core.security import Role
from app.db.base import KanbanColumnEntity, TaskCommentEntity, TaskEntity
from app.db.session import DatabaseStore, get_db_store, utc_now_iso
from app.modules.tasks.schemas import (
    CreateKanbanColumnRequest,
    CreateTaskCommentRequest,
    CreateTaskRequest,
    MoveTaskRequest,
    ReorderKanbanColumnsRequest,
    UpdateTaskRequest,
)
from app.pubsub.broker import PubSubBroker, get_pubsub_broker


class TaskService:
    """Dịch vụ nghiệp vụ quản lý cột Kanban, công việc (Board & List mode) và bình luận."""

    def __init__(
        self,
        store: DatabaseStore | None = None,
        broker: PubSubBroker | None = None,
    ) -> None:
        self.store = store or get_db_store()
        self.broker = broker or get_pubsub_broker()

    def _require_member(
        self,
        project_id: str,
        actor_id: str,
        *,
        minimum_role: Role | None = None,
        action_label: str = "",
    ) -> str:
        resolved_id, _ = self.store.require_project_member(
            project_id,
            actor_id,
            minimum_role=minimum_role,
            action_label=action_label,
            resolve_ref=True,
        )
        return resolved_id

    def serialize_task(self, task: TaskEntity) -> dict[str, Any]:
        comments = self.store.task_comments.get(task.id, [])
        return {
            "id": task.id,
            "projectId": task.project_id,
            "column": task.column_index,
            "position": task.position,
            "title": task.title,
            "description": task.description,
            "priority": task.priority,
            "assigneeId": task.assignee_id,
            "assignee": task.assignee_name,
            "deadline": task.deadline,
            "labels": list(task.labels),
            "isCompleted": task.is_completed,
            "commentCount": len(comments),
            "createdBy": task.created_by,
            "createdAt": task.created_at,
            "updatedAt": task.updated_at,
        }

    def list_columns(self, project_id: str, actor_id: str) -> list[dict[str, Any]]:
        project_id = self._require_member(project_id, actor_id)
        columns = self.store.kanban_columns.get(project_id, [])
        return [asdict(col) for col in sorted(columns, key=lambda c: c.position)]

    # Thêm cột trạng thái tùy chỉnh mới vào bảng Kanban (yêu cầu Admin/Owner)
    def create_column(
        self,
        project_id: str,
        actor_id: str,
        payload: CreateKanbanColumnRequest | dict[str, Any],
    ) -> dict[str, Any]:
        project_id = self._require_member(
            project_id,
            actor_id,
            minimum_role=Role.ADMIN,
            action_label="tạo cột Kanban",
        )
        req = (
            payload
            if isinstance(payload, CreateKanbanColumnRequest)
            else CreateKanbanColumnRequest.from_dict(payload)
        )
        columns = self.store.kanban_columns.setdefault(project_id, [])
        new_col = KanbanColumnEntity(
            id=f"col-{project_id}-{len(columns)}",
            project_id=project_id,
            position=len(columns),
            key=req.key,
            title=req.title,
            accent_color=req.accent_color,
        )
        columns.append(new_col)
        self.store.persist()
        return asdict(new_col)

    # Cập nhật tiêu đề hoặc màu nhấn của một cột Kanban (yêu cầu Admin/Owner)
    def update_column(
        self,
        project_id: str,
        column_id: str,
        actor_id: str,
        payload: dict[str, Any],
    ) -> dict[str, Any]:
        project_id = self._require_member(
            project_id,
            actor_id,
            minimum_role=Role.ADMIN,
            action_label="sửa cột Kanban",
        )

        columns = self.store.kanban_columns.get(project_id, [])
        col = next((c for c in columns if c.id == column_id), None)
        if col is None:
            raise NotFoundError(f"Không tìm thấy cột Kanban '{column_id}'.")

        title = str(payload.get("title", "")).strip()
        if title:
            col.title = title
        accent = payload.get("accentColor", payload.get("accent_color"))
        if accent:
            col.accent_color = str(accent).strip()
        self.store.persist()
        return asdict(col)

    # Xóa một cột Kanban tùy chỉnh, chuyển toàn bộ công việc về cột đầu tiên và chuẩn hóa lại vị trí cột
    def delete_column(
        self,
        project_id: str,
        column_id: str,
        actor_id: str,
    ) -> dict[str, Any]:
        project_id = self._require_member(
            project_id,
            actor_id,
            minimum_role=Role.ADMIN,
            action_label="xóa cột Kanban",
        )

        columns = sorted(self.store.kanban_columns.get(project_id, []), key=lambda c: c.position)
        if len(columns) <= 1:
            raise ValidationError("Bảng Kanban phải có ít nhất một cột trạng thái.")

        target = next((c for c in columns if c.id == column_id), None)
        if target is None:
            raise NotFoundError(f"Không tìm thấy cột Kanban '{column_id}'.")

        removed_pos = target.position
        remaining = [c for c in columns if c.id != column_id]
        for idx, col in enumerate(remaining):
            col.position = idx
        self.store.kanban_columns[project_id] = remaining

        for task in self.store.tasks.values():
            if task.project_id != project_id:
                continue
            if task.column_index == removed_pos:
                task.column_index = 0
                task.is_completed = self.store.is_done_column(project_id, 0)
            elif task.column_index > removed_pos:
                task.column_index -= 1
                task.is_completed = self.store.is_done_column(project_id, task.column_index)

        self.store.persist()
        return {"deleted": True, "columnId": column_id}

    # Đổi thứ tự các cột Kanban theo danh sách column_ids và tự động ánh xạ lại chỉ số cột của toàn bộ công việc
    def reorder_columns(
        self,
        project_id: str,
        actor_id: str,
        payload: ReorderKanbanColumnsRequest | dict[str, Any],
    ) -> list[dict[str, Any]]:
        project_id = self._require_member(project_id, actor_id)

        req = (
            payload
            if isinstance(payload, ReorderKanbanColumnsRequest)
            else ReorderKanbanColumnsRequest.from_dict(payload)
        )
        columns = sorted(self.store.kanban_columns.get(project_id, []), key=lambda c: c.position)
        col_by_id = {col.id: col for col in columns}
        if len(req.column_ids) != len(columns) or set(req.column_ids) != set(col_by_id.keys()):
            raise ValidationError("Danh sách cột sắp xếp phải chứa đầy đủ các cột hiện có của dự án.")

        old_to_new_pos: dict[int, int] = {}
        reordered: list[KanbanColumnEntity] = []
        for new_pos, col_id in enumerate(req.column_ids):
            col = col_by_id[col_id]
            old_to_new_pos[col.position] = new_pos
            col.position = new_pos
            reordered.append(col)

        self.store.kanban_columns[project_id] = reordered
        for task in self.store.tasks.values():
            if task.project_id == project_id and task.column_index in old_to_new_pos:
                task.column_index = old_to_new_pos[task.column_index]

        self.store.persist()
        serialized = [asdict(col) for col in reordered]
        self.broker.publish(
            topic="task.columns_reordered",
            project_id=project_id,
            actor_id=actor_id,
            payload={"column_ids": req.column_ids},
        )
        return serialized

    # Lấy dữ liệu bảng công việc ở cả hai chế độ Kanban Board (nhóm theo cột) và Task List (danh sách phẳng + nhóm)
    def list_tasks(
        self,
        project_id: str,
        *,
        actor_id: str,
        search: str = "",
        priority: str = "",
        assignee: str = "",
        column: int | None = None,
    ) -> dict[str, Any]:
        project_id = self._require_member(project_id, actor_id)
        keyword = search.strip().lower()
        priority_filter = priority.strip().lower()
        assignee_filter = assignee.strip().lower()

        tasks = self.store.get_project_tasks(project_id)
        filtered: list[dict[str, Any]] = []
        for task in tasks:
            if column is not None and task.column_index != column:
                continue
            if priority_filter and task.priority != priority_filter:
                continue
            if assignee_filter and assignee_filter not in task.assignee_name.lower():
                continue
            if keyword:
                haystack = f"{task.title} {task.description} {' '.join(task.labels)} {task.assignee_name}".lower()
                if keyword not in haystack:
                    continue
            filtered.append(self.serialize_task(task))

        columns = self.list_columns(project_id, actor_id)
        grouped_columns: list[dict[str, Any]] = []
        for col in columns:
            col_tasks = [t for t in filtered if t["column"] == col["position"]]
            grouped_columns.append(
                {
                    **col,
                    "taskCount": len(col_tasks),
                    "tasks": col_tasks,
                }
            )

        return {
            "projectId": project_id,
            "total": len(filtered),
            "items": filtered,
            "columns": grouped_columns,
            "projectMetrics": self.store.compute_project_task_metrics(project_id),
        }

    # Tạo công việc mới, tự động tính thứ tự cuối cột và phát sự kiện đồng bộ thời gian thực `task.created`
    def create_task(
        self,
        project_id: str,
        actor_id: str,
        payload: CreateTaskRequest | dict[str, Any],
    ) -> dict[str, Any]:
        project_id = self._require_member(project_id, actor_id)
        req = (
            payload
            if isinstance(payload, CreateTaskRequest)
            else CreateTaskRequest.from_dict(payload)
        )
        columns = self.store.kanban_columns.get(project_id, [])
        max_col_index = max(len(columns) - 1, 0)
        if req.column > max_col_index:
            raise ValidationError(
                f"Chỉ số cột '{req.column}' vượt quá số cột hiện có của dự án (0..{max_col_index})."
            )

        same_col_tasks = [
            t
            for t in self.store.tasks.values()
            if t.project_id == project_id and t.column_index == req.column
        ]
        now = utc_now_iso()

        task = TaskEntity(
            id=f"task-{uuid.uuid4().hex[:8]}",
            project_id=project_id,
            column_index=req.column,
            position=len(same_col_tasks),
            title=req.title,
            description=req.description,
            priority=req.priority,
            assignee_id=req.assignee_id,
            assignee_name=req.assignee,
            deadline=req.deadline,
            labels=req.labels,
            is_completed=self.store.is_done_column(project_id, req.column),
            created_by=actor_id,
            created_at=now,
            updated_at=now,
        )
        self.store.tasks[task.id] = task
        self.store.persist()

        self.broker.publish(
            topic="task.created",
            project_id=project_id,
            actor_id=actor_id,
            payload={
                "task_id": task.id,
                "task": self.serialize_task(task),
                "summary": f"Công việc mới được tạo: {task.title}",
            },
        )
        return self.serialize_task(task)

    def update_task(
        self,
        project_id: str,
        task_id: str,
        actor_id: str,
        payload: UpdateTaskRequest | dict[str, Any],
    ) -> dict[str, Any]:
        project_id = self._require_member(project_id, actor_id)
        task = self.store.tasks.get(task_id)
        if task is None or task.project_id != project_id:
            raise NotFoundError(f"Không tìm thấy công việc '{task_id}' trong dự án '{project_id}'.")

        req = (
            payload
            if isinstance(payload, UpdateTaskRequest)
            else UpdateTaskRequest.from_dict(payload)
        )
        if req.title is not None:
            task.title = req.title
        if req.description is not None:
            task.description = req.description
        if req.priority is not None:
            task.priority = req.priority
        if req.assignee is not None:
            task.assignee_name = req.assignee
        if req.assignee_id is not None:
            task.assignee_id = req.assignee_id
        if req.deadline is not None:
            task.deadline = req.deadline
        if req.labels is not None:
            task.labels = req.labels
        if isinstance(payload, dict) and payload.get("column") is not None:
            new_col = int(payload["column"])
            max_col = max(len(self.store.kanban_columns.get(project_id, [])) - 1, 0)
            if 0 <= new_col <= max_col:
                task.column_index = new_col
                task.is_completed = self.store.is_done_column(project_id, new_col)
        if req.is_completed is not None:
            task.is_completed = req.is_completed
            done_idx = self.store.get_done_column_index(project_id)
            if req.is_completed:
                task.column_index = done_idx
            elif task.column_index == done_idx:
                task.column_index = 1 if done_idx > 1 else 0

        task.updated_at = utc_now_iso()
        self.store.persist()
        self.broker.publish(
            topic="task.updated",
            project_id=project_id,
            actor_id=actor_id,
            payload={
                "task_id": task.id,
                "task": self.serialize_task(task),
                "summary": f"Đã cập nhật công việc: {task.title}",
            },
        )
        return self.serialize_task(task)

    # Xử lý kéo thả công việc giữa các cột Kanban hoặc đổi thứ tự trong cùng cột, tự động chuẩn hóa lại vị trí (0..N-1)
    def move_task(
        self,
        project_id: str,
        task_id: str,
        actor_id: str,
        payload: MoveTaskRequest | dict[str, Any],
    ) -> dict[str, Any]:
        project_id = self._require_member(project_id, actor_id)
        task = self.store.tasks.get(task_id)
        if task is None or task.project_id != project_id:
            raise NotFoundError(f"Không tìm thấy công việc '{task_id}' trong dự án '{project_id}'.")

        req = (
            payload
            if isinstance(payload, MoveTaskRequest)
            else MoveTaskRequest.from_dict(payload)
        )
        columns = self.store.kanban_columns.get(project_id, [])
        max_col_index = max(len(columns) - 1, 0)
        if req.target_column > max_col_index:
            raise ValidationError(
                f"Chỉ số cột đích '{req.target_column}' không hợp lệ (0..{max_col_index})."
            )

        old_column = task.column_index
        target_col_tasks = [
            t
            for t in self.store.get_project_tasks(project_id)
            if t.column_index == req.target_column and t.id != task.id
        ]
        insert_idx = min(max(req.target_position, 0), len(target_col_tasks))
        target_col_tasks.insert(insert_idx, task)

        task.column_index = req.target_column
        task.is_completed = self.store.is_done_column(project_id, req.target_column)
        task.updated_at = utc_now_iso()

        for idx, item in enumerate(target_col_tasks):
            item.position = idx

        if old_column != req.target_column:
            old_col_tasks = [
                t
                for t in self.store.get_project_tasks(project_id)
                if t.column_index == old_column
            ]
            for idx, item in enumerate(old_col_tasks):
                item.position = idx

        self.store.persist()
        col_title = next(
            (c.title for c in columns if c.position == req.target_column),
            f"Cột {req.target_column}",
        )
        self.broker.publish(
            topic="task.moved",
            project_id=project_id,
            actor_id=actor_id,
            payload={
                "task_id": task.id,
                "task": self.serialize_task(task),
                "from_column": old_column,
                "to_column": req.target_column,
                "summary": f"Đã chuyển '{task.title}' sang cột '{col_title}'",
            },
        )
        return self.serialize_task(task)

    def delete_task(self, project_id: str, task_id: str, actor_id: str) -> dict[str, Any]:
        project_id = self._require_member(project_id, actor_id)
        task = self.store.tasks.get(task_id)
        if task is None or task.project_id != project_id:
            raise NotFoundError(f"Không tìm thấy công việc '{task_id}' trong dự án '{project_id}'.")
        del self.store.tasks[task_id]
        self.store.task_comments.pop(task_id, None)
        self.store.persist()
        self.broker.publish(
            topic="task.deleted",
            project_id=project_id,
            actor_id=actor_id,
            payload={"task_id": task_id},
        )
        return {"deleted": True, "taskId": task_id}

    def list_comments(self, project_id: str, task_id: str, actor_id: str) -> list[dict[str, Any]]:
        project_id = self._require_member(project_id, actor_id)
        task = self.store.tasks.get(task_id)
        if task is None or task.project_id != project_id:
            raise NotFoundError(f"Không tìm thấy công việc '{task_id}'.")
        return [asdict(c) for c in self.store.task_comments.get(task_id, [])]

    def add_comment(
        self,
        project_id: str,
        task_id: str,
        author_id: str,
        author_name: str,
        payload: CreateTaskCommentRequest | dict[str, Any],
    ) -> dict[str, Any]:
        project_id = self._require_member(project_id, author_id)
        task = self.store.tasks.get(task_id)
        if task is None or task.project_id != project_id:
            raise NotFoundError(f"Không tìm thấy công việc '{task_id}'.")

        req = (
            payload
            if isinstance(payload, CreateTaskCommentRequest)
            else CreateTaskCommentRequest.from_dict(payload)
        )
        comment = TaskCommentEntity(
            id=f"comment-{uuid.uuid4().hex[:8]}",
            task_id=task_id,
            author_id=author_id,
            author_name=author_name,
            content=req.content,
            created_at=utc_now_iso(),
        )
        self.store.task_comments.setdefault(task_id, []).append(comment)
        self.store.persist()
        serialized = asdict(comment)
        self.broker.publish(
            topic="task.commented",
            project_id=project_id,
            actor_id=author_id,
            payload={
                "task_id": task_id,
                "comment": serialized,
                "summary": f"{author_name} đã bình luận trong '{task.title}'",
            },
        )
        return serialized


def get_task_service() -> TaskService:
    return TaskService(get_db_store(), get_pubsub_broker())
