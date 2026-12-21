// WYSIWYG rich-text chat composer with React Hook Form, true bold/italic/code formatting, and emoji picker.
import { Box, Button, Flex, Text, chakra } from "@chakra-ui/react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { ShellIcon } from "@/components/layout/shell-primitives";
import type { ChatMessage } from "@/lib/api-types";
import {
  hasEditorText,
  serializeEditorContent,
  stripRichFormatting,
} from "./chat-rich-text";
import { EmojiPicker } from "./emoji-picker";

type InlineFormat = "bold" | "italic" | "code";

interface ActiveFormats {
  bold: boolean;
  italic: boolean;
  code: boolean;
}

const FORMAT_BUTTONS: {
  format: InlineFormat;
  icon: string;
  label: string;
}[] = [
  { format: "bold", icon: "format_bold", label: "In đậm (Ctrl+B)" },
  { format: "italic", icon: "format_italic", label: "In nghiêng (Ctrl+I)" },
  { format: "code", icon: "code", label: "Mã nguồn (Ctrl+E)" },
];

// Find an ancestor matching any tag name inside the editor boundary.
function findFormatAncestor(
  node: Node | null,
  root: HTMLElement,
  tags: string[],
): HTMLElement | null {
  let current: Node | null = node;
  while (current && current !== root) {
    if (current.nodeType === Node.ELEMENT_NODE) {
      const el = current as HTMLElement;
      if (tags.includes(el.tagName.toLowerCase())) {
        return el;
      }
    }
    current = current.parentNode;
  }
  return null;
}

// Place caret at the end of a DOM node.
function moveCaretToEnd(target: Node) {
  const selection = window.getSelection();
  if (!selection) return;
  const range = document.createRange();
  range.selectNodeContents(target);
  range.collapse(false);
  selection.removeAllRanges();
  selection.addRange(range);
}

