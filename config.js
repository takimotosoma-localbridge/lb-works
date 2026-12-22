window.LB_CONFIG = {
  CLIENT_ID: "98744792939-bafqi651uipd92fb7a8jer51csd2i1be.apps.googleusercontent.com",
  COMPANY_SHEET_ID: "1RykYRnDmN5Dv0JRQ4HOPJ2bYNrQqAWJTjlFr_ggIq_M",
  SHEET_ID: "1ohhkPe_DnFtB9UFbdVhHP2qCfOXssDSHvKXcPmBTOb4",
  HR_SHEET_ID: "1AH7hj5gUBbpuisR4L2RWQ_ta9IHkK2Bq9Q3vm6-A-Kc",
  ADMIN_EMAILS: ["takimoto.soma@localbridge.jp"],
  REFRESH_SEC: 60
};
// 人事の画面（本体の読み込みが終わってから読み込む）
addEventListener("DOMContentLoaded", () => {
  const s = document.createElement("script");
  s.src = "hr.js";
  document.body.appendChild(s);
});
