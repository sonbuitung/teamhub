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
});
