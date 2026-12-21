// Safe rich-text serialization, plain-text extraction, and XSS-safe React rendering for Team Chat messages.
import { Box } from "@chakra-ui/react";
import type { ReactNode } from "react";

const ZERO_WIDTH_SPACE_RE = /\u200B/g;
const ALLOWED_INLINE_TAG_RE = /<(\/?)(strong|b|em|i|code|br)\s*\/?>/gi;
const ESCAPED_TAG_TEXT_RE = /<(\/?)(strong|b|em|i|code|br)\b/gi;

// Normalize a text node from contentEditable so literal allowed tag strings aren't confused with markup.
function normalizeTextNode(text: string): string {
  return text
    .replace(ZERO_WIDTH_SPACE_RE, "")
    .replace(ESCAPED_TAG_TEXT_RE, "&lt;$1$2");
}

// Recursively serialize a contentEditable DOM subtree into plain text + minimal whitelisted formatting tags.
function serializeNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return normalizeTextNode(node.textContent ?? "");
  }
  if (node.nodeType !== Node.ELEMENT_NODE) {
    return "";
  }

  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();

  if (tag === "br") {
    return "\n";
  }

  const inner = Array.from(el.childNodes).map(serializeNode).join("");

  if (tag === "b" || tag === "strong") {
    return inner ? `<strong>${inner}</strong>` : "";
  }
  if (tag === "i" || tag === "em") {
    return inner ? `<em>${inner}</em>` : "";
  }
  if (tag === "code") {
    return inner ? `<code>${inner}</code>` : "";
  }
  if (tag === "span") {
    const fw = el.style.fontWeight;
    const fs = el.style.fontStyle;
    let wrapped = inner;
    if (wrapped && (fw === "bold" || Number(fw) >= 600)) {
      wrapped = `<strong>${wrapped}</strong>`;
    }
    if (wrapped && fs === "italic") {
      wrapped = `<em>${wrapped}</em>`;
    }
    return wrapped;
  }

  return inner;
}

/**
 * Serialize a contentEditable root element into a clean message string.
 * Plain unformatted text stays plain text; formatted spans use only <strong>, <em>, <code> and newlines.
 */
export function serializeEditorContent(root: HTMLElement): string {
  const parts: string[] = [];
  const children = Array.from(root.childNodes);

  children.forEach((child, index) => {
    if (child.nodeType === Node.ELEMENT_NODE) {
      const tag = (child as HTMLElement).tagName.toLowerCase();
      if (tag === "div" || tag === "p") {
        // Browser line breaks in contentEditable create sibling <div>/<p> blocks.
        if (index > 0 && parts.length > 0 && !parts[parts.length - 1].endsWith("\n")) {
          parts.push("\n");
        }
        const blockContent = Array.from(child.childNodes).map(serializeNode).join("");
        // An empty <div><br></div> represents a single empty line.
        parts.push(blockContent === "\n" ? "\n" : blockContent);
        return;
      }
    }
    parts.push(serializeNode(child));
  });

  // Remove a single trailing newline often left by browser <br> inside contentEditable.
  return parts.join("").replace(ZERO_WIDTH_SPACE_RE, "").replace(/\r\n/g, "\n").trim();
}

/**
 * Strip whitelisted chat formatting tags to plain text for reply previews or summaries.
 */
export function stripRichFormatting(content: string): string {
  return content
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/?(?:strong|b|em|i|code)>/gi, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

/**
 * Check whether an editor element has any meaningful visible text (ignoring zero-width spaces).
 */
export function hasEditorText(root: HTMLElement | null): boolean {
  if (!root) return false;
  return (root.textContent ?? "").replace(ZERO_WIDTH_SPACE_RE, "").trim().length > 0;
}

type FormatTag = "strong" | "em" | "code";

function normalizeTagName(raw: string): FormatTag | "br" {
  const lower = raw.toLowerCase();
  if (lower === "b" || lower === "strong") return "strong";
  if (lower === "i" || lower === "em") return "em";
  if (lower === "code") return "code";
  return "br";
}

function unescapeInlineText(text: string): string {
  return text.replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

interface RichNode {
  type: "text" | FormatTag | "br";
  text?: string;
  children?: RichNode[];
}

// Parse a message string into a safe AST supporting nested strong/em/code and br tags without innerHTML.
function parseRichAst(content: string): RichNode[] {
  const root: RichNode[] = [];
  const stack: { tag: FormatTag; children: RichNode[] }[] = [];

  const currentChildren = () =>
    stack.length > 0 ? stack[stack.length - 1].children : root;

  let cursor = 0;
  ALLOWED_INLINE_TAG_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = ALLOWED_INLINE_TAG_RE.exec(content)) !== null) {
    if (match.index > cursor) {
      currentChildren().push({
        type: "text",
        text: unescapeInlineText(content.slice(cursor, match.index)),
      });
    }

    const isClosing = match[1] === "/";
    const normalized = normalizeTagName(match[2]);

    if (normalized === "br") {
      currentChildren().push({ type: "br" });
    } else if (!isClosing) {
      stack.push({ tag: normalized, children: [] });
    } else {
      // Find matching open tag from top of stack; if unmatched, render literally.
      let matchIdx = -1;
      for (let i = stack.length - 1; i >= 0; i -= 1) {
        if (stack[i].tag === normalized) {
          matchIdx = i;
          break;
        }
      }
      if (matchIdx === -1) {
        currentChildren().push({ type: "text", text: match[0] });
      } else {
        while (stack.length > matchIdx) {
          const popped = stack.pop()!;
          currentChildren().push({
            type: popped.tag,
            children: popped.children,
          });
        }
      }
    }

    cursor = match.index + match[0].length;
  }

  if (cursor < content.length) {
    currentChildren().push({
      type: "text",
      text: unescapeInlineText(content.slice(cursor)),
    });
  }

  // Close any unclosed formatting tags gracefully.
  while (stack.length > 0) {
    const popped = stack.pop()!;
    currentChildren().push({
      type: popped.tag,
      children: popped.children,
    });
  }

  return root;
}

function renderAstNodes(nodes: RichNode[], keyPrefix: string): ReactNode[] {
  return nodes.map((node, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (node.type === "text") {
      return node.text ?? "";
    }
    if (node.type === "br") {
      return <br key={key} />;
    }
    const children = renderAstNodes(node.children ?? [], key);
    if (node.type === "strong") {
      return (
        <Box as="strong" key={key} fontWeight="700" color="inherit">
          {children}
        </Box>
      );
    }
    if (node.type === "em") {
      return (
        <Box as="em" key={key} fontStyle="italic">
          {children}
        </Box>
      );
    }
    return (
      <Box
        as="code"
        key={key}
        fontFamily="mono"
        fontSize="0.88em"
        px="1.5"
        py="0.5"
        rounded="6px"
        bg="blackAlpha.400"
        borderWidth="1px"
        borderColor="whiteAlpha.200"
        color="shell.amberText"
      >
        {children}
      </Box>
    );
  });
}

/**
 * Safely render chat message text with rich bold, italic, and inline code styling.
 * Never uses dangerouslySetInnerHTML; unrecognized tags render as escaped text.
 */
export function renderRichMessage(content: string): ReactNode {
  if (!content) return null;
  if (!ALLOWED_INLINE_TAG_RE.test(content)) {
    return unescapeInlineText(content);
  }
  const ast = parseRichAst(content);
  return renderAstNodes(ast, "rm");
}
