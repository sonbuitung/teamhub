"""
Tác dụng của file: Cung cấp trang giao diện Web Test Tay (Interactive Manual Test Console) tại đường dẫn gốc `http://localhost:8000/`.
Giúp người dùng kiểm thử trực quan bằng chuột và bàn phím toàn bộ 6 phân hệ của Backend (Auth, Dự án, Kanban, Chat, Lịch họp Pub/Sub, Thống kê)
ngay trên trình duyệt mà không cần gõ lệnh `curl` phức tạp hay cài đặt công cụ ngoài.
"""

from __future__ import annotations

PLAYGROUND_HTML = r"""<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>TeamHub Backend — Bảng Điều Khiển Test Tay Chức Năng</title>
  <style>
    :root {
      --bg: #0b0f17;
      --panel: #131926;
      --card: #1b2234;
      --border: #2a344b;
      --fg: #f3f4f6;
      --muted: #9ca3af;
      --amber: #f59e0b;
      --emerald: #10b981;
      --sky: #38bdf8;
      --rose: #f43f5e;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--fg);
      line-height: 1.5;
    }
    header {
      background: var(--panel);
      border-bottom: 1px solid var(--border);
      padding: 16px 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
    }
    .logo { font-size: 18px; font-weight: 800; }
    .logo span {
      background: var(--amber);
      color: #000;
      padding: 2px 8px;
      border-radius: 6px;
      margin-right: 4px;
    }
    .status-badge {
      background: rgba(16, 185, 129, 0.15);
      color: var(--emerald);
      border: 1px solid var(--emerald);
      padding: 4px 12px;
      border-radius: 999px;
      font-size: 13px;
      font-weight: 600;
    }
    .container {
      max-width: 1280px;
      margin: 0 auto;
      padding: 20px;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(380px, 1fr));
      gap: 18px;
    }
    .module-card {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .module-card h2 {
      margin: 0;
      font-size: 15px;
      color: var(--amber);
      border-bottom: 1px solid var(--border);
      padding-bottom: 8px;
    }
    .row {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    input, select {
      background: var(--card);
      color: var(--fg);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 8px 10px;
      font-size: 13px;
      flex: 1;
      min-width: 120px;
    }
    button {
      background: var(--amber);
      color: #0b0f17;
      border: none;
      border-radius: 8px;
      padding: 8px 12px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }
    button.secondary {
      background: var(--card);
      color: var(--fg);
      border: 1px solid var(--border);
    }
    button:hover { opacity: 0.92; }
    .result-box {
      background: #070a10;
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 10px;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12px;
      max-height: 220px;
      overflow: auto;
      white-space: pre-wrap;
      color: #cbd5e1;
    }
    .item-pill {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 8px 10px;
      margin-bottom: 6px;
      font-size: 12.5px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }
    .tag {
      font-size: 11px;
      padding: 2px 6px;
      border-radius: 4px;
      background: #262f45;
      color: var(--sky);
    }
  </style>
</head>
<body>
  <header>
    <div class="logo"><span>Team</span>Hub Backend — Bảng Test Tay 6 Phân Hệ</div>
    <div id="health-status" class="status-badge">Đang kiểm tra kết nối...</div>
  </header>

  <div class="container">
    <!-- Phân hệ 1: Auth & Thông báo -->
    <section class="module-card">
      <h2>1. Phân hệ Người dùng, Đăng nhập & Thông báo</h2>
      <div class="row">
        <input id="auth-email" value="long.hoang@sis.hust.edu.vn" placeholder="Email" />
        <input id="auth-pass" type="password" value="TeamHub@2026" placeholder="Mật khẩu" />
        <button onclick="loginUser()">Đăng nhập</button>
      </div>
      <div class="row">
        <button class="secondary" onclick="loadMe()">Xem hồ sơ (/users/me)</button>
        <button class="secondary" onclick="loadNotifications()">Xem hộp thư thông báo Pub/Sub</button>
      </div>
      <div id="auth-output" class="result-box">Nhấn nút ở trên để test xác thực & thông báo...</div>
    </section>

    <!-- Phân hệ 2: Danh mục Dự án -->
    <section class="module-card">
      <h2>2. Phân hệ Danh mục Dự án (CRUD & Lọc)</h2>
      <div class="row">
        <input id="proj-search" placeholder="Tìm tên/mô tả dự án..." />
        <select id="proj-status">
          <option value="all">Tất cả (ẩn lưu trữ)</option>
          <option value="active">Đang hoạt động</option>
          <option value="done">Đã hoàn thành</option>
          <option value="paused">Tạm dừng / Lưu trữ</option>
        </select>
        <button class="secondary" onclick="loadProjects()">Lọc</button>
      </div>
      <div class="row">
        <input id="new-proj-name" placeholder="Tên dự án mới..." />
        <input id="new-proj-tag" value="HK2 - 2024" placeholder="Nhãn học kỳ" />
        <button onclick="createProject()">+ Tạo dự án</button>
      </div>
      <div id="proj-output" class="result-box">Đang tải danh sách dự án...</div>
    </section>

    <!-- Phân hệ 3: Bảng công việc Kanban -->
    <section class="module-card">
      <h2>3. Phân hệ Bảng công việc Kanban & Kéo thả cột</h2>
      <div class="row">
        <input id="task-title" placeholder="Tiêu đề công việc mới..." />
        <select id="task-col">
          <option value="0">Cột 0: Cần làm (To Do)</option>
          <option value="1">Cột 1: Đang thực hiện</option>
          <option value="2">Cột 2: Review & QA</option>
          <option value="3">Cột 3: Hoàn thành (Done)</option>
        </select>
        <button onclick="createTask()">+ Thêm Task</button>
      </div>
      <div id="task-list-ui"></div>
      <div id="task-output" class="result-box">Danh sách công việc sẽ hiển thị tại đây...</div>
    </section>

    <!-- Phân hệ 4: Chat theo kênh -->
    <section class="module-card">
      <h2>4. Phân hệ Chat Nhóm (#dev-team, #general)</h2>
      <div class="row">
        <select id="chat-channel" onchange="loadMessages()">
          <option value="dev-team">#dev-team</option>
          <option value="general">#general</option>
          <option value="ui-ux-design">#ui-ux-design</option>
        </select>
        <button class="secondary" onclick="loadMessages()">Tải tin nhắn</button>
      </div>
      <div class="row">
        <input id="chat-content" placeholder="Nhập tin nhắn gửi vào kênh..." />
        <button onclick="sendMessage()">Gửi tin</button>
      </div>
      <div id="chat-output" class="result-box">Đang tải lịch sử chat...</div>
    </section>

    <!-- Phân hệ 5: Lịch & Cuộc họp (Publish/Subscribe) -->
    <section class="module-card">
      <h2>5. Phân hệ Lịch & Cuộc họp (Publish/Subscribe + .ics)</h2>
      <div class="row">
        <input id="meet-title" placeholder="Tiêu đề cuộc họp mới..." />
        <input id="meet-date" value="2024-05-25" style="max-width:115px" />
      </div>
      <div class="row">
        <input id="meet-start" value="09:00" style="max-width:90px" />
        <input id="meet-end" value="10:30" style="max-width:90px" />
        <button onclick="createMeeting()">+ Đặt lịch họp (Phát Pub/Sub)</button>
        <button class="secondary" onclick="loadCalendar()">Xem Lịch chung</button>
      </div>
      <div id="meet-output" class="result-box">Đang tải lịch họp...</div>
    </section>

    <!-- Phân hệ 6: Thống kê tiến độ -->
    <section class="module-card">
      <h2>6. Phân hệ Tổng quan & Thống kê Tiến độ</h2>
      <div class="row">
        <button onclick="loadOverview()">Tải Báo cáo Tiến độ & Đóng góp Thành viên</button>
      </div>
      <div id="analytics-output" class="result-box">Đang tải thống kê...</div>
    </section>
  </div>

  <script>
    let authToken = "";

    async function api(method, path, body) {
      const headers = { "Content-Type": "application/json" };
      if (authToken) headers["Authorization"] = "Bearer " + authToken;
      const res = await fetch(path, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });
      const text = await res.text();
      try { return { status: res.status, data: JSON.parse(text) }; }
      catch { return { status: res.status, data: text }; }
    }

    async function checkHealth() {
      const res = await api("GET", "/health");
      const el = document.getElementById("health-status");
      if (res.status === 200) {
        el.textContent = "Backend Đang Chạy • " + res.data.stats.projects + " Dự án • " + res.data.stats.tasks + " Tasks";
      }
    }

    async function loginUser() {
      const email = document.getElementById("auth-email").value;
      const password = document.getElementById("auth-pass").value;
      const res = await api("POST", "/api/v1/auth/login", { email, password });
      if (res.data.access_token) authToken = res.data.access_token;
      document.getElementById("auth-output").textContent = JSON.stringify(res.data, null, 2);
    }

    async function loadMe() {
      const res = await api("GET", "/api/v1/users/me");
      document.getElementById("auth-output").textContent = JSON.stringify(res.data, null, 2);
    }

    async function loadNotifications() {
      const res = await api("GET", "/api/v1/users/me/notifications");
      document.getElementById("auth-output").textContent = JSON.stringify(res.data, null, 2);
    }

    async function loadProjects() {
      const search = encodeURIComponent(document.getElementById("proj-search").value);
      const status = encodeURIComponent(document.getElementById("proj-status").value);
      const res = await api("GET", `/api/v1/projects?search=${search}&status=${status}`);
      const lines = res.data.items.map(p => `• [${p.code}] ${p.name} — ${p.statusLabel} (${p.progress}% • ${p.completedTasks}/${p.totalTasks} tasks) | Mã mời: ${p.inviteCode}`);
      document.getElementById("proj-output").textContent =
        `Tổng số hiển thị: ${res.data.total}\n` + lines.join("\n");
    }

    async function createProject() {
      const name = document.getElementById("new-proj-name").value;
      const tag = document.getElementById("new-proj-tag").value;
      const res = await api("POST", "/api/v1/projects", { name, tag, description: "Tạo từ bảng test tay Backend" });
      document.getElementById("new-proj-name").value = "";
      await loadProjects();
      await checkHealth();
      if (res.status !== 201) {
        document.getElementById("proj-output").textContent = JSON.stringify(res.data, null, 2);
      }
    }

    async function loadTasks() {
      const res = await api("GET", "/api/v1/projects/teamhub/tasks");
      const container = document.getElementById("task-list-ui");
      container.innerHTML = "";
      res.data.items.forEach(t => {
        const div = document.createElement("div");
        div.className = "item-pill";
        const nextCol = (t.column + 1) % 4;
        div.innerHTML = `
          <div>
            <strong>[Cột ${t.column}] ${t.title}</strong><br/>
            <span class="tag">${t.priority}</span> <span class="tag">${t.assignee}</span> <span class="tag">Hạn: ${t.deadline}</span>
          </div>
          <button class="secondary" onclick="moveTask('${t.id}', ${nextCol})">Chuyển sang Cột ${nextCol} →</button>
        `;
        container.appendChild(div);
      });
      document.getElementById("task-output").textContent =
        `Tiến độ dự án E-commerce Flutter: ${res.data.projectMetrics.progress}% (${res.data.projectMetrics.completed_tasks}/${res.data.projectMetrics.total_tasks} hoàn thành)`;
    }

    async function createTask() {
      const title = document.getElementById("task-title").value;
      const column = Number(document.getElementById("task-col").value);
      const res = await api("POST", "/api/v1/projects/teamhub/tasks", {
        title, column, priority: "high", assignee: "Lã Thanh Tùng", deadline: "2024-05-28"
      });
      document.getElementById("task-title").value = "";
      if (res.status === 201) {
        await loadTasks();
        await loadOverview();
        await checkHealth();
      } else {
        document.getElementById("task-output").textContent = JSON.stringify(res.data, null, 2);
      }
    }

    async function moveTask(taskId, targetColumn) {
      await api("PATCH", `/api/v1/projects/teamhub/tasks/${taskId}/move`, { targetColumn, targetPosition: 0 });
      await loadTasks();
      await loadOverview();
    }

    async function loadMessages() {
      const ch = document.getElementById("chat-channel").value;
      const res = await api("GET", `/api/v1/projects/teamhub/chat/channels/${ch}/messages`);
      const lines = (res.data.items || []).map(m => `[${m.senderName}]: ${m.content}`);
      document.getElementById("chat-output").textContent = lines.join("\n") || "(Chưa có tin nhắn trong kênh này)";
    }

    async function sendMessage() {
      const ch = document.getElementById("chat-channel").value;
      const content = document.getElementById("chat-content").value;
      const res = await api("POST", `/api/v1/projects/teamhub/chat/channels/${ch}/messages`, { content });
      document.getElementById("chat-content").value = "";
      if (res.status === 201) await loadMessages();
      else document.getElementById("chat-output").textContent = JSON.stringify(res.data, null, 2);
    }

    async function createMeeting() {
      const title = document.getElementById("meet-title").value;
      const date = document.getElementById("meet-date").value;
      const time = document.getElementById("meet-start").value;
      const endTime = document.getElementById("meet-end").value;
      const res = await api("POST", "/api/v1/projects/teamhub/meetings", {
        title, date, time, endTime, meet: true, category: "Họp Daily / Sprint"
      });
      document.getElementById("meet-title").value = "";
      document.getElementById("meet-output").textContent = JSON.stringify(res.data, null, 2);
      await loadNotifications();
      await checkHealth();
    }

    async function loadCalendar() {
      const res = await api("GET", "/api/v1/projects/teamhub/calendar");
      document.getElementById("meet-output").textContent = JSON.stringify(res.data, null, 2);
    }

    async function loadOverview() {
      const res = await api("GET", "/api/v1/projects/teamhub/overview?reference_date=2024-05-23");
      document.getElementById("analytics-output").textContent = JSON.stringify(res.data, null, 2);
    }

    window.addEventListener("DOMContentLoaded", () => {
      checkHealth();
      loadProjects();
      loadTasks();
      loadMessages();
      loadCalendar();
      loadOverview();
    });
  </script>
</body>
</html>
"""
