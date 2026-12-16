// Convert the checked-in Stitch exports to scoped styles and Chakra JSX.
import fs from "node:fs/promises";
import vm from "node:vm";
import path from "node:path";
import { Buffer } from "node:buffer";
import console from "node:console";
import { JSDOM } from "jsdom";
import postcss from "postcss";
import tailwind from "tailwindcss";

const out = "src/components/workspace";
await fs.mkdir(out, { recursive: true });
const imageMap = new Map();
await fs.mkdir("public/stitch", { recursive: true });

// Preserve reference markup, but use Chakra primitives and React-owned interactions.
for (const name of ["chat", "kanban", "calendar", "task-list"]) {
  const html = await fs.readFile(`../assets/stitch/${name}.html`, "utf8");
  const doc = new JSDOM(html).window.document;
  const context = { tailwind: {} };
  vm.runInNewContext(
    doc.querySelector("#tailwind-config").textContent,
    context,
  );
  const config = context.tailwind.config;
  config.corePlugins = { preflight: false };
  config.important = `.stitch-${name}`;
  config.content = [{ raw: html, extension: "html" }];
  // Fontsource uses the Variable suffix for locally bundled fonts.
  for (const [key, fonts] of Object.entries(config.theme.extend.fontFamily)) {
    config.theme.extend.fontFamily[key] = fonts
      .map((font) =>
        ["Inter", "Geist", "Plus Jakarta Sans", "JetBrains Mono"].includes(font)
          ? `${font} Variable`
          : font,
      )
      .concat(key === "code" ? "monospace" : "sans-serif");
  }
  const css = await postcss([tailwind(config)]).process(
    "@tailwind base; @tailwind utilities;",
    { from: undefined },
  );
  await fs.writeFile(
    `${out}/${name}-reference.css`,
    `/* Scoped styles compiled from assets/stitch/${name}.html. */\n${css.css}`,
  );
  const root = doc.querySelector("main > div");
  root.querySelectorAll("script").forEach((el) => el.remove());
  if (name === "kanban") root.querySelector("#modal-new-task").remove();
  if (name === "calendar") {
    root.querySelector("#new-meeting-modal").remove();
    const area = root.querySelector(".min-w-\\[800px\\]");
    area.classList.add("calendar-area");
    area.parentElement.classList.add("calendar-workspace");
    area.parentElement.previousElementSibling.classList.add("calendar-toolbar");
  }
  for (const img of root.querySelectorAll("img")) {
    const url = img.getAttribute("src");
    if (!imageMap.has(url))
      imageMap.set(url, `/stitch/avatar-${imageMap.size}.png`);
    img.setAttribute("src", imageMap.get(url));
    img.setAttribute(
      "alt",
      img.getAttribute("title") ||
        img.getAttribute("data-alt") ||
        "Thành viên nhóm",
    );
    img.removeAttribute("data-alt");
  }
  let cardIndex = 0;
  let columnIndex = 0;
  const text = (el) => el.textContent.replace(/\s+/g, " ").trim();
  // Strip source DOM handlers and attach typed React behavior to list groups and rows.
  if (name === "task-list") {
    root
      .querySelectorAll("[onclick]")
      .forEach((el) => el.removeAttribute("onclick"));
    root.querySelectorAll('[id^="group-"]').forEach((group, column) => {
      const header = group.firstElementChild;
      header.classList.add("list-group-header");
      header.firstElementChild.setAttribute("data-list-toggle", String(column));
      header
        .querySelector("button")
        ?.setAttribute("data-add-column", String(column));
      header
        .querySelector("button")
        ?.setAttribute(
          "aria-label",
          `Thêm công việc vào mục ${header.querySelector("h2").firstChild.textContent.trim()}`,
        );
      group.lastElementChild.setAttribute("data-list-content", String(column));
      group.lastElementChild
        .querySelectorAll(":scope > .grid")
        .forEach((row) => {
          row.classList.add("list-task-row");
          row.setAttribute(
            "data-list-id",
            text(row.querySelector("input + span")),
          );
          const title = row.querySelector("span.truncate");
          title.setAttribute("data-list-title", "true");
          title.setAttribute("title", text(title));
          row
            .querySelectorAll(".truncate")
            .forEach((cell) => cell.setAttribute("title", text(cell)));
          row
            .querySelector("button")
            ?.setAttribute(
              "aria-label",
              `Tùy chọn ${row.getAttribute("data-list-id")}`,
            );
          row
            .querySelector("input")
            .setAttribute(
              "aria-label",
              `Chọn ${text(row.querySelector("input + span"))}`,
            );
        });
    });
    root.children[1].classList.add("list-content");
    root.children[1].firstElementChild.classList.add("list-table-heading");
    const empty = doc.createElement("p");
    empty.className = "list-empty";
    empty.setAttribute("role", "status");
    empty.textContent = "Không tìm thấy công việc phù hợp.";
    root.children[1].insertBefore(empty, root.children[1].children[1]);
  }
  function jsx(node, depth = 0) {
    if (node.nodeType === 3)
      return node.textContent.trim()
        ? `{${JSON.stringify(node.parentElement.tagName === "CODE" ? node.textContent : node.textContent.replace(/\s+/g, " "))}}`
        : "";
    if (node.nodeType !== 1) return "";
    const el = node;
    const tag = el.tagName.toLowerCase();
    const label = text(el);
    const listId =
      name === "task-list"
        ? el.closest("[data-list-id]")?.getAttribute("data-list-id")
        : null;
    const listToggle = el.getAttribute("data-list-toggle");
    const listContent = el.getAttribute("data-list-content");
    const isListTitle = el.hasAttribute("data-list-title");
    const isListRow = el.hasAttribute("data-list-id");
    const listAction =
      name === "task-list" &&
      (el.id === "btn-quick-inline-add" ||
        (tag === "div" &&
          label.startsWith("history") &&
          el.classList.contains("cursor-pointer")));
    const isEvent =
      name === "calendar" &&
      el.classList.contains("absolute") &&
      el.classList.contains("cursor-pointer");
    if (name === "chat" && tag === "div" && el.classList.contains("p-5"))
      return "{composer}";
    const isStream =
      name === "chat" &&
      el.classList.contains("overflow-y-auto") &&
      el.classList.contains("px-8");
    const isCard =
      name === "kanban" &&
      tag === "div" &&
      el.classList.contains("group") &&
      el.querySelector("h3");
    const isColumn =
      name === "kanban" &&
      tag === "div" &&
      el.parentElement.classList.contains("grid") &&
      el.querySelector("h2");
    const column = isColumn ? columnIndex++ : null;
    const component =
      listToggle !== null || isListTitle || listAction
        ? "chakra.button"
        : tag === "div"
          ? el.classList.contains("flex")
            ? "Flex"
            : "Box"
          : `chakra.${tag === "a" && name !== "calendar" ? "button" : tag}`;
    let attrs = [];
    for (const attr of el.attributes) {
      let key = attr.name;
      if (key.startsWith("on") || (name === "task-list" && key === "checked"))
        continue;
      if (key === "aria-label" && tag === "button") continue;
      if ((key === "href" && name !== "calendar") || key === "selected")
        continue;
      if (key === "checked") {
        attrs.push("defaultChecked={true}");
        continue;
      }
      if (key === "class") key = "className";
      if (
        key === "className" &&
        name === "chat" &&
        tag === "button" &&
        ["chung-thao-luan", "dev-backend", "ui-ux-design", "hop-dinh-ky"].some(
          (c) => label.includes(c),
        )
      ) {
        const channelName = [
          "chung-thao-luan",
          "dev-backend",
          "ui-ux-design",
          "hop-dinh-ky",
        ].find((c) => label.includes(c));
        attrs.push(
          `className={${JSON.stringify(attr.value)} + (channel === ${JSON.stringify(channelName)} ? ' selected-channel' : ' unselected-channel')}`,
        );
        continue;
      }
      if (key === "value") key = "defaultValue";
      if (key === "style") {
        const style = Object.fromEntries(
          attr.value
            .split(";")
            .filter(Boolean)
            .map((s) => {
              const [k, v] = s.split(":");
              return [
                k.trim().replace(/-([a-z])/g, (_, c) => c.toUpperCase()),
                v.trim(),
              ];
            }),
        );
        attrs.push(`style={${JSON.stringify(style)}}`);
        continue;
      }
      attrs.push(`${key}=${JSON.stringify(attr.value)}`);
    }
    if (isStream)
      attrs.push(
        'data-message-stream="true"',
        'role="log"',
        'aria-label="Tin nhắn"',
      );
    if (tag === "button" || (tag === "a" && name !== "calendar")) {
      const action =
        el.getAttribute("aria-label") || el.title || label || "Tùy chọn";
      attrs.push('type="button"');
      attrs.push(`aria-label=${JSON.stringify(action)}`);
      attrs.push(
        el.hasAttribute("data-add-column")
          ? `onClick={() => onAdd(${el.getAttribute("data-add-column")})}`
          : `onClick={() => onAction(${JSON.stringify(action)})}`,
      );
      if (
        label === "view_kanban Bảng" ||
        label === "format_list_bulleted Danh sách"
      )
        attrs.push(
          `aria-pressed={${name === "task-list" ? label.includes("Danh sách") : !label.includes("Danh sách")}}`,
        );
    }
    if (
      (name === "kanban" || name === "task-list") &&
      tag === "input" &&
      el.type !== "checkbox"
    )
      attrs.push(
        'aria-label="Lọc theo từ khóa"',
        "value={query}",
        "onChange={(event) => onQuery(event.target.value)}",
      );
    if (name === "task-list" && tag === "input" && el.type === "checkbox")
      attrs.push(
        `checked={selected.has(${JSON.stringify(listId)})}`,
        `onChange={() => onToggleTask(${JSON.stringify(listId)})}`,
      );
    if (listToggle !== null)
      attrs.push(
        'type="button"',
        `aria-label=${JSON.stringify(text(el.querySelector("h2")))}`,
        `aria-expanded={!collapsed[${listToggle}]}`,
        `aria-controls=${JSON.stringify(el.parentElement.nextElementSibling.id)}`,
        `onClick={() => onToggleGroup(${listToggle})}`,
      );
    if (isListTitle)
      attrs.push(
        'type="button"',
        'textAlign="left"',
        'minW="0"',
        `onClick={() => onAction(${JSON.stringify(listId + " · " + label)})}`,
      );
    if (listAction)
      attrs.push(
        'type="button"',
        `onClick={() => onAction(${JSON.stringify(el.id === "btn-quick-inline-add" ? "Thêm việc mới" : label)})}`,
      );
    if (listContent !== null)
      attrs.push(`hidden={Boolean(collapsed[${listContent}])}`);
    if (name === "chat" && tag === "textarea") return "";
    if (isCard) {
      attrs.push(
        `data-task-id="task-${cardIndex++}"`,
        "tabIndex={0}",
        'role="button"',
        `aria-label=${JSON.stringify(text(el.querySelector("h3")))}`,
        `onClick={() => onAction(${JSON.stringify(text(el.querySelector("h3")))})}`,
        `onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onAction(${JSON.stringify(text(el.querySelector("h3")))}); } }}`,
      );
    }
    let children = Array.from(el.childNodes)
      .map((n) => jsx(n, depth + 1))
      .join("");
    if (isColumn) children += `{newCards[${column}]}`;
    if (listContent !== null) children += `{newCards[${listContent}]}`;
    if (
      name === "chat" &&
      (tag === "h2" || tag === "span") &&
      label === "chung-thao-luan"
    )
      children = "{channel}";
    if (isStream) children += "{sentMessages}";
    if (isEvent) {
      const title = text(el.querySelector("p"));
      const time = label.match(/\d{2}:\d{2} - \d{2}:\d{2}/)?.[0] || "";
      const detailNode = el.lastElementChild.cloneNode(true);
      detailNode
        .querySelectorAll(".material-symbols-outlined")
        .forEach((icon) => icon.remove());
      const badge = label.includes("URGENT")
        ? "URGENT · "
        : label.includes("DUE TASK")
          ? "DUE TASK · "
          : "";
      const detail = badge + text(detailNode);
      const day = Array.from(el.parentElement.parentElement.children).indexOf(
        el.parentElement,
      );
      return `<CalendarEvent className=${JSON.stringify(el.className)} title=${JSON.stringify(title)} time=${JSON.stringify(time)} detail=${JSON.stringify(detail)} day={${day}} onAction={onAction}>${children}</CalendarEvent>`;
    }
    const result = `<${component} ${attrs.join(" ")}>${children}</${component}>`;
    if (["img", "input", "br", "hr"].includes(tag))
      return `<${component} ${attrs.join(" ")} />`;
    if (isListRow)
      return `{${JSON.stringify(text(el.querySelector("[data-list-title]"))).toLocaleLowerCase("vi")}.includes(query.toLocaleLowerCase('vi')) && (${result})}`;
    return isCard
      ? `{${JSON.stringify(text(el.querySelector("h3"))).toLocaleLowerCase()}.includes(query.toLocaleLowerCase('vi')) && (${result})}`
      : result;
  }
  const props =
    name === "chat"
      ? "onAction, composer, sentMessages, channel"
      : name === "calendar"
        ? "onAction"
        : name === "task-list"
          ? "onAction, query, onQuery, newCards, selected, onToggleTask, collapsed, onToggleGroup, onAdd"
          : "onAction, query, onQuery, newCards";
  const type =
    name === "chat"
      ? "composer: ReactNode; sentMessages: ReactNode; channel: string;"
      : name === "calendar"
        ? ""
        : name === "task-list"
          ? "query: string; onQuery: (value: string) => void; newCards: ReactNode[]; selected: Set<string>; onToggleTask: (id: string) => void; collapsed: Record<number, boolean>; onToggleGroup: (column: number) => void; onAdd: (column: number) => void;"
          : "query: string; onQuery: (value: string) => void; newCards: ReactNode[];";
  const source = `// Faithful Stitch ${name} content; source and regeneration instructions in docs/context/WORKSPACE_SCREENS.md.\nimport { Box, Flex, chakra } from '@chakra-ui/react';\n${name === "calendar" ? "import { CalendarEvent } from './calendar-event';" : "import type { ReactNode } from 'react';"}\nimport './${name}-reference.css';\nexport function ${name === "chat" ? "Chat" : name === "calendar" ? "Calendar" : name === "task-list" ? "TaskList" : "Kanban"}Reference({ ${props} }: { onAction: (action: string) => void; ${type} }) { return (<Box className="stitch-screen stitch-${name}">${jsx(root)}</Box>); }\n`;
  await fs.writeFile(`${out}/${name}-reference.tsx`, source);
}

// Bundle all reference portraits so normal app usage never depends on Google URLs.
for (const [url, local] of imageMap) {
  const dest = path.join("public", local);
  try {
    await fs.access(dest);
  } catch {
    const response = await globalThis.fetch(url);
    if (!response.ok) {
      console.warn(
        `Reference portrait unavailable (${response.status}): ${local}; using bundled portrait.`,
      );
      await fs.copyFile("public/stitch-avatar.png", dest);
    } else await fs.writeFile(dest, Buffer.from(await response.arrayBuffer()));
  }
}
console.log(`Imported reference screens and ${imageMap.size} local images.`);
