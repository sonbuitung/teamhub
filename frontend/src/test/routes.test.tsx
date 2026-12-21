// Shell routing, project switching, 404 recovery, and mobile drawer behavior.
import { screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/app/routes";
import { renderWithProviders } from "./render";

describe("Workspace and project routing", () => {
  it("redirects the root and opens a project from the catalog", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />);
    expect(
      await screen.findByRole("heading", { name: "Dự án của bạn" }),
    ).toBeVisible();
    await user.click(
      screen.getByRole("link", { name: "Mở dự án E-commerce Flutter" }),
    );
    expect(
      await screen.findByRole("heading", { name: "E-commerce Flutter" }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Bảng công việc", hidden: true }),
    ).toHaveAttribute("aria-current", "page");
  });

  it("redirects project index to board", async () => {
    renderWithProviders(<AppRoutes />, "/projects/teamhub");
    expect(
      await screen.findByRole("heading", { name: "E-commerce Flutter" }),
    ).toBeVisible();
  });

  it("switches projects using the keyboard and preserves the current section", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects/teamhub/calendar");
    await user.click(screen.getByRole("button", { name: "Mở điều hướng" }));
    const drawer = await screen.findByRole("dialog");
    await waitFor(() => expect(drawer.contains(document.activeElement)).toBe(true));
    const trigger = within(drawer).getByRole("button", { name: "Chọn dự án" });
    trigger.focus();
    await user.keyboard("{ArrowDown}");
    const option = await screen.findByRole("menuitem", {
      name: "SmartLib Thư Viện",
    });
    await waitFor(() => expect(screen.getByRole("menu")).toHaveFocus());
    await user.keyboard("{Home}{ArrowDown}{ArrowDown}");
    await waitFor(() => expect(option).toHaveAttribute("data-highlighted"));
    await user.keyboard("{Enter}");
    await waitFor(() => expect(option).not.toBeInTheDocument());
    expect(
      screen.getByRole("heading", { name: "Tháng 5, 2024" }),
    ).toBeVisible();
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Chọn dự án", hidden: true }),
      ).toHaveTextContent("SmartLib Thư Viện"),
    );
    expect(
      screen.getByRole("link", { name: "Lịch & Cuộc họp", hidden: true }),
    ).toHaveAttribute("href", "/projects/smartlib/calendar");
  });

  it.each(["/missing", "/projects/unknown/board", "/projects/teamhub/missing"])(
    "recovers from %s",
    async (route) => {
      renderWithProviders(<AppRoutes />, route);
      expect(
        await screen.findByRole("heading", { name: "Không tìm thấy trang" }),
      ).toBeVisible();
      expect(
        screen.getByRole("link", { name: "Về danh mục dự án" }),
      ).toHaveAttribute("href", "/projects");
    },
  );
});

describe("Mobile drawer", () => {
  it("closes with Escape and restores trigger focus", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects/teamhub/board");
    const trigger = screen.getByRole("button", { name: "Mở điều hướng" });
    await user.click(trigger);
    expect(await screen.findByRole("dialog")).toBeVisible();
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("closes after selecting a navigation link", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects/teamhub/board");
    await user.click(screen.getByRole("button", { name: "Mở điều hướng" }));
    const drawer = await screen.findByRole("dialog");
    await user.click(within(drawer).getByRole("link", { name: "Trò chuyện" }));
    expect(
      await screen.findByRole("heading", { name: "dev-team" }),
    ).toBeVisible();
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });
});
