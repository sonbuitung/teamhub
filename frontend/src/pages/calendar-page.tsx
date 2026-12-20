// Unified Project Calendar with 24h (00:00-24:00) timeline, overlap detection, RSVP, .ics export, and @dnd-kit deadline rescheduling.
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import {
  Badge,
  Box,
  Button,
  Flex,
  Grid,
  Heading,
  HStack,
  Stack,
  Text,
  chakra,
} from "@chakra-ui/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "@/app/auth-context";
import { useI18n } from "@/app/i18n-context";
import { useWorkspace } from "@/app/workspace-context";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { ShellIcon } from "@/components/layout/shell-primitives";
import { Switcher } from "@/components/ui/switcher";
import { MeetingDetailDialog } from "@/components/workspace/meeting-detail-dialog";
import {
  MeetingDialog,
  type MeetingFormValues,
} from "@/components/workspace/meeting-dialog";
import { calendarApi } from "@/lib/api";
import type {
  CalendarMeetingEvent,
  CalendarTaskEvent,
  RsvpStatus,
} from "@/lib/api-types";
import { NOTIFICATIONS_QUERY_KEY } from "@/lib/query-keys";
import { useProjectWebSocket, type RealtimePacket } from "@/lib/ws";
import "@/components/workspace/workspace.css";

type CalendarViewMode = "day" | "week" | "month";

const WEEKDAY_LABELS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const HOURS = Array.from({ length: 24 }, (_, idx) => idx);
const HOUR_HEIGHT = 44; // px per hour => 24h = 1056px

const COLUMN_STATUS_LABELS: Record<number, string> = {
  0: "Cần làm",
  1: "Đang làm",
  2: "Review & QA",
  3: "Hoàn thành",
};

function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDays(iso: string, delta: number): string {
  const d = parseIsoDate(iso);
  d.setDate(d.getDate() + delta);
  return toIsoDate(d);
}

function getMondayOfWeek(iso: string): string {
  const d = parseIsoDate(iso);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return toIsoDate(d);
}

function getMonthGridDates(iso: string): string[] {
  const d = parseIsoDate(iso);
  const firstOfMonth = new Date(d.getFullYear(), d.getMonth(), 1);
  const startIso = getMondayOfWeek(toIsoDate(firstOfMonth));
  return Array.from({ length: 35 }, (_, idx) => addDays(startIso, idx));
}

function formatMonthTitle(iso: string, lang: "vi" | "en"): string {
  const d = parseIsoDate(iso);
  if (lang === "en") {
    return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  }
  return `Tháng ${d.getMonth() + 1}, ${d.getFullYear()}`;
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  const clampedH = Number.isFinite(h) ? Math.min(Math.max(h, 0), 24) : 9;
  const clampedM = Number.isFinite(m) ? Math.min(Math.max(m, 0), 59) : 0;
  return clampedH * 60 + clampedM;
}

interface PositionedMeeting {
  meeting: CalendarMeetingEvent;
  startMin: number;
  endMin: number;
  lane: number;
  totalLanes: number;
}

// Compute side-by-side lanes for overlapping meetings within a single day (00:00 - 24:00).
function layoutTimelineMeetings(dayMeetings: CalendarMeetingEvent[]): PositionedMeeting[] {
  const sorted = dayMeetings
    .map((meeting) => {
      const startMin = toMinutes(meeting.startTime);
      const rawEnd = toMinutes(meeting.endTime);
      const endMin = Math.max(rawEnd, startMin + 30);
      return { meeting, startMin, endMin };
    })
    .sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);

  const clusters: {
    items: { meeting: CalendarMeetingEvent; startMin: number; endMin: number; lane: number }[];
    laneEnds: number[];
  }[] = [];

  for (const item of sorted) {
    const activeCluster = clusters[clusters.length - 1];
    const clusterMaxEnd = activeCluster
      ? Math.max(...activeCluster.items.map((x) => x.endMin))
      : -1;

    if (!activeCluster || item.startMin >= clusterMaxEnd) {
      clusters.push({
        items: [{ ...item, lane: 0 }],
        laneEnds: [item.endMin],
      });
      continue;
    }

    let assignedLane = activeCluster.laneEnds.findIndex((end) => end <= item.startMin);
    if (assignedLane === -1) {
      assignedLane = activeCluster.laneEnds.length;
      activeCluster.laneEnds.push(item.endMin);
    } else {
      activeCluster.laneEnds[assignedLane] = item.endMin;
    }
    activeCluster.items.push({ ...item, lane: assignedLane });
  }

  const positioned: PositionedMeeting[] = [];
  for (const cluster of clusters) {
    const totalLanes = cluster.laneEnds.length;
    for (const item of cluster.items) {
      positioned.push({ ...item, totalLanes });
    }
  }
  return positioned;
}

