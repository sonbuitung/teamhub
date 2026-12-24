// Live Kanban Board & Task List with smooth @dnd-kit drag-and-drop, filters, custom columns, and realtime WebSocket sync.
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  closestCorners,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  horizontalListSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Badge,
  Box,
  Button,
  Flex,
  Heading,
  HStack,
  Input,
  Menu,
  Portal,
  Stack,
  Text,
  chakra,
} from "@chakra-ui/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useAuth } from "@/app/auth-context";
import { useI18n } from "@/app/i18n-context";
import { useWorkspace } from "@/app/workspace-context";
import { PROJECTS_QUERY_KEY, NOTIFICATIONS_QUERY_KEY } from "@/lib/query-keys";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { ShellIcon } from "@/components/layout/shell-primitives";
import { SelectInput } from "@/components/ui/select-input";
import { getColumnAccentStyles } from "@/components/workspace/column-colors";
import { ColumnDialog } from "@/components/workspace/column-dialog";
import { reorderBoardColumns } from "@/components/workspace/kanban-reorder";
import { TaskDetailDialog } from "@/components/workspace/task-detail-dialog";
import { TaskDialog, type NewTask } from "@/components/workspace/task-dialog";
import { projectsApi, tasksApi } from "@/lib/api";
import type { KanbanColumn, TaskBoardResponse, TaskItem } from "@/lib/api-types";
import { useProjectWebSocket, type RealtimePacket } from "@/lib/ws";
import "@/components/workspace/workspace.css";

const priorityBadgeStyle = {
  high: { label: "Khẩn cấp", bg: "#ef444426", color: "#f87171" },
  medium: { label: "Trung bình", bg: "shell.amberBg", color: "shell.amberText" },
  low: { label: "Thấp", bg: "#0ea5e926", color: "#38bdf8" },
} as const;

function TaskCardContent({
  task,
  onClick,
}: {
  task: TaskItem;
  onClick?: () => void;
}) {
  const pStyle = priorityBadgeStyle[task.priority] ?? priorityBadgeStyle.medium;
  const subtaskTotal = task.subtaskTotalCount ?? task.subtasks?.length ?? 0;
  const subtaskDone =
    task.subtaskCompletedCount ??
    (task.subtasks ? task.subtasks.filter((s) => s.done).length : 0);
  const subtaskPct = subtaskTotal > 0 ? Math.round((subtaskDone / subtaskTotal) * 100) : 0;
  const attachmentCount = task.attachmentCount ?? task.attachments?.length ?? 0;

  return (
    <Box
      p="3.5"
      bg="shell.card"
      borderWidth="1px"
      borderColor="shell.border"
      rounded="12px"
      _hover={{ borderColor: "shell.amberBorder" }}
      cursor="grab"
      onClick={onClick}
    >
      <Flex justify="space-between" align="center" gap="2" mb="2">
        <Badge bg={pStyle.bg} color={pStyle.color} fontSize="10px" px="2" rounded="full">
          {pStyle.label}
        </Badge>
        {task.isCompleted && (
          <Box color="#34d399" display="flex" title="Hoàn thành">
            <ShellIcon name="check_circle" size={16} />
          </Box>
        )}
      </Flex>
      <Text
        as="h3"
        fontSize="13.5px"
        fontWeight="600"
        lineHeight="19px"
        color="shell.fg"
        textDecoration={task.isCompleted ? "line-through" : "none"}
        opacity={task.isCompleted ? 0.72 : 1}
        mb="2"
      >
        {task.title}
      </Text>
      {task.labels.length > 0 && (
        <Flex gap="1" flexWrap="wrap" mb="2.5">
          {task.labels.slice(0, 3).map((lbl) => (
            <Badge
              key={lbl}
              bg="shell.panel"
              color="shell.muted"
              borderWidth="1px"
              borderColor="shell.border"
              fontSize="9.5px"
              px="1.5"
            >
              {lbl}
            </Badge>
          ))}
        </Flex>
      )}
      {subtaskTotal > 0 && (
        <Stack gap="1" mb="2.5">
          <Flex justify="space-between" align="center" fontSize="10.5px">
            <HStack
              gap="1"
              color={subtaskDone === subtaskTotal ? "#34d399" : "shell.muted"}
              fontFamily="mono"
              fontWeight="600"
            >
              <ShellIcon name="checklist" size={13} />
              <Text>
                {subtaskDone}/{subtaskTotal}
              </Text>
            </HStack>
            <Text fontSize="10px" fontFamily="mono" color="shell.subtle">
              {subtaskPct}%
            </Text>
          </Flex>
          <Box h="4px" bg="shell.panel" rounded="full" overflow="hidden">
            <Box
              h="full"
              w={`${subtaskPct}%`}
              bg={subtaskDone === subtaskTotal ? "#34d399" : "shell.amber"}
              transition="width 0.2s ease"
            />
          </Box>
        </Stack>
      )}
      <Flex
        justify="space-between"
        align="center"
        pt="2"
        borderTopWidth="1px"
        borderColor="shell.border"
        fontSize="11px"
        color="shell.muted"
      >
        <HStack gap="2" fontFamily="mono">
          <HStack gap="1">
            <ShellIcon name="schedule" size={13} />
            <Text>{task.deadline}</Text>
          </HStack>
          {task.commentCount > 0 && (
            <HStack gap="0.5" title="Bình luận">
              <ShellIcon name="chat_bubble_outline" size={13} />
              <Text>{task.commentCount}</Text>
            </HStack>
          )}
          {attachmentCount > 0 && (
            <HStack gap="0.5" title="Tệp đính kèm">
              <ShellIcon name="attach_file" size={13} />
              <Text>{attachmentCount}</Text>
            </HStack>
          )}
        </HStack>
        <Text truncate maxW="115px" fontWeight="500" color="shell.fg">
          {task.assignee.split("(")[0].trim()}
        </Text>
      </Flex>
    </Box>
  );
}

