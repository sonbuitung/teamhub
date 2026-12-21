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
import {
  modalBackdropProps,
  modalBodyProps,
  modalCloseButtonProps,
  modalContentProps,
  modalFooterProps,
  modalGhostButtonProps,
  modalHeaderProps,
  modalOutlineButtonProps,
  modalPrimaryButtonProps,
  modalSectionLabelProps,
} from "@/components/ui/app-modal";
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
  canManage = true,
  onClose,
  onRsvp,
  onRemind,
  onEdit,
  onCancel,
}: {
  projectId: string;
  meeting: CalendarMeetingEvent | null;
  canManage?: boolean;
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
        <Dialog.Backdrop {...modalBackdropProps} />
        <Dialog.Positioner p="4">
          <Dialog.Content {...modalContentProps} maxW="580px">
            {meeting && (
              <>
                <Dialog.Header {...modalHeaderProps}>
                  <Stack gap="1.5" pe="10">
                    <Badge
                      bg="shell.amberBg"
                      color="shell.amberText"
                      borderWidth="1px"
                      borderColor="shell.amberBorder"
                      w="fit-content"
                      px="2"
                      py="0.5"
                      rounded="6px"
                      fontSize="10.5px"
                    >
                      {meeting.category}
                    </Badge>
                    <Dialog.Title fontSize="18px" fontWeight="700" lineHeight="1.35">
                      {meeting.title}
                    </Dialog.Title>
                    <HStack gap="1.5" color="shell.muted" fontSize="12px" fontFamily="mono">
                      <ShellIcon name="schedule" size={14} />
                      <Text>
                        {meeting.date} · {meeting.startTime} - {meeting.endTime}
                      </Text>
                    </HStack>
                  </Stack>
                </Dialog.Header>

                <Dialog.Body {...modalBodyProps}>
                  <Stack gap="5">
                    {meeting.description && (
                      <Stack gap="1.5">
                        <Text {...modalSectionLabelProps}>Nội dung cuộc họp</Text>
                        <Box
                          p="3.5"
                          rounded="12px"
                          bg="shell.card"
                          borderWidth="1px"
                          borderColor="shell.border"
                        >
                          <Text fontSize="13px" lineHeight="1.6" color="shell.fg">
                            {meeting.description}
                          </Text>
                        </Box>
                      </Stack>
                    )}

                    {meeting.meetLink && (
                      <Flex
                        p="3.5"
                        rounded="12px"
                        bg="#0e1422"
                        borderWidth="1px"
                        borderColor="shell.border"
                        align="center"
                        justify="space-between"
                        gap="3"
                      >
                        <HStack gap="2" minW="0" color="shell.amberText">
                          <ShellIcon name="videocam" size={18} />
                          <Text fontSize="12px" fontFamily="mono" truncate>
                            {meeting.meetLink}
                          </Text>
                        </HStack>
                        <Button
                          asChild
                          size="xs"
                          {...modalPrimaryButtonProps}
                          flexShrink="0"
                        >
                          <a href={meeting.meetLink} target="_blank" rel="noreferrer">
                            Tham gia Meet
                          </a>
                        </Button>
                      </Flex>
                    )}

                    <Stack gap="2">
                      <Text {...modalSectionLabelProps}>
                        Phản hồi tham dự (RSVP) của bạn
                      </Text>
                      <HStack gap="2" flexWrap="wrap">
                        {(["accepted", "tentative", "declined"] as const).map((status) => (
                          <Button
                            key={status}
                            size="xs"
                            {...modalOutlineButtonProps}
                            bg={
                              myAttendee?.rsvpStatus === status
                                ? rsvpBadge[status].bg
                                : "shell.card"
                            }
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
                              setStatusMessage(
                                `Đã cập nhật phản hồi: ${rsvpBadge[status].label}`,
                              );
                            }}
                          >
                            {rsvpBadge[status].label}
                          </Button>
                        ))}
                      </HStack>
                    </Stack>

                    {attendees.length > 0 && (
                      <Stack gap="2">
                        <Text {...modalSectionLabelProps}>
                          Người tham dự ({attendees.length})
                        </Text>
                        <Stack gap="1.5" maxH="160px" overflowY="auto">
                          {attendees.map((att) => {
                            const badge = rsvpBadge[att.rsvpStatus] ?? rsvpBadge.pending;
                            return (
                              <Flex
                                key={att.userId}
                                px="3.5"
                                py="2"
                                rounded="10px"
                                bg="shell.card"
                                borderWidth="1px"
                                borderColor="shell.border"
                                justify="space-between"
                                align="center"
                                fontSize="12.5px"
                              >
                                <Text fontWeight="500">{att.fullName}</Text>
                                <Badge bg={badge.bg} color={badge.color} fontSize="10px">
                                  {badge.label}
                                </Badge>
                              </Flex>
                            );
                          })}
                        </Stack>
                      </Stack>
                    )}

                    {statusMessage && (
                      <Text role="status" fontSize="12px" color="shell.amberText">
                        {statusMessage}
                      </Text>
                    )}
                  </Stack>
                </Dialog.Body>

                <Dialog.Footer
                  {...modalFooterProps}
                  justifyContent="space-between"
                  flexWrap="wrap"
                >
                  <HStack gap="2" flexWrap="wrap">
                    <Button
                      asChild
                      size="xs"
                      {...modalOutlineButtonProps}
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
                      {...modalOutlineButtonProps}
                      color="shell.amberText"
                      gap="1"
                      onClick={() => void handleRemind()}
                    >
                      <ShellIcon name="notifications_active" size={14} />
                      {t("calendar.remindNow")}
                    </Button>
                  </HStack>
                  {canManage && (
                    <HStack gap="2">
                      <Button
                        size="xs"
                        {...modalGhostButtonProps}
                        color="shell.unread"
                        _hover={{ bg: "#ef44441f", color: "#fca5a5" }}
                        onClick={() => void onCancel(meeting.id)}
                      >
                        {t("calendar.cancelMeeting")}
                      </Button>
                      <Button
                        size="xs"
                        {...modalPrimaryButtonProps}
                        onClick={() => onEdit(meeting)}
                      >
                        Sửa
                      </Button>
                    </HStack>
                  )}
                </Dialog.Footer>

                <Dialog.CloseTrigger asChild position="absolute" top="3.5" right="4">
                  <CloseButton
                    {...modalCloseButtonProps}
                    aria-label={t("common.close")}
                  />
                </Dialog.CloseTrigger>
              </>
            )}
          </Dialog.Content>
        </Dialog.Positioner>
      </Portal>
    </Dialog.Root>
  );
}