function DraggableTaskPill({
  task,
  onClick,
}: {
  task: CalendarTaskEvent;
  onClick: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: `task-${task.id}`,
      data: { task },
    });

  const style = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.35 : 1,
    touchAction: "none",
  };

  const statusText = task.isCompleted
    ? "Hoàn thành"
    : (COLUMN_STATUS_LABELS[task.column] ?? "Cần làm");

  return (
    <chakra.button
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      type="button"
      w="full"
      textAlign="left"
      px="2"
      py="1.5"
      rounded="8px"
      bg={task.isCompleted ? "#10b9811a" : "#f59e0b1a"}
      borderWidth="1px"
      borderColor={task.isCompleted ? "#10b9814d" : "shell.amberBorder"}
      color="shell.fg"
      fontSize="11px"
      cursor="grab"
      onClick={onClick}
    >
      <HStack gap="1.5" align="center">
        <Box
          boxSize="2"
          rounded="full"
          bg={
            task.isCompleted
              ? "#34d399"
              : task.priority === "high"
                ? "#f87171"
                : "#f59e0b"
          }
          flexShrink="0"
        />
        <Text fontWeight="600" truncate flex="1">
          {task.title}
        </Text>
      </HStack>
      <Text fontSize="9.5px" color="shell.amberText" fontFamily="mono" mt="0.5" truncate>
        Hạn: {task.date} · {statusText}
      </Text>
    </chakra.button>
  );
}

// Month view cell
function CalendarDayCell({
  isoDate,
  isCurrentMonth,
  isSelected,
  meetings,
  tasks,
  onOpenMeeting,
  onOpenTask,
  onAddOnDate,
}: {
  isoDate: string;
  isCurrentMonth: boolean;
  isSelected: boolean;
  meetings: CalendarMeetingEvent[];
  tasks: CalendarTaskEvent[];
  onOpenMeeting: (m: CalendarMeetingEvent) => void;
  onOpenTask: (t: CalendarTaskEvent) => void;
  onAddOnDate: (iso: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `day-${isoDate}`,
    data: { date: isoDate },
  });

  const dayNum = Number(isoDate.slice(8, 10));

  return (
    <Flex
      ref={setNodeRef}
      direction="column"
      minH="136px"
      p="2.5"
      rounded="12px"
      bg={isOver ? "#f59e0b18" : "shell.panel"}
      borderWidth="1px"
      borderColor={
        isOver ? "shell.amber" : isSelected ? "shell.amberBorder" : "shell.border"
      }
      opacity={isCurrentMonth ? 1 : 0.48}
      gap="1.5"
      transition="border-color 0.15s ease"
    >
      <Flex justify="space-between" align="center">
        <Text
          fontSize="12px"
          fontFamily="mono"
          fontWeight={isSelected ? "800" : "600"}
          color={isSelected ? "shell.amber" : "shell.muted"}
        >
          {String(dayNum).padStart(2, "0")}/{isoDate.slice(5, 7)}
        </Text>
        <Button
          size="2xs"
          variant="ghost"
          color="shell.subtle"
          aria-label={`Đặt lịch họp ngày ${isoDate}`}
          onClick={() => onAddOnDate(isoDate)}
        >
          <ShellIcon name="add" size={14} />
        </Button>
      </Flex>

      <Stack gap="1.5" flex="1">
        {meetings.map((mt) => (
          <chakra.button
            key={mt.id}
            type="button"
            w="full"
            textAlign="left"
            px="2.5"
            py="1.5"
            rounded="8px"
            bg="#0ea5e91f"
            borderWidth="1px"
            borderColor="#38bdf84d"
            _hover={{ borderColor: "#38bdf8" }}
            onClick={() => onOpenMeeting(mt)}
          >
            <Text fontSize="10px" fontFamily="mono" color="#38bdf8" fontWeight="700">
              {mt.startTime} - {mt.endTime}
            </Text>
            <Text fontSize="11.5px" fontWeight="600" color="shell.fg" truncate>
              {mt.title}
            </Text>
          </chakra.button>
        ))}

        {tasks.map((task) => (
          <DraggableTaskPill
            key={task.id}
            task={task}
            onClick={() => onOpenTask(task)}
          />
        ))}
      </Stack>
    </Flex>
  );
}

