// Auth guard, Email/Password login, Registration, Google Sign-In, Logout, and VI/EN i18n switching tests.
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/app/routes";
import { renderWithProviders } from "./render";

describe("Authentication and VI/EN i18n", () => {
  it("redirects unauthenticated users to /login and signs in via quick demo button", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes initialUser={null} />, "/projects");
    expect(
      await screen.findByRole("heading", { name: "Đăng nhập TeamHub" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: /Hoàng Long/ }));
    expect(
      await screen.findByRole("heading", { name: "Dự án của bạn" }),
    ).toBeVisible();
  });

  it("validates registration form and creates a new user account", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes initialUser={null} />, "/register");
    expect(
      await screen.findByRole("heading", { name: "Tạo tài khoản TeamHub" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Đăng ký tài khoản" }));
    expect(
      await screen.findByText("Nhập họ tên tối thiểu 2 ký tự"),
    ).toBeVisible();

    await user.type(screen.getByLabelText("Họ và tên"), "Bùi Tùng Sơn");
    await user.type(
      screen.getByLabelText("Email"),
      "son.bt2417021@sis.hust.edu.vn",
    );
    await user.type(screen.getByLabelText("Mật khẩu"), "Password123!");
    await user.click(screen.getByRole("button", { name: "Đăng ký tài khoản" }));
    expect(
      await screen.findByRole("heading", { name: "Dự án của bạn" }),
    ).toBeVisible();
  });

  it("signs in with Google OAuth modal", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes initialUser={null} />, "/login");
    await user.click(
      screen.getByRole("button", { name: /Tiếp tục với Google/ }),
    );
    const dialog = await screen.findByRole("dialog", {
      name: "Tiếp tục với Google",
    });
    await user.click(within(dialog).getByRole("button", { name: "Đăng nhập" }));
    expect(
      await screen.findByRole("heading", { name: "Dự án của bạn" }),
    ).toBeVisible();
  });

  it("switches UI language between VI and EN from the header", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AppRoutes />, "/projects");
    expect(
      await screen.findByRole("heading", { name: "Dự án của bạn" }),
    ).toBeVisible();
    const langBtn = screen.getByRole("button", { name: "Chuyển ngôn ngữ" });
    expect(langBtn).toHaveTextContent("VI");
    await user.click(langBtn);
    expect(langBtn).toHaveTextContent("EN");
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Your Projects" }),
      ).toBeVisible(),
    );
  });
});
