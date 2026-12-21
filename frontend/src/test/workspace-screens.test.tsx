// Live Kanban board and Team Chat behavior: columns, task creation, filters, channels, messaging.
import { fireEvent, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/app/routes";
import { renderWithProviders } from "./render";

describe("Workspace screens (Board & Chat)", () => {
  it("renders four live board columns and filters tasks by keyword", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects/teamhub/board");
    expect(
      await screen.findByRole("heading", { name: "Cần làm (To Do)" }),
    ).toBeVisible();
    for (const name of [
      "Cần làm (To Do)",
      "Đang thực hiện (In Progress)",
      "Review & QA",
      "Hoàn thành (Done)",
    ]) {
      expect(screen.getByRole("heading", { name })).toBeVisible();
    }
    await user.type(screen.getByLabelText("Tìm kiếm công việc"), "VNPay");
    expect(
      screen.getByRole("heading", { name: /VNPay Sandbox/ }),
    ).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: /OAuth2 & Google Sign-In/ }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Đặt lại bộ lọc" }));
    expect(
      screen.getByRole("heading", { name: /OAuth2 & Google Sign-In/ }),
    ).toBeVisible();
  });

  it("validates a new task and inserts it into the selected column", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects/teamhub/board");
    await screen.findByRole("heading", { name: "Review & QA" });
    await user.click(screen.getByRole("button", { name: "Thêm việc mới" }));
    const modal = await screen.findByRole("dialog", {
      name: "Thêm công việc mới",
    });
    await user.click(within(modal).getByRole("button", { name: /Tạo thẻ/ }));
    expect(within(modal).getByText("Nhập tiêu đề công việc")).toBeVisible();
    await user.type(
      within(modal).getByLabelText("Tiêu đề công việc"),
      "Kiểm thử Auth",
    );
    await user.click(within(modal).getByRole("combobox", { name: "Cột bảng" }));
    await user.click(
      await screen.findByRole("option", { name: "Review & QA" }),
    );
    await user.click(within(modal).getByRole("button", { name: /Tạo thẻ/ }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    const reviewCol = screen.getByRole("region", { name: "Review & QA" });
    expect(
      await within(reviewCol).findByRole("heading", { name: "Kiểm thử Auth" }),
    ).toBeVisible();
  });

  it.each([
    "/projects",
    "/projects/teamhub/board",
    "/projects/teamhub/calendar",
    "/projects/teamhub/chat",
  ])("hides the duplicate header create button on %s", async (route) => {
    renderWithProviders(<AppRoutes />, route);
    expect(
      screen.queryByRole("button", { name: "Tạo mới" }),
    ).not.toBeInTheDocument();
  });

  it("shows header create button on overview and opens task creation on the board", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects/teamhub/overview");
    await user.click(screen.getByRole("button", { name: "Tạo mới" }));
    expect(
      await screen.findByRole("dialog", { name: "Thêm công việc mới" }),
    ).toBeVisible();
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });

  it("sends trimmed messages, ignores whitespace and keeps Shift+Enter as a newline", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects/teamhub/chat");
    const log = await screen.findByRole("log", { name: "Tin nhắn" });
    await within(log).findByText(/module Pub\/Sub/);
    const input = screen.getByRole("textbox", { name: "Tin nhắn" });
    await user.type(input, "   ");
    await user.keyboard("{Enter}");
    await user.clear(input);
    await user.type(input, "Chào team");
    await user.keyboard("{Shift>}{Enter}{/Shift}");
    expect(input).toHaveValue("Chào team\n");
    await user.keyboard("{Enter}");
    expect(await within(log).findByText("Chào team")).toBeVisible();
    expect(input).toHaveValue("");
  });

  it("selects channels and navigates to Kanban in the current project", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects/smartlib/chat");
    expect(
      await screen.findByRole("heading", { name: "rfid-hardware" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: /general/i }));
    expect(
      await screen.findByRole("heading", { name: "general" }),
    ).toBeVisible();
    expect(screen.getByRole("textbox", { name: "Tin nhắn" })).toHaveAttribute(
      "placeholder",
      expect.stringContaining("#general"),
    );
    await user.click(screen.getByRole("button", { name: /Mở bảng Kanban/ }));
    expect(
      await screen.findByRole("heading", { name: "SmartLib Thư Viện" }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Bảng công việc", hidden: true }),
    ).toHaveAttribute("href", "/projects/smartlib/board");
  });

  it("does not leak messages across projects", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects/teamhub/chat");
    await screen.findByText(/module Pub\/Sub/);
    const input = screen.getByRole("textbox", { name: "Tin nhắn" });
    fireEvent.change(input, { target: { value: "Riêng TeamHub" } });
    await user.click(screen.getByRole("button", { name: "Gửi" }));
    expect(await screen.findByText("Riêng TeamHub")).toBeVisible();
    await user.type(
      screen.getByRole("textbox", { name: "Tìm kiếm" }),
      "SmartLib",
    );
    await user.click(
      within(screen.getByLabelText("Kết quả tìm kiếm")).getByRole("link", {
        name: "SmartLib Thư Viện",
      }),
    );
    expect(screen.queryByText("Riêng TeamHub")).not.toBeInTheDocument();
  });
});