// Single day column in the 24-hour (00:00 - 24:00) vertical timeline
function TimelineDayColumn({
  isoDate,
  meetings,
  onOpenMeeting,
  onClickHourSlot,
}: {
  isoDate: string;
  meetings: CalendarMeetingEvent[];
  onOpenMeeting: (m: CalendarMeetingEvent) => void;
  onClickHourSlot: (isoDate: string, hour: number) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `day-${isoDate}`,
    data: { date: isoDate },
  });

  const positioned = useMemo(() => layoutTimelineMeetings(meetings), [meetings]);

  return (
    <Box
      ref={setNodeRef}
      position="relative"
      h={`${HOURS.length * HOUR_HEIGHT}px`}
      borderLeftWidth="1px"
      borderColor="shell.border"
      bg={isOver ? "#f59e0b14" : "transparent"}
      transition="background 0.15s ease"
    >
      {/* 24 hourly clickable grid slots from 00:00 to 24:00 */}
      {HOURS.map((hour) => (
        <chakra.button
          key={hour}
          type="button"
          aria-label={`Đặt lịch lúc ${String(hour).padStart(2, "0")}:00 ngày ${isoDate}`}
          position="absolute"
          top={`${hour * HOUR_HEIGHT}px`}
          left="0"
          right="0"
          h={`${HOUR_HEIGHT}px`}
          borderBottomWidth="1px"
          borderColor="#262d3d88"
          _hover={{ bg: "#f59e0b0d" }}
          onClick={() => onClickHourSlot(isoDate, hour)}
        />
      ))}

      {/* Positioned meeting blocks with side-by-side overlap support */}
      {positioned.map(({ meeting, startMin, endMin, lane, totalLanes }) => {
        const topPx = (startMin / 60) * HOUR_HEIGHT;
        const heightPx = Math.max(((endMin - startMin) / 60) * HOUR_HEIGHT, 28);
        const widthPct = 100 / totalLanes;
        const leftPct = lane * widthPct;
        const hasOverlap = totalLanes > 1;

        return (
          <chakra.button
            key={meeting.id}
            type="button"
            position="absolute"
            top={`${topPx + 1}px`}
            height={`${heightPx - 2}px`}
            left={`calc(${leftPct}% + 2px)`}
            width={`calc(${widthPct}% - 4px)`}
            zIndex="2"
            textAlign="left"
            px="2"
            py="1"
            rounded="8px"
            bg={hasOverlap ? "#f59e0b24" : "#0ea5e926"}
            borderWidth="1px"
            borderColor={hasOverlap ? "#f59e0b" : "#38bdf880"}
            _hover={{ borderColor: "shell.amber", zIndex: 4 }}
            overflow="hidden"
            onClick={(e) => {
              e.stopPropagation();
              onOpenMeeting(meeting);
            }}
          >
            <Flex justify="space-between" align="center" gap="1">
              <Text
                fontSize="10px"
                fontFamily="mono"
                fontWeight="700"
                color={hasOverlap ? "shell.amberText" : "#38bdf8"}
                truncate
              >
                {meeting.startTime} - {meeting.endTime}
              </Text>
              {hasOverlap && (
                <Badge
                  bg="#f59e0b33"
                  color="shell.amberText"
                  fontSize="9px"
                  px="1"
                  flexShrink="0"
                >
                  Trùng
                </Badge>
              )}
            </Flex>
            <Text fontSize="11.5px" fontWeight="600" color="shell.fg" truncate>
              {meeting.title}
            </Text>
          </chakra.button>
        );
      })}
    </Box>
  );
}

