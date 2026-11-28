// Cơ sở tri thức chuẩn hóa đồng bộ với thư mục data/ và forms/
window.ENV_KNOWLEDGE = {
  formsCatalog: {
    mau02: {
      code: "Mẫu số 02 - Phụ lục II",
      name: "Văn bản đề nghị thẩm định báo cáo ĐTM",
      basis: "Khoản 1 Điều 15 TT 02/2022/TT-BTNMT",
      docUrl: "forms/Mau_02_De_nghi_tham_dinh_DTM.doc",
      pdfUrl: "forms/Mau_02_De_nghi_tham_dinh_DTM.pdf"
    },
    mau04: {
      code: "Mẫu số 04 - Phụ lục II",
      name: "Đề cương Báo cáo đánh giá tác động môi trường (ĐTM)",
      basis: "Khoản 1 Điều 12 TT 02/2022 sửa đổi bởi TT 09/2026/TT-BNNMT",
      docUrl: "forms/Mau_04_De_cuong_Bao_cao_DTM.doc",
      pdfUrl: "forms/Mau_04_De_cuong_Bao_cao_DTM.pdf"
    },
    mau22a: {
      code: "Mẫu số 22a - Phụ lục II",
      name: "Văn bản đề nghị cấp / cấp điều chỉnh Giấy phép môi trường",
      basis: "Khoản 2 Điều 19 TT 02/2022 sửa đổi bởi TT 09/2026/TT-BNNMT",
      docUrl: "forms/Mau_22a_De_nghi_cap_GPMT.doc",
      pdfUrl: "forms/Mau_22a_De_nghi_cap_GPMT.pdf"
    },
    mau22b: {
      code: "Mẫu số 22b - Phụ lục II",
      name: "Báo cáo đề xuất cấp GPMT (Dự án đã có quyết định phê duyệt ĐTM)",
      basis: "Khoản 3 Điều 19 & Khoản 1 Điều 18a TT 02/2022 sửa đổi 2026",
      docUrl: "forms/Mau_22b_Bao_cao_GPMT_da_co_DTM.doc",
      pdfUrl: "forms/Mau_22b_Bao_cao_GPMT_da_co_DTM.pdf"
    },
    mau22c: {
      code: "Mẫu số 22c - Phụ lục II",
      name: "Báo cáo đề xuất cấp GPMT (Dự án nhóm II không qua ĐTM & nhóm III)",
      basis: "Khoản 4 Điều 19 & Khoản 2 Điều 18a TT 02/2022 sửa đổi 2026",
      docUrl: "forms/Mau_22c_Bao_cao_GPMT_nhom_II_III.doc",
      pdfUrl: "forms/Mau_22c_Bao_cao_GPMT_nhom_II_III.pdf"
    },
    mau22d: {
      code: "Mẫu số 22d - Phụ lục II",
      name: "Báo cáo đề xuất cấp GPMT (Cơ sở đang hoạt động / Cụm công nghiệp)",
      basis: "Khoản 5 Điều 19 & Khoản 3 Điều 18a TT 02/2022 sửa đổi 2026",
      docUrl: "forms/Mau_22d_Bao_cao_GPMT_co_so_CCN.doc",
      pdfUrl: "forms/Mau_22d_Bao_cao_GPMT_co_so_CCN.pdf"
    },
    mau43: {
      code: "Mẫu số 43 - Phụ lục II",
      name: "Thông báo kế hoạch vận hành thử nghiệm công trình xử lý chất thải",
      basis: "Khoản 20 Điều 19 TT 02/2022 sửa đổi 2026",
      docUrl: "forms/Mau_43_Thong_bao_van_hanh_thu_nghiem.doc",
      pdfUrl: "forms/Mau_43_Thong_bao_van_hanh_thu_nghiem.pdf"
    },
    mau47: {
      code: "Mẫu số 47 - Phụ lục II",
      name: "Văn bản Đăng ký môi trường của chủ dự án đầu tư, cơ sở",
      basis: "Điều 22 TT 02/2022 sửa đổi bởi TT 07/2025/TT-BTNMT",
      docUrl: "forms/Mau_47_Dang_ky_moi_truong.doc",
      pdfUrl: "forms/Mau_47_Dang_ky_moi_truong.pdf"
    },
    mau06: {
      code: "Mẫu số 06 - Phụ lục VI",
      name: "Báo cáo công tác BVMT định kỳ của Chủ đầu tư hạ tầng Cụm công nghiệp",
      basis: "Điểm c khoản 1 Điều 66 TT 02/2022 & Khoản 3 Mục III Phần A PL IX NQ 66.19/2026",
      docUrl: "forms/Mau_06_Bao_cao_BVMT_CCN.doc",
      pdfUrl: "forms/Mau_06_Bao_cao_BVMT_CCN.pdf"
    }
  },

  // Tóm tắt nhanh các tệp trong data/ để hiển thị offline khi mở qua file://
  dataSummaries: {
    "system_prompt.txt": `SYSTEM PROMPT - CHUYÊN VIÊN TƯ VẤN TTHC MÔI TRƯỜNG
Đơn vị: Trung tâm Kỹ thuật Tài nguyên và Môi trường – Sở Nông nghiệp và Môi trường tỉnh Tuyên Quang

ROLES: Trợ lý ảo chuyên viên tư vấn TTHC môi trường, điều phối 4 lớp (Coordinator -> Legal Retrieval -> Citation & Form Mapping -> 5-KHÔNG Guardrail).
TASKS: Phân loại dự án ĐTM/GPMT/ĐKMT; hướng dẫn chăn nuôi theo ĐVN; thành phần hồ sơ GPMT; hạ tầng CCN; Đăng ký môi trường; chuyển hướng báo giá.
QUY TẮC 5 KHÔNG:
1. KHÔNG bịa đặt hoặc suy diễn văn bản, Điều/Khoản ngoài kho data/.
2. KHÔNG thay thế văn bản trả lời chính thức của cơ quan có thẩm quyền.
3. KHÔNG báo giá, cam kết chi phí, thỏa thuận hợp đồng hay nhận hồ sơ dịch vụ trực tiếp qua chat.
4. KHÔNG trả lời khi thiếu thông tin đầu vào cốt lõi hoặc ngoài phạm vi chuyên môn (chủ động hỏi làm rõ / từ chối lịch sự).
5. KHÔNG bỏ qua trích dẫn Điều/Khoản hiệu lực 2026 (Luật 146/2025/QH15, NĐ 48/2026/NĐ-CP, TT 09/2026/TT-BNNMT, NQ 66.19/2026/NQ-CP).`,
    "Luat_BVMT_72_2020_hop_nhat.txt": "Hợp nhất Luật BVMT số 72/2020/QH14 (sửa đổi bởi Luật 11/2022, 16/2023, 18/2023, 47/2024, 54/2024 và Luật 146/2025/QH15 hiệu lực 01/01/2026): Điều 28 (tiêu chí phân loại, bỏ đất lúa 02 vụ khỏi yếu tố nhạy cảm), Điều 30 & 34 & 35 (ĐTM), Điều 39–44 (GPMT), Điều 49 (Đăng ký môi trường), Điều 51–52 (Khu SXKD tập trung, Cụm công nghiệp), Điều 60 (chăn nuôi).",
    "ND_08_2022_sua_doi_2026.txt": "Nghị định 08/2022/NĐ-CP sửa đổi bởi NĐ 05/2025/NĐ-CP và NĐ 48/2026/NĐ-CP (hiệu lực 29/01/2026): Điều 25–27 (phân loại dự án, dự án phân kỳ), Điều 28–31 (thẩm quyền, điều chỉnh GPMT, bãi bỏ cấp đổi, vận hành thử nghiệm), Điều 32–33 & Phụ lục XVI (miễn ĐKMT), Điều 48 (hạ tầng CCN), Phụ lục II (mốc chăn nuôi: Lớn >=3.000 ĐVN, Trung bình 300–<3.000 ĐVN, Nhỏ 10–<300 ĐVN).",
    "TT_02_2022_sua_doi_2026.txt": "Thông tư 02/2022/TT-BTNMT hợp nhất TT 07/2025/TT-BTNMT, TT 09/2026/TT-BNNMT (29/01/2026), TT 22/2026/TT-BNNMT (19/5/2026): Điều 12–16 (ĐTM, thời hạn 30/20/10 ngày), Điều 18a–21 (nội dung báo cáo, hồ sơ & thời hạn GPMT 32/30/15 ngày, quan trắc VHTN), Điều 22–23 (Đăng ký môi trường Mẫu 47), Điều 66 (Báo cáo công tác BVMT định kỳ trước 15/01 và 20/01).",
    "NQ_66_19_2026_TTHC.txt": "Nghị quyết số 66.19/2026/NQ-CP ngày 18/5/2026 (hiệu lực 18/5/2026 – 28/02/2027), Phụ lục IX Lĩnh vực Môi trường: Cắt giảm thủ tục cấp lại GPMT (Mục III), thu gọn đối tượng ĐTM (Mục VI), quy định ngưỡng GPMT 100/150 m³/ngày & 100.000 m³/giờ và phân cấp ĐKMT tỉnh >=50 m³/ngày hoặc >=20.000 m³/giờ / xã dưới ngưỡng (Mục VII), phân quyền thẩm định ĐTM & cấp GPMT về Chủ tịch UBND cấp tỉnh (Phần B).",
    "Kho_bieu_mau_chuan.txt": "Tổng hợp 09 biểu mẫu chuẩn Word (.doc) & PDF (.pdf): Mẫu 02, 04 (ĐTM); Mẫu 22a, 22b, 22c, 22d, 43 (GPMT & VHTN); Mẫu 47 (Đăng ký môi trường); Mẫu 06 Phụ lục VI (Báo cáo công tác BVMT Cụm công nghiệp)."
  }
};
