// Engine tư vấn TTHC Môi trường theo kiến trúc 4 bước:
// Coordinator (Phân tích ý định & thông số) -> Retrieval -> Citation & Form Mapping -> 5-KHÔNG Guardrail
(function () {
  function normalizeVi(str) {
    return (str || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/\s+/g, " ")
      .trim();
  }

  function extractMetrics(rawText) {
    const t = normalizeVi(rawText);
    const metrics = {
      wastewater: null, // m3/ngay
      exhaust: null,    // m3/gio
      landHa: null,     // ha
      dvn: null,        // don vi vat nuoi
      animalCount: null,
      animalType: null,
      inCCN: /(trong cum cong nghiep|trong ccn|trong kcn|trong khu cong nghiep)/.test(t)
    };

    const wwMatch = t.match(/(\d+(?:[.,]\d+)?)\s*(?:m3|met khoi)\s*\/\s*(?:ngay|24h|24 gio)/);
    if (wwMatch) metrics.wastewater = parseFloat(wwMatch[1].replace(",", "."));

    const exMatch = t.match(/(\d+(?:[.,]\d+)?)\s*(?:m3|met khoi)\s*\/\s*(?:gio|h)\b/);
    if (exMatch) metrics.exhaust = parseFloat(exMatch[1].replace(",", "."));

    const haMatch = t.match(/(\d+(?:[.,]\d+)?)\s*(?:ha|hecta|hec-ta)\b/);
    if (haMatch) metrics.landHa = parseFloat(haMatch[1].replace(",", "."));

    const dvnMatch = t.match(/(\d+(?:[.,]\d+)?)\s*(?:dvn|dvvn|don vi vat nuoi)\b/);
    if (dvnMatch) metrics.dvn = parseFloat(dvnMatch[1].replace(",", "."));

    // Quy đổi tự động số lượng con vật nuôi phổ biến sang ĐVN (Phụ lục V NĐ 13/2020/NĐ-CP)
    const countMatch = t.match(/(\d[\d.,]*)\s*(?:con\s+)?(lon nai|lon duc|lon thit|lon|heo|bo sua|bo thit|bo|trau|ga de|ga thit|ga|vit)\b/);
    if (countMatch && metrics.dvn === null) {
      const count = parseFloat(countMatch[1].replace(/\./g, "").replace(",", "."));
      const kind = countMatch[2];
      let factor = 0.2;
      let label = "Lợn thịt (hệ số 0,2 ĐVN/con)";
      if (/lon nai|lon duc/.test(kind)) {
        factor = 0.4; label = "Lợn nái/đực giống (hệ số 0,4 ĐVN/con)";
      } else if (/bo|trau/.test(kind)) {
        factor = 1.0; label = "Trâu/Bò trưởng thành (hệ số 1,0 ĐVN/con)";
      } else if (/ga de/.test(kind)) {
        factor = 0.006; label = "Gia cầm đẻ trứng (hệ số 0,006 ĐVN/con)";
      } else if (/ga|vit/.test(kind)) {
        factor = 0.004; label = "Gà/Vịt thịt (hệ số 0,004 ĐVN/con)";
      }
      if (!isNaN(count)) {
        metrics.animalCount = count;
        metrics.animalType = label;
        metrics.dvn = Math.round(count * factor * 100) / 100;
      }
    }

    return metrics;
  }

  function detectIntent(rawText) {
    const t = normalizeVi(rawText);

    // 1. Guardrail: Câu hỏi báo giá, chi phí, hợp đồng ngoài phạm vi (Ưu tiên kiểm tra trước)
    if (/(bao gia|gia bao nhieu|chi phi|tien cong|phi dich vu|het bao nhieu tien|hop dong tu van|thue trung tam|thue lap|don gia|bang gia|phi quan trac|le phi dich vu)/.test(t)) {
      return "QUOTATION_OUT_OF_SCOPE";
    }

    // 2. Trang trại chăn nuôi (dùng \b cho từ ngắn để tránh trùng "theo" -> "heo", "ngay" -> "ga")
    if (/(chan nuoi|trang trai|vat nuoi|gia suc|gia cam|\bdvn\b|\bdvvn\b|\blon\b|\bheo\b|\bga\b|\bvit\b|\bbo\b|\btrau\b)/.test(t)) {
      return "LIVESTOCK_FARM";
    }

    // 3. Hạ tầng Cụm công nghiệp
    if (/(cum cong nghiep|\bccn\b|ha tang khu|khu sxkd|nuoc thai tap trung|xu ly tap trung|nganh nghe thu hut)/.test(t)) {
      return "INDUSTRIAL_CLUSTER";
    }

    // 4. Thành phần hồ sơ Giấy phép môi trường (hoặc cấp lại / cấp đổi / điều chỉnh / vận hành thử nghiệm)
    if (/(thanh phan ho so|ho so.*giay phep|ho so gpmt|cap lai gpmt|cap doi gpmt|dieu chinh gpmt|van hanh thu nghiem|mau 22|mau 43)/.test(t)) {
      return "GPMT_DOSSIER";
    }

    // 5. Đăng ký môi trường
    if (/(dang ky moi truong|\bdkmt\b|mien dang ky|khong phai dang ky|mau 47|ubnd cap xa)/.test(t)) {
      return "ENV_REGISTRATION";
    }

    // 6. Phân loại dự án ĐTM / GPMT
    if (/(phan loai|\bdtm\b|danh gia tac dong|\bgpmt\b|giay phep moi truong|nhom i\b|nhom ii\b|nhom iii\b|tham quyen|thoi han tham dinh|yeu to nhay cam)/.test(t)) {
      return "PROJECT_CLASSIFICATION";
    }

    // 7. Câu hỏi ngoài phạm vi chuyên môn môi trường
    if (t.length < 3) return "NEED_CLARIFICATION";
    return "OUT_OF_DOMAIN";
  }

  function buildFormRefs(keys) {
    const cat = window.ENV_KNOWLEDGE.formsCatalog;
    return keys.map(k => cat[k]).filter(Boolean);
  }

  function evaluateDynamicThresholds(metrics) {
    const notes = [];
    if (metrics.dvn !== null) {
      let tier = "Dưới ngưỡng công nghiệp (< 10 ĐVN)";
      if (metrics.dvn >= 3000) tier = "Quy mô LỚN (≥ 3.000 ĐVN – Cột 3 Phụ lục II)";
      else if (metrics.dvn >= 300) tier = "Quy mô TRUNG BÌNH (300 đến dưới 3.000 ĐVN – Cột 4 Phụ lục II)";
      else if (metrics.dvn >= 10) tier = "Quy mô NHỎ (10 đến dưới 300 ĐVN – Cột 5 Phụ lục II)";
      const conv = metrics.animalCount
        ? `Quy đổi từ <b>${metrics.animalCount.toLocaleString("vi-VN")} con</b> (${metrics.animalType}) ≈ <b>${metrics.dvn.toLocaleString("vi-VN")} ĐVN</b> → `
        : `Tổng quy mô <b>${metrics.dvn.toLocaleString("vi-VN")} ĐVN</b> → `;
      notes.push(`<li><b>Phân loại quy mô chăn nuôi:</b> ${conv}<b>${tier}</b> (Phụ lục II NĐ 08/2022/NĐ-CP sửa đổi bởi NĐ 05/2025/NĐ-CP &amp; NĐ 48/2026/NĐ-CP).</li>`);
    }

    if (metrics.landHa !== null) {
      let landRes = `Diện tích <b>${metrics.landHa} ha</b> (&lt; 50 ha): không thuộc ngưỡng ĐTM theo quy mô sử dụng đất thông thường (trừ trường hợp có yếu tố nhạy cảm môi trường tại điểm b khoản 1 Mục VI Phần A Phụ lục IX NQ 66.19/2026/NQ-CP).`;
      if (metrics.landHa >= 300) {
        landRes = `Diện tích <b>${metrics.landHa} ha</b> (≥ 300 ha): thuộc diện <b>phải lập ĐTM</b> và thẩm quyền thẩm định thuộc <b>Bộ Nông nghiệp và Môi trường</b> (điểm c khoản 1 Mục I Phần B Phụ lục IX NQ 66.19/2026/NQ-CP, trừ dự án đầu tư công/thủy điện không thuộc thẩm quyền Quốc hội/Thủ tướng).`;
      } else if (metrics.landHa >= 50) {
        landRes = `Diện tích <b>${metrics.landHa} ha</b> (từ 50 ha đến dưới 300 ha): thuộc diện <b>phải lập ĐTM</b> (nếu có cấu phần xây dựng và nằm ngoài KCN/CCN đã có hạ tầng), thẩm quyền thẩm định thuộc <b>Chủ tịch UBND tỉnh Tuyên Quang</b> (điểm d khoản 1 Mục VI Phần A &amp; khoản 2 Mục I Phần B Phụ lục IX NQ 66.19/2026/NQ-CP).`;
      }
      notes.push(`<li><b>Đánh giá diện tích sử dụng đất:</b> ${landRes}</li>`);
    }

    if (metrics.wastewater !== null || metrics.exhaust !== null) {
      const ww = metrics.wastewater ?? 0;
      const ex = metrics.exhaust ?? 0;
      let proc = "";
      if (ww >= 150 || ex >= 100000) {
        proc = "Bắt buộc có <b>Giấy phép môi trường (GPMT)</b> do vượt ngưỡng ≥ 150 m³/ngày nước thải công nghiệp (hoặc ≥ 100 m³/ngày với ngành đặc thù điểm a) / ≥ 100.000 m³/giờ khí thải. Thẩm quyền cấp phép tại địa phương thuộc <b>Chủ tịch UBND tỉnh Tuyên Quang</b>.";
      } else if (ww >= 100) {
        proc = "Nếu thuộc danh mục loại hình đặc thù điểm a khoản 1 Mục VII (chế biến khoáng sản kim loại/độc hại, bột giấy, hóa chất, nhuộm, mủ cao su, tinh bột sắn, CCN, xử lý CTR...): phải có <b>Giấy phép môi trường</b> (Chủ tịch UBND tỉnh cấp). Nếu thuộc nhóm ngành khác (điểm c): lưu lượng 100 – &lt;150 m³/ngày thực hiện <b>Đăng ký môi trường tại UBND tỉnh Tuyên Quang</b>.";
      } else if (ww >= 50 || ex >= 20000) {
        proc = "Không thuộc diện GPMT (trừ trường hợp xử lý CTNH/nhập khẩu phế liệu), nhưng thuộc diện <b>Đăng ký môi trường tại UBND tỉnh Tuyên Quang</b> theo điểm a khoản 3 Mục VII Phần A Phụ lục IX NQ 66.19/2026/NQ-CP.";
      } else if (ww >= 5 || ex >= 50) {
        proc = "Thuộc diện <b>Đăng ký môi trường tại UBND cấp xã</b> (phường/xã nơi thực hiện dự án) theo điểm b khoản 3 Mục VII Phần A Phụ lục IX NQ 66.19/2026/NQ-CP và Điều 23 TT 02/2022 sửa đổi 2026.";
      } else {
        proc = "Lưu lượng rất nhỏ (nước thải &lt; 5 m³/ngày, khí thải &lt; 50 m³/giờ): nếu đáp ứng đồng thời ngưỡng CTNH &lt; 20 kg/tháng, CTR CNTT &lt; 100 kg/tháng, CTRSH &lt; 300 kg/ngày thì thuộc diện <b>miễn / không phải Đăng ký môi trường</b> theo Điều 32 NĐ 08/2022 sửa đổi bởi NĐ 05/2025.";
      }
      notes.push(`<li><b>Đánh giá theo lưu lượng xả thải (${metrics.wastewater !== null ? ww + " m³/ngày nước thải" : ""}${metrics.wastewater !== null && metrics.exhaust !== null ? "; " : ""}${metrics.exhaust !== null ? ex.toLocaleString("vi-VN") + " m³/giờ khí thải" : ""}):</b> ${proc}</li>`);
    }

    if (metrics.inCCN) {
      notes.push(`<li><b>Lợi thế dự án trong Cụm công nghiệp (CCN):</b> Nếu CCN đã được phê duyệt ĐTM hoặc cấp GPMT cho hạ tầng, dự án thứ cấp được <b>miễn lập ĐTM</b> (khoản 1 Mục VI Phần A Phụ lục IX NQ 66.19/2026) và <b>không phải đánh giá/mô tả hiện trạng môi trường</b> khi lập báo cáo đề xuất cấp GPMT (điểm c khoản 2 Điều 18a TT 02/2022 sửa đổi 2026).</li>`);
    }

    return notes.join("");
  }

  window.runChatbotPipeline = function (userQuery) {
    const intent = detectIntent(userQuery);
    const metrics = extractMetrics(userQuery);
    const dynamicHtml = evaluateDynamicThresholds(metrics);

    switch (intent) {
      case "QUOTATION_OUT_OF_SCOPE":
        return {
          intentLabel: "Ngoài phạm vi tư vấn • Quy tắc 5 KHÔNG",
          isWarning: true,
          html: `
            <p><strong>Kết luận hướng dẫn nhanh:</strong> Trợ lý ảo <b>không thực hiện báo giá, dự toán chi phí, cam kết hợp đồng hoặc tiếp nhận hồ sơ dịch vụ</b> trực tuyến trên khung chat (tuân thủ nghiêm Quy tắc 5 KHÔNG).</p>
            <h4>Lý do nghiệp vụ</h4>
            <ul>
              <li>Chi phí lập hồ sơ môi trường (ĐTM, Giấy phép môi trường, Đăng ký môi trường, quan trắc hiện trường, phân tích mẫu thí nghiệm...) phụ thuộc trực tiếp vào quy mô công suất, loại hình ngành nghề, số lượng điểm/thông số quan trắc và địa bàn triển khai thực tế tại tỉnh Tuyên Quang.</li>
              <li>Việc lập báo giá và thỏa thuận cung cấp dịch vụ kỹ thuật phải do viên chức chuyên môn của Trung tâm thẩm định khối lượng công việc và áp dụng đúng định mức/đơn giá hiện hành của Nhà nước và của tỉnh.</li>
            </ul>
            <div class="contact-card">
              <h5>Hướng dẫn liên hệ viên chức Trung tâm Kỹ thuật TN&amp;MT Tuyên Quang</h5>
              <ul>
                <li><b>Đơn vị:</b> Trung tâm Kỹ thuật Tài nguyên và Môi trường – Sở Nông nghiệp và Môi trường tỉnh Tuyên Quang.</li>
                <li><b>Nội dung hỗ trợ trực tiếp:</b> Khảo sát sơ bộ hiện trạng, xác định khối lượng quan trắc/lập hồ sơ và cung cấp báo giá chính thức theo quy định.</li>
                <li><b>Thời gian tiếp nhận:</b> Trong giờ hành chính các ngày làm việc (Thứ Hai đến Thứ Sáu).</li>
                <li><b>Khuyến nghị:</b> Quý doanh nghiệp/công dân vui lòng chuẩn bị sẵn thông tin tên dự án, địa điểm (xã/phường/CCN), công suất thiết kế và lưu lượng nước thải/khí thải dự kiến khi liên hệ viên chức Trung tâm.</li>
              </ul>
            </div>
          `,
          citations: [
            "Quy tắc 5 KHÔNG (system_prompt.txt): Không báo giá, không thỏa thuận hợp đồng, không nhận hồ sơ dịch vụ trực tiếp qua chatbot.",
            "Chức năng trợ lý ảo chỉ hỗ trợ tra cứu, hướng dẫn thủ tục hành chính môi trường mang tính tham khảo."
          ],
          forms: []
        };

      case "PROJECT_CLASSIFICATION":
        return {
          intentLabel: "Phân loại dự án ĐTM / GPMT / ĐKMT",
          isWarning: false,
          html: `
            <p><strong>Kết luận hướng dẫn nhanh:</strong> Việc xác định dự án thuộc diện lập <b>Báo cáo ĐTM</b>, xin <b>Giấy phép môi trường (GPMT)</b> hay <b>Đăng ký môi trường (ĐKMT)</b> từ ngày 18/5/2026 được áp dụng theo tiêu chí phân loại dự án (Điều 28 Luật BVMT sửa đổi bởi Luật 146/2025) kết hợp ngưỡng cắt giảm mới tại <b>Phụ lục IX Nghị quyết 66.19/2026/NQ-CP</b>.</p>
            ${dynamicHtml ? `<h4>Phân tích theo thông số bạn cung cấp</h4><ul>${dynamicHtml}</ul>` : ""}
            <h4>Bảng đối chiếu ngưỡng phân loại thủ tục (Cập nhật 2026)</h4>
            <table class="legal-table">
              <thead>
                <tr>
                  <th>Thủ tục</th>
                  <th>Đối tượng áp dụng chính (NQ 66.19/2026 &amp; Luật BVMT)</th>
                  <th>Thẩm quyền &amp; Thời hạn</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><b>Báo cáo ĐTM</b></td>
                  <td>Dự án điện hạt nhân; lấn biển; khai thác khoáng sản; xây dựng &ge; 50 ha đất/mặt nước; chiếm đất rừng tự nhiên/phòng hộ &ge; 0,2 ha hoặc khu bảo tồn/vùng lõi &ge; 0,5 ha; CCN dùng chung HTXLNT; loại hình ô nhiễm công suất lớn không thuộc diện GPMT. <i>(Miễn nếu nằm trong KCN/CCN đã có ĐTM/GPMT hạ tầng; đã bỏ tiêu chí đất lúa 02 vụ).</i></td>
                  <td><b>Chủ tịch UBND tỉnh</b>: &le; 20 ngày<br/><b>Bộ NN&amp;MT</b> (4 nhóm lớn, &ge; 300 ha, KBTN...): &le; 30 ngày</td>
                </tr>
                <tr>
                  <td><b>Giấy phép môi trường (GPMT)</b></td>
                  <td>Ngành đặc thù điểm a (khoáng sản kim loại, bột giấy, hóa chất, nhuộm, CCN, xử lý CTR...): nước thải CN <b>&ge; 100 m³/ngày</b> hoặc khí thải <b>&ge; 100.000 m³/giờ</b>; Ngành khác (điểm c): nước thải CN <b>&ge; 150 m³/ngày</b> hoặc khí thải <b>&ge; 100.000 m³/giờ</b>; Dịch vụ xử lý CTNH / nhập khẩu phế liệu.</td>
                  <td><b>Chủ tịch UBND tỉnh</b>: &le; 30 ngày (15 ngày nếu dịch vụ công trực tuyến toàn trình không VHTN)<br/><b>Bộ NN&amp;MT</b> (CTNH &ge; 2 tỉnh, nhập khẩu phế liệu): &le; 32 ngày</td>
                </tr>
                <tr>
                  <td><b>Đăng ký môi trường</b></td>
                  <td>Dự án/cơ sở phát sinh chất thải không thuộc diện GPMT và không thuộc trường hợp miễn theo Điều 32 &amp; Phụ lục XVI NĐ 08/2022 (sửa đổi 2025).</td>
                  <td><b>UBND tỉnh</b>: nước thải &ge; 50 m³/ngày hoặc khí thải &ge; 20.000 m³/giờ<br/><b>UBND cấp xã</b>: dưới ngưỡng trên</td>
                </tr>
              </tbody>
            </table>
            ${!dynamicHtml ? `<p><i>Gợi ý bổ sung:</i> Để phân loại chính xác cho dự án cụ thể của bạn, hãy nhập thêm: <b>ngành nghề sản xuất, diện tích đất (ha), lưu lượng nước thải (m³/ngày), khí thải (m³/giờ)</b> và <b>vị trí (trong/ngoài CCN, gần rừng/khu bảo tồn không)</b>.</p>` : ""}
          `,
          citations: [
            "Điều 28 (sửa đổi bởi khoản 3 Điều 1 Luật 146/2025/QH15), Điều 30, Điều 35, Điều 39, Điều 41 Luật Bảo vệ môi trường 72/2020/QH14.",
            "Điều 25, Điều 26a & Phụ lục II, III, IV Nghị định 08/2022/NĐ-CP (sửa đổi bởi NĐ 05/2025/NĐ-CP & Điều 35 NĐ 48/2026/NĐ-CP).",
            "Mục VI, Mục VII Phần A và Mục I, II Phần B Phụ lục IX Nghị quyết 66.19/2026/NQ-CP.",
            "Điều 13a & Điều 18b Thông tư 02/2022/TT-BTNMT (sửa đổi bởi TT 09/2026/TT-BNNMT)."
          ],
          forms: buildFormRefs(["mau02", "mau04", "mau22a"])
        };

      case "LIVESTOCK_FARM":
        return {
          intentLabel: "Tư vấn thủ tục Trang trại chăn nuôi",
          isWarning: false,
          html: `
            <p><strong>Kết luận hướng dẫn nhanh:</strong> Thủ tục môi trường đối với trang trại chăn nuôi được xác định theo 02 lớp tiêu chí: <b>(1) Quy mô Đơn vị vật nuôi (ĐVN)</b> (1 ĐVN = 500 kg khối lượng sống) tại Phụ lục II NĐ 08/2022 (sửa đổi bởi NĐ 05/2025 &amp; NĐ 48/2026) và <b>(2) Lưu lượng nước thải chăn nuôi xả ra môi trường / Diện tích đất</b> theo Mục VI, VII Phần A Phụ lục IX Nghị quyết 66.19/2026/NQ-CP.</p>
            ${dynamicHtml ? `<h4>Kết quả đối chiếu thông số trang trại của bạn</h4><ul>${dynamicHtml}</ul>` : ""}
            <h4>1. Mốc phân loại quy mô trang trại (Phụ lục II NĐ 05/2025/NĐ-CP)</h4>
            <ul>
              <li><b>Quy mô LỚN (Cột 3):</b> Từ <b>3.000 ĐVN</b> trở lên (tương đương &ge; 15.000 lợn thịt hoặc &ge; 3.000 bò trưởng thành hoặc &ge; 750.000 gà thịt).</li>
              <li><b>Quy mô TRUNG BÌNH (Cột 4):</b> Từ <b>300 đến dưới 3.000 ĐVN</b> (tương đương 1.500 – &lt;15.000 lợn thịt).</li>
              <li><b>Quy mô NHỎ (Cột 5):</b> Từ <b>10 đến dưới 300 ĐVN</b>.</li>
            </ul>
            <h4>2. Thủ tục môi trường &amp; Thẩm quyền giải quyết tại Tuyên Quang</h4>
            <ul>
              <li><b>Lập Báo cáo ĐTM:</b> Áp dụng nếu trang trại có cấu phần xây dựng sử dụng đất từ <b>50 ha</b> trở lên, hoặc sử dụng đất rừng tự nhiên/rừng phòng hộ từ 0,2 ha, khu bảo tồn từ 0,5 ha, hoặc thuộc loại hình công suất lớn (&ge; 3.000 ĐVN) nhưng không thuộc diện cấp GPMT. Thẩm quyền thẩm định đã được phân cấp về <b>Chủ tịch UBND tỉnh Tuyên Quang</b> (Điều 26a NĐ 05/2025 &amp; Mục I Phần B Phụ lục IX NQ 66.19/2026).</li>
              <li><b>Cấp Giấy phép môi trường (GPMT):</b> Áp dụng khi trang trại xả nước thải chăn nuôi sau xử lý ra môi trường đạt từ <b>150 m³/ngày trở lên</b> (điểm c khoản 1 Mục VII Phần A Phụ lục IX NQ 66.19/2026). Thẩm quyền: <b>Chủ tịch UBND tỉnh Tuyên Quang</b>.</li>
              <li><b>Đăng ký môi trường:</b> Nước thải từ <b>50 m³/ngày đến dưới 150 m³/ngày</b> nộp tại <b>UBND tỉnh Tuyên Quang</b>; từ <b>05 m³/ngày đến dưới 50 m³/ngày</b> nộp tại <b>UBND cấp xã</b>. Dưới 05 m³/ngày (và chất thải dưới ngưỡng nhỏ theo Điều 32 NĐ 08/2022) được <b>miễn Đăng ký môi trường</b>.</li>
            </ul>
            <p><i>Lưu ý kỹ thuật (Điều 60 Luật BVMT):</i> Nếu nước thải sau biogas được <b>tuần hoàn, tái sử dụng toàn bộ</b> làm nước tưới cây/nước rửa chuồng không xả ra nguồn tiếp nhận ngoài hàng rào, trang trại cần thuyết minh rõ phương án tuần hoàn đáp ứng QCVN/TCVN để xác định đúng nghĩa vụ GPMT hoặc ĐKMT.</p>
          `,
          citations: [
            "Điều 28, Điều 30, Điều 39, Điều 49, Điều 60 Luật Bảo vệ môi trường 72/2020/QH14 (sửa đổi bởi Luật 146/2025/QH15).",
            "Điều 26a, Điều 32 và Phụ lục II (chăn nuôi gia súc, gia cầm) NĐ 08/2022/NĐ-CP sửa đổi bởi NĐ 05/2025/NĐ-CP & NĐ 48/2026/NĐ-CP.",
            "Phụ lục V Nghị định 13/2020/NĐ-CP hướng dẫn Luật Chăn nuôi (hệ số quy đổi 1 ĐVN = 500 kg).",
            "Mục VI, Mục VII Phần A và Mục I, II Phần B Phụ lục IX Nghị quyết 66.19/2026/NQ-CP."
          ],
          forms: buildFormRefs(["mau22a", "mau22c", "mau47", "mau02"])
        };

      case "GPMT_DOSSIER":
        return {
          intentLabel: "Thành phần hồ sơ & Thủ tục Giấy phép môi trường",
          isWarning: false,
          html: `
            <p><strong>Kết luận hướng dẫn nhanh:</strong> Theo khoản 1 Điều 43 Luật BVMT và khoản 1 Điều 18b Thông tư 02/2022/TT-BTNMT (sửa đổi bởi TT 09/2026/TT-BNNMT), hồ sơ đề nghị cấp Giấy phép môi trường (GPMT) gồm <b>02 đến 03 tài liệu chính</b>, tinh giản tối đa văn bản kèm theo.</p>
            <h4>1. Thành phần hồ sơ đề nghị cấp GPMT (Điều 18b TT 02/2022 sửa đổi 2026)</h4>
            <ul>
              <li><b>(1) Văn bản đề nghị cấp / cấp điều chỉnh GPMT:</b> Lập theo <b>Mẫu số 22a Phụ lục II</b> (khoản 2 Điều 19).</li>
              <li><b>(2) Báo cáo đề xuất cấp GPMT:</b> Chọn đúng mẫu theo tình trạng dự án/cơ sở:
                <ul>
                  <li>Dự án đã có Quyết định phê duyệt kết quả thẩm định ĐTM: dùng <b>Mẫu số 22b</b> (nộp sau khi hoàn thành công trình xử lý chất thải, trước vận hành thử nghiệm).</li>
                  <li>Dự án nhóm II không qua ĐTM hoặc dự án nhóm III: dùng <b>Mẫu số 22c</b>.</li>
                  <li>Cơ sở, khu SXKD tập trung, Cụm công nghiệp đang hoạt động: dùng <b>Mẫu số 22d</b> (kèm kết quả quan trắc 02 năm liền kề với nhóm I/II hoặc 01 năm với nhóm III, hoặc quan trắc bổ sung theo Điều 20).</li>
                  <li>Trường hợp đề nghị điều chỉnh GPMT: dùng <b>Mẫu số 22đ</b> (theo Điều 18c).</li>
                </ul>
              </li>
              <li><b>(3) Bản sao Báo cáo nghiên cứu khả thi</b> (hoặc tài liệu tương đương): Chỉ nộp đối với dự án đầu tư <i>chưa có Quyết định phê duyệt kết quả thẩm định ĐTM</i> (điểm c khoản 1 Điều 18b).</li>
              <li><i>Lưu ý giản lược (khoản 4 Điều 18a):</i> Các văn bản pháp lý/tài liệu kỹ thuật viện dẫn trong báo cáo <b>không bắt buộc nộp kèm hồ sơ</b> nhưng chủ đầu tư phải lưu giữ và xuất trình khi Hội đồng thẩm định/Đoàn kiểm tra yêu cầu.</li>
            </ul>
            <h4>2. Thời hạn giải quyết &amp; Điểm mới năm 2026</h4>
            <ul>
              <li><b>Thời hạn cấp GPMT (khoản 3 &amp; khoản 8 Điều 18b):</b> Không quá <b>30 ngày</b> (thẩm quyền Chủ tịch UBND tỉnh Tuyên Quang); <b>32 ngày</b> (thẩm quyền Bộ NN&amp;MT); rút ngắn còn <b>15 ngày</b> nếu nộp dịch vụ công trực tuyến toàn trình đối với dự án không phải vận hành thử nghiệm.</li>
              <li><b>Bãi bỏ thủ tục Cấp đổi &amp; Cấp lại GPMT:</b> Theo NĐ 48/2026/NĐ-CP và Mục III Phần A Phụ lục IX NQ 66.19/2026/NQ-CP, <b>không thực hiện thủ tục cấp đổi</b> (chỉ cập nhật thay đổi tên/chủ vào Báo cáo BVMT hằng năm) và <b>không thực hiện thủ tục cấp lại GPMT</b> (trước khi hết hạn 06 tháng hoặc khi tăng &ge; 10% lưu lượng xả thải làm tăng tác động xấu thì nộp hồ sơ đề nghị cấp GPMT mới/điều chỉnh).</li>
            </ul>
          `,
          citations: [
            "Điều 40, Điều 41, Điều 43, Điều 44 Luật Bảo vệ môi trường 72/2020/QH14 (sửa đổi bởi Luật 146/2025/QH15).",
            "Điều 18a, Điều 18b, Điều 18c, Điều 19 và Điều 20 Thông tư 02/2022/TT-BTNMT (sửa đổi bởi TT 09/2026/TT-BNNMT).",
            "Mục III Phần A và Mục II Phần B Phụ lục IX Nghị quyết 66.19/2026/NQ-CP."
          ],
          forms: buildFormRefs(["mau22a", "mau22b", "mau22c", "mau22d", "mau43"])
        };

      case "INDUSTRIAL_CLUSTER":
        return {
          intentLabel: "Hạ tầng bảo vệ môi trường Cụm công nghiệp",
          isWarning: false,
          html: `
            <p><strong>Kết luận hướng dẫn nhanh:</strong> Theo Điều 51, Điều 52 Luật BVMT 72/2020/QH14 và Điều 48 Nghị định 08/2022/NĐ-CP (sửa đổi 2026), chủ đầu tư xây dựng và kinh doanh hạ tầng <b>Cụm công nghiệp (CCN)</b> bắt buộc phải đầu tư đồng bộ công trình hạ tầng bảo vệ môi trường và có GPMT trước khi tiếp nhận dự án có phát sinh nước thải.</p>
            <h4>1. Hạ tầng bảo vệ môi trường bắt buộc của CCN (Điều 51, 52 Luật BVMT &amp; Điều 48 NĐ 08/2022)</h4>
            <ul>
              <li>Hệ thống thu gom, thoát nước mưa <b>riêng biệt hoàn toàn</b> với hệ thống thu gom, thoát nước thải.</li>
              <li>Hệ thống thu gom, thoát nước và <b>Trạm xử lý nước thải tập trung</b> bảo đảm xử lý đạt QCVN trước khi xả ra nguồn tiếp nhận.</li>
              <li>Công trình, thiết bị <b>phòng ngừa, ứng phó sự cố môi trường</b> đối với nước thải (hồ sự cố, van khóa, bơm dự phòng...).</li>
              <li>Hệ thống <b>quan trắc nước thải tự động, liên tục</b> truyền số liệu về Sở Nông nghiệp và Môi trường (theo Phụ lục XXVIII thay thế bởi Điều 35 NĐ 48/2026/NĐ-CP).</li>
              <li>Tỷ lệ diện tích cây xanh đạt chuẩn quy hoạch xây dựng; bố trí ít nhất <b>01 nhân sự phụ trách BVMT</b> có chuyên môn phù hợp.</li>
              <li><b>Hạn chế tiếp nhận dự án (điểm b khoản 3 Điều 52):</b> Không được tiếp nhận thêm dự án mới hoặc nâng công suất dự án có phát sinh nước thải khi CCN chưa có hệ thống thu gom và xử lý nước thải tập trung.</li>
            </ul>
            <h4>2. Thủ tục ĐTM, GPMT &amp; Bổ sung ngành nghề của CCN (NQ 66.19/2026/NQ-CP)</h4>
            <ul>
              <li><b>Giấy phép môi trường:</b> CCN thuộc nhóm loại hình tại điểm a khoản 1 Mục VII Phần A Phụ lục IX NQ 66.19/2026/NQ-CP, bắt buộc có GPMT khi đi vào vận hành có tổng lưu lượng nước thải công nghiệp <b>&ge; 100 m³/ngày</b> hoặc khí thải <b>&ge; 100.000 m³/giờ</b> (thẩm quyền Chủ tịch UBND tỉnh cấp).</li>
              <li><b>Lập ĐTM:</b> Dự án hạ tầng CCN phải lập ĐTM nếu sử dụng chung HTXLNT tập trung của khu/CCN khác (điểm e khoản 1 Mục VI) hoặc thuộc ngưỡng quy mô/yếu tố nhạy cảm theo quy định.</li>
              <li><b>Bổ sung ngành nghề thu hút đầu tư (khoản 3 Mục III Phần A PL IX NQ 66.19/2026):</b> CCN đang hoạt động khi bổ sung ngành nghề thu hút đầu tư <b>tự xem xét, quyết định, chịu trách nhiệm trước pháp luật</b> và tích hợp vào <b>Báo cáo công tác BVMT định kỳ</b> (Mẫu số 06 Phụ lục VI, nộp trước ngày <b>20/01</b> hằng năm theo Điều 66 TT 02/2022).</li>
            </ul>
          `,
          citations: [
            "Điều 51, Điều 52 Luật Bảo vệ môi trường số 72/2020/QH14.",
            "Điều 48 và Phụ lục XXVIII (thay thế bởi Điều 35 NĐ 48/2026/NĐ-CP) Nghị định 08/2022/NĐ-CP.",
            "Điều 66 (điểm c khoản 1, khoản 2, khoản 5) Thông tư 02/2022/TT-BTNMT sửa đổi bởi TT 07/2025 & TT 09/2026.",
            "Khoản 3 Mục III, điểm e khoản 1 Mục VI, điểm a khoản 1 Mục VII Phần A Phụ lục IX Nghị quyết 66.19/2026/NQ-CP."
          ],
          forms: buildFormRefs(["mau22d", "mau06", "mau22a", "mau43"])
        };

      case "ENV_REGISTRATION":
        return {
          intentLabel: "Thủ tục Đăng ký môi trường (ĐKMT)",
          isWarning: false,
          html: `
            <p><strong>Kết luận hướng dẫn nhanh:</strong> Dự án đầu tư, cơ sở có phát sinh chất thải nhưng không thuộc diện phải cấp GPMT (trừ trường hợp được miễn) phải thực hiện <b>Đăng ký môi trường</b> theo <b>Mẫu số 47 Phụ lục II</b> (Thông tư 02/2022 sửa đổi bởi TT 07/2025/TT-BTNMT). Theo Nghị quyết 66.19/2026/NQ-CP, thẩm quyền tiếp nhận đã được phân cấp rõ giữa <b>UBND cấp tỉnh</b> và <b>UBND cấp xã</b>.</p>
            ${dynamicHtml ? `<h4>Đối chiếu thông số bạn cung cấp</h4><ul>${dynamicHtml}</ul>` : ""}
            <h4>1. Phân cấp cơ quan tiếp nhận Đăng ký môi trường (Khoản 3 Mục VII Phần A PL IX NQ 66.19/2026)</h4>
            <ul>
              <li><b>Ủy ban nhân dân cấp tỉnh (tỉnh Tuyên Quang):</b> Tiếp nhận ĐKMT đối với dự án/cơ sở phát sinh nước thải xả ra môi trường phải xử lý từ <b>50 m³/ngày trở lên</b> (dưới ngưỡng cấp GPMT) hoặc bụi, khí thải phải xử lý từ <b>20.000 m³/giờ trở lên</b> (dưới ngưỡng cấp GPMT).</li>
              <li><b>Ủy ban nhân dân cấp xã (xã/phường nơi thực hiện dự án):</b> Tiếp nhận ĐKMT đối với dự án/cơ sở có lưu lượng nước thải, khí thải dưới ngưỡng nêu trên (Điều 23 TT 02/2022 sửa đổi 2026).</li>
            </ul>
            <h4>2. Hồ sơ, thời điểm nộp &amp; Trường hợp miễn (không phải ĐKMT)</h4>
            <ul>
              <li><b>Hồ sơ:</b> 01 bản Văn bản Đăng ký môi trường theo <b>Mẫu số 47 Phụ lục II</b> (nộp trực tiếp, qua bưu điện hoặc bản điện tử).</li>
              <li><b>Thời điểm thực hiện (khoản 2 Mục VI Phần A PL IX NQ 66.19/2026 &amp; Điều 49 Luật BVMT):</b> Thực hiện <i>trước khi triển khai thi công xây dựng</i> (đối với dự án đầu tư) hoặc <i>trước khi xả chất thải ra môi trường</i>.</li>
              <li><b>Các trường hợp được miễn / không phải ĐKMT (Điều 49 Luật BVMT, Điều 32 &amp; Phụ lục XVI NĐ 08/2022 sửa đổi 2025):</b>
                <ul>
                  <li>Bí mật nhà nước về quốc phòng, an ninh; hoặc thuộc danh mục Phụ lục XVI (đào tạo, tư vấn, chuyển giao công nghệ, dịch vụ văn hóa/truyền thông thuần túy...).</li>
                  <li>Không phát sinh chất thải hoặc phát sinh đồng thời dưới các ngưỡng: CTNH &lt; 20 kg/tháng (&lt; 240 kg/năm); CTR CNTT &lt; 100 kg/tháng (&lt; 1.200 kg/năm); CTRSH &lt; 300 kg/ngày; nước thải &lt; 05 m³/ngày và khí thải &lt; 50 m³/giờ được xử lý tại chỗ đạt quy định.</li>
                </ul>
              </li>
            </ul>
          `,
          citations: [
            "Điều 49 Luật Bảo vệ môi trường số 72/2020/QH14.",
            "Điều 32, Điều 33 và Phụ lục XVI Nghị định 08/2022/NĐ-CP (sửa đổi bởi NĐ 05/2025/NĐ-CP & NĐ 48/2026/NĐ-CP).",
            "Điều 22, Điều 23 và Mẫu số 47 Phụ lục II Thông tư 02/2022/TT-BTNMT (sửa đổi bởi TT 07/2025/TT-BTNMT).",
            "Khoản 2 Mục VI và Khoản 3 Mục VII Phần A Phụ lục IX Nghị quyết 66.19/2026/NQ-CP."
          ],
          forms: buildFormRefs(["mau47"])
        };

      default:
        return {
          intentLabel: "Làm rõ phạm vi • Quy tắc 5 KHÔNG",
          isWarning: true,
          html: `
            <p><strong>Kết luận hướng dẫn nhanh:</strong> Câu hỏi của bạn hiện nằm ngoài 05 nhóm thủ tục hành chính môi trường trọng tâm hoặc chưa đủ thông tin đầu vào để đối chiếu căn cứ pháp lý (Quy tắc 5 KHÔNG: không suy diễn ngoài kho dữ liệu chuẩn hóa <code>data/</code>).</p>
            <h4>Các chủ đề Trợ lý ảo đang hỗ trợ đầy đủ kèm biểu mẫu</h4>
            <ul>
              <li><b>Phân loại dự án ĐTM / Giấy phép môi trường / Đăng ký môi trường</b> (kèm tính ngưỡng ha, m³/ngày, m³/giờ).</li>
              <li><b>Trang trại chăn nuôi</b> (quy đổi Đơn vị vật nuôi ĐVN và xác định ĐTM / GPMT / ĐKMT).</li>
              <li><b>Thành phần hồ sơ, trình tự, thời hạn Giấy phép môi trường</b> (Mẫu 22a, 22b, 22c, 22d, 43).</li>
              <li><b>Hạ tầng bảo vệ môi trường Cụm công nghiệp</b> (Điều 51, 52 Luật BVMT &amp; Báo cáo Mẫu 06).</li>
              <li><b>Đăng ký môi trường &amp; trường hợp miễn</b> (Mẫu 47, phân cấp UBND tỉnh/xã).</li>
            </ul>
            <p>Vui lòng chọn một nút gợi ý bên dưới hoặc nhập rõ <b>loại hình dự án, công suất, diện tích (ha), lưu lượng nước thải/khí thải</b> để được hướng dẫn chính xác.</p>
          `,
          citations: [
            "Quy tắc 5 KHÔNG (system_prompt.txt): Không trả lời khi ngoài phạm vi kho văn bản chuẩn hóa data/ hoặc thiếu thông tin đầu vào cốt lõi."
          ],
          forms: []
        };
    }
  };
})();
