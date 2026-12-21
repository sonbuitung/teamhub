// Project Overview analytics dashboard, Invite Code join flow, and Members RBAC management tests.
import { screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/app/routes";
import { renderWithProviders } from "./render";

describe("Project Overview Analytics and Members/RBAC", () => {
  it("renders real KPI metrics, status breakdown, overdue tasks, and member contributions on /overview", async () => {
    renderWithProviders(<AppRoutes />, "/projects/teamhub/overview");
    expect(
      await screen.findByRole("heading", {
        name: "Tổng quan dự án & Thống kê tiến độ",
      }),
    ).toBeVisible();
    const kpiSection = screen.getByRole("region", {
      name: "Chỉ số tiến độ dự án",
    });
    expect(await within(kpiSection).findByText("1 (25%)")).toBeVisible();
    const overdueSection = screen.getByRole("region", {
      name: "Công việc quá hạn cần chú ý",
    });
    expect(
      await within(overdueSection).findByText(
        /Thiết kế luồng xác thực OAuth2 & Google Sign-In/,
      ),
    ).toBeVisible();
    const contribSection = screen.getByRole("region", {
      name: "Đóng góp của thành viên",
    });
    expect(within(contribSection).getByText("Hoàng Long")).toBeVisible();
    expect(within(contribSection).getByText("Lê Minh Triết (Lead)")).toBeVisible();
  });

  it("opens Members & Invite Code dialog from Overview and displays project members", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects/teamhub/overview");
    await user.click(
      await screen.findByRole("button", { name: /Thành viên & Mã mời/ }),
    );
    const dialog = await screen.findByRole("dialog", {
      name: /Quản lý thành viên & Mã mời/,
    });
    expect(within(dialog).getByText(/INV-TEAMHUB-EC/)).toBeVisible();
    expect(
      await within(dialog).findByText("Phạm Anh Tuấn"),
    ).toBeVisible();
  });

  it("joins a project via invite code from the Projects Catalog", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects");
    await user.click(
      await screen.findByRole("button", { name: /Tham gia bằng mã mời/ }),
    );
    const dialog = await screen.findByRole("dialog", {
      name: "Tham gia bằng mã mời",
    });
    await user.type(within(dialog).getByLabelText("Mã mời"), "INV-TEAMHUB-EC");
    await user.click(
      within(dialog).getByRole("button", { name: "Tham gia ngay" }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "E-commerce Flutter" }),
      ).toBeVisible(),
    );
  });

  it("isolates a newly registered member from unjoined projects and hides admin/owner controls", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes initialUser={null} />, "/register");

    await user.type(screen.getByLabelText("Họ và tên"), "Nguyễn Thành Viên");
    await user.type(screen.getByLabelText("Email"), "new.member@sis.hust.edu.vn");
    await user.type(screen.getByLabelText("Mật khẩu"), "Password123!");
    await user.click(screen.getByRole("button", { name: "Đăng ký tài khoản" }));

    expect(
      await screen.findByText(/Bạn chưa tham gia dự án nào/),
    ).toBeVisible();
    expect(
      screen.queryByRole("article", { name: "E-commerce Flutter" }),
    ).not.toBeInTheDocument();

    // Join only E-commerce Flutter via invite code
    const joinButtons = screen.getAllByRole("button", {
      name: /Tham gia bằng mã mời/,
    });
    await user.click(joinButtons[0]);
    const dialog = await screen.findByRole("dialog", {
      name: "Tham gia bằng mã mời",
    });
    await user.type(within(dialog).getByLabelText("Mã mời"), "INV-TEAMHUB-EC");
    await user.click(
      within(dialog).getByRole("button", { name: "Tham gia ngay" }),
    );

    // Lands on Kanban board as a regular member: cannot see Admin/Owner "Thêm cột" control
    expect(
      await screen.findByRole("heading", { name: "E-commerce Flutter" }),
    ).toBeVisible();
    await screen.findByRole("heading", { name: "Cần làm (To Do)" });
    expect(
      screen.queryByRole("button", { name: /Thêm cột/ }),
    ).not.toBeInTheDocument();

    // Back to /projects: sees only E-commerce Flutter with Member role and no edit/delete controls
    await user.click(screen.getByRole("link", { name: "Dự án" }));
    const card = await screen.findByRole("article", {
      name: "E-commerce Flutter",
    });
    expect(within(card).getByText("Member")).toBeVisible();
    expect(
      within(card).queryByRole("button", { name: /Xóa dự án/ }),
    ).not.toBeInTheDocument();
    expect(
      within(card).queryByRole("button", { name: /Tùy chọn/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("article", { name: "SmartLib Thư Viện" }),
    ).not.toBeInTheDocument();
  });

  it("blocks direct navigation to an unjoined project URL", async () => {
    renderWithProviders(
      <AppRoutes
        initialUser={{
          id: "user-outsider",
          email: "outsider@sis.hust.edu.vn",
          full_name: "Người Ngoài",
          initials: "NN",
          system_role: "member",
          avatar_index: 1,
          preferred_language: "vi",
          is_online: true,
          created_at: "2026-05-01T00:00:00Z",
        }}
      />,
      "/projects/teamhub/board",
    );
    expect(
      await screen.findByRole("heading", { name: "Không tìm thấy trang" }),
    ).toBeVisible();
  });
});
