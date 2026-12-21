// Unit tests for chat rich-text serialization, plain-text stripping, and XSS-safe rendering.
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Provider } from "@/components/ui/provider";
import {
  renderRichMessage,
  serializeEditorContent,
  stripRichFormatting,
} from "@/components/workspace/chat-rich-text";

describe("Chat rich text utilities", () => {
  it("serializes plain text without adding markup and preserves line breaks", () => {
    const root = document.createElement("div");
    root.innerHTML = "Xin chào team<br>Dòng thứ 2";
    expect(serializeEditorContent(root)).toBe("Xin chào team\nDòng thứ 2");
  });

  it("serializes bold, italic, and inline code into minimal allowed tags without markdown symbols", () => {
    const root = document.createElement("div");
    root.innerHTML =
      "<b>Quan trọng</b> và <i>nghiêng</i> kèm <code>npm test</code>";
    const serialized = serializeEditorContent(root);
    expect(serialized).toBe(
      "<strong>Quan trọng</strong> và <em>nghiêng</em> kèm <code>npm test</code>",
    );
    expect(serialized).not.toContain("**");
    expect(serialized).not.toContain("_");
  });

  it("strips allowed rich-text tags for clean reply previews", () => {
    expect(
      stripRichFormatting("<strong>Xin chào</strong> <em>mọi người</em><br>🚀"),
    ).toBe("Xin chào mọi người 🚀");
  });

  it("renders allowed tags safely and escapes unsafe HTML/scripts", () => {
    const content =
      "<strong>Bold</strong> <em>Italic</em> <code>x=1</code> <script>alert(1)</script>";
    const { container } = render(
      <Provider>
        <div>{renderRichMessage(content)}</div>
      </Provider>,
    );
    expect(container.querySelector("strong")).toHaveTextContent("Bold");
    expect(container.querySelector("em")).toHaveTextContent("Italic");
    expect(container.querySelector("code")).toHaveTextContent("x=1");
    expect(container.querySelector("script")).toBeNull();
    expect(container.textContent).toContain("<script>alert(1)</script>");
  });
});