function SortableTaskCard({
  task,
  onOpen,
}: {
  task: TaskItem;
  onOpen: (task: TaskItem) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id, data: { type: "task", task } });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
    touchAction: "none",
  };

  return (
    <Box ref={setNodeRef} style={style} {...attributes} {...listeners}>
      <TaskCardContent task={task} onClick={() => onOpen(task)} />
    </Box>
  );
}

function ColumnDragPreview({
  column,
  tasks,
}: {
  column: KanbanColumn;
  tasks: TaskItem[];
}) {
  const accent = getColumnAccentStyles(column.accent_color);
  const wipLimit = column.wip_limit ?? null;
  const isOverWip = Boolean(wipLimit && tasks.length > wipLimit);
  const isAtWip = Boolean(wipLimit && tasks.length === wipLimit);
  return (
    <Flex
      direction="column"
      w="304px"
      bg="shell.panel"
      borderWidth="1px"
      borderColor={accent.hex}
      rounded="16px"
      overflow="hidden"
      boxShadow="0 24px 48px rgba(0, 0, 0, 0.6)"
      opacity={0.95}
      pointerEvents="none"
    >
      <Flex
        justify="space-between"
        align="center"
        gap="2"
        px="3.5"
        py="3"
        bg="shell.panel"
        bgImage={accent.headerBg}
        borderTopWidth="3px"
        borderTopColor={accent.hex}
        borderBottomWidth="1px"
        borderBottomColor={accent.headerBorderBottom}
      >
        <HStack gap="2" minW="0">
          <Box color="shell.amberText" display="flex">
            <ShellIcon name="drag_indicator" size={16} />
          </Box>
          <Box
            boxSize="2.5"
            rounded="full"
            bg={accent.hex}
            boxShadow={accent.dotGlow}
            flexShrink="0"
          />
          <Text fontSize="13px" fontWeight="700" color="shell.fg" truncate>
            {column.title}
          </Text>
          <Badge
            bg={isOverWip ? "#ef44442b" : isAtWip ? "shell.amberBg" : accent.badgeBg}
            color={isOverWip ? "#fca5a5" : isAtWip ? "shell.amberText" : "shell.fg"}
            borderWidth="1px"
            borderColor={
              isOverWip ? "#ef444499" : isAtWip ? "shell.amberBorder" : accent.badgeBorder
            }
            rounded="full"
            fontFamily="mono"
            fontSize="11px"
            px="2"
            title={
              wipLimit
                ? `Giới hạn WIP: tối đa ${wipLimit} công việc`
                : `${tasks.length} công việc`
            }
          >
            {wipLimit ? `${tasks.length}/${wipLimit}` : tasks.length}
          </Badge>
        </HStack>
      </Flex>
      <Stack gap="2" p="3.5">
        {tasks.slice(0, 2).map((task) => (
          <Box
            key={task.id}
            px="3"
            py="2.5"
            rounded="10px"
            bg="shell.card"
            borderWidth="1px"
            borderColor="shell.border"
          >
            <Text fontSize="12.5px" fontWeight="600" color="shell.fg" truncate>
              {task.title}
            </Text>
          </Box>
        ))}
        {tasks.length > 2 && (
          <Text fontSize="11px" color="shell.muted" textAlign="center">
            +{tasks.length - 2} công việc khác
          </Text>
        )}
      </Stack>
    </Flex>
  );
}

