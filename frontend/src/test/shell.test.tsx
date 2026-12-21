// App shell layout invariants without global header, sidebar visibility rules, and user settings controls.
import { fireEvent, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/app/routes";
import { renderWithProviders } from "./render";

describe("App shell", () => {
  it("renders full-height layout without a top header bar and hides project selector on /projects", async () => {
    renderWithProviders(<AppRoutes />, "/projects");
    expect(
      await screen.findByRole("heading", { name: "Dự án của bạn" }),
    ).toBeVisible();
    expect(screen.queryByRole("banner")).not.toBeInTheDocument();

    const sidebar = screen.getByLabelText("Thanh bên");
    expect(
      within(sidebar).queryByRole("button", {
        name: "Chọn dự án",
        hidden: true,
      }),
    ).not.toBeInTheDocument();
    expect(
      within(sidebar).queryByRole("button", { name: "Trợ giúp", hidden: true }),
    ).not.toBeInTheDocument();
    expect(
      within(sidebar).getByRole("button", { name: "Thông báo", hidden: true }),
    ).toBeInTheDocument();
    expect(
      within(sidebar).getByRole("button", {
        name: "Tài khoản Hoàng Long",
        hidden: true,
      }),
    ).toBeInTheDocument();
  });

  it("shows project selector only inside a project and removes help button while keeping control sizes", () => {
    renderWithProviders(<AppRoutes />, "/projects/teamhub/board");
    const sidebar = screen.getByLabelText("Thanh bên");
    expect(
      within(sidebar).queryByRole("button", { name: "Trợ giúp", hidden: true }),
    ).not.toBeInTheDocument();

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

  it("toggles the sidebar by keyboard and keeps its state when navigating across projects", async () => {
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

    // Navigate to another project through the mobile drawer selector
    await user.click(screen.getByRole("button", { name: "Mở điều hướng" }));
    const drawer = await screen.findByRole("dialog");
    await user.click(within(drawer).getByRole("button", { name: "Chọn dự án" }));
    const smartlibOption = await screen.findByRole("menuitem", {
      name: "SmartLib Thư Viện",
    });
    await user.pointer({ target: smartlibOption, keys: "[MouseLeft>]" });
    await user.pointer({ target: smartlibOption, keys: "[/MouseLeft]" });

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

  it("opens live notifications center from sidebar user group, marks all read, and restores focus", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects/teamhub/board");
    await user.click(screen.getByRole("button", { name: "Mở điều hướng" }));
    const drawer = await screen.findByRole("dialog");
    const trigger = within(drawer).getByRole("button", { name: "Thông báo" });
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
      expect(
        screen.queryByRole("dialog", { name: "Thông báo" }),
      ).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(trigger).toHaveFocus());
  });
});
