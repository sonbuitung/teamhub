// Catalog behavior: filtering, creation, editing, confirmation and session routing.
import { screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/app/routes";
import { renderWithProviders } from "./render";

describe("Project catalog", () => {
  it("returns to all projects from the sidebar selector and closes the drawer", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects/teamhub/chat");
    await user.click(screen.getByRole("button", { name: "Mở điều hướng" }));
    const drawer = await screen.findByRole("dialog");
    await user.click(
      within(drawer).getByRole("button", { name: "Chọn dự án" }),
    );
    expect(
      await screen.findByRole("menuitem", { name: "Tất cả dự án" }),
    ).toBeVisible();
    await waitFor(() => expect(screen.getByRole("menu")).toHaveFocus());
    await user.keyboard("{Home}{Enter}");
    expect(
      await screen.findByRole("heading", { name: "Dự án của bạn" }),
    ).toBeVisible();
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("button", { name: "Mở điều hướng" })).toHaveFocus();
  });

  it("filters the reference cards by status, search and tag, and switches view", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects");
    const list = screen.getByRole("region", { name: "Danh sách dự án" });
    expect(within(list).getAllByRole("article")).toHaveLength(5);
    await user.click(screen.getByRole("button", { name: "Đã xong (1)" }));
    expect(within(list).getAllByRole("article")).toHaveLength(1);
    expect(
      within(list).getByRole("heading", { name: "Chat Realtime WebRTC" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Tạm dừng (1)" }));
    expect(
      within(list).getByRole("heading", { name: "Website Khoa KTPM" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Tất cả (6)" }));
    await user.type(
      screen.getByRole("textbox", { name: "Tìm dự án" }),
      "SmartLib",
    );
    expect(within(list).getAllByRole("article")).toHaveLength(1);
    await user.clear(screen.getByRole("textbox", { name: "Tìm dự án" }));
    await user.click(screen.getByRole("combobox", { name: "Lọc học kỳ" }));
    await user.click(
      await screen.findByRole("option", { name: "Đồ án tốt nghiệp" }),
    );
    expect(screen.getByText("Không tìm thấy dự án phù hợp.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Xóa bộ lọc" }));
    await user.click(screen.getByRole("button", { name: "Chế độ danh sách" }));
    expect(
      screen.getByRole("button", { name: "Chế độ danh sách" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(within(list).getAllByRole("article")).toHaveLength(5);
  });

  it("validates and creates a project that can be opened through its new route", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects");
    await user.click(screen.getByRole("button", { name: /Tạo dự án mới/ }));
    const dialog = await screen.findByRole("dialog", {
      name: "Khởi tạo dự án mới",
    });
    await user.click(
      within(dialog).getByRole("button", { name: "Khởi tạo dự án" }),
    );
    expect(await screen.findByText("Vui lòng nhập tên dự án")).toBeVisible();
    await user.type(
      within(dialog).getByRole("textbox", { name: /Tên dự án/ }),
      "Dự án kiểm thử",
    );
    await user.click(
      within(dialog).getByRole("button", { name: "Khởi tạo dự án" }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("button", { name: "Tất cả (7)" })).toBeVisible();
    await user.click(
      screen.getByRole("link", { name: "Mở dự án Dự án kiểm thử" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Dự án kiểm thử" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Mở điều hướng" }));
    const projectDrawer = await screen.findByRole("dialog");
    expect(within(projectDrawer).getByText("Dự án kiểm thử")).toBeVisible();
  });

  it("renames a project and deletes only after explicit confirmation", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects");
    await user.click(
      screen.getByRole("button", { name: "Tùy chọn Portfolio & Tech Blog" }),
    );
    expect(
      screen.queryByRole("menuitem", { name: "Đổi tên dự án" }),
    ).not.toBeInTheDocument();
    const settingsItem = await screen.findByRole("menuitem", {
      name: "Cài đặt dự án",
    });
    await user.pointer({ target: settingsItem, keys: "[MouseLeft>]" });
    await user.pointer({ target: settingsItem, keys: "[/MouseLeft]" });
    const dialog = await screen.findByRole("dialog", {
      name: "Chỉnh sửa dự án",
    });
    const name = within(dialog).getByRole("textbox", { name: /Tên dự án/ });
    await user.clear(name);
    await user.type(name, "Portfolio mới");
    await user.click(
      within(dialog).getByRole("button", { name: "Lưu thay đổi" }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    const remove = screen.getByRole("button", {
      name: "Xóa dự án Portfolio mới",
    });
    await user.click(remove);
    const confirm = await screen.findByRole("alertdialog");
    expect(within(confirm).getByText("Portfolio mới")).toBeVisible();
    await user.click(within(confirm).getByRole("button", { name: "Hủy bỏ" }));
    await waitFor(() =>
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
    );
    expect(
      screen.getByRole("article", { name: "Portfolio mới" }),
    ).toBeVisible();
    await user.click(remove);
    await user.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Xóa vĩnh viễn",
      }),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("article", { name: "Portfolio mới" }),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("button", { name: "Tất cả (5)" })).toBeVisible();
  });
});
