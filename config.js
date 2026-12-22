window.LB_CONFIG = {
  CLIENT_ID: "98744792939-bafqi651uipd92fb7a8jer51csd2i1be.apps.googleusercontent.com",
  COMPANY_SHEET_ID: "1RykYRnDmN5Dv0JRQ4HOPJ2bYNrQqAWJTjlFr_ggIq_M",
  SHEET_ID: "1ohhkPe_DnFtB9UFbdVhHP2qCfOXssDSHvKXcPmBTOb4",
  HR_SHEET_ID: "1AH7hj5gUBbpuisR4L2RWQ_ta9IHkK2Bq9Q3vm6-A-Kc",
  OPS_SHEET_ID: "1KtNr8bvjopdlDqan2O7KIslgI8h1FOEbiMN-AyYj_so",
  LIMITED_SHEET_ID: "1qSYF1YW5nfl6ODpzEgc1jxVyk93MJl0EMlXqe37uiss",
  ADMIN_EMAILS: ["takimoto.soma@localbridge.jp"],
  REFRESH_SEC: 60
};
/* 追加の機能は別ファイル。順番に読み込む（後のものが前の load を包む） */
addEventListener("DOMContentLoaded", () => {
  ["hr.js", "office.js"].forEach(src => { const s = document.createElement("script"); s.src = src; s.async = false; document.body.appendChild(s); });
});
