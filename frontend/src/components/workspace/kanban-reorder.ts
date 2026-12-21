// Pure helper for optimistic Kanban column reordering while keeping every task attached to its moved column.
import { arrayMove } from "@dnd-kit/sortable";
import type { TaskBoardResponse } from "@/lib/api-types";

/**
 * Reorder board columns by moving `activeColumnId` to the slot of `overColumnId`,
 * normalizing column positions (0..N-1) and remapping every task's `column` index atomically.
 */
export function reorderBoardColumns(
  board: TaskBoardResponse,
  activeColumnId: string,
  overColumnId: string,
): { nextBoard: TaskBoardResponse; orderedColumnIds: string[] } | null {
  const oldIndex = board.columns.findIndex((c) => c.id === activeColumnId);
  const newIndex = board.columns.findIndex((c) => c.id === overColumnId);
  if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) {
    return null;
  }

  const movedColumns = arrayMove(board.columns, oldIndex, newIndex);
  const oldToNewPos = new Map<number, number>();
  const nextColumns = movedColumns.map((col, idx) => {
    oldToNewPos.set(col.position, idx);
    return { ...col, position: idx };
  });

  const nextItems = board.items.map((task) => {
    const mapped = oldToNewPos.get(task.column);
    return mapped !== undefined ? { ...task, column: mapped } : task;
  });

  const columnsWithTasks = nextColumns.map((col) => {
    const colTasks = nextItems
      .filter((t) => t.column === col.position)
      .sort((a, b) => a.position - b.position);
    return {
      ...col,
      taskCount: colTasks.length,
      tasks: colTasks,
    };
  });

  return {
    nextBoard: {
      ...board,
      columns: columnsWithTasks,
      items: nextItems,
    },
    orderedColumnIds: nextColumns.map((c) => c.id),
  };
}
