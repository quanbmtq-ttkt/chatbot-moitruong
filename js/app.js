(function () {
  const chatMessages = document.getElementById("chatMessages");
  const chatForm = document.getElementById("chatForm");
  const userInput = document.getElementById("userInput");
  const sidebar = document.getElementById("sidebar");
  const modalBackdrop = document.getElementById("modalBackdrop");
  const modalTitle = document.getElementById("modalTitle");
  const modalBody = document.getElementById("modalBody");

  function nowTime() {
    const d = new Date();
    return d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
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

  function appendBotMessage(result) {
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
    chatMessages.appendChild(row);
    scrollToBottom();
  }

  function renderWelcome() {
    chatMessages.innerHTML = "";
    appendBotMessage({
      intentLabel: "Xin chào • Trợ lý ảo TTHC Môi trường Tuyên Quang",
      isWarning: false,
      html: `
        <p>Kính chào Quý doanh nghiệp và công dân! Tôi là <b>Trợ lý ảo tư vấn thủ tục hành chính môi trường</b> của <b>Trung tâm Kỹ thuật Tài nguyên và Môi trường – Sở Nông nghiệp và Môi trường tỉnh Tuyên Quang</b>.</p>
        <p>Tôi hỗ trợ tra cứu nhanh, trích dẫn đúng <b>Điều/Khoản cập nhật đến năm 2026</b> (Luật BVMT 72/2020 hợp nhất Luật 146/2025, NĐ 08/2022 sửa đổi bởi NĐ 05/2025 &amp; NĐ 48/2026, TT 02/2022 sửa đổi bởi TT 09/2026 &amp; TT 22/2026, Nghị quyết 66.19/2026/NQ-CP) và cung cấp <b>biểu mẫu Word/PDF chuẩn</b> cho các nhóm thủ tục:</p>
        <ul>
          <li>Phân loại dự án <b>ĐTM / Giấy phép môi trường / Đăng ký môi trường</b> (hỗ trợ tính theo ha, m³/ngày, m³/giờ);</li>
          <li><b>Trang trại chăn nuôi</b> (tự động quy đổi số con sang Đơn vị vật nuôi – ĐVN);</li>
          <li><b>Thành phần hồ sơ Giấy phép môi trường</b> (cập nhật bỏ cấp đổi, bỏ cấp lại);</li>
          <li><b>Hạ tầng Cụm công nghiệp</b> &amp; Báo cáo công tác BVMT định kỳ;</li>
          <li><b>Đăng ký môi trường</b> (phân cấp UBND cấp tỉnh / UBND cấp xã &amp; đối tượng miễn).</li>
        </ul>
        <p>Hãy chọn nhanh gợi ý bên dưới hoặc nhập câu hỏi của bạn!</p>
      `,
      citations: [
        "Tuân thủ quy tắc 5 KHÔNG (system_prompt.txt): Chỉ tra cứu từ 05 bộ văn bản chuẩn hóa trong thư mục data/; không bịa đặt Điều/Khoản; không báo giá qua khung chat."
      ],
      forms: []
    });
  }

  function handleSend(text) {
    const clean = (text || "").trim();
    if (!clean) return;
    appendUserMessage(clean);
    userInput.value = "";
    userInput.style.height = "auto";
    sidebar.classList.remove("open");

    const response = window.runChatbotPipeline(clean);
    setTimeout(() => appendBotMessage(response), 140);
  }

  async function openDataDoc(fileName) {
    modalTitle.textContent = `Tài liệu chuẩn hóa: data/${fileName}`;
    modalBody.innerHTML = "<p>Đang tải nội dung văn bản...</p>";
    modalBackdrop.hidden = false;

    try {
      const res = await fetch(`data/${fileName}`);
      if (!res.ok) throw new Error("HTTP error");
      const text = await res.text();
      const previewLimit = 35000;
      const truncated = text.length > previewLimit
        ? text.slice(0, previewLimit) + "\n\n... [Đã hiển thị 35.000 ký tự đầu tiên. Mở file trực tiếp trong thư mục data/ để xem toàn văn.]"
        : text;
      modalBody.innerHTML = `<p>Nguồn: <code>data/${escapeHtml(fileName)}</code> (${text.length.toLocaleString("vi-VN")} ký tự)</p><pre class="doc-pre">${escapeHtml(truncated)}</pre>`;
    } catch (_) {
      const fallback = window.ENV_KNOWLEDGE.dataSummaries[fileName] || "Mở trực tiếp file trong thư mục data/ hoặc chạy qua máy chủ cục bộ để xem toàn văn.";
      modalBody.innerHTML = `<p><b>Tóm tắt chuẩn hóa từ <code>data/${escapeHtml(fileName)}</code></b> (chế độ xem nhanh offline):</p><pre class="doc-pre">${escapeHtml(fallback)}</pre>`;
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

  // Events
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
