(function () {
  // DÁN ĐƯỜNG DẪN WEB APP TỪ GOOGLE APPS SCRIPT VÀO DÒNG DƯỚI ĐÂY:
  const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbynXqCMS9uVaTDGP1yFs4pR-Fr7DO9B7HK_GJKiLVkJjVw2X4FlX8RrEKKZM9o1GGhmFQ/exec";

  const chatMessages = document.getElementById("chatMessages");
  const chatForm = document.getElementById("chatForm");
  const userInput = document.getElementById("userInput");
  const sendBtn = document.getElementById("sendBtn");
  const sidebar = document.getElementById("sidebar");
  const modalBackdrop = document.getElementById("modalBackdrop");
  const modalTitle = document.getElementById("modalTitle");
  const modalBody = document.getElementById("modalBody");

  let chatHistory = [];
  let isSending = false;

  function nowTime() {
    const d = new Date();
    return d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  }

  function escapeHtml(str) {
    return (str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

function formatAiText(raw) {
    const lines = (raw || "").split("\n");
    const out = [];
    for (const line of lines) {
      const trimmed = line.trim();
      if (/^[-*_]{3,}$/.test(trimmed)) continue;
      if (/^\|[\s:-]+\|$/.test(trimmed)) continue;
      if (/^(TRUNG TÂM KỸ THUẬT|SỞ NÔNG NGHIỆP|\*?V\/v:)/i.test(trimmed)) continue;

      let escaped = escapeHtml(line);
      if (/^#{1,4}\s+/.test(trimmed)) {
        escaped = escaped.replace(/^#{1,4}\s+(.+)$/, '<div style="font-weight:700;color:#0f4c81;margin:8px 0 4px;">$1</div>');
        out.push(escaped);
        continue;
      }
      if (/^&gt;\s*/.test(escaped)) {
        escaped = escaped.replace(/^&gt;\s*(.+)$/, '<div style="border-left:3px solid #94a3b8;padding-left:8px;color:#475569;margin:4px 0;">$1</div>');
        out.push(escaped);
        continue;
      }
      if (/^\|.+\|$/.test(trimmed)) {
        escaped = escaped.replace(/^\|\s*/, "• ").replace(/\s*\|$/, "").replace(/\s*\|\s*/g, " — ");
      }
      escaped = escaped.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
      escaped = escaped.replace(/\*([^*\n]+?)\*/g, "<em>$1</em>");
      escaped = escaped.replace(/^\s*[*-]\s+/, "• ");
      out.push(escaped + "<br/>");
    }
    return `<div style="line-height:1.6;">${out.join("")}</div>`;
  }
  function detectFormsFromText(text) {
    if (!window.ENV_KNOWLEDGE || !window.ENV_KNOWLEDGE.formsCatalog) return [];
    const cat = window.ENV_KNOWLEDGE.formsCatalog;
    const t = (text || "").toLowerCase();
    const rules = [
      { key: "mau02", re: /mẫu\s*(?:số\s*)?0?2\b/i },
      { key: "mau04", re: /mẫu\s*(?:số\s*)?0?4\b/i },
      { key: "mau22a", re: /mẫu\s*(?:số\s*)?22a\b/i },
      { key: "mau22b", re: /mẫu\s*(?:số\s*)?22b\b/i },
      { key: "mau22c", re: /mẫu\s*(?:số\s*)?22c\b/i },
      { key: "mau22d", re: /mẫu\s*(?:số\s*)?22d\b/i },
      { key: "mau43", re: /mẫu\s*(?:số\s*)?43\b/i },
      { key: "mau47", re: /mẫu\s*(?:số\s*)?47\b/i },
      { key: "mau06", re: /mẫu\s*(?:số\s*)?0?6\b/i }
    ];
    return rules.filter(r => r.re.test(t)).map(r => cat[r.key]).filter(Boolean);
  }

  function scrollToBottom() {
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  function appendUserMessage(text) {
    const row = document.createElement("div");
    row.className = "msg-row user";
    row.innerHTML = `
      <div class="msg-avatar">BẠN</div>
      <div class="msg-bubble">
        <div>${escapeHtml(text).replace(/\n/g, "<br/>")}</div>
        <span class="msg-time">${nowTime()}</span>
      </div>
    `;
    chatMessages.appendChild(row);
    scrollToBottom();
  }

  function appendLoadingMessage() {
    const row = document.createElement("div");
    row.className = "msg-row bot";
    row.id = "aiLoadingRow";
    row.innerHTML = `
      <div class="msg-avatar" title="Trợ lý ảo TN&MT">AI</div>
      <div class="msg-bubble">
        <div class="bot-content"><em>Đang tra cứu kho văn bản pháp luật môi trường (2026)...</em></div>
      </div>
    `;
    chatMessages.appendChild(row);
    scrollToBottom();
    return row;
  }

  function renderFormsHtml(forms) {
    if (!forms || forms.length === 0) return "";
    const rows = forms.map(f => `
      <div class="form-row">
        <div class="form-info">
          <strong>${escapeHtml(f.code)}: ${escapeHtml(f.name)}</strong>
          <span>Căn cứ: ${escapeHtml(f.basis)}</span>
        </div>
        <div class="form-actions">
          <a class="dl-btn dl-word" href="${f.docUrl}" download>⬇ Word (.doc)</a>
          <a class="dl-btn dl-pdf" href="${f.pdfUrl}" download target="_blank" rel="noopener">⬇ PDF (.pdf)</a>
        </div>
      </div>
    `).join("");

    return `
      <div class="forms-box">
        <div class="forms-box-title">Biểu mẫu chuẩn đính kèm (tải trực tiếp Word / PDF)</div>
        ${rows}
      </div>
    `;
  }

  function renderCitationsHtml(citations) {
    if (!citations || citations.length === 0) return "";
    const items = citations.map(c => `<li>${escapeHtml(c)}</li>`).join("");
    return `
      <div class="citation-box">
        <div class="citation-box-title">Căn cứ pháp lý trích dẫn (Điều / Khoản / Phụ lục)</div>
        <ul>${items}</ul>
      </div>
    `;
  }

  function sendFeedback(query, rating, wrapEl) {
    wrapEl.innerHTML = `<span style="font-size:12px;color:#15803d;">✔ Cảm ơn bạn đã đánh giá!</span>`;
    if (!WEB_APP_URL || WEB_APP_URL.includes("DAN_LINK")) return;
    fetch(WEB_APP_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "feedback", query, rating })
    }).catch(() => {});
  }

  function appendBotMessage(result, userQueryForFeedback) {
    const row = document.createElement("div");
    row.className = "msg-row bot";
    row.innerHTML = `
      <div class="msg-avatar" title="Trợ lý ảo TN&MT">AI</div>
      <div class="msg-bubble">
        <div class="msg-meta">
          <span class="intent-tag ${result.isWarning ? "warn" : ""}">${escapeHtml(result.intentLabel)}</span>
          <span class="msg-time">${nowTime()}</span>
        </div>
        <div class="bot-content">
          ${result.html}
          ${renderCitationsHtml(result.citations)}
          ${renderFormsHtml(result.forms)}
        </div>
      </div>
    `;

    if (userQueryForFeedback) {
      const fbWrap = document.createElement("div");
      fbWrap.style.cssText = "margin-top:10px;padding-top:8px;border-top:1px dashed #e2e8f0;display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;color:#64748b;";
      fbWrap.innerHTML = `
        <span>Câu trả lời này có hữu ích không?</span>
        <button type="button" data-rate="Hữu ích" style="padding:3px 10px;border:1px solid #cbd5e1;border-radius:12px;background:#fff;cursor:pointer;font-size:12px;">👍 Hữu ích</button>
        <button type="button" data-rate="Chưa hữu ích" style="padding:3px 10px;border:1px solid #cbd5e1;border-radius:12px;background:#fff;cursor:pointer;font-size:12px;">👎 Chưa hữu ích</button>
      `;
      fbWrap.querySelectorAll("button").forEach(btn => {
        btn.addEventListener("click", () => sendFeedback(userQueryForFeedback, btn.getAttribute("data-rate"), fbWrap));
      });
      row.querySelector(".bot-content").appendChild(fbWrap);
    }

    chatMessages.appendChild(row);
    scrollToBottom();
  }

  function renderWelcome() {
    chatMessages.innerHTML = "";
    chatHistory = [];
    appendBotMessage({
      intentLabel: "Xin chào • Trợ lý ảo AI TTHC Môi trường Tuyên Quang",
      isWarning: false,
      html: `
        <p>Kính chào Quý doanh nghiệp và công dân! Tôi là <b>Trợ lý ảo AI tư vấn thủ tục hành chính môi trường</b> (phiên bản chạy thử nghiệm) của <b>Trung tâm Kỹ thuật Tài nguyên và Môi trường – Sở Nông nghiệp và Môi trường tỉnh Tuyên Quang</b>.</p>
        <p>Tôi tra cứu trực tiếp từ kho văn bản pháp luật môi trường cập nhật đến năm 2026 và hỗ trợ cung cấp biểu mẫu chuẩn cho các nhóm thủ tục:</p>
        <ul>
          <li>Phân loại dự án <b>ĐTM / Giấy phép môi trường / Đăng ký môi trường</b>;</li>
          <li><b>Trang trại chăn nuôi</b> (quy đổi Đơn vị vật nuôi – ĐVN);</li>
          <li><b>Thành phần hồ sơ, thời hạn cấp Giấy phép môi trường</b>;</li>
          <li><b>Hạ tầng Cụm công nghiệp</b> &amp; Báo cáo công tác BVMT định kỳ;</li>
          <li><b>Đăng ký môi trường</b> (phân cấp UBND cấp tỉnh / UBND cấp xã &amp; đối tượng miễn).</li>
        </ul>
        <p>Hãy chọn nhanh gợi ý bên dưới hoặc nhập câu hỏi của bạn!</p>
      `,
      citations: [],
      forms: []
    });
  }

  async function handleSend(text) {
    const clean = (text || "").trim();
    if (!clean || isSending) return;

    isSending = true;
    if (sendBtn) sendBtn.disabled = true;
    appendUserMessage(clean);
    userInput.value = "";
    userInput.style.height = "auto";
    sidebar.classList.remove("open");

    const loadingRow = appendLoadingMessage();

    try {
      if (!WEB_APP_URL || WEB_APP_URL.includes("DAN_LINK")) {
        throw new Error("Chưa cấu hình đường dẫn Web App AI.");
      }

      const res = await fetch(WEB_APP_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ query: clean, history: chatHistory })
      });

      const data = await res.json();
      loadingRow.remove();

      if (!data || !data.ok) {
        throw new Error((data && data.reply) || "Không nhận được phản hồi từ máy chủ AI.");
      }

      const aiText = data.reply;
      chatHistory.push({ role: "user", text: clean });
      chatHistory.push({ role: "model", text: aiText });
      if (chatHistory.length > 10) chatHistory = chatHistory.slice(-10);

      appendBotMessage({
        intentLabel: "Trợ lý ảo AI • Tra cứu kho văn bản 2026",
        isWarning: false,
        html: formatAiText(aiText),
        citations: [],
        forms: detectFormsFromText(aiText)
      }, clean);
    } catch (err) {
      loadingRow.remove();
      appendBotMessage({
        intentLabel: "Thông báo kết nối AI",
        isWarning: true,
        html: `<p>Hiện chưa thể kết nối tới máy chủ AI (${escapeHtml(err.message)}). Vui lòng thử gửi lại câu hỏi sau ít giây.</p>`,
        citations: [],
        forms: []
      });
    } finally {
      isSending = false;
      if (sendBtn) sendBtn.disabled = false;
    }
  }

  async function openDataDoc(fileName) {
    modalTitle.textContent = `Tài liệu trích yếu: ${fileName}`;
    modalBody.innerHTML = "<p>Đang tải nội dung văn bản...</p>";
    modalBackdrop.hidden = false;

    try {
      const res = await fetch(`data/${fileName}`);
      if (!res.ok) throw new Error("HTTP error");
      const text = await res.text();
      const previewLimit = 35000;
      const truncated = text.length > previewLimit
        ? text.slice(0, previewLimit) + "\n\n... [Đã hiển thị 35.000 ký tự đầu tiên.]"
        : text;
      modalBody.innerHTML = `<pre class="doc-pre">${escapeHtml(truncated)}</pre>`;
    } catch (_) {
      const fallback = (window.ENV_KNOWLEDGE && window.ENV_KNOWLEDGE.dataSummaries[fileName]) || "Không tải được nội dung tài liệu.";
      modalBody.innerHTML = `<pre class="doc-pre">${escapeHtml(fallback)}</pre>`;
    }
  }

  function openAllFormsModal() {
    modalTitle.textContent = "Kho biểu mẫu chuẩn TTHC Môi trường (Word / PDF)";
    const list = Object.values(window.ENV_KNOWLEDGE.formsCatalog);
    modalBody.innerHTML = `
      <p>Toàn bộ biểu mẫu được chuẩn hóa theo Thông tư 02/2022/TT-BTNMT (sửa đổi bởi TT 07/2025/TT-BTNMT, TT 09/2026/TT-BNNMT) và Nghị quyết 66.19/2026/NQ-CP:</p>
      ${renderFormsHtml(list)}
    `;
    modalBackdrop.hidden = false;
  }

  chatForm.addEventListener("submit", (e) => {
    e.preventDefault();
    handleSend(userInput.value);
  });

  userInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend(userInput.value);
    }
  });

  userInput.addEventListener("input", () => {
    userInput.style.height = "auto";
    userInput.style.height = Math.min(userInput.scrollHeight, 110) + "px";
  });

  document.querySelectorAll("[data-prompt]").forEach(btn => {
    btn.addEventListener("click", () => handleSend(btn.getAttribute("data-prompt")));
  });

  document.querySelectorAll("[data-doc]").forEach(btn => {
    btn.addEventListener("click", () => openDataDoc(btn.getAttribute("data-doc")));
  });

  document.getElementById("resetChatBtn").addEventListener("click", renderWelcome);
  document.getElementById("openFormsModalBtn").addEventListener("click", openAllFormsModal);
  document.getElementById("openSidebarBtn").addEventListener("click", () => sidebar.classList.add("open"));
  document.getElementById("closeSidebarBtn").addEventListener("click", () => sidebar.classList.remove("open"));
  document.getElementById("closeModalBtn").addEventListener("click", () => { modalBackdrop.hidden = true; });
  modalBackdrop.addEventListener("click", (e) => {
    if (e.target === modalBackdrop) modalBackdrop.hidden = true;
  });

  renderWelcome();
})();