function KanbanColumnDropZone({
  column,
  tasks,
  canManageColumns,
  onAddTask,
  onOpenTask,
  onRenameColumn,
  onDeleteColumn,
}: {
  column: KanbanColumn;
  tasks: TaskItem[];
  canManageColumns: boolean;
  onAddTask: (colPos: number) => void;
  onOpenTask: (task: TaskItem) => void;
  onRenameColumn: (col: KanbanColumn) => void;
  onDeleteColumn: (col: KanbanColumn) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
    isOver,
  } = useSortable({
    id: column.id,
    data: { type: "column", column },
  });
  const accent = getColumnAccentStyles(column.accent_color);
  const wipLimit = column.wip_limit ?? null;
  const isOverWip = Boolean(wipLimit && tasks.length > wipLimit);
  const isAtWip = Boolean(wipLimit && tasks.length === wipLimit);

  const columnStyle = {
    transform: CSS.Translate.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
  };

  return (
    <Flex
      as="section"
      aria-label={column.title}
      data-wip-status={isOverWip ? "over" : isAtWip ? "at" : "normal"}
      ref={setNodeRef}
      style={columnStyle}
      direction="column"
      minW="296px"
      w={{ base: "296px", xl: "312px" }}
      flexShrink="0"
      bg="shell.panel"
      borderWidth="1px"
      borderStyle={isDragging ? "dashed" : "solid"}
      borderColor={
        isOverWip ? "#ef4444aa" : isDragging || isOver ? accent.hex : accent.columnBorder
      }
      rounded="16px"
      overflow="hidden"
    >
      <Flex
        justify="space-between"
        align="center"
        gap="2"
        px="3"
        py="3"
        bg="shell.panel"
        bgImage={accent.headerBg}
        borderTopWidth="3px"
        borderTopColor={accent.hex}
        borderBottomWidth="1px"
        borderBottomColor={accent.headerBorderBottom}
        data-column-accent={accent.hex}
      >
        <HStack
          flex="1"
          gap="2"
          minW="0"
          cursor={isDragging ? "grabbing" : "grab"}
          userSelect="none"
          rounded="8px"
          py="0.5"
          px="1"
          style={{ touchAction: "none" }}
          aria-label={`Kéo để đổi vị trí cột ${column.title}`}
          title="Giữ và kéo để đổi vị trí cột"
          data-column-drag-handle=""
          _hover={{ bg: "whiteAlpha.50" }}
          {...attributes}
          {...listeners}
        >
          <Box
            color="shell.muted"
            opacity={0.7}
            display="flex"
            flexShrink="0"
            aria-hidden="true"
          >
            <ShellIcon name="drag_indicator" size={16} />
          </Box>
          <Box
            boxSize="2.5"
            rounded="full"
            bg={accent.hex}
            boxShadow={accent.dotGlow}
            flexShrink="0"
          />
          <Heading as="h2" fontSize="13px" fontWeight="700" color="shell.fg" truncate>
            {column.title}
          </Heading>
          <Badge
            bg={isOverWip ? "#ef44442b" : isAtWip ? "shell.amberBg" : accent.badgeBg}
            color={isOverWip ? "#fca5a5" : isAtWip ? "shell.amberText" : "shell.fg"}
            borderWidth="1px"
            borderColor={
              isOverWip ? "#ef444499" : isAtWip ? "shell.amberBorder" : accent.badgeBorder
            }
            rounded="full"
            fontFamily="mono"
            fontSize="11px"
            px="2"
            title={
              wipLimit
                ? `Giới hạn WIP: tối đa ${wipLimit} công việc`
                : `${tasks.length} công việc`
            }
          >
            {wipLimit ? `${tasks.length}/${wipLimit}` : tasks.length}
          </Badge>
        </HStack>
        <HStack gap="1">
          <Button
            size="xs"
            variant="ghost"
            color="shell.fg"
            opacity={0.78}
            _hover={{ opacity: 1, bg: "whiteAlpha.100" }}
            aria-label={`Thêm công việc vào ${column.title}`}
            onClick={() => onAddTask(column.position)}
          >
            <ShellIcon name="add" size={16} />
          </Button>
          {canManageColumns && (
            <Menu.Root>
              <Menu.Trigger asChild>
                <Button
                  size="xs"
                  variant="ghost"
                  color="shell.fg"
                  opacity={0.78}
                  _hover={{ opacity: 1, bg: "whiteAlpha.100" }}
                  aria-label={`Tùy chọn cột ${column.title}`}
                >
                  <ShellIcon name="more_horiz" size={16} />
                </Button>
              </Menu.Trigger>
              <Portal>
                <Menu.Positioner>
                  <Menu.Content bg="shell.card" color="shell.fg" borderColor="shell.border">
                    <Menu.Item value="rename" onClick={() => onRenameColumn(column)}>
                      Chỉnh sửa cột
                    </Menu.Item>
                    <Menu.Item
                      value="delete"
                      color="shell.unread"
                      onClick={() => onDeleteColumn(column)}
                    >
                      Xóa cột
                    </Menu.Item>
                  </Menu.Content>
                </Menu.Positioner>
              </Portal>
            </Menu.Root>
          )}
        </HStack>
      </Flex>

      {isOverWip && wipLimit && (
        <HStack
          role="alert"
          px="3.5"
          py="1.5"
          gap="1.5"
          bg="#ef44441a"
          borderBottomWidth="1px"
          borderColor="#ef444440"
          color="#fca5a5"
          fontSize="11px"
          fontWeight="600"
        >
          <ShellIcon name="warning" size={14} />
          <Text>
            Vượt giới hạn WIP ({tasks.length}/{wipLimit})
          </Text>
        </HStack>
      )}

      <Box p="3.5" pt="3" flex="1" display="flex" flexDirection="column">
        <SortableContext
          items={tasks.map((t) => t.id)}
          strategy={verticalListSortingStrategy}
        >
          <Stack gap="2.5" minH="80px" flex="1">
            {tasks.map((task) => (
              <SortableTaskCard key={task.id} task={task} onOpen={onOpenTask} />
            ))}
            {tasks.length === 0 && (
              <Flex
                align="center"
                justify="center"
                py="6"
                rounded="10px"
                borderWidth="1px"
                borderStyle="dashed"
                borderColor="shell.border"
                color="shell.subtle"
                fontSize="12px"
              >
                Kéo thả thẻ vào đây
              </Flex>
            )}
          </Stack>
        </SortableContext>
      </Box>
    </Flex>
  );
}

