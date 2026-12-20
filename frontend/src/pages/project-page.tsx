// Project Overview & Progress Analytics Dashboard backed by GET /api/v1/projects/{projectId}/overview.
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
} from "@chakra-ui/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useI18n } from "@/app/i18n-context";
import { useWorkspace } from "@/app/workspace-context";
import { PageHeader } from "@/components/layout/page-header";
import { ShellIcon } from "@/components/layout/shell-primitives";
import { MembersDialog } from "@/components/projects/members-dialog";
import { DatePicker } from "@/components/ui/date-time-picker";
import { analyticsApi } from "@/lib/api";

const BAR_COLORS = ["#f59e0b", "#38bdf8", "#a78bfa", "#34d399", "#fb7185"];

export function ProjectPage() {
  const { projectId = "teamhub" } = useParams();
  const { projects } = useWorkspace();
  const { t } = useI18n();
  const project = projects.find((item) => item.id === projectId);
  const [referenceDate, setReferenceDate] = useState("2024-05-23");
  const [membersOpen, setMembersOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const overviewQuery = useQuery({
    queryKey: ["project-overview", projectId, referenceDate],
    queryFn: () => analyticsApi.getProjectOverview(projectId, referenceDate),
  });

  const report = overviewQuery.data;
  const maxStatusCount = Math.max(
    1,
    ...(report?.status_breakdown.map((s) => s.task_count) ?? [1]),
  );

  const completionRate = report?.completion_rate ?? 0;
  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - completionRate / 100);

  function copyInviteCode() {
    if (!project?.inviteCode) return;
    void navigator.clipboard?.writeText(project.inviteCode);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Stack
      maxW="1440px"
      mx="auto"
      gap="6"
      color="shell.fg"
      fontFamily="'Inter Variable', sans-serif"
    >
      <Flex
        direction={{ base: "column", lg: "row" }}
        justify="space-between"
        align={{ base: "stretch", lg: "end" }}
        gap="4"
      >
        <PageHeader
          stitch
          icon="insights"
          eyebrow={project?.name ?? projectId}
          title={t("overview.title")}
          description="Tổng hợp tiến độ hoàn thành công việc, cảnh báo trễ hạn và đóng góp thực tế của từng thành viên."
        />
        <HStack gap="2.5" flexWrap="wrap" align="end">
          <Box w="170px">
            <Text fontSize="10px" color="shell.muted" textTransform="uppercase" mb="1">
              Ngày tham chiếu
            </Text>
            <DatePicker
              aria-label="Ngày tham chiếu thống kê"
              value={referenceDate}
              onValueChange={setReferenceDate}
              h="36px"
              fontSize="12px"
              bg="shell.card"
              borderColor="shell.border"
              color="shell.fg"
            />
          </Box>
          <Button
            size="sm"
            variant="outline"
            bg="shell.card"
            borderColor="shell.border"
            color="shell.amberText"
            h="36px"
            gap="1.5"
            onClick={() => setMembersOpen(true)}
          >
            <ShellIcon name="group" size={16} />
            Thành viên & Mã mời
          </Button>
          <Button
            asChild
            size="sm"
            bg="shell.amber"
            color="shell.canvas"
            fontWeight="700"
            h="36px"
            gap="1.5"
          >
            <Link to={`/projects/${projectId}/board`}>
              <ShellIcon name="view_kanban" size={16} />
              Mở Kanban
            </Link>
          </Button>
        </HStack>
      </Flex>

      {/* 4 KPI Summary Cards */}
      <Grid
        as="section"
        aria-label="Chỉ số tiến độ dự án"
        templateColumns={{
          base: "repeat(2, minmax(0, 1fr))",
          lg: "repeat(4, minmax(0, 1fr))",
        }}
        gap="4"
      >
        {[
          {
            label: t("overview.totalTasks"),
            value: report?.total_tasks ?? 0,
            sub: "công việc trong dự án",
            icon: "assignment",
            accent: "shell.amberText",
            bg: "shell.amberBg",
          },
          {
            label: t("overview.completed"),
            value: `${report?.completed_tasks ?? 0} (${completionRate}%)`,
            sub: "tỷ lệ hoàn thành",
            icon: "task_alt",
            accent: "#34d399",
            bg: "#10b98126",
          },
          {
            label: t("overview.inProgress"),
            value: report?.in_progress_tasks ?? 0,
            sub: "đang triển khai / chờ xử lý",
            icon: "pending_actions",
            accent: "#38bdf8",
            bg: "#0ea5e926",
          },
          {
            label: t("overview.overdue"),
            value: report?.overdue_tasks_count ?? 0,
            sub: `trước ngày ${referenceDate}`,
            icon: "warning",
            accent: "#f87171",
            bg: "#ef444426",
          },
        ].map((kpi) => (
          <Flex
            key={kpi.label}
            p="4"
            rounded="16px"
            bg="shell.panel"
            borderWidth="1px"
            borderColor="shell.border"
            align="center"
            gap="3.5"
          >
            <Flex
              boxSize="11"
              rounded="12px"
              bg={kpi.bg}
              color={kpi.accent}
              align="center"
              justify="center"
              flexShrink="0"
            >
              <ShellIcon name={kpi.icon} size={22} />
            </Flex>
            <Stack gap="0.5" minW="0">
              <Text fontSize="11px" color="shell.muted" textTransform="uppercase" fontWeight="600">
                {kpi.label}
              </Text>
              <Text fontSize="22px" fontWeight="700" color={kpi.accent} lineHeight="28px">
                {kpi.value}
              </Text>
              <Text fontSize="11px" color="shell.subtle" truncate>
                {kpi.sub}
              </Text>
            </Stack>
          </Flex>
        ))}
      </Grid>

      {/* Charts + Overdue + Invite Code */}
      <Grid
        templateColumns={{ base: "1fr", lg: "1.4fr 1fr" }}
        gap="5"
      >
        {/* Status Breakdown Visual Chart */}
        <Box
          as="section"
          aria-label={t("overview.statusBreakdown")}
          p="5"
          rounded="16px"
          bg="shell.panel"
          borderWidth="1px"
          borderColor="shell.border"
        >
          <Flex justify="space-between" align="center" mb="4" gap="3" flexWrap="wrap">
            <Heading as="h2" fontSize="15px" fontWeight="700">
              {t("overview.statusBreakdown")}
            </Heading>
            <Badge bg="shell.card" color="shell.amberText" fontFamily="mono">
              Tiến độ {completionRate}%
            </Badge>
          </Flex>

          <Flex
            direction={{ base: "column", sm: "row" }}
            align="center"
            gap="6"
          >
            {/* Donut SVG */}
            <Box position="relative" boxSize="112px" flexShrink="0">
              <svg width="112" height="112" viewBox="0 0 112 112" aria-hidden="true">
                <circle
                  cx="56"
                  cy="56"
                  r={ringRadius}
                  fill="none"
                  stroke="#262d3d"
                  strokeWidth="12"
                />
                <circle
                  cx="56"
                  cy="56"
                  r={ringRadius}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  transform="rotate(-90 56 56)"
                />
              </svg>
              <Flex
                position="absolute"
                inset="0"
                direction="column"
                align="center"
                justify="center"
              >
                <Text fontSize="20px" fontWeight="800" color="shell.amberText">
                  {completionRate}%
                </Text>
                <Text fontSize="10px" color="shell.muted">
                  Hoàn tất
                </Text>
              </Flex>
            </Box>

            {/* Horizontal bars per column */}
            <Stack flex="1" w="full" gap="3">
              {(report?.status_breakdown ?? []).map((item, idx) => {
                const widthPct = Math.round((item.task_count / maxStatusCount) * 100);
                return (
                  <Stack key={item.column_key} gap="1">
                    <Flex justify="space-between" fontSize="12px">
                      <Text fontWeight="600">{item.column_title}</Text>
                      <Text fontFamily="mono" color="shell.muted">
                        {item.task_count} task
                      </Text>
                    </Flex>
                    <Box h="8px" bg="shell.card" rounded="full" overflow="hidden">
                      <Box
                        h="full"
                        w={`${item.task_count > 0 ? Math.max(widthPct, 6) : 0}%`}
                        bg={BAR_COLORS[idx % BAR_COLORS.length]}
                        rounded="full"
                        transition="width 0.25s ease"
                      />
                    </Box>
                  </Stack>
                );
              })}
            </Stack>
          </Flex>
        </Box>

        {/* Overdue Tasks & Quick Invite */}
        <Stack gap="4">
          <Box
            as="section"
            aria-label={t("overview.overdueList")}
            p="5"
            rounded="16px"
            bg="shell.panel"
            borderWidth="1px"
            borderColor="shell.border"
            flex="1"
          >
            <Flex justify="space-between" align="center" mb="3">
              <Heading as="h2" fontSize="15px" fontWeight="700">
                {t("overview.overdueList")}
              </Heading>
              <Badge
                bg={(report?.overdue_tasks_count ?? 0) > 0 ? "#ef444426" : "#10b98126"}
                color={(report?.overdue_tasks_count ?? 0) > 0 ? "#f87171" : "#34d399"}
              >
                {report?.overdue_tasks_count ?? 0}
              </Badge>
            </Flex>

            {(report?.overdue_tasks.length ?? 0) === 0 ? (
              <HStack gap="2" color="#34d399" fontSize="13px" py="3">
                <ShellIcon name="check_circle" size={18} />
                <Text>Không có công việc quá hạn theo ngày tham chiếu.</Text>
              </HStack>
            ) : (
              <Stack gap="2">
                {report!.overdue_tasks.map((task) => (
                  <Flex
                    key={task.id}
                    p="3"
                    rounded="10px"
                    bg="shell.card"
                    borderWidth="1px"
                    borderColor="#ef44444d"
                    justify="space-between"
                    align="center"
                    gap="2"
                  >
                    <Box minW="0">
                      <Text fontSize="13px" fontWeight="600" truncate>
                        {task.title}
                      </Text>
                      <Text fontSize="11px" color="shell.muted">
                        {task.assignee} · Hạn {task.deadline}
                      </Text>
                    </Box>
                    <Badge bg="#ef444426" color="#f87171" fontSize="10px" flexShrink="0">
                      {task.priority}
                    </Badge>
                  </Flex>
                ))}
              </Stack>
            )}
          </Box>

          {project && (
            <Flex
              p="4"
              rounded="14px"
              bg="shell.panel"
              borderWidth="1px"
              borderColor="shell.amberBorder"
              align="center"
              justify="space-between"
              gap="3"
              flexWrap="wrap"
            >
              <Box>
                <Text fontSize="11px" color="shell.muted" textTransform="uppercase">
                  {t("members.inviteCode")}
                </Text>
                <Text fontFamily="mono" fontSize="15px" fontWeight="700" color="shell.amberText">
                  {project.inviteCode ?? `INV-${project.id.toUpperCase()}`}
                </Text>
              </Box>
              <Button
                size="xs"
                bg="shell.amber"
                color="shell.canvas"
                fontWeight="700"
                onClick={copyInviteCode}
              >
                {copied ? "Đã sao chép!" : t("members.copyCode")}
              </Button>
            </Flex>
          )}
        </Stack>
      </Grid>

      {/* Member Contributions Table */}
      <Box
        as="section"
        aria-label={t("overview.contributions")}
        p="5"
        rounded="16px"
        bg="shell.panel"
        borderWidth="1px"
        borderColor="shell.border"
        overflowX="auto"
      >
        <Heading as="h2" fontSize="15px" fontWeight="700" mb="4">
          {t("overview.contributions")}
        </Heading>
        <Stack gap="2">
          {(report?.member_contributions ?? []).map((member) => {
            const pct = member.assigned_tasks
              ? Math.round((member.completed_tasks / member.assigned_tasks) * 100)
              : 0;
            return (
              <Grid
                key={member.user_id}
                templateColumns={{
                  base: "1fr",
                  md: "2fr 0.8fr 1.2fr 0.9fr 0.9fr 0.9fr",
                }}
                gap="3"
                alignItems="center"
                p="3"
                rounded="12px"
                bg="shell.card"
                borderWidth="1px"
                borderColor="shell.border"
                fontSize="12.5px"
              >
                <HStack gap="2.5">
                  <Flex
                    boxSize="8"
                    rounded="full"
                    bg="shell.amberBg"
                    color="shell.amber"
                    align="center"
                    justify="center"
                    fontSize="11px"
                    fontWeight="700"
                    flexShrink="0"
                  >
                    {member.full_name.slice(0, 2).toUpperCase()}
                  </Flex>
                  <Text fontWeight="600" truncate>
                    {member.full_name}
                  </Text>
                </HStack>
                <Badge
                  w="fit-content"
                  bg={member.role === "owner" ? "shell.amberBg" : "shell.panel"}
                  color={member.role === "owner" ? "shell.amber" : "shell.muted"}
                  textTransform="uppercase"
                  fontSize="10px"
                >
                  {member.role}
                </Badge>
                <Stack gap="1">
                  <Text fontSize="11px" color="shell.muted">
                    Task: {member.completed_tasks}/{member.assigned_tasks} ({pct}%)
                  </Text>
                  <Box h="5px" bg="shell.panel" rounded="full" overflow="hidden">
                    <Box h="full" w={`${pct}%`} bg="#34d399" />
                  </Box>
                </Stack>
                <Text color={member.overdue_tasks > 0 ? "#f87171" : "shell.muted"} fontFamily="mono">
                  Quá hạn: {member.overdue_tasks}
                </Text>
                <Text color="shell.muted" fontFamily="mono">
                  Chat: {member.messages_sent}
                </Text>
                <Text color="shell.muted" fontFamily="mono">
                  Họp: {member.meetings_accepted}
                </Text>
              </Grid>
            );
          })}
        </Stack>
      </Box>

      <MembersDialog
        open={membersOpen}
        onClose={() => setMembersOpen(false)}
        projectId={projectId}
      />
    </Stack>
  );
}