// Unwrap a formatting element while keeping its children in place.
function unwrapElement(el: HTMLElement) {
  const parent = el.parentNode;
  if (!parent) return;
  const lastChild = el.lastChild;
  while (el.firstChild) {
    parent.insertBefore(el.firstChild, el);
  }
  parent.removeChild(el);
  if (lastChild) {
    moveCaretToEnd(lastChild);
  }
}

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
  const { register, handleSubmit, reset, setValue } = useForm({
    defaultValues: { message: "" },
  });

  const editorRef = useRef<HTMLDivElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const [isEmpty, setIsEmpty] = useState(true);
  const [activeFormats, setActiveFormats] = useState<ActiveFormats>({
    bold: false,
    italic: false,
    code: false,
  });

  const placeholder = `Gửi tin nhắn tới ${isDirect ? channel : `#${channel}`}...`;

  const saveSelection = useCallback(() => {
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (!editor || !selection || selection.rangeCount === 0) return;
    const range = selection.getRangeAt(0);
    if (editor.contains(range.commonAncestorContainer)) {
      savedRangeRef.current = range.cloneRange();
    }
  }, []);

  const restoreSelection = useCallback((): Range | null => {
    const editor = editorRef.current;
    if (!editor) return null;
    editor.focus();
    const selection = window.getSelection();
    if (!selection) return null;

    if (selection.rangeCount > 0) {
      const current = selection.getRangeAt(0);
      if (editor.contains(current.commonAncestorContainer)) {
        return current;
      }
    }

    if (
      savedRangeRef.current &&
      editor.contains(savedRangeRef.current.commonAncestorContainer)
    ) {
      selection.removeAllRanges();
      selection.addRange(savedRangeRef.current);
      return savedRangeRef.current;
    }

    moveCaretToEnd(editor);
    return selection.rangeCount > 0 ? selection.getRangeAt(0) : null;
  }, []);

  // Recompute active toolbar states from both browser queryCommandState and DOM ancestry.
  const refreshFormats = useCallback(() => {
    const editor = editorRef.current;
    const selection = window.getSelection();
    if (!editor || !selection || selection.rangeCount === 0) {
      setActiveFormats({ bold: false, italic: false, code: false });
      return;
    }
    const anchor = selection.anchorNode;
    if (!anchor || !editor.contains(anchor)) return;

    let cmdBold = false;
    let cmdItalic = false;
    try {
      if (typeof document.queryCommandState === "function") {
        cmdBold = document.queryCommandState("bold");
        cmdItalic = document.queryCommandState("italic");
      }
    } catch {
      // Ignore queryCommandState errors in non-browser environments (e.g. jsdom)
    }

    setActiveFormats({
      bold: cmdBold || Boolean(findFormatAncestor(anchor, editor, ["strong", "b"])),
      italic: cmdItalic || Boolean(findFormatAncestor(anchor, editor, ["em", "i"])),
      code: Boolean(findFormatAncestor(anchor, editor, ["code"])),
    });
  }, []);

  useEffect(() => {
    const handleSelectionChange = () => {
      saveSelection();
      refreshFormats();
    };
    document.addEventListener("selectionchange", handleSelectionChange);
    return () => {
      document.removeEventListener("selectionchange", handleSelectionChange);
    };
  }, [saveSelection, refreshFormats]);

  // Keep RHF form state synchronized with the contentEditable rich-text surface.
  const syncFromEditor = useCallback(
    (notifyTyping = true) => {
      const editor = editorRef.current;
      if (!editor) return;
      const serialized = serializeEditorContent(editor);
      const hasContent = hasEditorText(editor);
      setIsEmpty(!hasContent);
      setValue("message", serialized, { shouldDirty: true });
      if (notifyTyping) {
        onTyping?.(hasContent);
      }
    },
    [onTyping, setValue],
  );

  // Wrap or toggle a tag around the current selection, or start typing inside it when collapsed.
  const toggleDomTag = useCallback(
    (tagName: "strong" | "em" | "code", matchTags: string[]) => {
      const editor = editorRef.current;
      const range = restoreSelection();
      const selection = window.getSelection();
      if (!editor || !range || !selection) return;

      const existing = findFormatAncestor(
        range.commonAncestorContainer,
        editor,
        matchTags,
      );
      if (existing) {
        if (range.collapsed) {
          // Exit the current formatting element by placing a caret right after it.
          const exitText = document.createTextNode("\u200B");
          existing.parentNode?.insertBefore(exitText, existing.nextSibling);
          const nextRange = document.createRange();
          nextRange.setStart(exitText, 1);
          nextRange.collapse(true);
          selection.removeAllRanges();
          selection.addRange(nextRange);
        } else {
          unwrapElement(existing);
        }
        return;
      }

      const wrapper = document.createElement(tagName);
      if (range.collapsed) {
        const placeholderNode = document.createTextNode("\u200B");
        wrapper.appendChild(placeholderNode);
        range.insertNode(wrapper);
        const nextRange = document.createRange();
        nextRange.setStart(placeholderNode, 1);
        nextRange.collapse(true);
        selection.removeAllRanges();
        selection.addRange(nextRange);
      } else {
        const fragment = range.extractContents();
        wrapper.appendChild(fragment);
        range.insertNode(wrapper);
        const nextRange = document.createRange();
        nextRange.selectNodeContents(wrapper);
        selection.removeAllRanges();
        selection.addRange(nextRange);
      }
    },
    [restoreSelection],
  );

  // Apply real WYSIWYG bold, italic, or inline code formatting without injecting markdown characters.
  const applyFormat = useCallback(
    (format: InlineFormat) => {
      restoreSelection();
      if (format === "code") {
        toggleDomTag("code", ["code"]);
      } else {
        let handledByExecCommand = false;
        try {
          if (typeof document.execCommand === "function") {
            handledByExecCommand = document.execCommand(format, false);
          }
        } catch {
          handledByExecCommand = false;
        }
        if (!handledByExecCommand) {
          if (format === "bold") {
            toggleDomTag("strong", ["strong", "b"]);
          } else {
            toggleDomTag("em", ["em", "i"]);
          }
        }
      }
      saveSelection();
      syncFromEditor(false);
      refreshFormats();
    },
    [restoreSelection, toggleDomTag, saveSelection, syncFromEditor, refreshFormats],
  );

  // Insert plain text or emoji cleanly at the active/saved caret range.
  const insertTextAtCursor = useCallback(
    (text: string) => {
      const editor = editorRef.current;
      const range = restoreSelection();
      const selection = window.getSelection();
      if (!editor || !range || !selection) return;

      range.deleteContents();
      const textNode = document.createTextNode(text);
      range.insertNode(textNode);

      const nextRange = document.createRange();
      nextRange.setStartAfter(textNode);
      nextRange.collapse(true);
      selection.removeAllRanges();
      selection.addRange(nextRange);

      saveSelection();
      syncFromEditor(true);
      refreshFormats();
    },
    [restoreSelection, saveSelection, syncFromEditor, refreshFormats],
  );

  // Insert a clean visual line break on Shift+Enter across all browsers and test environments.
  const insertLineBreak = useCallback(() => {
    const editor = editorRef.current;
    const range = restoreSelection();
    const selection = window.getSelection();
    if (!editor || !range || !selection) return;

    range.deleteContents();
    const br = document.createElement("br");
    const spacer = document.createTextNode("\u200B");
    range.insertNode(spacer);
    range.insertNode(br);

    const nextRange = document.createRange();
    nextRange.setStart(spacer, 1);
    nextRange.collapse(true);
    selection.removeAllRanges();
    selection.addRange(nextRange);

    saveSelection();
    syncFromEditor(true);
  }, [restoreSelection, saveSelection, syncFromEditor]);

  const onSubmitForm = (event?: FormEvent) => {
    void handleSubmit(({ message }) => {
      const editor = editorRef.current;
      const content = editor ? serializeEditorContent(editor) : message.trim();
      if (!content) return;
      onTyping?.(false);
      onSend(content);
      if (editor) {
        editor.innerHTML = "";
      }
      savedRangeRef.current = null;
      setIsEmpty(true);
      setActiveFormats({ bold: false, italic: false, code: false });
      reset({ message: "" });
      editor?.focus();
    })(event);
  };

  return (
    <chakra.form
      onSubmit={onSubmitForm}
      p={{ base: "3", md: "4" }}
      bg="#0f1623"
      borderTop="1px solid #1f293db3"
      flexShrink="0"
    >
      <input type="hidden" {...register("message")} />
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
                {stripRichFormatting(replyTo.content)}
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

        <Box position="relative">
          {isEmpty && (
            <Text
              position="absolute"
              top="1"
              left="2"
              right="2"
              pointerEvents="none"
              color="#9ca3af99"
              fontSize="14px"
              lineHeight="22px"
              userSelect="none"
              truncate
            >
              {placeholder}
            </Text>
          )}
          <Box
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-multiline="true"
            aria-label="Tin nhắn"
            data-placeholder={placeholder}
            minH="52px"
            maxH="160px"
            overflowY="auto"
            px="2"
            py="1"
            color="white"
            fontSize="14px"
            lineHeight="22px"
            whiteSpace="pre-wrap"
            wordBreak="break-word"
            outline="none"
            css={{
              "& strong, & b": { fontWeight: 700 },
              "& em, & i": { fontStyle: "italic" },
              "& code": {
                fontFamily: "'JetBrains Mono Variable', monospace",
                fontSize: "0.88em",
                padding: "1px 6px",
                borderRadius: "6px",
                background: "rgba(0, 0, 0, 0.38)",
                border: "1px solid rgba(255, 255, 255, 0.16)",
                color: "#ffc174",
              },
            }}
            onInput={() => {
              saveSelection();
              syncFromEditor(true);
              refreshFormats();
            }}
            onBlur={() => {
              saveSelection();
              onTyping?.(false);
            }}
            onKeyUp={() => {
              saveSelection();
              refreshFormats();
            }}
            onMouseUp={() => {
              saveSelection();
              refreshFormats();
            }}
            onPaste={(event) => {
              event.preventDefault();
              const plain = event.clipboardData.getData("text/plain");
              if (plain) {
                insertTextAtCursor(plain);
              }
            }}
            onKeyDown={(event) => {
              if ((event.ctrlKey || event.metaKey) && !event.altKey) {
                const key = event.key.toLowerCase();
                if (key === "b") {
                  event.preventDefault();
                  applyFormat("bold");
                  return;
                }
                if (key === "i") {
                  event.preventDefault();
                  applyFormat("italic");
                  return;
                }
                if (key === "e") {
                  event.preventDefault();
                  applyFormat("code");
                  return;
                }
              }

              if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                event.preventDefault();
                if (event.shiftKey) {
                  insertLineBreak();
                } else {
                  onSubmitForm();
                }
              }
            }}
          />
        </Box>

        <Flex
          align="center"
          justify="space-between"
          mt="2"
          pt="2"
          borderTop="1px solid #1f293d"
          gap="1"
        >
          <Flex gap="1" align="center" flexWrap="wrap">
            {FORMAT_BUTTONS.map(({ format, icon, label }) => {
              const isActive = activeFormats[format];
              return (
                <Button
                  key={format}
                  type="button"
                  variant="plain"
                  aria-label={label}
                  aria-pressed={isActive}
                  title={label}
                  minW="0"
                  h="30px"
                  px="1.5"
                  color={isActive ? "shell.amber" : "shell.muted"}
                  bg={isActive ? "shell.amberBg" : "transparent"}
                  rounded="lg"
                  _hover={{ bg: "#1f293d", color: "white" }}
                  onMouseDown={(event) => {
                    // Prevent editor blur so active text selection stays intact.
                    event.preventDefault();
                  }}
                  onClick={() => applyFormat(format)}
                >
                  <ShellIcon name={icon} size={18} />
                </Button>
              );
            })}

            <EmojiPicker
              onBeforeOpen={saveSelection}
              onSelect={(emoji) => insertTextAtCursor(emoji)}
            />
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
          xuống dòng ·{" "}
          <Box as="strong" fontFamily="mono" color="white">
            Ctrl + B / I
          </Box>{" "}
          định dạng
        </Text>
      </Flex>
    </chakra.form>
  );
}