export function KanbanPage() {
  const { projectId = "teamhub" } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { projects } = useWorkspace();
  const { user, token } = useAuth();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const listView = searchParams.get("view") === "list";

  const initialOpenCreate = Boolean(
    (location.state as { openCreateTask?: boolean } | null)?.openCreateTask,
  );
  const [query, setQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [onlyMine, setOnlyMine] = useState(false);
  const [creating, setCreating] = useState(initialOpenCreate);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [createColumn, setCreateColumn] = useState(0);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [activeDragTask, setActiveDragTask] = useState<TaskItem | null>(null);
  const [activeDragColumn, setActiveDragColumn] = useState<KanbanColumn | null>(null);
  const [collapsed, setCollapsed] = useState<Record<number, boolean>>({});
  const [columnDialogOpen, setColumnDialogOpen] = useState(false);
  const [editingColumn, setEditingColumn] = useState<KanbanColumn | null>(null);

  const project = projects.find((p) => p.id === projectId);
  const boardQueryKey = useMemo(() => ["tasks-board", projectId], [projectId]);

  const boardQuery = useQuery({
    queryKey: boardQueryKey,
    queryFn: () => tasksApi.listBoard(projectId),
  });

  const membersQuery = useQuery({
    queryKey: ["project-members", projectId],
    queryFn: () => projectsApi.listMembers(projectId),
  });

  const members = membersQuery.data ?? [];
  const currentRole =
    members.find((m) => m.userId === user?.id)?.role ??
    project?.currentUserRole ??
    "member";
  const canManageColumns = currentRole === "owner" || currentRole === "admin";

  // Sync live changes from other teammates via WebSocket
  const handleRealtimeEvent = useCallback(
    (packet: RealtimePacket) => {
      if (packet.event.startsWith("task.")) {
        void queryClient.invalidateQueries({ queryKey: boardQueryKey });
        void queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEY });
        void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
      }
    },
    [queryClient, boardQueryKey],
  );
  useProjectWebSocket(projectId, token, user?.id, handleRealtimeEvent);

  useEffect(() => {
    const state = location.state as { openCreateTask?: boolean } | null;
    if (state?.openCreateTask) {
      navigate(`${location.pathname}${location.search}`, {
        replace: true,
        state: null,
      });
    }
  }, [location.pathname, location.search, location.state, navigate]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const syncAll = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: boardQueryKey });
    void queryClient.invalidateQueries({ queryKey: PROJECTS_QUERY_KEY });
    void queryClient.invalidateQueries({ queryKey: ["project-overview", projectId] });
  }, [queryClient, boardQueryKey, projectId]);

  const createMutation = useMutation({
    mutationFn: (payload: NewTask) =>
      tasksApi.createTask(projectId, {
        title: payload.title,
        description: payload.description,
        column: payload.column,
        priority: payload.priority,
        assignee: payload.assignee,
        assigneeId: payload.assigneeId,
        deadline: payload.deadline,
        labels: payload.labels,
      }),
    onSuccess: syncAll,
  });

  const updateMutation = useMutation({
    mutationFn: ({
      taskId,
      data,
    }: {
      taskId: string;
      data: Parameters<typeof tasksApi.updateTask>[2];
    }) => tasksApi.updateTask(projectId, taskId, data),
    onSuccess: syncAll,
  });

  const moveMutation = useMutation({
    mutationFn: ({
      taskId,
      targetColumn,
      targetPosition,
    }: {
      taskId: string;
      targetColumn: number;
      targetPosition: number;
    }) => tasksApi.moveTask(projectId, taskId, { targetColumn, targetPosition }),
    onSuccess: syncAll,
  });

  const deleteMutation = useMutation({
    mutationFn: (taskId: string) => tasksApi.deleteTask(projectId, taskId),
    onSuccess: () => {
      setSelectedTaskId(null);
      syncAll();
    },
  });

  const createColMutation = useMutation({
    mutationFn: (vals: { title: string; accentColor: string; wipLimit?: number | null }) =>
      tasksApi.createColumn(projectId, vals),
    onSuccess: syncAll,
  });

  const updateColMutation = useMutation({
    mutationFn: ({
      colId,
      vals,
    }: {
      colId: string;
      vals: { title: string; accentColor: string; wipLimit?: number | null };
    }) => tasksApi.updateColumn(projectId, colId, vals),
    onSuccess: syncAll,
  });

  const deleteColMutation = useMutation({
    mutationFn: (colId: string) => tasksApi.deleteColumn(projectId, colId),
    onSuccess: syncAll,
  });

  const reorderColsMutation = useMutation({
    mutationFn: (columnIds: string[]) => tasksApi.reorderColumns(projectId, columnIds),
    onError: syncAll,
    onSuccess: syncAll,
  });

  const columns = useMemo(() => boardQuery.data?.columns ?? [], [boardQuery.data]);
  const allTasks = useMemo(() => boardQuery.data?.items ?? [], [boardQuery.data]);
  const metrics = boardQuery.data?.projectMetrics ?? {
    completed_tasks: 0,
    total_tasks: 0,
    progress: 0,
  };

  const filteredTasks = useMemo(() => {
    const kw = query.trim().toLocaleLowerCase("vi");
    return allTasks.filter((task) => {
      if (priorityFilter !== "all" && task.priority !== priorityFilter) return false;
      if (
        onlyMine &&
        user &&
        task.assigneeId !== user.id &&
        !task.assignee.toLowerCase().includes(user.full_name.toLowerCase())
      ) {
        return false;
      }
      if (
        kw &&
        !`${task.title} ${task.description} ${task.assignee} ${task.labels.join(" ")}`
          .toLocaleLowerCase("vi")
          .includes(kw)
      ) {
        return false;
      }
      return true;
    });
  }, [allTasks, query, priorityFilter, onlyMine, user]);

  const selectedTask = useMemo(
    () => allTasks.find((t) => t.id === selectedTaskId) ?? null,
    [allTasks, selectedTaskId],
  );

  // Dedicated collision detection: column drags only collide with columns to prevent card jitter.
  const collisionDetection = useCallback<CollisionDetection>((args) => {
    if (args.active.data.current?.type === "column") {
      return closestCenter({
        ...args,
        droppableContainers: args.droppableContainers.filter(
          (container) => container.data.current?.type === "column",
        ),
      });
    }
    return closestCorners(args);
  }, []);

  // Optimistic DnD update avoids frame drop while persisting column order or task position to FastAPI.
  function handleDragStart(event: DragStartEvent) {
    const dragType = event.active.data.current?.type;
    if (dragType === "column") {
      const draggedCol = columns.find((c) => c.id === String(event.active.id));
      setActiveDragColumn(draggedCol ?? null);
      setActiveDragTask(null);
      return;
    }
    const dragged = allTasks.find((t) => t.id === event.active.id);
    setActiveDragTask(dragged ?? null);
    setActiveDragColumn(null);
  }

  function handleDragEnd(event: DragEndEvent) {
    setActiveDragTask(null);
    setActiveDragColumn(null);
    const { active, over } = event;
    if (!over) return;

    if (active.data.current?.type === "column") {
      const activeColId = String(active.id);
      const overColId =
        over.data.current?.type === "column"
          ? String(over.id)
          : (() => {
              const overTask = allTasks.find((t) => t.id === String(over.id));
              return overTask
                ? (columns.find((c) => c.position === overTask.column)?.id ?? null)
                : null;
            })();
      if (!overColId || activeColId === overColId) return;

      const currentBoard = queryClient.getQueryData<TaskBoardResponse>(boardQueryKey);
      if (!currentBoard) return;
      const reordered = reorderBoardColumns(currentBoard, activeColId, overColId);
      if (!reordered) return;

      queryClient.setQueryData<TaskBoardResponse>(boardQueryKey, reordered.nextBoard);
      reorderColsMutation.mutate(reordered.orderedColumnIds);
      return;
    }

    const dragged = allTasks.find((t) => t.id === String(active.id));
    if (!dragged) return;

    let targetColumn = dragged.column;
    let targetPosition = 0;

    if (over.data.current?.type === "column") {
      const overCol = over.data.current.column as KanbanColumn | undefined;
      if (!overCol) return;
      targetColumn = overCol.position;
      targetPosition = allTasks.filter(
        (t) => t.column === targetColumn && t.id !== dragged.id,
      ).length;
    } else {
      const overTask = allTasks.find((t) => t.id === String(over.id));
      if (!overTask) return;
      targetColumn = overTask.column;
      targetPosition = overTask.position;
    }

    if (dragged.column === targetColumn && dragged.position === targetPosition) {
      return;
    }

    queryClient.setQueryData<TaskBoardResponse>(boardQueryKey, (current) => {
      if (!current) return current;
      const doneIdx =
        current.columns.find((c) => c.key === "done")?.position ?? 3;
      const nextItems = current.items.map((item) =>
        item.id === dragged.id
          ? {
              ...item,
              column: targetColumn,
              position: targetPosition,
              isCompleted: targetColumn === doneIdx,
            }
          : item,
      );
      return { ...current, items: nextItems };
    });

    moveMutation.mutate({
      taskId: dragged.id,
      targetColumn,
      targetPosition,
    });
  }

  function setViewMode(mode: "board" | "list") {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (mode === "list") next.set("view", "list");
      else next.delete("view");
      return next;
    });
  }

  const hasFilters = Boolean(query.trim() || priorityFilter !== "all" || onlyMine);

  return (
    <Box
      px={{ base: "4", md: "8" }}
      py="6"
      color="shell.fg"
      fontFamily="'Inter Variable', sans-serif"
      minH="100dvh"
    >
      <Stack maxW="1440px" mx="auto" gap="5">
        <Flex
          direction={{ base: "column", lg: "row" }}
          justify="space-between"
          align={{ base: "stretch", lg: "end" }}
          gap="4"
        >
          <Stack gap="1.5" minW="0">
            <Breadcrumb />
            <HStack gap="2.5" flexWrap="wrap">
              <Heading
                as="h1"
                fontSize={{ base: "20px", md: "24px" }}
                fontWeight="700"
                fontFamily="'Plus Jakarta Sans Variable', sans-serif"
              >
                {project?.name ?? "Bảng công việc"}
              </Heading>
              <Badge
                bg="shell.amberBg"
                color="shell.amberText"
                fontFamily="mono"
                fontSize="11px"
                px="2.5"
                py="0.5"
                rounded="full"
              >
                {metrics.completed_tasks}/{metrics.total_tasks} ({metrics.progress}%)
              </Badge>
            </HStack>
            <Box w={{ base: "full", md: "320px" }} h="6px" bg="shell.card" rounded="full" overflow="hidden">
              <Box
                h="full"
                w={`${metrics.progress}%`}
                bg="shell.amber"
                transition="width 0.25s ease"
              />
            </Box>
          </Stack>

          <HStack gap="2" flexWrap="wrap">
            <HStack
              bg="shell.panel"
              p="1"
              rounded="10px"
              borderWidth="1px"
              borderColor="shell.border"
              gap="1"
            >
              <Button
                size="sm"
                variant="ghost"
                aria-pressed={!listView}
                bg={!listView ? "shell.amber" : "transparent"}
                color={!listView ? "shell.canvas" : "shell.muted"}
                fontWeight="600"
                rounded="8px"
                gap="1.5"
                onClick={() => setViewMode("board")}
              >
                <ShellIcon name="view_kanban" size={16} />
                {t("board.viewBoard")}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                aria-pressed={listView}
                bg={listView ? "shell.amber" : "transparent"}
                color={listView ? "shell.canvas" : "shell.muted"}
                fontWeight="600"
                rounded="8px"
                gap="1.5"
                onClick={() => setViewMode("list")}
              >
                <ShellIcon name="format_list_bulleted" size={16} />
                {t("board.viewList")}
              </Button>
            </HStack>

            {canManageColumns && (
              <Button
                size="sm"
                variant="outline"
                bg="shell.card"
                borderColor="shell.border"
                color="shell.fg"
                rounded="10px"
                gap="1"
                onClick={() => {
                  setEditingColumn(null);
                  setColumnDialogOpen(true);
                }}
              >
                <ShellIcon name="view_column" size={16} />
                {t("board.addColumn")}
              </Button>
            )}

            <Button
              size="sm"
              bg="shell.amber"
              color="shell.canvas"
              _hover={{ bg: "shell.amberHover" }}
              fontWeight="700"
              rounded="10px"
              gap="1"
              onClick={() => {
                setEditingTask(null);
                setCreateColumn(0);
                setCreating(true);
              }}
            >
              <ShellIcon name="add" size={16} />
              {t("board.addTask")}
            </Button>
          </HStack>
        </Flex>

        <Flex
          bg="shell.panel"
          borderWidth="1px"
          borderColor="shell.border"
          rounded="12px"
          p="3"
          gap="3"
          direction={{ base: "column", md: "row" }}
          align={{ base: "stretch", md: "center" }}
        >
          <Box position="relative" flex="1">
            <Box
              position="absolute"
              left="3"
              top="50%"
              transform="translateY(-50%)"
              color="shell.muted"
              pointerEvents="none"
              display="flex"
            >
              <ShellIcon name="search" size={16} />
            </Box>
            <Input
              aria-label="Tìm kiếm công việc"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("board.filterSearch")}
              ps="9"
              h="36px"
              fontSize="13px"
              bg="shell.card"
              borderColor="shell.border"
              color="shell.fg"
              rounded="10px"
            />
          </Box>
          <HStack gap="2" flexWrap="wrap">
            <Box w="160px">
              <SelectInput
                aria-label="Lọc ưu tiên"
                value={priorityFilter}
                onValueChange={setPriorityFilter}
                options={[
                  { value: "all", label: "Mọi ưu tiên" },
                  { value: "high", label: "Ưu tiên cao" },
                  { value: "medium", label: "Trung bình" },
                  { value: "low", label: "Thấp" },
                ]}
                h="36px"
                fontSize="12px"
              />
            </Box>
            <Button
              size="sm"
              variant="outline"
              aria-pressed={onlyMine}
              bg={onlyMine ? "shell.amberBg" : "shell.card"}
              borderColor={onlyMine ? "shell.amberBorder" : "shell.border"}
              color={onlyMine ? "shell.amberText" : "shell.muted"}
              rounded="10px"
              h="36px"
              onClick={() => setOnlyMine((v) => !v)}
            >
              {t("board.onlyMine")}
            </Button>
            {hasFilters && (
              <Button
                size="sm"
                variant="ghost"
                color="shell.amberText"
                h="36px"
                onClick={() => {
                  setQuery("");
                  setPriorityFilter("all");
                  setOnlyMine(false);
                }}
              >
                {t("board.resetFilters")}
              </Button>
            )}
          </HStack>
        </Flex>

        {listView ? (
          <Stack gap="4">
            {filteredTasks.length === 0 && hasFilters ? (
              <Stack
                role="status"
                align="center"
                py="12"
                bg="shell.panel"
                rounded="16px"
                borderWidth="1px"
                borderColor="shell.border"
                gap="3"
              >
                <Text color="shell.muted">{t("board.empty")}</Text>
                <Button
                  size="sm"
                  variant="outline"
                  borderColor="shell.border"
                  color="shell.amberText"
                  onClick={() => {
                    setQuery("");
                    setPriorityFilter("all");
                    setOnlyMine(false);
                  }}
                >
                  {t("board.resetFilters")}
                </Button>
              </Stack>
            ) : (
              columns.map((col) => {
                const colTasks = filteredTasks.filter((item) => item.column === col.position);
                const isCollapsed = Boolean(collapsed[col.position]);
                const accent = getColumnAccentStyles(col.accent_color);
                return (
                  <Box
                    key={col.id}
                    bg="shell.panel"
                    borderWidth="1px"
                    borderColor={accent.columnBorder}
                    rounded="16px"
                    overflow="hidden"
                  >
                    <Flex
                      px="4"
                      py="3"
                      bg="shell.card"
                      bgImage={accent.listHeaderBg}
                      borderLeftWidth="3px"
                      borderLeftColor={accent.hex}
                      borderBottomWidth={isCollapsed ? "0" : "1px"}
                      borderBottomColor={accent.headerBorderBottom}
                      align="center"
                      justify="space-between"
                      data-column-accent={accent.hex}
                    >
                      <chakra.button
                        type="button"
                        display="flex"
                        alignItems="center"
                        gap="2.5"
                        aria-expanded={!isCollapsed}
                        onClick={() =>
                          setCollapsed((prev) => ({
                            ...prev,
                            [col.position]: !prev[col.position],
                          }))
                        }
                      >
                        <ShellIcon
                          name={isCollapsed ? "chevron_right" : "expand_more"}
                          size={18}
                        />
                        <Box
                          boxSize="2.5"
                          rounded="full"
                          bg={accent.hex}
                          boxShadow={accent.dotGlow}
                        />
                        <Text fontSize="13px" fontWeight="700">
                          {col.title}
                        </Text>
                        <Badge
                          bg={accent.badgeBg}
                          color="shell.fg"
                          borderWidth="1px"
                          borderColor={accent.badgeBorder}
                          rounded="full"
                          px="2"
                        >
                          {colTasks.length}
                        </Badge>
                      </chakra.button>
                      <Button
                        size="xs"
                        variant="ghost"
                        color="shell.amberText"
                        aria-label={`Thêm công việc vào mục ${col.title}`}
                        onClick={() => {
                          setEditingTask(null);
                          setCreateColumn(col.position);
                          setCreating(true);
                        }}
                      >
                        <ShellIcon name="add" size={16} />
                        Thêm
                      </Button>
                    </Flex>
                    {!isCollapsed && (
                      <Stack gap="2" p="3">
                        {colTasks.length === 0 ? (
                          <Text fontSize="12px" color="shell.subtle" px="2" py="2">
                            Chưa có công việc nào trong nhóm này.
                          </Text>
                        ) : (
                          colTasks.map((task) => {
                            const pStyle =
                              priorityBadgeStyle[task.priority] ??
                              priorityBadgeStyle.medium;
                            return (
                              <Flex
                                key={task.id}
                                align="center"
                                gap="3"
                                px="3.5"
                                py="3"
                                bg="shell.card"
                                borderWidth="1px"
                                borderColor="shell.border"
                                rounded="12px"
                                _hover={{ borderColor: "shell.amberBorder" }}
                                flexWrap={{ base: "wrap", md: "nowrap" }}
                              >
                                <chakra.input
                                  type="checkbox"
                                  aria-label={`Hoàn thành ${task.title}`}
                                  checked={task.isCompleted}
                                  onChange={() =>
                                    updateMutation.mutate({
                                      taskId: task.id,
                                      data: { isCompleted: !task.isCompleted },
                                    })
                                  }
                                  w="16px"
                                  h="16px"
                                  cursor="pointer"
                                />
                                <chakra.button
                                  type="button"
                                  flex="1"
                                  minW="0"
                                  textAlign="left"
                                  onClick={() => setSelectedTaskId(task.id)}
                                >
                                  <Text
                                    fontSize="13.5px"
                                    fontWeight="600"
                                    truncate
                                    textDecoration={
                                      task.isCompleted ? "line-through" : "none"
                                    }
                                    opacity={task.isCompleted ? 0.65 : 1}
                                  >
                                    {task.title}
                                  </Text>
                                </chakra.button>
                                <Badge bg={pStyle.bg} color={pStyle.color} fontSize="10px">
                                  {pStyle.label}
                                </Badge>
                                <Text fontSize="12px" color="shell.muted" minW="120px" truncate>
                                  {task.assignee}
                                </Text>
                                <Text fontSize="11px" fontFamily="mono" color="shell.amberText">
                                  {task.deadline}
                                </Text>
                              </Flex>
                            );
                          })
                        )}
                      </Stack>
                    )}
                  </Box>
                );
              })
            )}
          </Stack>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={collisionDetection}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={columns.map((c) => c.id)}
              strategy={horizontalListSortingStrategy}
            >
              <Flex gap="4" overflowX="auto" pb="4" align="start">
                {columns.map((col) => (
                  <KanbanColumnDropZone
                    key={col.id}
                    column={col}
                    tasks={filteredTasks.filter((item) => item.column === col.position)}
                    canManageColumns={canManageColumns}
                    onAddTask={(pos) => {
                      setEditingTask(null);
                      setCreateColumn(pos);
                      setCreating(true);
                    }}
                    onOpenTask={(item) => setSelectedTaskId(item.id)}
                    onRenameColumn={(target) => {
                      setEditingColumn(target);
                      setColumnDialogOpen(true);
                    }}
                    onDeleteColumn={(target) => deleteColMutation.mutate(target.id)}
                  />
                ))}
              </Flex>
            </SortableContext>
            <DragOverlay>
              {activeDragColumn ? (
                <ColumnDragPreview
                  column={activeDragColumn}
                  tasks={filteredTasks.filter(
                    (item) => item.column === activeDragColumn.position,
                  )}
                />
              ) : activeDragTask ? (
                <TaskCardContent task={activeDragTask} />
              ) : null}
            </DragOverlay>
          </DndContext>
        )}
      </Stack>

      <TaskDialog
        open={creating}
        initialColumn={createColumn}
        initialTask={editingTask}
        columns={columns}
        members={members}
        onClose={() => {
          setCreating(false);
          setEditingTask(null);
        }}
        onCreate={async (payload) => {
          if (editingTask) {
            await updateMutation.mutateAsync({
              taskId: editingTask.id,
              data: {
                title: payload.title,
                description: payload.description,
                column: payload.column,
                priority: payload.priority,
                assignee: payload.assignee,
                assigneeId: payload.assigneeId,
                deadline: payload.deadline,
                labels: payload.labels,
              },
            });
          } else {
            await createMutation.mutateAsync(payload);
          }
        }}
      />

      <TaskDetailDialog
        projectId={projectId}
        task={selectedTask}
        columns={columns}
        onClose={() => setSelectedTaskId(null)}
        onEdit={(item) => {
          setSelectedTaskId(null);
          setEditingTask(item);
          setCreating(true);
        }}
        onDelete={(id) => deleteMutation.mutate(id)}
        onToggleComplete={(item) =>
          updateMutation.mutate({
            taskId: item.id,
            data: { isCompleted: !item.isCompleted },
          })
        }
      />

      <ColumnDialog
        open={columnDialogOpen}
        column={editingColumn}
        onClose={() => {
          setColumnDialogOpen(false);
          setEditingColumn(null);
        }}
        onSave={async (vals) => {
          if (editingColumn) {
            await updateColMutation.mutateAsync({ colId: editingColumn.id, vals });
          } else {
            await createColMutation.mutateAsync(vals);
          }
        }}
      />
    </Box>
  );
}
