// Categorized emoji picker popover for the Team Chat composer.
import {
  Box,
  Button,
  Flex,
  Popover,
  Portal,
  SimpleGrid,
  Text,
} from "@chakra-ui/react";
import { useState } from "react";
import { ShellIcon } from "@/components/layout/shell-primitives";

interface EmojiCategory {
  id: string;
  label: string;
  icon: string;
  emojis: string[];
}

const EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: "smileys",
    label: "Biểu cảm",
    icon: "😀",
    emojis: [
      "😀", "😃", "😄", "😁", "😆", "😂", "🤣", "😊",
      "😇", "🙂", "😉", "😍", "🥰", "😘", "😋", "😎",
      "🤩", "🥳", "🤔", "🤨", "😮", "😢", "😭", "🤯",
    ],
  },
  {
    id: "gestures",
    label: "Cử chỉ & Cảm xúc",
    icon: "👍",
    emojis: [
      "👍", "👎", "👏", "🙌", "🤝", "🙏", "👋", "💪",
      "✌️", "🤞", "👌", "🫡", "👀", "❤️", "🧡", "💛",
      "🔥", "⭐", "✨", "💯", "🎉", "🚀", "💥", "🫶",
    ],
  },
  {
    id: "work",
    label: "Công việc & Dev",
    icon: "💻",
    emojis: [
      "💻", "🖥️", "📱", "⚙️", "🛠️", "🐛", "✅", "❌",
      "⚠️", "📌", "📋", "📅", "⏰", "📊", "📈", "📝",
      "💡", "🔔", "📎", "🔗", "🔒", "🧪", "📦", "🚢",
    ],
  },
  {
    id: "fun",
    label: "Biểu tượng",
    icon: "🎯",
    emojis: [
      "🎯", "🏆", "🥇", "☕", "🍕", "🧋", "🎵", "🎨",
      "📸", "🌈", "⚡", "☀️", "🌙", "🍀", "🎁", "💬",
    ],
  },
];

export function EmojiPicker({
  onSelect,
  onBeforeOpen,
}: {
  onSelect: (emoji: string) => void;
  onBeforeOpen?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [activeCategoryId, setActiveCategoryId] = useState(EMOJI_CATEGORIES[0].id);

  const activeCategory =
    EMOJI_CATEGORIES.find((cat) => cat.id === activeCategoryId) ??
    EMOJI_CATEGORIES[0];

  return (
    <Popover.Root
      open={open}
      onOpenChange={({ open: nextOpen }) => {
        if (nextOpen) onBeforeOpen?.();
        setOpen(nextOpen);
      }}
      positioning={{ placement: "top-start", gutter: 8 }}
    >
      <Popover.Trigger asChild>
        <Button
          type="button"
          variant="plain"
          aria-label="Biểu tượng cảm xúc"
          title="Chọn biểu tượng cảm xúc"
          minW="0"
          h="30px"
          px="1.5"
          color={open ? "shell.amber" : "shell.muted"}
          bg={open ? "shell.amberBg" : "transparent"}
          rounded="lg"
          _hover={{ bg: "#1f293d", color: "white" }}
          onMouseDown={(event) => {
            event.preventDefault();
            onBeforeOpen?.();
          }}
        >
          <ShellIcon name="sentiment_satisfied" size={18} />
        </Button>
      </Popover.Trigger>
      <Portal>
        <Popover.Positioner>
          <Popover.Content
            w="312px"
            p="0"
            bg="shell.panel"
            color="shell.fg"
            borderWidth="1px"
            borderColor="shell.border"
            rounded="14px"
            shadow="0 16px 32px #00000088"
            overflow="hidden"
            fontFamily="'Inter Variable', sans-serif"
            aria-label="Bảng biểu tượng cảm xúc"
          >
            {/* Category tab bar */}
            <Flex
              px="2"
              py="1.5"
              gap="1"
              bg="shell.card"
              borderBottomWidth="1px"
              borderColor="shell.border"
              role="tablist"
              aria-label="Danh mục biểu tượng"
            >
              {EMOJI_CATEGORIES.map((category) => {
                const isActive = category.id === activeCategory.id;
                return (
                  <Button
                    key={category.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={category.label}
                    title={category.label}
                    size="xs"
                    flex="1"
                    h="30px"
                    variant="ghost"
                    rounded="8px"
                    bg={isActive ? "shell.amberBg" : "transparent"}
                    borderWidth="1px"
                    borderColor={isActive ? "shell.amberBorder" : "transparent"}
                    fontSize="15px"
                    _hover={{ bg: isActive ? "shell.amberBg" : "shell.panel" }}
                    onClick={() => setActiveCategoryId(category.id)}
                  >
                    {category.icon}
                  </Button>
                );
              })}
            </Flex>

            <Box px="3" pt="2" pb="1">
              <Text
                fontSize="11px"
                fontWeight="600"
                color="shell.muted"
                textTransform="uppercase"
                letterSpacing="0.04em"
              >
                {activeCategory.label}
              </Text>
            </Box>

            <SimpleGrid columns={8} gap="1" px="2.5" pb="2.5" maxH="210px" overflowY="auto">
              {activeCategory.emojis.map((emoji) => (
                <Button
                  key={emoji}
                  type="button"
                  variant="ghost"
                  aria-label={`Chèn biểu tượng ${emoji}`}
                  minW="0"
                  h="34px"
                  p="0"
                  rounded="8px"
                  fontSize="18px"
                  lineHeight="1"
                  _hover={{
                    bg: "shell.card",
                    transform: "scale(1.15)",
                  }}
                  transition="transform 100ms ease"
                  onClick={() => {
                    onSelect(emoji);
                    setOpen(false);
                  }}
                >
                  {emoji}
                </Button>
              ))}
            </SimpleGrid>
          </Popover.Content>
        </Popover.Positioner>
      </Portal>
    </Popover.Root>
  );
}
