// Four divided summary cells from the Stitch projects screen.
import { Box, Flex, Grid, HStack, Text } from "@chakra-ui/react";
import type { ProjectSummary } from "@/app/types";
import { useWorkspace } from "@/app/workspace-context";
import { ShellIcon } from "@/components/layout/shell-primitives";
import { catalogPanel } from "./catalog-styles";

export function CatalogMetrics({ projects }: { projects: ProjectSummary[] }) {
  const { workspace } = useWorkspace();
  const metrics = [
    {
      label: "Tổng số dự án",
      count: projects.length,
      unit: "không gian",
      icon: "folder_managed",
      color: "shell.fg",
      iconColor: "shell.amberText",
      bg: "shell.card",
      border: "shell.border",
      unitColor: "shell.muted",
    },
    {
      label: "Đang hoạt động",
      count: projects.filter((p) => p.status === "active").length,
      unit: "đang tiến hành",
      icon: "bolt",
      color: "shell.amber",
      iconColor: "shell.amber",
      bg: "shell.amberBg",
      border: "shell.amberBorder",
      unitColor: "shell.amber",
    },
    {
      label: "Đã hoàn thành",
      count: projects.filter((p) => p.status === "done").length,
      unit: "nghiệm thu",
      icon: "task_alt",
      color: "#34d399",
      iconColor: "#34d399",
      bg: "#10b98126",
      border: "#10b9814d",
      unitColor: "#34d399",
    },
    {
      label: "Tổng nhân sự",
      count: workspace.memberCount,
      unit: "thành viên nhóm",
      icon: "diversity_3",
      color: "shell.fg",
      iconColor: "#38bdf8",
      bg: "#0ea5e926",
      border: "#0ea5e94d",
      unitColor: "#38bdf8",
    },
  ];
  return (
    <Grid
      as="section"
      aria-label="Thống kê dự án"
      {...catalogPanel}
      p={{ base: "3", md: "5" }}
      templateColumns={{
        base: "repeat(2, minmax(0,1fr))",
        md: "repeat(4,minmax(0,1fr))",
      }}
      shadow="lg"
    >
      {metrics.map((metric, index) => (
        <Flex
          key={metric.label}
          direction={{ base: "column", md: "row" }}
          align={{ base: "start", md: "center" }}
          gap={{ base: "2", md: "4" }}
          px={{ base: "2", md: index === 0 ? "2" : "4" }}
          py={{ base: "2", md: "0" }}
          borderLeftWidth={index ? "1px" : "0"}
          borderColor="shell.border"
          minW="0"
        >
          <Flex
            boxSize="11"
            rounded="12px"
            bg={metric.bg}
            borderWidth="1px"
            borderColor={metric.border}
            color={metric.iconColor}
            align="center"
            justify="center"
            flexShrink="0"
          >
            <ShellIcon name={metric.icon} />
          </Flex>
          <Box>
            <Text
              fontSize="11px"
              lineHeight="16.5px"
              textTransform="uppercase"
              letterSpacing="0.05em"
              fontWeight="600"
              color="shell.muted"
            >
              {metric.label}
            </Text>
            <HStack align="baseline" gap="2" mt="0.5" flexWrap="wrap">
              <Text
                fontSize="24px"
                lineHeight="32px"
                fontWeight="700"
                fontFamily="'Plus Jakarta Sans Variable', sans-serif"
                color={metric.color}
              >
                {String(metric.count).padStart(2, "0")}
              </Text>
              <Text
                fontSize="11px"
                lineHeight="16.5px"
                color={metric.unitColor}
              >
                {metric.unit}
              </Text>
            </HStack>
          </Box>
        </Flex>
      ))}
    </Grid>
  );
}
