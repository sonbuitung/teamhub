// Stitch project catalog: filters, session edits, metrics and independent project cards.
import { SelectInput } from "@/components/ui/select-input";
import {
  Box,
  Button,
  Flex,
  Grid,
  Heading,
  HStack,
  Input,
  Stack,
  Text,
} from "@chakra-ui/react";
import { useEffect, useState } from "react";
import type { ProjectSummary } from "@/app/types";
import { useI18n } from "@/app/i18n-context";
import { useWorkspace } from "@/app/workspace-context";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { PageHeader } from "@/components/layout/page-header";
import { ShellIcon } from "@/components/layout/shell-primitives";
import { CatalogMetrics } from "@/components/projects/catalog-metrics";
import { JoinProjectDialog } from "@/components/projects/join-project-dialog";
import { ProjectCard } from "@/components/projects/project-card";
import {
  DeleteProjectDialog,
  ProjectFormDialog,
} from "@/components/projects/project-dialogs";
import {
  catalogButton,
  catalogPanel,
  catalogPrimary,
} from "@/components/projects/catalog-styles";

type StatusFilter = "all" | ProjectSummary["status"];
const filters: { status: StatusFilter; label: string }[] = [
  { status: "all", label: "Tất cả" },
  { status: "active", label: "Đang hoạt động" },
  { status: "paused", label: "Tạm dừng" },
  { status: "done", label: "Đã xong" },
];

