// Unified Calendar: meetings & task deadlines, Day/Week/Month views, creation, RSVP, .ics & Pub/Sub reminder.
import { screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/app/routes";
import { renderWithProviders } from "./render";

describe("Unified Calendar & Meetings", () => {
  it("renders meetings and task deadlines, opens meeting detail with RSVP and Pub/Sub reminder", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects/teamhub/calendar");
    expect(
      await screen.findByRole("heading", { name: "Tháng 5, 2024" }),
    ).toBeVisible();
    const meetingBtn = await screen.findByRole("button", {
      name: /Họp Daily & Đồng bộ Sprint 4/,
    });
    expect(meetingBtn).toBeVisible();
    expect(
      screen.getByRole("region", { name: "Danh sách công việc và hạn hoàn thành" }),
    ).toBeVisible();
    await user.click(meetingBtn);
    const dialog = await screen.findByRole("dialog", {
      name: "Họp Daily & Đồng bộ Sprint 4",
    });
    expect(
      within(dialog).getByRole("link", { name: "Tải tệp .ics" }),
    ).toHaveAttribute("href", expect.stringContaining("/meetings/meet-201/ics"));
    await user.click(
      within(dialog).getByRole("button", { name: "Có thể" }),
    );
    expect(
      await within(dialog).findByText(/Đã cập nhật phản hồi: Có thể/),
    ).toBeVisible();
    await user.click(
      within(dialog).getByRole("button", { name: "Gửi nhắc lịch (Pub/Sub)" }),
    );
    expect(
      await within(dialog).findByText(/Đã phát nhắc lịch In-App/),
    ).toBeVisible();
  });

  it("opens the meeting form, validates empty title, and saves a new meeting onto the calendar", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects/teamhub/calendar");
    await user.click(screen.getByRole("button", { name: /Đặt lịch họp mới/ }));
    const dialog = await screen.findByRole("dialog", {
      name: "Đặt Lịch Họp Mới",
    });
    await user.click(within(dialog).getByRole("button", { name: "Lưu lịch họp" }));
    expect(
      await within(dialog).findByText("Nhập tiêu đề cuộc họp"),
    ).toBeVisible();
    await user.type(
      within(dialog).getByLabelText("Tiêu đề cuộc họp"),
      "Demo Toàn Hệ Thống",
    );
    await user.click(within(dialog).getByRole("button", { name: "Lưu lịch họp" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(
      await screen.findByRole("button", { name: /Demo Toàn Hệ Thống/ }),
    ).toBeVisible();
  });

  it("switches between Week, Month, and Day calendar views and renders 24h timeline", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects/teamhub/calendar");
    await screen.findByRole("heading", { name: "Tháng 5, 2024" });
    expect(screen.getByText("00:00")).toBeVisible();
    expect(screen.getByText("24:00")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Tháng" }));
    expect(screen.getByRole("button", { name: "Tháng" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await user.click(screen.getByRole("button", { name: "Ngày" }));
    expect(screen.getByRole("button", { name: "Ngày" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByText("00:00")).toBeVisible();
  });
});
