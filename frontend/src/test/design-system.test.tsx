// Verify the reference page's custom interactions and accessible field states.
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/app/routes";
import { renderWithProviders } from "./render";
describe("Design system reference", () => {
  it("renders canonical colors and field states", async () => {
    renderWithProviders(<AppRoutes />, "/dev/design-system");
    expect(
      await screen.findByRole("heading", { name: "Design system" }),
    ).toBeVisible();
    expect(screen.getAllByText("#0f131c").length).toBeGreaterThan(0);
    expect(screen.getByRole("textbox", { name: "Tên dự án" })).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(
      screen.getByRole("textbox", { name: "Trường vô hiệu hóa" }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Chưa khả dụng" }),
    ).toBeDisabled();
  });
  it("updates the example status and opens/closes its drawer", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/dev/design-system");
    await user.click(await screen.findByRole("button", { name: "Nút phụ" }));
    expect(screen.getByRole("status")).toHaveTextContent("Đã thử nút phụ");
    await user.click(screen.getByRole("button", { name: "Mở menu mẫu" }));
    await waitFor(() => expect(screen.getByRole("menu")).toHaveFocus());
    const option = await screen.findByRole("menuitem", { name: "Lựa chọn B" });
    // Separate physical pointer phases so the menu can commit its highlighted item.
    await user.pointer({ target: option, keys: "[MouseLeft>]" });
    await waitFor(() => expect(option).toHaveAttribute("data-highlighted"));
    await user.pointer({ target: option, keys: "[/MouseLeft]" });
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("Lựa chọn B"),
    );
    await user.click(screen.getByRole("button", { name: "Mở drawer mẫu" }));
    expect(
      await screen.findByRole("dialog", { name: "Drawer mẫu" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Đóng drawer mẫu" }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });
});
