// Unit tests for Kanban column drag-and-drop reordering helper, API fallback persistence, and header drag handles.
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AppRoutes } from "@/app/routes";
import { reorderBoardColumns } from "@/components/workspace/kanban-reorder";
import { tasksApi } from "@/lib/api";
import { renderWithProviders } from "./render";

describe("Kanban column drag-and-drop reordering", () => {
  it("reorders columns and remaps every task to stay inside its moved column", async () => {
    const board = await tasksApi.listBoard("teamhub");
    const originalIds = board.columns.map((c) => c.id);
    const col0TaskIds = board.items
      .filter((t) => t.column === 0)
      .map((t) => t.id);
    const col2TaskIds = board.items
      .filter((t) => t.column === 2)
      .map((t) => t.id);

    const result = reorderBoardColumns(board, originalIds[0], originalIds[2]);
    expect(result).not.toBeNull();
    expect(result!.orderedColumnIds).toEqual([
      originalIds[1],
      originalIds[2],
      originalIds[0],
      originalIds[3],
    ]);
    expect(result!.nextBoard.columns.map((c) => c.position)).toEqual([
      0, 1, 2, 3,
    ]);

    // Tasks originally in column 0 moved with their column to index 2
    expect(
      result!.nextBoard.items
        .filter((t) => t.column === 2)
        .map((t) => t.id),
    ).toEqual(col0TaskIds);
    // Tasks originally in column 2 shifted left to index 1
    expect(
      result!.nextBoard.items
        .filter((t) => t.column === 1)
        .map((t) => t.id),
    ).toEqual(col2TaskIds);
  });

  it("persists reordered columns through tasksApi.reorderColumns and updates board order", async () => {
    const initial = await tasksApi.listBoard("teamhub");
    const ids = initial.columns.map((c) => c.id);
    const reversed = [...ids].reverse();

    const updatedCols = await tasksApi.reorderColumns("teamhub", reversed);
    expect(updatedCols.map((c) => c.id)).toEqual(reversed);
    expect(updatedCols.map((c) => c.position)).toEqual([0, 1, 2, 3]);

    const reloaded = await tasksApi.listBoard("teamhub");
    expect(reloaded.columns.map((c) => c.id)).toEqual(reversed);
  });

  it("renders draggable column header handles on the Kanban board", async () => {
    renderWithProviders(<AppRoutes />, "/projects/teamhub/board");
    expect(
      await screen.findByRole("heading", { name: "Cần làm (To Do)" }),
    ).toBeVisible();

    for (const title of [
      "Cần làm (To Do)",
      "Đang thực hiện (In Progress)",
      "Review & QA",
      "Hoàn thành (Done)",
    ]) {
      const handle = screen.getByLabelText(`Kéo để đổi vị trí cột ${title}`);
      expect(handle).toBeVisible();
      expect(handle).toHaveAttribute("aria-roledescription", "sortable");
    }
  });
});
