// Meeting details modal with RSVP controls, .ics calendar download, Pub/Sub reminder trigger, edit & cancel.
import {
  Badge,
  Box,
  Button,
  CloseButton,
  Dialog,
  Flex,
  HStack,
  Portal,
  Stack,
  Text,
} from "@chakra-ui/react";
import { useState } from "react";
import { useAuth } from "@/app/auth-context";
import { useI18n } from "@/app/i18n-context";
import { ShellIcon } from "@/components/layout/shell-primitives";
import { calendarApi } from "@/lib/api";
import type { CalendarMeetingEvent, RsvpStatus } from "@/lib/api-types";

const rsvpBadge: Record<RsvpStatus, { label: string; bg: string; color: string }> = {
  accepted: { label: "Tham gia", bg: "#10b98126", color: "#34d399" },
  tentative: { label: "Có thể", bg: "shell.amberBg", color: "shell.amberText" },
  declined: { label: "Từ chối", bg: "#ef444426", color: "#f87171" },
  pending: { label: "Chờ phản hồi", bg: "shell.panel", color: "shell.muted" },
};

export function MeetingDetailDialog({
  projectId,
  meeting,
  onClose,
  onRsvp,
  onRemind,
  onEdit,
  onCancel,
}: {
  projectId: string;
  meeting: CalendarMeetingEvent | null;
  onClose: () => void;
  onRsvp: (meetingId: string, status: RsvpStatus) => void | Promise<void>;
  onRemind: (meetingId: string) => Promise<{
    reminderDispatched: boolean;
    deduplicated: boolean;
    recipientCount: number;
  }>;
  onEdit: (meeting: CalendarMeetingEvent) => void;
  onCancel: (meetingId: string) => void | Promise<void>;
}) {
  const { user } = useAuth();
  const { t } = useI18n();
  const [statusMessage, setStatusMessage] = useState("");

  const attendees = meeting?.attendees ?? [];
  const myAttendee = attendees.find((a) => a.userId === user?.id);

  async function handleRemind() {
    if (!meeting) return;
    const res = await onRemind(meeting.id);
    setStatusMessage(
      res.deduplicated
        ? "Nhắc lịch cho khung giờ này đã được gửi trước đó (chống trùng lặp Pub/Sub)."
        : `Đã phát nhắc lịch In-App + Email (.ics) tới ${res.recipientCount} thành viên.`,
    );
  }

  return (
    <Dialog.Root
      open={Boolean(meeting)}
      onOpenChange={({ open }) => {
        if (!open) {
          setStatusMessage("");
          onClose();
        }
      }}
      placement="center"
      size="lg"
    >
      <Portal>
        <Dialog.Backdrop bg="blackAlpha.800" backdropFilter="blur(4px)" />
        <Dialog.Positioner p="4">
          <Dialog.Content
            bg="shell.panel"
            color="shell.fg"
            borderWidth="1px"
            borderColor="shell.border"
            rounded="16px"
            maxW="560px"
            w="full"
            overflow="hidden"
            fontFamily="'Inter Variable', sans-serif"
          >
            {meeting && (
              <>
                <Dialog.Header
                  px="6"
                  py="4"
                  bg="shell.card"
                  borderBottomWidth="1px"
                  borderColor="shell.border"
                >
                  <Stack gap="1.5" pe="8">
                    <Badge bg="shell.amberBg" color="shell.amberText" w="fit-content" fontSize="10px">
                      {meeting.category}
                    </Badge>
                    <Dialog.Title fontSize="17px" fontWeight="700">
                      {meeting.title}
                    </Dialog.Title>
                    <Text fontSize="12px" fontFamily="mono" color="shell.muted">
                      {meeting.date} · {meeting.startTime} - {meeting.endTime}
                    </Text>
                  </Stack>
                </Dialog.Header>

                <Dialog.Body px="6" py="5">
                  <Stack gap="4">
                    {meeting.description && (
                      <Text fontSize="13px" color="shell.fg">
                        {meeting.description}
                      </Text>
                    )}

                    {meeting.meetLink && (
                      <Flex
                        p="3"
                        rounded="12px"
                        bg="shell.card"
                        borderWidth="1px"
                        borderColor="shell.border"
                        align="center"
                        justify="space-between"
                        gap="2"
                      >
                        <HStack gap="2" minW="0">
                          <ShellIcon name="videocam" size={18} />
                          <Text fontSize="12px" fontFamily="mono" color="shell.amberText" truncate>
                            {meeting.meetLink}
                          </Text>
                        </HStack>
                        <Button
                          asChild
                          size="xs"
                          bg="shell.amber"
                          color="shell.canvas"
                          fontWeight="700"
                        >
                          <a href={meeting.meetLink} target="_blank" rel="noreferrer">
                            Tham gia Meet
                          </a>
                        </Button>
                      </Flex>
                    )}

                    <Box>
                      <Text fontSize="11px" color="shell.subtle" textTransform="uppercase" fontWeight="700" mb="2">
                        Phản hồi tham dự (RSVP) của bạn
                      </Text>
                      <HStack gap="2" flexWrap="wrap">
                        {(["accepted", "tentative", "declined"] as const).map((status) => (
                          <Button
                            key={status}
                            size="xs"
                            variant="outline"
                            bg={myAttendee?.rsvpStatus === status ? rsvpBadge[status].bg : "shell.card"}
                            borderColor={
                              myAttendee?.rsvpStatus === status
                                ? "shell.amber"
                                : "shell.border"
                            }
                            color={
                              myAttendee?.rsvpStatus === status
                                ? rsvpBadge[status].color
                                : "shell.fg"
                            }
                            onClick={async () => {
                              await onRsvp(meeting.id, status);
                              setStatusMessage(`Đã cập nhật phản hồi: ${rsvpBadge[status].label}`);
                            }}
                          >
                            {rsvpBadge[status].label}
                          </Button>
                        ))}
                      </HStack>
                    </Box>

                    {attendees.length > 0 && (
                      <Box>
                        <Text fontSize="11px" color="shell.subtle" textTransform="uppercase" fontWeight="700" mb="2">
                          Người tham dự ({attendees.length})
                        </Text>
                        <Stack gap="1.5" maxH="160px" overflowY="auto">
                          {attendees.map((att) => {
                            const badge = rsvpBadge[att.rsvpStatus] ?? rsvpBadge.pending;
                            return (
                              <Flex
                                key={att.userId}
                                px="3"
                                py="2"
                                rounded="8px"
                                bg="shell.card"
                                justify="space-between"
                                align="center"
                                fontSize="12px"
                              >
                                <Text fontWeight="500">{att.fullName}</Text>
                                <Badge bg={badge.bg} color={badge.color} fontSize="10px">
                                  {badge.label}
                                </Badge>
                              </Flex>
                            );
                          })}
                        </Stack>
                      </Box>
                    )}

                    {statusMessage && (
                      <Text role="status" fontSize="12px" color="shell.amberText">
                        {statusMessage}
                      </Text>
                    )}

                    <Flex
                      gap="2"
                      pt="3"
                      borderTopWidth="1px"
                      borderColor="shell.border"
                      flexWrap="wrap"
                      justify="space-between"
                    >
                      <HStack gap="2" flexWrap="wrap">
                        <Button
                          asChild
                          size="xs"
                          variant="outline"
                          bg="shell.card"
                          borderColor="shell.border"
                          color="shell.fg"
                          gap="1"
                        >
                          <a
                            href={calendarApi.getMeetingIcsUrl(projectId, meeting.id)}
                            download={`${meeting.id}.ics`}
                          >
                            <ShellIcon name="download" size={14} />
                            {t("calendar.downloadIcs")}
                          </a>
                        </Button>
                        <Button
                          size="xs"
                          variant="outline"
                          bg="shell.card"
                          borderColor="shell.border"
                          color="shell.amberText"
                          gap="1"
                          onClick={() => void handleRemind()}
                        >
                          <ShellIcon name="notifications_active" size={14} />
                          {t("calendar.remindNow")}
                        </Button>
                      </HStack>
                      <HStack gap="2">
                        <Button
                          size="xs"
                          variant="ghost"
                          color="shell.fg"
                          onClick={() => onEdit(meeting)}
                        >
                          Sửa
                        </Button>
                        <Button
                          size="xs"
                          variant="ghost"
                          color="shell.unread"
                          onClick={() => void onCancel(meeting.id)}
                        >
                          {t("calendar.cancelMeeting")}
                        </Button>
                      </HStack>
                    </Flex>
                  </Stack>
                </Dialog.Body>

                <Dialog.CloseTrigger asChild position="absolute" top="3" right="3">
                  <CloseButton aria-label={t("common.close")} />
                </Dialog.CloseTrigger>
              </>
            )}
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
