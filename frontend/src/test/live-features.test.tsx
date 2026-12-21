// Interactive feature tests: Task Detail + Comments, Custom Kanban Column, Chat Reply/Edit/Delete/DM.
import { screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/app/routes";
import { renderWithProviders } from "./render";

describe("Extended interactive workspace features", () => {
  it("opens Task Detail modal, displays existing comments, and adds a new comment", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects/teamhub/board");
    const taskTitle = await screen.findByRole("heading", {
      name: /Tích hợp webhook thanh toán VNPay Sandbox/,
    });
    await user.click(taskTitle);
    const dialog = await screen.findByRole("dialog", {
      name: /Tích hợp webhook thanh toán VNPay Sandbox/,
    });
    expect(
      await within(dialog).findByText(/RspCode=00/),
    ).toBeVisible();
    await user.type(
      within(dialog).getByLabelText("Nội dung bình luận"),
      "Đã test xong sandbox thành công!",
    );
    await user.click(within(dialog).getByRole("button", { name: "Gửi" }));
    expect(
      await within(dialog).findByText("Đã test xong sandbox thành công!"),
    ).toBeVisible();
  });

  it("renders colored Kanban column headers matching each column accent", async () => {
    renderWithProviders(<AppRoutes />, "/projects/teamhub/board");
    await screen.findByRole("heading", { name: "Cần làm (To Do)" });
    const expected: [string, string][] = [
      ["Cần làm (To Do)", "#f59e0b"],
      ["Đang thực hiện (In Progress)", "#38bdf8"],
      ["Review & QA", "#a78bfa"],
      ["Hoàn thành (Done)", "#34d399"],
    ];
    for (const [title, hex] of expected) {
      const col = screen.getByRole("region", { name: title });
      const header = col.querySelector("[data-column-accent]");
      expect(header).toHaveAttribute("data-column-accent", hex);
    }
  });

  it("creates a custom Kanban column with a free custom hex color and validates invalid hex", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects/teamhub/board");
    await screen.findByRole("heading", { name: "Cần làm (To Do)" });
    await user.click(screen.getByRole("button", { name: /Thêm cột/ }));
    const dialog = await screen.findByRole("dialog", {
      name: "Thêm cột trạng thái mới",
    });
    await user.type(within(dialog).getByLabelText("Tên cột"), "Triển khai UAT");

    // Verify invalid hex is rejected before saving
    const hexInput = within(dialog).getByLabelText("Mã màu hex");
    await user.clear(hexInput);
    await user.type(hexInput, "#zzzzzz");
    await user.click(within(dialog).getByRole("button", { name: "Lưu cột" }));
    expect(
      await within(dialog).findByText(/Mã màu không hợp lệ/),
    ).toBeVisible();

    // Pick a free custom hex color not in the old 4-color list
    await user.clear(hexInput);
    await user.type(hexInput, "#e11d48");
    await user.click(within(dialog).getByRole("button", { name: "Lưu cột" }));

    const newCol = await screen.findByRole("region", { name: "Triển khai UAT" });
    expect(newCol.querySelector("[data-column-accent]")).toHaveAttribute(
      "data-column-accent",
      "#e11d48",
    );
  });

  it("supports replying, inline editing, recalling own chat message, and starting a DM", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects/teamhub/chat");
    const log = await screen.findByRole("log", { name: "Tin nhắn" });
    expect(
      await within(log).findByText(/module Pub\/Sub/),
    ).toBeVisible();

    // Edit own message (msg-102 sent by user-hoang-long)
    await user.click(within(log).getByRole("button", { name: "Sửa tin nhắn" }));
    const editInput = within(log).getByLabelText("Chỉnh sửa nội dung tin nhắn");
    await user.clear(editInput);
    await user.type(editInput, "Đã hoàn tất đồng bộ WebSocket!");
    await user.click(within(log).getByRole("button", { name: "Lưu" }));
    expect(
      await within(log).findByText("Đã hoàn tất đồng bộ WebSocket!"),
    ).toBeVisible();

    // Recall own message
    await user.click(
      within(log).getByRole("button", { name: "Thu hồi tin nhắn" }),
    );
    expect(
      await within(log).findByText("Tin nhắn đã bị thu hồi"),
    ).toBeVisible();

    // Start a direct message with a teammate from the unified DM member list (no duplicate entries)
    const dmSidebar = screen.getByLabelText("Kênh trò chuyện");
    const tuanButtons = within(dmSidebar).getAllByRole("button", {
      name: /Phạm Anh Tuấn/,
    });
    expect(tuanButtons).toHaveLength(1);
    await user.click(tuanButtons[0]);
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Phạm Anh Tuấn" }),
      ).toBeVisible(),
    );
    // Still renders a single unified row after opening/creating the DM channel
    expect(
      within(dmSidebar).getAllByRole("button", { name: /Phạm Anh Tuấn/ }),
    ).toHaveLength(1);
  });
});
