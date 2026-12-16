// Route metadata is the single source for labels and project sections.
import {
  CalendarDays,
  ChartNoAxesCombined,
  Columns3,
  MessagesSquare,
} from "lucide-react";
import type { NavigationItem } from "./types";
export const navigation: NavigationItem[] = [
  {
    path: "board",
    label: "Bảng công việc",
    description:
      "Sắp xếp công việc và theo dõi tiến độ của nhóm trên bảng Kanban.",
    icon: Columns3,
  },
  {
    path: "chat",
    label: "Trò chuyện",
    description: "Trao đổi ý tưởng và giữ các cuộc thảo luận trong cùng dự án.",
    icon: MessagesSquare,
  },
  {
    path: "calendar",
    label: "Lịch & Cuộc họp",
    description: "Theo dõi hạn công việc và lên lịch gặp gỡ cùng cả nhóm.",
    icon: CalendarDays,
  },
  {
    path: "overview",
    label: "Tổng quan dự án",
    description: "Nắm bắt tiến độ và những hoạt động quan trọng của dự án.",
    icon: ChartNoAxesCombined,
  },
];
