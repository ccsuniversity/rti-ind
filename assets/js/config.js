/*
 * ============================================================================
 *  CCSU ONLINE RTI PORTAL  —  CONFIGURATION
 *  Edit ONLY this file to set officer details, the RTI e-mail and fee payment.
 *  Leave a value as "" (empty) if it is not yet notified; the portal will then
 *  show the generic designation text instead. Never put personal data of
 *  applicants here.
 * ============================================================================
 */
window.CCSU_RTI_CONFIG = {
  universityName: "Chaudhary Charan Singh University, Meerut",
  universityNameHi: "चौधरी चरण सिंह विश्वविद्यालय, मेरठ",
  address: "Chaudhary Charan Singh University, Ramgarhi, Meerut, Uttar Pradesh 250004",

  // E-mail to which applicants send their generated application / appeal (mailto).
  rtiEmail: "registrar@ccsuniversity.ind.in",

  // ---- Public Information Officer (fill from the University's notified list) ----
  pio: {
    title: "Public Information Officer (PIO), CCS University",
    name: "",          // e.g. officer's name as notified  (TO BE FILLED)
    designation: "",   // e.g. Deputy Registrar           (TO BE FILLED)
    email: "",         // leave "" to use rtiEmail (only one of the two university e-mails: registrar@ or vigilance@)
    phone: "",
    address: "Office of the Registrar, Chaudhary Charan Singh University, Ramgarhi, Meerut, Uttar Pradesh 250004"
  },

  // ---- First Appellate Authority ----
  faa: {
    title: "First Appellate Authority, CCS University",
    name: "",          // (TO BE FILLED)
    designation: "",   // (TO BE FILLED)
    email: "",         // leave "" to use rtiEmail (only one of the two university e-mails: registrar@ or vigilance@)
    phone: "",
    address: "Chaudhary Charan Singh University, Ramgarhi, Meerut, Uttar Pradesh 250004"
  },

  // ---- Fee: Rs 390/-, as published on the University verification page (verification.ccsuniversity.ind.in) ----
  fee: {
    amount: 390,
    label: "Rs 390/-",
  },

  // ---- Staff page contact ----
  staffContact: {
    office: "RTI Cell, Office of the Registrar, CCS University, Meerut",
    email: "registrar@ccsuniversity.ind.in",
    phone: ""
  },

  // ---- One-click online submission (Google Apps Script web app of the University; no FormSubmit) ----
  // onlineSubmit: true  -> the Submit buttons send the form + bundled PDF (JSON, base64) to the Apps Script web app,
  //                        which e-mails it to the University and logs it.
  // onlineSubmit: false -> old behaviour: PDF + pre-filled e-mail draft (mailto) only.
  onlineSubmit: true,
  formSubmit: {
    endpoint: "https://script.google.com/macros/s/AKfycbzpE9j7HguZmECz8E3kV8HbZGJGz2suZqceBqkKoRJkBbcwZMdCJnYBNSKjbKP9rDPh/exec",   // Apps Script web app /exec URL (JSON POST, Content-Type text/plain)
    to: "registrar@ccsuniversity.ac",            // RTI applications, First Appeals and verification requests are sent here
    cc: [],                                         // CC on every online submission
    captcha: false,                              // unused (kept for compatibility)
    maxTotalMB: 10,                              // size guide for all attachments together
    timeoutMs: 180000,
    slowNoticeMs: 15000
  },

  referencePrefix: "CCSU/RTI",
  appealPrefix: "CCSU/RTI/FA",
  replyDays: 30,        // Sec 7(1) RTI Act
  firstAppealDays: 30,  // Sec 19(1)
  secondAppealDays: 90  // Sec 19(3)
};
