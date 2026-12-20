// React Hook Form keeps typing local to the composer with reply preview and typing indicator callbacks.
import { Box, Button, Flex, Text, Textarea, chakra } from "@chakra-ui/react";
import { useForm } from "react-hook-form";
import { ShellIcon } from "@/components/layout/shell-primitives";
import type { ChatMessage } from "@/lib/api-types";

const tools = [
  ["format_bold", "In đậm (Ctrl+B)", "**"],
  ["format_italic", "In nghiêng (Ctrl+I)", "_"],
  ["code", "Chèn Code block", "```"],
  ["sentiment_satisfied", "Biểu tượng cảm xúc", "😊"],
];

export function ChatComposer({
  channel,
  isDirect = false,
  replyTo,
  onCancelReply,
  onSend,
  onTyping,
}: {
  channel: string;
  isDirect?: boolean;
  replyTo?: ChatMessage | null;
  onCancelReply?: () => void;
  onSend: (value: string) => void;
  onTyping?: (isTyping: boolean) => void;
}) {
  const { register, handleSubmit, reset, getValues, setValue, setFocus } =
    useForm({ defaultValues: { message: "" } });

  const messageField = register("message");

  const submit = handleSubmit(({ message }) => {
    if (!message.trim()) return;
    onTyping?.(false);
    onSend(message.trim());
    reset();
    setFocus("message");
  });

  return (
    <chakra.form
      onSubmit={submit}
      p={{ base: "3", md: "4" }}
      bg="#0f1623"
      borderTop="1px solid #1f293db3"
      flexShrink="0"
    >
      <Box
        maxW="1024px"
        mx="auto"
        rounded="16px"
        bg="shell.card"
        border="1px solid #28344d"
        p="3"
        shadow="0 10px 15px #0006"
        _focusWithin={{ borderColor: "shell.amber" }}
      >
        {replyTo && (
          <Flex
            align="center"
            justify="space-between"
            gap="2"
            mb="2"
            px="3"
            py="1.5"
            rounded="8px"
            bg="shell.panel"
            borderLeftWidth="3px"
            borderLeftColor="shell.amber"
            fontSize="12px"
          >
            <Box minW="0">
              <Text fontWeight="700" color="shell.amberText" fontSize="11px">
                Đang trả lời {replyTo.senderName}
              </Text>
              <Text color="shell.muted" truncate>
                {replyTo.content}
              </Text>
            </Box>
            <Button
              type="button"
              size="xs"
              variant="ghost"
              color="shell.muted"
              aria-label="Hủy trả lời"
              onClick={onCancelReply}
            >
              <ShellIcon name="close" size={14} />
            </Button>
          </Flex>
        )}

        <Textarea
          {...messageField}
          onChange={(event) => {
            void messageField.onChange(event);
            onTyping?.(event.target.value.trim().length > 0);
          }}
          onBlur={(event) => {
            void messageField.onBlur(event);
            onTyping?.(false);
          }}
          aria-label="Tin nhắn"
          placeholder={`Gửi tin nhắn tới ${isDirect ? channel : `#${channel}`}...`}
          rows={2}
          mb="1"
          resize="none"
          minH="52px"
          px="2"
          py="1"
          bg="transparent"
          color="white"
          border="0"
          fontSize="14px"
          lineHeight="22px"
          _placeholder={{ color: "#9ca3af99" }}
          _focusVisible={{ outline: "none" }}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              void submit();
            }
          }}
        />
        <Flex
          align="center"
          justify="space-between"
          mt="2"
          pt="2"
          borderTop="1px solid #1f293d"
          gap="1"
        >
          <Flex gap="1" flexWrap="wrap">
            {tools.map(([icon, label, insert]) => (
              <Button
                key={icon}
                type="button"
                variant="plain"
                aria-label={label}
                title={label}
                minW="0"
                h="30px"
                p="1.5"
                color="shell.muted"
                rounded="lg"
                _hover={{ bg: "#1f293d", color: "white" }}
                onClick={() => {
                  setValue("message", getValues("message") + insert);
                  setFocus("message");
                }}
              >
                <ShellIcon name={icon} size={18} />
              </Button>
            ))}
          </Flex>
          <Button
            type="submit"
            bg="shell.amber"
            color="black"
            rounded="10px"
            px="4"
            h="36px"
            fontSize="12px"
            fontWeight="700"
            gap="1.5"
            _hover={{ bg: "shell.amberHover" }}
          >
            Gửi <ShellIcon name="send" size={16} />
          </Button>
        </Flex>
      </Box>
      <Flex
        maxW="1024px"
        mx="auto"
        px="2"
        mt="1.5"
        justify="space-between"
        color="#9ca3afb3"
        fontSize="11px"
      >
        <Text>
          <Box as="strong" fontFamily="mono" color="white">
            Enter
          </Box>{" "}
          để gửi ·{" "}
          <Box as="strong" fontFamily="mono" color="white">
            Shift + Enter
          </Box>{" "}
          xuống dòng
        </Text>
      </Flex>
    </chakra.form>
  );
}
