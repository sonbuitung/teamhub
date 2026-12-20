// Task list view: URL mode toggle, collapsible groups, completion checkbox, filter empty state, and task creation.
import { screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/app/routes";
import { renderWithProviders } from "./render";

describe("Task list mode", () => {
  it("switches views and keeps the keyword filter", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects/teamhub/board");
    await screen.findByRole("heading", { name: /VNPay Sandbox/ });
    await user.type(screen.getByLabelText("Tìm kiếm công việc"), "VNPay");
    await user.click(screen.getByRole("button", { name: "Danh sách" }));
    expect(screen.getByRole("button", { name: "Danh sách" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByLabelText("Tìm kiếm công việc")).toHaveValue("VNPay");
    expect(screen.getByText(/VNPay Sandbox/)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Bảng" }));
    expect(screen.getByLabelText("Tìm kiếm công việc")).toHaveValue("VNPay");
  });

  it("loads the list deep link, collapses groups, and toggles real task completion", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects/teamhub/board?view=list");
    const groupButton = await screen.findByRole("button", {
      name: /^Cần làm \(To Do\)/,
    });
    expect(groupButton).toHaveAttribute("aria-expanded", "true");
    const checkbox = screen.getByRole("checkbox", {
      name: /Hoàn thành Thiết kế luồng xác thực OAuth2/,
    });
    expect(checkbox).not.toBeChecked();
    await user.click(checkbox);
    await waitFor(() =>
      expect(
        screen.getByRole("checkbox", {
          name: /Hoàn thành Thiết kế luồng xác thực OAuth2/,
        }),
      ).toBeChecked(),
    );

    groupButton.focus();
    await user.keyboard("{Enter}");
    expect(groupButton).toHaveAttribute("aria-expanded", "false");
    await user.keyboard(" ");
    expect(groupButton).toHaveAttribute("aria-expanded", "true");
  });

  it("filters, shows an empty state and resets", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects/teamhub/board?view=list");
    await screen.findByText(/VNPay Sandbox/);
    await user.type(screen.getByLabelText("Tìm kiếm công việc"), "khong-ton-tai");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Không tìm thấy công việc phù hợp.",
    );
    const resetButtons = screen.getAllByRole("button", { name: "Đặt lại bộ lọc" });
    await user.click(resetButtons[0]);
    expect(screen.getByText(/VNPay Sandbox/)).toBeVisible();
  });

  it("creates in the chosen group and keeps the new task in Kanban", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects/teamhub/board?view=list");
    const addBtn = await screen.findByRole("button", {
      name: /Thêm công việc vào mục Đang thực hiện/,
    });
    await user.click(addBtn);
    const modal = await screen.findByRole("dialog", {
      name: "Thêm công việc mới",
    });
    await user.type(
      within(modal).getByLabelText("Tiêu đề công việc"),
      "Task từ danh sách",
    );
    await user.click(within(modal).getByRole("button", { name: /Tạo thẻ/ }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(await screen.findByText("Task từ danh sách")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Bảng" }));
    expect(
      await screen.findByRole("heading", { name: "Task từ danh sách" }),
    ).toBeVisible();
  });
});
