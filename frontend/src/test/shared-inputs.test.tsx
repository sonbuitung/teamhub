// Shared controls: search, keyboard selection, RHF values and meeting validation.
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { describe, expect, it, vi } from "vitest";
import { SelectInput } from "@/components/ui/select-input";
import { DatePicker, TimePicker } from "@/components/ui/date-time-picker";
import { Switcher } from "@/components/ui/switcher";
import { MeetingDialog } from "@/components/workspace/meeting-dialog";
import { renderWithProviders } from "./render";

const options = [
  { label: "Nguyễn Thảo Vy", value: "vy" },
  { label: "Lê Minh Triết", value: "triet" },
];
function SelectExample() {
  const [value, setValue] = useState("vy");
  return (
    <SelectInput
      aria-label="Thành viên"
      options={options}
      value={value}
      onValueChange={setValue}
    />
  );
}
describe("Shared inputs", () => {
  it("filters Vietnamese labels and selects with the keyboard", async () => {
    const user = userEvent.setup();
    renderWithProviders(<SelectExample />);
    const input = screen.getByRole("combobox", { name: "Thành viên" });
    await user.clear(input);
    await user.type(input, "minh");
    expect(
      await screen.findByRole("option", { name: "Lê Minh Triết" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("option", { name: "Nguyễn Thảo Vy" }),
    ).not.toBeInTheDocument();
    await user.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(input).toHaveValue("Lê Minh Triết"));
    await user.clear(input);
    await user.type(input, "zzzz");
    expect(await screen.findByText("Không có kết quả")).toBeVisible();
    await user.keyboard("{Escape}");
    expect(input).toHaveValue("Lê Minh Triết");
  });

  it("submits Chakra date, native time and switch values through RHF", async () => {
    const save = vi.fn();
    function Form() {
      const { register, control, handleSubmit } = useForm({
        defaultValues: { date: "2026-10-25", time: "09:00", enabled: true },
      });
      return (
        <form onSubmit={handleSubmit(save)}>
          <Controller
            name="date"
            control={control}
            render={({ field }) => (
              <DatePicker
                aria-label="Ngày"
                name={field.name}
                ref={field.ref}
                value={field.value}
                onBlur={field.onBlur}
                onValueChange={field.onChange}
              />
            )}
          />
          <TimePicker aria-label="Giờ" {...register("time")} />
          <Controller
            name="enabled"
            control={control}
            render={({ field }) => (
              <Switcher
                label="Bật nhắc nhở"
                checked={field.value}
                onCheckedChange={field.onChange}
                ref={field.ref}
                name={field.name}
              />
            )}
          />
          <button type="submit">Lưu</button>
        </form>
      );
    }
    const user = userEvent.setup();
    renderWithProviders(<Form />);
    fireEvent.change(screen.getByLabelText("Ngày"), {
      target: { value: "2026-11-01" },
    });
    fireEvent.blur(screen.getByLabelText("Ngày"));
    fireEvent.change(screen.getByLabelText("Giờ"), {
      target: { value: "14:30" },
    });
    expect(screen.getByRole("switch", { name: "Bật nhắc nhở" })).toBeChecked();
    await user.click(screen.getByRole("switch", { name: "Bật nhắc nhở" }));
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith(
        { date: "2026-11-01", time: "14:30", enabled: false },
        expect.anything(),
      ),
    );
  });

  it("prevents a meeting from ending before its start", async () => {
    const save = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<MeetingDialog open onClose={vi.fn()} onSave={save} />);
    await user.type(screen.getByLabelText("Tiêu đề cuộc họp"), "Sprint review");
    fireEvent.change(screen.getByLabelText("Giờ kết thúc"), {
      target: { value: "08:00" },
    });
    await user.click(screen.getByRole("button", { name: "Lưu lịch họp" }));
    expect(
      await screen.findByText("Giờ kết thúc phải sau giờ bắt đầu"),
    ).toBeVisible();
    expect(save).not.toHaveBeenCalled();
  });

  it("picks dates and 24h times from the custom Obsidian Amber popovers without native time inputs", async () => {
    const save = vi.fn();
    function CustomPickerForm() {
      const { register, control, handleSubmit } = useForm({
        defaultValues: { date: "2026-10-20", time: "09:00" },
      });
      return (
        <form onSubmit={handleSubmit(save)}>
          <Controller
            name="date"
            control={control}
            render={({ field }) => (
              <DatePicker
                aria-label="Ngày chọn"
                name={field.name}
                ref={field.ref}
                value={field.value}
                onBlur={field.onBlur}
                onValueChange={field.onChange}
              />
            )}
          />
          <TimePicker aria-label="Giờ chọn" {...register("time")} />
          <button type="submit">Xác nhận</button>
        </form>
      );
    }

    const user = userEvent.setup();
    renderWithProviders(<CustomPickerForm />);

    // TimePicker uses custom text input + popover instead of browser native type="time"
    const timeInput = screen.getByLabelText("Giờ chọn");
    expect(timeInput).toHaveAttribute("type", "text");

    await user.click(screen.getByRole("button", { name: "Mở lịch chọn ngày" }));
    expect(await screen.findByLabelText("Lịch chọn ngày")).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Chọn ngày 2026-10-15" }),
    );
    expect(screen.getByLabelText("Ngày chọn")).toHaveValue("2026-10-15");

    await user.click(screen.getByRole("button", { name: "Mở bảng chọn giờ" }));
    expect(await screen.findByLabelText("Bảng chọn giờ")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Chọn 15 giờ" }));
    await user.click(screen.getByRole("button", { name: "Chọn 30 phút" }));
    await user.click(screen.getByRole("button", { name: "Xong" }));
    expect(timeInput).toHaveValue("15:30");

    await user.click(screen.getByRole("button", { name: "Xác nhận" }));
    await waitFor(() =>
      expect(save).toHaveBeenCalledWith(
        { date: "2026-10-15", time: "15:30" },
        expect.anything(),
      ),
    );
  });
});
