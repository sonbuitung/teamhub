// App shell layout invariants, keyboard Ctrl+K search, and live notification center behavior.
import { fireEvent, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/app/routes";
import { renderWithProviders } from "./render";

describe("App shell", () => {
  it("keeps sidebar controls the same size when switching project sections", () => {
    renderWithProviders(<AppRoutes />, "/projects/teamhub/board");
    const sidebar = screen.getByLabelText("Thanh bên");
    for (const name of [
      "Trò chuyện",
      "Lịch & Cuộc họp",
      "Tổng quan dự án",
      "Bảng công việc",
    ]) {
      const link = within(sidebar).getByRole("link", { name, hidden: true });
      fireEvent.click(link);
      expect(link).toHaveAttribute("aria-current", "page");
      expect(
        within(sidebar).getByRole("button", {
          name: "Chọn dự án",
          hidden: true,
        }),
      ).toHaveStyle({ height: "48px" });
      for (const item of within(sidebar)
        .getAllByRole("link", { hidden: true })
        .filter((item) => item.closest("nav"))) {
        expect(item).toHaveStyle({ height: "44px", fontSize: "13px" });
      }
      expect(screen.getByLabelText("Mở rộng thanh bên")).toHaveAttribute(
        "aria-expanded",
        "false",
      );
    }
  });

  it("toggles the sidebar by keyboard and keeps its state when navigating", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects/teamhub/board");
    const expand = screen.getByLabelText("Mở rộng thanh bên");
    expect(expand).toHaveAttribute("aria-expanded", "false");
    expect(expand).toHaveAttribute("aria-controls", "workspace-sidebar");
    expect(expand).toHaveTextContent("chevron_right");
    expect(expand).toHaveStyle({ width: "32px", height: "32px", top: "50%" });
    expand.focus();
    await user.keyboard("{Enter}");
    const collapse = screen.getByLabelText("Thu gọn thanh bên");
    expect(collapse).toHaveAttribute("aria-expanded", "true");
    expect(collapse).toHaveTextContent("chevron_left");
    await user.keyboard(" ");
    expect(expand).toHaveAttribute("aria-expanded", "false");
    await user.type(
      screen.getByRole("textbox", { name: "Tìm kiếm" }),
      "SmartLib",
    );
    await user.click(
      within(screen.getByLabelText("Kết quả tìm kiếm")).getByRole("link", {
        name: "SmartLib Thư Viện",
      }),
    );
    expect(
      await screen.findByRole("heading", { name: "SmartLib Thư Viện" }),
    ).toBeVisible();
    expect(screen.getByLabelText("Mở rộng thanh bên")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it.each([
    ["board", "Bảng công việc"],
    ["chat", "Trò chuyện"],
    ["calendar", "Lịch & Cuộc họp"],
    ["overview", "Tổng quan dự án"],
  ])(
    "keeps the active navigation link focusable on %s",
    async (section, label) => {
      renderWithProviders(<AppRoutes />, `/projects/teamhub/${section}`);
      const user = userEvent.setup();
      await user.click(screen.getByRole("button", { name: "Mở điều hướng" }));
      const drawer = await screen.findByRole("dialog");
      const link = within(drawer).getByRole("link", { name: label });
      expect(link).toHaveAttribute("aria-current", "page");
      link.focus();
      expect(link).toHaveFocus();
    },
  );

  it("focuses search with Ctrl+K, filters projects and navigates to a result", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects");
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const search = screen.getByRole("textbox", { name: "Tìm kiếm" });
    expect(search).toHaveFocus();
    await user.type(search, "SmartLib");
    const results = screen.getByLabelText("Kết quả tìm kiếm");
    expect(
      within(results).queryByText("E-commerce Flutter"),
    ).not.toBeInTheDocument();
    await user.click(
      within(results).getByRole("link", { name: "SmartLib Thư Viện" }),
    );
    expect(
      await screen.findByRole("heading", { name: "SmartLib Thư Viện" }),
    ).toBeVisible();
    expect(search).toHaveValue("");
    expect(screen.queryByLabelText("Kết quả tìm kiếm")).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Bảng công việc", hidden: true }),
    ).toHaveAttribute("href", "/projects/smartlib/board");
  });

  it("shows an empty search result and dismisses it with Escape", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects");
    await user.type(
      screen.getByRole("textbox", { name: "Tìm kiếm" }),
      "unknown",
    );
    expect(screen.getByText("Không tìm thấy dự án")).toBeVisible();
    await user.keyboard("{Escape}");
    expect(screen.queryByText("Không tìm thấy dự án")).not.toBeInTheDocument();
  });

  it("opens live notifications center, marks all read, and restores focus", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects/teamhub/board");
    const trigger = screen.getByRole("button", { name: "Thông báo" });
    await user.click(trigger);
    const dialog = await screen.findByRole("dialog", { name: "Thông báo" });
    expect(
      await within(dialog).findByText(/Họp Daily & Đồng bộ Sprint 4/),
    ).toBeVisible();
    await user.click(
      within(dialog).getByRole("button", { name: "Đánh dấu tất cả đã đọc" }),
    );
    await waitFor(() =>
      expect(
        within(dialog).queryByRole("button", { name: "Đánh dấu tất cả đã đọc" }),
      ).not.toBeInTheDocument(),
    );
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(trigger).toHaveFocus());
  });
});