export function CalendarPage() {
  const { projectId = "teamhub" } = useParams();
  const { projects } = useWorkspace();
  const { user, token } = useAuth();
  const { lang, t } = useI18n();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const timelineScrollRef = useRef<HTMLDivElement>(null);

  const [view, setView] = useState<CalendarViewMode>("week");
  const [anchorDate, setAnchorDate] = useState("2024-05-20");
  const [onlyMyTasks, setOnlyMyTasks] = useState(false);
  const [showMeetings, setShowMeetings] = useState(true);
  const [showTasks, setShowTasks] = useState(true);
  const [creating, setCreating] = useState(false);
  const [createDate, setCreateDate] = useState("2024-05-20");
  const [createTimeRange, setCreateTimeRange] = useState<{
    time: string;
    endTime: string;
  } | null>(null);
  const [editingMeeting, setEditingMeeting] = useState<CalendarMeetingEvent | null>(null);
  const [selectedMeetingId, setSelectedMeetingId] = useState<string | null>(null);
  const [draggingTask, setDraggingTask] = useState<CalendarTaskEvent | null>(null);
  const [toastMsg, setToastMsg] = useState("");

  const project = projects.find((p) => p.id === projectId);
  const calendarKey = useMemo(
    () => ["calendar-unified", projectId, view, onlyMyTasks],
    [projectId, view, onlyMyTasks],
  );

  const calendarQuery = useQuery({
    queryKey: calendarKey,
    queryFn: () =>
      calendarApi.getUnifiedCalendar(projectId, { view, onlyMyTasks }),
  });

  // Scroll 24h timeline to 07:00 on mount / view switch so daytime hours are centered
  useEffect(() => {
    if (view !== "month" && timelineScrollRef.current) {
      timelineScrollRef.current.scrollTop = 7 * HOUR_HEIGHT;
    }
  }, [view]);

  useEffect(() => {
    const open = () => {
      setEditingMeeting(null);
      setCreateTimeRange(null);
      setCreateDate(anchorDate);
      setCreating(true);
    };
    window.addEventListener("teamhub:create-meeting", open);
    return () => window.removeEventListener("teamhub:create-meeting", open);
  }, [anchorDate]);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(""), 3500);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  const invalidateCalendar = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ["calendar-unified", projectId] });
    void queryClient.invalidateQueries({ queryKey: ["tasks-board", projectId] });
    void queryClient.invalidateQueries({ queryKey: ["project-overview", projectId] });
    void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
  }, [queryClient, projectId]);

  const handleWsEvent = useCallback(
    (packet: RealtimePacket) => {
      if (
        packet.event.startsWith("meeting.") ||
        packet.event === "task.deadline_changed" ||
        packet.event.startsWith("task.")
      ) {
        invalidateCalendar();
      }
    },
    [invalidateCalendar],
  );
  useProjectWebSocket(projectId, token, user?.id, handleWsEvent);

  const createMeetingMutation = useMutation({
    mutationFn: (vals: MeetingFormValues) => calendarApi.createMeeting(projectId, vals),
    onSuccess: (created) => {
      setCreating(false);
      setCreateTimeRange(null);
      setAnchorDate(created.date);
      setToastMsg(`Đã đặt lịch "${created.title}" và phát thông báo Pub/Sub.`);
      invalidateCalendar();
    },
  });

  const updateMeetingMutation = useMutation({
    mutationFn: ({ id, vals }: { id: string; vals: MeetingFormValues }) =>
      calendarApi.updateMeeting(projectId, id, vals),
    onSuccess: (updated) => {
      setCreating(false);
      setEditingMeeting(null);
      setToastMsg(`Đã cập nhật lịch họp "${updated.title}".`);
      invalidateCalendar();
    },
  });

  const cancelMeetingMutation = useMutation({
    mutationFn: (meetingId: string) => calendarApi.cancelMeeting(projectId, meetingId),
    onSuccess: () => {
      setSelectedMeetingId(null);
      setToastMsg("Đã hủy cuộc họp và thông báo tới toàn bộ thành viên.");
      invalidateCalendar();
    },
  });

  const rsvpMutation = useMutation({
    mutationFn: ({ meetingId, status }: { meetingId: string; status: RsvpStatus }) =>
      calendarApi.rsvpMeeting(projectId, meetingId, status),
    onSuccess: invalidateCalendar,
  });

  const rescheduleTaskMutation = useMutation({
    mutationFn: ({ taskId, deadline }: { taskId: string; deadline: string }) =>
      calendarApi.rescheduleTaskDeadline(projectId, taskId, deadline),
    onSuccess: (res) => {
      setToastMsg(`Đã dời hạn công việc sang ngày ${res.deadline}.`);
      invalidateCalendar();
    },
  });

  const events = useMemo(() => calendarQuery.data?.events ?? [], [calendarQuery.data]);
  const meetings = useMemo(
    () =>
      showMeetings
        ? events.filter((e): e is CalendarMeetingEvent => e.eventType === "meeting")
        : [],
    [events, showMeetings],
  );
  const taskEvents = useMemo(
    () =>
      showTasks
        ? events.filter((e): e is CalendarTaskEvent => e.eventType === "task_deadline")
        : [],
    [events, showTasks],
  );

  const selectedMeeting = useMemo(
    () => meetings.find((m) => m.id === selectedMeetingId) ?? null,
    [meetings, selectedMeetingId],
  );

  const visibleDates = useMemo(() => {
    if (view === "day") return [anchorDate];
    if (view === "month") return getMonthGridDates(anchorDate);
    const monday = getMondayOfWeek(anchorDate);
    return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  }, [view, anchorDate]);

  const anchorMonth = parseIsoDate(anchorDate).getMonth();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  function stepCalendar(direction: -1 | 1) {
    if (view === "day") setAnchorDate((d) => addDays(d, direction));
    else if (view === "week") setAnchorDate((d) => addDays(d, direction * 7));
    else {
      const current = parseIsoDate(anchorDate);
      current.setMonth(current.getMonth() + direction);
      setAnchorDate(toIsoDate(current));
    }
  }

  function handleDragStart(event: DragStartEvent) {
    const task = event.active.data.current?.task as CalendarTaskEvent | undefined;
    setDraggingTask(task ?? null);
  }

  function handleDragEnd(event: DragEndEvent) {
    setDraggingTask(null);
    const { active, over } = event;
    if (!over) return;
    const task = active.data.current?.task as CalendarTaskEvent | undefined;
    const targetDate = over.data.current?.date as string | undefined;
    if (!task || !targetDate || task.date === targetDate) return;
    rescheduleTaskMutation.mutate({ taskId: task.id, deadline: targetDate });
  }

  function openSlotCreate(isoDate: string, hour: number) {
    const startH = String(hour).padStart(2, "0");
    const endH = hour >= 23 ? "23:59" : `${String(hour + 1).padStart(2, "0")}:00`;
    setEditingMeeting(null);
    setCreateDate(isoDate);
    setCreateTimeRange({ time: `${startH}:00`, endTime: endH });
    setCreating(true);
  }

  const timelineColsTemplate =
    view === "day"
      ? "64px minmax(0, 1fr)"
      : "64px repeat(7, minmax(120px, 1fr))";

  return (
    <Box
      px={{ base: "4", md: "8" }}
      py="6"
      color="shell.fg"
      fontFamily="'Inter Variable', sans-serif"
      minH="calc(100vh - 64px)"
    >
      <Stack maxW="1440px" mx="auto" gap="5">
        <Flex
          direction={{ base: "column", lg: "row" }}
          justify="space-between"
          align={{ base: "stretch", lg: "end" }}
          gap="4"
        >
          <Stack gap="1.5">
            <Breadcrumb />
            <HStack gap="3" flexWrap="wrap">
              <Heading
                as="h1"
                fontSize={{ base: "20px", md: "24px" }}
                fontWeight="700"
                fontFamily="'Plus Jakarta Sans Variable', sans-serif"
              >
                {formatMonthTitle(anchorDate, lang)}
              </Heading>
              <Badge bg="shell.card" color="shell.muted" borderWidth="1px" borderColor="shell.border">
                {project?.name}
              </Badge>
              <Badge bg="#0ea5e926" color="#38bdf8">
                {calendarQuery.data?.meetingCount ?? 0} cuộc họp
              </Badge>
              <Badge bg="shell.amberBg" color="shell.amberText">
                {calendarQuery.data?.taskDeadlineCount ?? 0} hạn công việc
              </Badge>
            </HStack>
          </Stack>

          <HStack gap="2" flexWrap="wrap">
            <HStack gap="1">
              <Button
                size="sm"
                variant="outline"
                bg="shell.card"
                borderColor="shell.border"
                aria-label="Kỳ trước"
                onClick={() => stepCalendar(-1)}
              >
                <ShellIcon name="chevron_left" size={18} />
              </Button>
              <Button
                size="sm"
                variant="outline"
                bg="shell.card"
                borderColor="shell.border"
                onClick={() => setAnchorDate(toIsoDate(new Date()))}
              >
                {t("calendar.today")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                bg="shell.card"
                borderColor="shell.border"
                aria-label="Kỳ sau"
                onClick={() => stepCalendar(1)}
              >
                <ShellIcon name="chevron_right" size={18} />
              </Button>
            </HStack>

            <HStack
              bg="shell.panel"
              p="1"
              rounded="10px"
              borderWidth="1px"
              borderColor="shell.border"
              gap="1"
            >
              {(["day", "week", "month"] as const).map((mode) => (
                <Button
                  key={mode}
                  size="xs"
                  variant="ghost"
                  aria-pressed={view === mode}
                  bg={view === mode ? "shell.amber" : "transparent"}
                  color={view === mode ? "shell.canvas" : "shell.muted"}
                  fontWeight="700"
                  rounded="7px"
                  px="3"
                  onClick={() => setView(mode)}
                >
                  {mode === "day"
                    ? t("calendar.day")
                    : mode === "week"
                      ? t("calendar.week")
                      : t("calendar.month")}
                </Button>
              ))}
            </HStack>

            <Button
              size="sm"
              bg="shell.amber"
              color="shell.canvas"
              _hover={{ bg: "shell.amberHover" }}
              fontWeight="700"
              rounded="10px"
              gap="1"
              onClick={() => {
                setEditingMeeting(null);
                setCreateTimeRange(null);
                setCreateDate(anchorDate);
                setCreating(true);
              }}
            >
              <ShellIcon name="add" size={16} />
              {t("calendar.newMeeting")}
            </Button>
          </HStack>
        </Flex>

        <Flex
          bg="shell.panel"
          borderWidth="1px"
          borderColor="shell.border"
          rounded="12px"
          px="4"
          py="3"
          align="center"
          justify="space-between"
          gap="4"
          flexWrap="wrap"
        >
          <HStack gap="5" flexWrap="wrap">
            <Switcher
              label="Cuộc họp"
              checked={showMeetings}
              onCheckedChange={setShowMeetings}
            />
            <Switcher
              label="Hạn công việc"
              checked={showTasks}
              onCheckedChange={setShowTasks}
            />
            <Switcher
              label={t("calendar.onlyMyTasks")}
              checked={onlyMyTasks}
              onCheckedChange={setOnlyMyTasks}
            />
          </HStack>
          <Text fontSize="12px" color="shell.muted">
            Khung giờ 00:00 – 24:00 hiển thị cạnh nhau khi trùng lịch; bấm vào giờ trống để đặt họp nhanh.
          </Text>
        </Flex>

        <DndContext
          sensors={sensors}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          {view === "month" ? (
            <>
              <Grid templateColumns="repeat(7, minmax(0, 1fr))" gap="2.5">
                {WEEKDAY_LABELS.map((dayLabel) => (
                  <Text
                    key={dayLabel}
                    textAlign="center"
                    fontSize="11px"
                    fontWeight="700"
                    color="shell.subtle"
                    textTransform="uppercase"
                  >
                    {dayLabel}
                  </Text>
                ))}
              </Grid>
              <Grid
                templateColumns={{
                  base: "repeat(2, minmax(0, 1fr))",
                  md: "repeat(7, minmax(0, 1fr))",
                }}
                gap="2.5"
              >
                {visibleDates.map((iso) => (
                  <CalendarDayCell
                    key={iso}
                    isoDate={iso}
                    isCurrentMonth={parseIsoDate(iso).getMonth() === anchorMonth}
                    isSelected={iso === anchorDate}
                    meetings={meetings.filter((m) => m.date === iso)}
                    tasks={taskEvents.filter((task) => task.date === iso)}
                    onOpenMeeting={(mt) => setSelectedMeetingId(mt.id)}
                    onOpenTask={() => navigate(`/projects/${projectId}/board`)}
                    onAddOnDate={(targetDate) => {
                      setEditingMeeting(null);
                      setCreateTimeRange(null);
                      setCreateDate(targetDate);
                      setCreating(true);
                    }}
                  />
                ))}
              </Grid>
            </>
          ) : (
            <Box
              bg="shell.panel"
              borderWidth="1px"
              borderColor="shell.border"
              rounded="16px"
              overflow="hidden"
            >
              <Box overflowX="auto">
                <Box minW={view === "day" ? "full" : "920px"}>
                  {/* Day headers + All-day / Task Deadlines strip */}
                  <Grid
                    templateColumns={timelineColsTemplate}
                    bg="shell.card"
                    borderBottomWidth="1px"
                    borderColor="shell.border"
                  >
                    <Flex
                      align="center"
                      justify="center"
                      fontSize="10px"
                      fontFamily="mono"
                      color="shell.subtle"
                      p="2"
                    >
                      00h–24h
                    </Flex>
                    {visibleDates.map((iso, idx) => {
                      const dayTasks = taskEvents.filter((task) => task.date === iso);
                      const d = parseIsoDate(iso);
                      const label =
                        view === "day"
                          ? `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`
                          : `${WEEKDAY_LABELS[idx]} ${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;

                      return (
                        <Stack
                          key={iso}
                          p="2"
                          borderLeftWidth="1px"
                          borderColor="shell.border"
                          gap="1.5"
                          minW="0"
                        >
                          <Flex justify="space-between" align="center">
                            <Text
                              fontSize="12px"
                              fontFamily="mono"
                              fontWeight="700"
                              color={iso === anchorDate ? "shell.amberText" : "shell.fg"}
                            >
                              {label}
                            </Text>
                            <Button
                              size="2xs"
                              variant="ghost"
                              color="shell.muted"
                              aria-label={`Đặt lịch ngày ${iso}`}
                              onClick={() => openSlotCreate(iso, 9)}
                            >
                              <ShellIcon name="add" size={14} />
                            </Button>
                          </Flex>
                          {dayTasks.length > 0 && (
                            <Stack gap="1">
                              {dayTasks.map((task) => (
                                <DraggableTaskPill
                                  key={task.id}
                                  task={task}
                                  onClick={() => navigate(`/projects/${projectId}/board`)}
                                />
                              ))}
                            </Stack>
                          )}
                        </Stack>
                      );
                    })}
                  </Grid>

                  {/* Continuous 24-hour vertical timeline from 00:00 to 24:00 */}
                  <Box
                    ref={timelineScrollRef}
                    aria-label="Dòng thời gian 24 giờ từ 00:00 đến 24:00"
                    maxH="620px"
                    overflowY="auto"
                    position="relative"
                  >
                    <Grid templateColumns={timelineColsTemplate}>
                      {/* Left hour gutter: 00:00 -> 23:00 (+ 24:00 bottom marker) */}
                      <Box position="relative" h={`${HOURS.length * HOUR_HEIGHT}px`}>
                        {HOURS.map((hour) => (
                          <Flex
                            key={hour}
                            position="absolute"
                            top={`${hour * HOUR_HEIGHT}px`}
                            left="0"
                            right="0"
                            h={`${HOUR_HEIGHT}px`}
                            px="2"
                            pt="1"
                            justify="end"
                            borderBottomWidth="1px"
                            borderColor="#262d3d66"
                          >
                            <Text
                              fontSize="10.5px"
                              fontFamily="mono"
                              color="shell.subtle"
                              lineHeight="1"
                            >
                              {String(hour).padStart(2, "0")}:00
                            </Text>
                          </Flex>
                        ))}
                        <Text
                          position="absolute"
                          bottom="2px"
                          right="8px"
                          fontSize="10px"
                          fontFamily="mono"
                          color="shell.subtle"
                        >
                          24:00
                        </Text>
                      </Box>

                      {visibleDates.map((iso) => (
                        <TimelineDayColumn
                          key={iso}
                          isoDate={iso}
                          meetings={meetings.filter((m) => m.date === iso)}
                          onOpenMeeting={(mt) => setSelectedMeetingId(mt.id)}
                          onClickHourSlot={openSlotCreate}
                        />
                      ))}
                    </Grid>
                  </Box>
                </Box>
              </Box>
            </Box>
          )}

          <DragOverlay>
            {draggingTask ? (
              <Box
                px="3"
                py="2"
                rounded="8px"
                bg="shell.amber"
                color="shell.canvas"
                fontSize="12px"
                fontWeight="700"
                shadow="xl"
              >
                {draggingTask.title}
              </Box>
            ) : null}
          </DragOverlay>
        </DndContext>

        {/* All project task deadlines summary so tasks outside the current week are always visible and reachable */}
        {showTasks && (
          <Box
            as="section"
            aria-label="Danh sách công việc và hạn hoàn thành"
            bg="shell.panel"
            borderWidth="1px"
            borderColor="shell.border"
            rounded="14px"
            p="4"
          >
            <Flex justify="space-between" align="center" mb="3" gap="2" flexWrap="wrap">
              <HStack gap="2">
                <ShellIcon name="event_note" size={18} />
                <Heading as="h2" fontSize="14px" fontWeight="700">
                  Công việc cần làm & Deadline ({taskEvents.length})
                </Heading>
              </HStack>
              <Text fontSize="11.5px" color="shell.muted">
                Bấm &quot;Xem trên lịch&quot; để nhảy tới đúng tuần chứa deadline của công việc.
              </Text>
            </Flex>
            {taskEvents.length === 0 ? (
              <Text fontSize="12px" color="shell.muted">
                Dự án chưa có công việc nào có hạn hoàn thành.
              </Text>
            ) : (
              <Grid
                templateColumns={{
                  base: "1fr",
                  md: "repeat(2, minmax(0, 1fr))",
                  xl: "repeat(3, minmax(0, 1fr))",
                }}
                gap="2.5"
              >
                {taskEvents.map((task) => {
                  const isVisibleOnGrid = visibleDates.includes(task.date);
                  const statusText = task.isCompleted
                    ? "Hoàn thành"
                    : (COLUMN_STATUS_LABELS[task.column] ?? "Cần làm");
                  return (
                    <Flex
                      key={task.id}
                      p="3"
                      rounded="10px"
                      bg="shell.card"
                      borderWidth="1px"
                      borderColor={isVisibleOnGrid ? "shell.amberBorder" : "shell.border"}
                      justify="space-between"
                      align="center"
                      gap="2.5"
                    >
                      <Stack gap="0.5" minW="0" flex="1">
                        <Text fontSize="12.5px" fontWeight="600" truncate>
                          {task.title}
                        </Text>
                        <HStack gap="2" fontSize="11px" color="shell.muted" flexWrap="wrap">
                          <Text fontFamily="mono" color="shell.amberText" fontWeight="600">
                            Hạn: {task.date}
                          </Text>
                          <Badge
                            size="xs"
                            bg={task.isCompleted ? "#10b98126" : "shell.panel"}
                            color={task.isCompleted ? "#34d399" : "shell.fg"}
                          >
                            {statusText}
                          </Badge>
                          <Text truncate>{task.assignee}</Text>
                        </HStack>
                      </Stack>
                      <Button
                        size="xs"
                        variant="outline"
                        borderColor="shell.border"
                        color="shell.amberText"
                        flexShrink="0"
                        onClick={() => setAnchorDate(task.date)}
                      >
                        Xem trên lịch
                      </Button>
                    </Flex>
                  );
                })}
              </Grid>
            )}
          </Box>
        )}
      </Stack>

      <MeetingDialog
        open={creating}
        initialDate={createDate}
        initialMeeting={
          editingMeeting
            ? {
                title: editingMeeting.title,
                date: editingMeeting.date,
                time: editingMeeting.startTime,
                endTime: editingMeeting.endTime,
                category: editingMeeting.category,
                meet: Boolean(editingMeeting.meet ?? editingMeeting.meetLink),
                description: editingMeeting.description,
              }
            : createTimeRange
              ? {
                  date: createDate,
                  time: createTimeRange.time,
                  endTime: createTimeRange.endTime,
                }
              : null
        }
        onClose={() => {
          setCreating(false);
          setEditingMeeting(null);
          setCreateTimeRange(null);
        }}
        onSave={async (vals) => {
          if (editingMeeting) {
            await updateMeetingMutation.mutateAsync({
              id: editingMeeting.id,
              vals,
            });
          } else {
            await createMeetingMutation.mutateAsync(vals);
          }
        }}
      />

      <MeetingDetailDialog
        projectId={projectId}
        meeting={selectedMeeting}
        onClose={() => setSelectedMeetingId(null)}
        onRsvp={(meetingId, status) =>
          rsvpMutation.mutateAsync({ meetingId, status }).then(() => undefined)
        }
        onRemind={(meetingId) => calendarApi.remindMeeting(projectId, meetingId)}
        onEdit={(mt) => {
          setSelectedMeetingId(null);
          setEditingMeeting(mt);
          setCreating(true);
        }}
        onCancel={(meetingId) =>
          cancelMeetingMutation.mutateAsync(meetingId).then(() => undefined)
        }
      />

      {toastMsg && (
        <HStack
          role="status"
          position="fixed"
          bottom="6"
          right="6"
          zIndex="toast"
          px="4"
          py="3"
          bg="shell.card"
          borderWidth="1px"
          borderColor="shell.amberBorder"
          rounded="12px"
          shadow="2xl"
          gap="2.5"
        >
          <Box color="shell.amber" display="flex">
            <ShellIcon name="event_available" />
          </Box>
          <Text fontSize="12px" fontWeight="600">
            {toastMsg}
          </Text>
        </HStack>
      )}
    </Box>
  );
}