export function ProjectsPage() {
  const { projects, catalogFilter, setCatalogFilter } = useWorkspace();
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [semester, setSemester] = useState("HK2 - 2024");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [formOpen, setFormOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [editing, setEditing] = useState<ProjectSummary>();
  const [deleting, setDeleting] = useState<ProjectSummary>();
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (message) {
      const timer = window.setTimeout(() => setMessage(""), 3500);
      return () => window.clearTimeout(timer);
    }
  }, [message]);
  const normalizedQuery = query.trim().toLocaleLowerCase("vi");
  const visible = projects.filter((project) => {
    if (catalogFilter === "favorites" && (!project.favorite || project.archived)) {
      return false;
    }
    if (catalogFilter === "archived" && !project.archived) {
      return false;
    }
    const matchesStatus =
      catalogFilter === "archived"
        ? true
        : status === "all"
          ? !project.archived
          : project.status === status;
    const matchesTag =
      semester === "Tất cả học kỳ" ||
      semester === "HK2 - 2024" ||
      (semester === "Khoa KTPM"
        ? ["smartlib", "archive", "microservices"].includes(project.id)
        : project.tag === semester);
    return (
      matchesStatus &&
      matchesTag &&
      `${project.name} ${project.tag} ${project.description}`
        .toLocaleLowerCase("vi")
        .includes(normalizedQuery)
    );
  });
  const openCreate = () => {
    setEditing(undefined);
    setFormOpen(true);
  };
  const openEdit = (project: ProjectSummary) => {
    setEditing(project);
    setFormOpen(true);
  };

  return (
    <Box
      position="relative"
      px={{ base: "4", md: "8" }}
      py="8"
      fontFamily="'Inter Variable', sans-serif"
      color="shell.fg"
      overflowX="clip"
    >
      <Box
        position="absolute"
        top="-12"
        left="33%"
        boxSize="96"
        bg="#f59e0b0d"
        rounded="full"
        filter="blur(64px)"
        pointerEvents="none"
      />
      <Stack position="relative" maxW="1280px" mx="auto" gap="6">
        <Flex
          as="section"
          direction={{ base: "column", md: "row" }}
          align={{ base: "stretch", md: "end" }}
          justify="space-between"
          gap="4"
          pb="2"
        >
          <Stack gap="2.5" minW="0">
            <Breadcrumb />
            <PageHeader
              stitch
              icon="folder_special"
              eyebrow="Workspace"
              title={t("app.yourProjects")}
              description={t("app.projectsSubtitle")}
            />
          </Stack>
          <HStack gap="3" flexShrink="0">
            <Button
              {...catalogButton}
              py="2.5"
              minH="46px"
              onClick={() => setJoinOpen(true)}
            >
              <Box color="shell.amber" display="flex">
                <ShellIcon name="group_add" size={16} />
              </Box>
              {t("app.joinInvite")}
            </Button>
            <Button
              {...catalogPrimary}
              py="2.5"
              px="4"
              minH="44px"
              onClick={openCreate}
            >
              <ShellIcon name="add" size={16} />
              {t("app.createProject")}
            </Button>
          </HStack>
        </Flex>
        <CatalogMetrics projects={projects} />
        <Flex
          as="section"
          aria-label="Bộ lọc dự án"
          {...catalogPanel}
          p="3"
          direction={{ base: "column", lg: "row" }}
          align={{ base: "stretch", lg: "center" }}
          gap="3"
          shadow="sm"
        >
          <Box position="relative" flex="1" minW={{ base: "0", lg: "280px" }}>
            <Box
              position="absolute"
              left="3"
              top="50%"
              transform="translateY(-50%)"
              color="shell.muted"
              zIndex="1"
              pointerEvents="none"
              display="flex"
            >
              <ShellIcon name="search" size={18} />
            </Box>
            <Input
              aria-label="Tìm dự án"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Tìm theo tên dự án, nhãn tag, học kỳ..."
              bg="shell.card"
              color="shell.fg"
              borderColor="shell.border"
              rounded="12px"
              fontSize="12px"
              h="34px"
              ps="10"
              pe="4"
              _placeholder={{ color: "shell.subtle" }}
            />
          </Box>
          <Flex flexWrap="wrap" align="center" gap="2" minW="0">
            <HStack
              role="group"
              aria-label="Trạng thái dự án"
              bg="shell.card"
              p="1"
              rounded="12px"
              borderWidth="1px"
              borderColor="shell.border"
              gap="0"
              maxW="full"
              flexWrap={{ base: "wrap", md: "nowrap" }}
            >
              {filters.map((filter) => (
                <Button
                  key={filter.status}
                  {...catalogButton}
                  variant="ghost"
                  rounded="8px"
                  px="3"
                  py="1.5"
                  borderWidth="0"
                  fontWeight={status === filter.status ? "600" : "400"}
                  bg={status === filter.status ? "shell.amber" : "transparent"}
                  color={
                    status === filter.status ? "shell.canvas" : "shell.muted"
                  }
                  _hover={{
                    bg: status === filter.status ? "shell.amber" : "#1d2538",
                    color:
                      status === filter.status ? "shell.canvas" : "shell.fg",
                  }}
                  _pressed={{ bg: "shell.amber", color: "shell.canvas" }}
                  aria-pressed={status === filter.status}
                  onClick={() => setStatus(filter.status)}
                >
                  {filter.label} (
                  {
                    projects.filter(
                      (project) =>
                        filter.status === "all" ||
                        project.status === filter.status,
                    ).length
                  }
                  )
                </Button>
              ))}
            </HStack>
            <Box w={{ base: "full", md: "190px" }}>
              <SelectInput
                aria-label="Lọc học kỳ"
                value={semester}
                onValueChange={setSemester}
                options={[
                  "Tất cả học kỳ",
                  "HK2 - 2024",
                  "Khoa KTPM",
                  "Đồ án tốt nghiệp",
                ].map((label) => ({ label, value: label }))}
                h="34px"
              />
            </Box>
            <HStack
              gap="0"
              bg="shell.card"
              p="1"
              rounded="12px"
              borderWidth="1px"
              borderColor="shell.border"
            >
              {(["grid", "list"] as const).map((mode) => (
                <Button
                  key={mode}
                  {...catalogButton}
                  variant="ghost"
                  aria-label={
                    mode === "grid" ? "Chế độ lưới" : "Chế độ danh sách"
                  }
                  aria-pressed={view === mode}
                  bg={view === mode ? "#1d2538" : "transparent"}
                  color={view === mode ? "shell.amber" : "shell.muted"}
                  _pressed={{ bg: "#1d2538", color: "shell.amber" }}
                  borderWidth="0"
                  rounded="8px"
                  p="1.5"
                  minH="36px"
                  onClick={() => setView(mode)}
                >
                  <ShellIcon
                    name={
                      mode === "grid" ? "grid_view" : "format_list_bulleted"
                    }
                    size={16}
                  />
                </Button>
              ))}
            </HStack>
          </Flex>
        </Flex>
        <Grid
          as="section"
          aria-label="Danh sách dự án"
          templateColumns={
            view === "grid"
              ? {
                  base: "minmax(0,1fr)",
                  md: "repeat(2,minmax(0,1fr))",
                  lg: "repeat(3,minmax(0,1fr))",
                }
              : "minmax(0,1fr)"
          }
          gap="5"
        >
          {visible.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              onDelete={setDeleting}
              onSettings={openEdit}
            />
          ))}
          {status === "all" && !query && (
            <Button
              variant="plain"
              onClick={openCreate}
              aria-label="Khởi tạo dự án mới"
              h="auto"
              minH="340px"
              whiteSpace="normal"
              flexDirection="column"
              gap="0"
              p="8"
              bg="#11172466"
              borderWidth="2px"
              borderStyle="dashed"
              borderColor="shell.border"
              rounded="16px"
              shadow="sm"
              _hover={{ bg: "shell.panel", borderColor: "shell.amber" }}
            >
              <Flex
                boxSize="14"
                bg="shell.amberBg"
                color="shell.amber"
                rounded="16px"
                align="center"
                justify="center"
                shadow="md"
              >
                <ShellIcon name="add" size={30} />
              </Flex>
              <Heading
                as="h2"
                fontSize="16px"
                lineHeight="24px"
                fontWeight="700"
                color="shell.fg"
                mt="4"
                fontFamily="'Plus Jakarta Sans Variable', sans-serif"
              >
                Khởi tạo dự án mới
              </Heading>
              <Text
                fontSize="12px"
                lineHeight="19.5px"
                fontWeight="400"
                color="shell.muted"
                textAlign="center"
                mt="1.5"
                maxW="320px"
              >
                Tạo không gian làm việc độc lập với bảng việc Kanban riêng, kênh
                chat và phân quyền thành viên trong 1 phút.
              </Text>
              <HStack
                {...catalogButton}
                mt="4"
                py="1.5"
                color="shell.amberText"
              >
                Bắt đầu ngay
                <ShellIcon name="arrow_forward" size={12} />
              </HStack>
            </Button>
          )}
        </Grid>
        {!visible.length && (
          <Stack align="center" gap="3" py="10">
            <ShellIcon name={projects.length === 0 ? "folder_off" : "search_off"} size={32} />
            <Text color="shell.muted" textAlign="center" maxW="420px">
              {projects.length === 0
                ? "Bạn chưa tham gia dự án nào. Hãy nhập mã mời từ trưởng nhóm hoặc tự khởi tạo dự án mới."
                : "Không tìm thấy dự án phù hợp."}
            </Text>
            {projects.length === 0 ? (
              <HStack gap="2.5">
                <Button {...catalogButton} onClick={() => setJoinOpen(true)}>
                  <Box color="shell.amber" display="flex">
                    <ShellIcon name="group_add" size={16} />
                  </Box>
                  {t("app.joinInvite")}
                </Button>
                <Button {...catalogPrimary} onClick={openCreate}>
                  <ShellIcon name="add" size={16} />
                  {t("app.createProject")}
                </Button>
              </HStack>
            ) : (
              <Button
                {...catalogButton}
                onClick={() => {
                  setQuery("");
                  setStatus("all");
                  setSemester("HK2 - 2024");
                  setCatalogFilter("all");
                }}
              >
                Xóa bộ lọc
              </Button>
            )}
          </Stack>
        )}
      </Stack>
      <ProjectFormDialog
        open={formOpen}
        project={editing}
        onClose={() => setFormOpen(false)}
        onSaved={setMessage}
      />
      <JoinProjectDialog
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        onJoined={setMessage}
      />
      <DeleteProjectDialog
        project={deleting}
        onClose={() => setDeleting(undefined)}
        onDeleted={setMessage}
      />
      {message && (
        <HStack
          role="status"
          position="fixed"
          bottom="6"
          right="6"
          left={{ base: "6", md: "auto" }}
          zIndex="toast"
          px="4"
          py="3"
          bg="shell.card"
          borderWidth="1px"
          borderColor="shell.border"
          rounded="12px"
          shadow="2xl"
          gap="3"
        >
          <Box color="shell.amber" display="flex">
            <ShellIcon name="check_circle" />
          </Box>
          <Text fontSize="12px" fontWeight="600">
            {message}
          </Text>
        </HStack>
      )}
    </Box>
  );
}
