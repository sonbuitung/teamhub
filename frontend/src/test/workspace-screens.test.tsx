// Live Kanban board and 2-sided Team Chat behavior: columns, filters, rich-text composer, emoji picker, channels.
import { screen, within, waitFor } from "@testing-library/react";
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

  it("renders 2-sided chat messages with others on the left and own messages on the right", async () => {
    renderWithProviders(<AppRoutes />, "/projects/teamhub/chat");
    const log = await screen.findByRole("log", { name: "Tin nhắn" });
    await within(log).findByText(/module Pub\/Sub/);

    const leftMessages = log.querySelectorAll('[data-message-side="left"]');
    const rightMessages = log.querySelectorAll('[data-message-side="right"]');
    expect(leftMessages.length).toBeGreaterThan(0);
    expect(rightMessages.length).toBeGreaterThan(0);
    expect(rightMessages[0]).toHaveTextContent("Hoàng Long");
  });

  it("sends trimmed messages, ignores whitespace and keeps Shift+Enter as a newline", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects/teamhub/chat");
    const log = await screen.findByRole("log", { name: "Tin nhắn" });
    await within(log).findByText(/module Pub\/Sub/);
    const input = screen.getByRole("textbox", { name: "Tin nhắn" });
    await user.click(input);
    await user.type(input, "   ");
    await user.keyboard("{Enter}");
    expect(input.textContent?.trim()).toBe("");

    input.textContent = "";
    await user.type(input, "Chào team");
    await user.keyboard("{Shift>}{Enter}{/Shift}");
    expect(input.querySelector("br")).not.toBeNull();
    await user.keyboard("{Enter}");
    expect(await within(log).findByText("Chào team")).toBeVisible();
    expect(input.textContent).toBe("");
  });

  it("applies WYSIWYG bold/italic without markdown symbols and inserts emojis from the picker panel", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects/teamhub/chat");
    const log = await screen.findByRole("log", { name: "Tin nhắn" });
    await within(log).findByText(/module Pub\/Sub/);

    const input = screen.getByRole("textbox", { name: "Tin nhắn" });
    await user.click(input);

    // Click Bold button and type formatted text — should NOT insert **
    await user.click(screen.getByRole("button", { name: "In đậm (Ctrl+B)" }));
    await user.keyboard("Quan trọng");
    expect(input.textContent).not.toContain("**");
    expect(input.querySelector("strong, b")).not.toBeNull();

    // Open Emoji Picker panel, switch category, and pick an emoji
    await user.click(
      screen.getByRole("button", { name: "Biểu tượng cảm xúc" }),
    );
    const picker = await screen.findByLabelText("Bảng biểu tượng cảm xúc");
    await user.click(within(picker).getByRole("tab", { name: "Cử chỉ & Cảm xúc" }));
    await user.click(within(picker).getByRole("button", { name: "Chèn biểu tượng 🚀" }));

    await user.click(screen.getByRole("button", { name: "Gửi" }));

    await waitFor(() => {
      const strongs = Array.from(log.querySelectorAll("strong"));
      expect(strongs.some((el) => el.textContent?.includes("Quan trọng"))).toBe(
        true,
      );
    });
    expect(within(log).getByText(/🚀/)).toBeVisible();
    expect(log.textContent).not.toContain("**");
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
      "data-placeholder",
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
    await user.click(input);
    await user.type(input, "Riêng TeamHub");
    await user.click(screen.getByRole("button", { name: "Gửi" }));
    expect(await screen.findByText("Riêng TeamHub")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Mở điều hướng" }));
    const drawer = await screen.findByRole("dialog");
    await user.click(within(drawer).getByRole("button", { name: "Chọn dự án" }));
    const smartlibOption = await screen.findByRole("menuitem", {
      name: "SmartLib Thư Viện",
    });
    await user.pointer({ target: smartlibOption, keys: "[MouseLeft>]" });
    await user.pointer({ target: smartlibOption, keys: "[/MouseLeft]" });

    await waitFor(() =>
      expect(screen.queryByText("Riêng TeamHub")).not.toBeInTheDocument(),
    );
  });
});
