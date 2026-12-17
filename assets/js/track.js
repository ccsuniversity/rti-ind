/* Track Application + My Applications (localStorage) */
(function(){
"use strict";
const R = window.RTI, C = R.C, $ = R.$, t = R.t;
const form = $("#trackForm"); if (!form) return;
const out = $("#trackResult"), list = $("#myApps");

function card(app){
  const s = R.appStatus(app), total = C.replyDays;
  const pct = Math.max(0, Math.min(100, (s.elapsed / total) * 100));
  const over = s.left < 0;
  return '<div class="card" style="animation:fadeIn .35s"><div class="countdown">' +
    '<div class="ring' + (over ? " over" : "") + '" style="--p:' + pct.toFixed(1) + '" role="img" aria-label="' + (over ? "Reply period over" : s.left + " days left") + '"><div><span><b>' + Math.abs(s.left) + '</b><br><small>' + (over ? t("days overdue","दिन विलंब") : t("days left","दिन शेष")) + '</small></span></div></div>' +
    '<div style="flex:1;min-width:240px"><div class="refno" style="font-size:1.05rem">' + R.esc(app.ref) + '</div>' +
    '<p class="mb0"><span class="status ' + s.cls + '">' + R.esc(s.label) + '</span></p>' +
    '<table class="tbl" style="margin-top:10px"><tr><td>' + t("Applicant","आवेदक") + '</td><td><b>' + R.esc(app.p.name) + '</b></td></tr>' +
    '<tr><td>' + t("Subject","विषय") + '</td><td>' + R.esc(app.r.subject) + '</td></tr>' +
    '<tr><td>' + t("Department","विभाग") + '</td><td>' + R.esc(app.r.department + (app.r.departmentOther ? " – " + app.r.departmentOther : "")) + '</td></tr>' +
    '<tr><td>' + t("Generated on","तैयार तिथि") + '</td><td>' + R.fmtDateTime(app.submittedAt) + '</td></tr>' +
    '<tr><td>' + t("Submission","प्रस्तुति") + '</td><td>' + (R.online ? R.online.badge(app.online) : "") + '</td></tr>' +
    '<tr><td>' + t("Reply due (30 days, indicative)","उत्तर देय (30 दिन, सांकेतिक)") + '</td><td><b>' + R.fmtDate(s.due) + '</b></td></tr>' +
    (s.appeals.length ? '<tr><td>' + t("First Appeal","प्रथम अपील") + '</td><td>' + s.appeals.map(a => R.esc(a.ref) + " (" + R.fmtDate(a.createdAt) + ")").join("<br>") + '</td></tr>' : "") +
    '</table></div></div>' +
    '<p class="small muted">' + t("This status is calculated in your browser from the date the application was generated. The University communicates the actual status and reply by e-mail or post; the 30-day period legally runs from the date the PIO receives your request.","यह स्थिति आपके ब्राउज़र में आवेदन तैयार होने की तिथि से गणना की गई है। विश्वविद्यालय वास्तविक स्थिति एवं उत्तर ई-मेल या डाक से भेजता है।") + '</p>' +
    '<div class="btn-row"><button class="btn" data-dl="' + R.esc(app.ref) + '">⬇ ' + t("Download PDF","PDF डाउनलोड") + '</button>' +
    '<a class="btn ghost" href="' + R.mailto(R.pioEmail(), "RTI Application " + app.ref + " – " + app.r.subject, R.appMailBody(app)) + '">✉ ' + t("Email to RTI cell","आरटीआई सेल को ई-मेल") + '</a>' +
    '<a class="btn maroon" href="appeal.html?ref=' + encodeURIComponent(app.ref) + '">⚖ ' + t("File First Appeal","प्रथम अपील करें") + '</a></div></div>';
}
const REG = "registrar@ccsuniversity.ind.in";
const lsAll = k => { try { return JSON.parse(localStorage.getItem(k) || "[]") || []; } catch (e) { return []; } };
const same = (a, b) => String(a || "").toUpperCase().replace(/\s+/g, "") === String(b || "").toUpperCase().replace(/\s+/g, "");
function otherCard(kind, x){
  const title = kind === "appeal" ? t("First Appeal found on this device", "इस डिवाइस पर प्रथम अपील मिली") : t("Verification request found on this device", "इस डिवाइस पर सत्यापन अनुरोध मिला");
  const rows = kind === "appeal"
    ? [[t("Against RTI application","आरटीआई आवेदन"), x.appRef], [t("Appellant","अपीलकर्ता"), x.name], [t("Filed on","दाखिल तिथि"), R.fmtDateTime(x.createdAt)]]
    : [[t("Student","छात्र"), x.name], [t("Enrolment / Roll no.","नामांकन / अनुक्रमांक"), x.roll], [t("Requested on","अनुरोध तिथि"), R.fmtDateTime(x.createdAt)]];
  return '<div class="card" style="animation:fadeIn .35s"><p class="mb0"><span class="status">' + title + '</span></p><div class="refno" style="font-size:1.05rem">' + R.esc(x.ref) + '</div>' +
    '<table class="tbl" style="margin-top:10px">' + rows.map(([k, v]) => '<tr><td>' + k + '</td><td><b>' + R.esc(v || "-") + '</b></td></tr>').join("") +
    '<tr><td>' + t("Submission","प्रस्तुति") + '</td><td>' + (R.online ? R.online.badge(x.online) : "") + '</td></tr></table>' +
    '<div class="btn-row" style="margin-top:10px">' + (kind === "appeal" ? '<button class="btn" data-dlap="' + R.esc(x.ref) + '">⬇ ' + t("Download PDF","PDF डाउनलोड") + '</button>' : '<a class="btn" href="verify.html">' + t("Open Document Verification","दस्तावेज़ सत्यापन खोलें") + '</a>') + '</div></div>';
}
let lastLookup = null;
function lookup(ref){
  if (!String(ref || "").trim()) { out.innerHTML = ""; lastLookup = null; return; }
  const p = R.parseRef(ref);
  const app = R.Store.apps().find(x => same(x.ref, ref)) || (p.kind === "rti" && R.Store.findApp(p.ref));
  if (app) { lastLookup = { type: "app", ref: app.ref }; out.innerHTML = card(app); history.replaceState(null, "", "?ref=" + encodeURIComponent(app.ref)); return; }
  const ap = lsAll("ccsu_rtiind_appeals_v1").find(x => same(x.ref, ref) || same(x.ref, p.ref));
  if (ap) { lastLookup = { type: "appeal", ref: ap.ref }; out.innerHTML = otherCard("appeal", ap); return; }
  const v = lsAll("ccsu_rtiind_verif_v1").find(x => same(x.ref, ref) || same(x.ref, p.ref));
  if (v) { lastLookup = { type: "verify", ref: v.ref }; out.innerHTML = otherCard("verify", v); return; }
  if (p.ok) {
    lastLookup = { type: "sent", ref: p.ref };
    out.innerHTML = '<div class="result-card sent" role="status"><div class="rc-icon" aria-hidden="true">✓</div><div><h3>' + t("Sent ✓ – This application was submitted to the University (Registrar, CCS University, Meerut)", "प्रेषित ✓ – यह आवेदन विश्वविद्यालय (कुलसचिव, चौधरी चरण सिंह विश्वविद्यालय, मेरठ) को भेजा गया था") + '</h3>' +
      '<div class="refno" style="font-size:1rem;display:inline-block">' + R.esc(p.ref) + '</div>' +
      '<p class="small" style="margin-top:8px">' + t("This reference number is valid. It is not saved on this device, so its details cannot be shown here. For the current status, e-mail ", "यह संदर्भ संख्या मान्य है। यह इस डिवाइस पर सहेजी नहीं है, इसलिए इसका विवरण यहाँ नहीं दिखाया जा सकता। वर्तमान स्थिति हेतु ") + '<a href="mailto:' + REG + '?subject=' + encodeURIComponent("Status of " + p.ref) + '">' + REG + '</a>' + t(" quoting the reference number.", " पर संदर्भ संख्या का उल्लेख करते हुए ई-मेल करें।") + '</p></div></div>';
    return;
  }
  lastLookup = { type: "invalid", ref };
  out.innerHTML = '<div class="result-card invalid" role="alert"><div class="rc-icon" aria-hidden="true">✕</div><div><h3>' + t("Not sent / not recognised – please check the reference number", "प्रेषित नहीं / पहचाना नहीं गया – कृपया संदर्भ संख्या जाँचें") + '</h3>' +
    '<p class="small mb0">' + t("A reference number looks like ", "संदर्भ संख्या इस रूप में होती है: ") + '<code>CCSU/RTI/2026/XXXXXXXX</code>' + t(" (First Appeal: ", " (प्रथम अपील: ") + '<code>CCSU/RTI/FA/2026/XXXXXXXX</code>' + t(", verification: ", ", सत्यापन: ") + '<code>CCSU/VER/2026/XXXXXXXX</code>' + t("). It is printed on your acknowledgement PDF.", ")। यह आपकी पावती PDF पर छपी होती है।") + '</p>' +
    '<p class="small mb0" style="margin-top:6px">' + t("Need help? E-mail ", "सहायता हेतु ") + '<a href="mailto:' + REG + '">' + REG + '</a>' + t(" quoting the reference number.", " पर संदर्भ संख्या सहित ई-मेल करें।") + '</p></div></div>';
}
form.addEventListener("submit", e => { e.preventDefault(); lookup($("#refInput").value); });
$("#refInput").addEventListener("input", e => { const v = e.target.value.trim(); if (R.Store.findApp(v)) lookup(v); });

function renderList(){
  const apps = R.Store.apps(), appeals = R.Store.appeals();
  $("#appCount").textContent = apps.length;
  if (!apps.length && !appeals.length) { list.innerHTML = '<div class="empty empty-cta"><div class="empty-ico" aria-hidden="true">📄</div><h3>' + t("No applications yet.","अभी कोई आवेदन नहीं।") + '</h3><p>' + t("Your applications on this device will appear here with their reference number, PDF and status.","इस डिवाइस पर आपके आवेदन यहाँ संदर्भ संख्या, PDF एवं स्थिति सहित दिखेंगे।") + '</p><a class="btn gold" href="apply.html">' + t("Submit your first RTI →","अपना पहला आरटीआई जमा करें →") + '</a></div>'; return; }
  const rows = apps.map(a => { const s = R.appStatus(a); return '<tr><td data-th="Ref"><b>' + R.esc(a.ref) + '</b></td><td data-th="' + t("Subject","विषय") + '">' + R.esc(a.r.subject) + '</td><td data-th="' + t("Date","तिथि") + '">' + R.fmtDate(a.submittedAt) + '</td><td data-th="' + t("Status","स्थिति") + '"><span class="status ' + s.cls + '">' + (s.left >= 0 ? s.left + " " + t("days left","दिन शेष") : t("Appeal window open","अपील खुली")) + '</span><br>' + (R.online ? R.online.badge(a.online) : "") + '</td><td data-th="">' +
    '<div class="btn-row"><button class="btn sm" data-view="' + R.esc(a.ref) + '">' + t("View","देखें") + '</button><button class="btn sm ghost" data-dl="' + R.esc(a.ref) + '">PDF</button><a class="btn sm ghost" href="appeal.html?ref=' + encodeURIComponent(a.ref) + '">' + t("Appeal","अपील") + '</a><button class="btn sm maroon" data-del="' + R.esc(a.ref) + '" aria-label="Delete ' + R.esc(a.ref) + '">' + t("Delete","हटाएँ") + '</button></div></td></tr>'; }).join("");
  const arows = appeals.map(a => '<tr><td data-th="Ref"><b>' + R.esc(a.ref) + '</b></td><td data-th="' + t("Against","विरुद्ध") + '">' + R.esc(a.appRef) + '</td><td data-th="' + t("Date","तिथि") + '">' + R.fmtDate(a.createdAt) + '</td><td data-th="' + t("Submission","प्रस्तुति") + '">' + (R.online ? R.online.badge(a.online) : "") + '</td><td data-th=""><div class="btn-row"><button class="btn sm ghost" data-dlap="' + R.esc(a.ref) + '">PDF</button><button class="btn sm maroon" data-delap="' + R.esc(a.ref) + '">' + t("Delete","हटाएँ") + '</button></div></td></tr>').join("");
  list.innerHTML = (apps.length ? '<table class="tbl responsive"><thead><tr><th>' + t("Reference","संदर्भ") + '</th><th>' + t("Subject","विषय") + '</th><th>' + t("Date","तिथि") + '</th><th>' + t("Status","स्थिति") + '</th><th>' + t("Actions","कार्य") + '</th></tr></thead><tbody>' + rows + '</tbody></table>' : "") +
    (apps.length && !appeals.length ? '<h3 style="margin-top:22px">' + t("My First Appeals","मेरी प्रथम अपीलें") + '</h3><div class="empty empty-cta small-empty"><div class="empty-ico" aria-hidden="true">⚖</div><p class="mb0">' + t("No First Appeals yet.","अभी कोई प्रथम अपील नहीं।") + ' <a href="appeal.html">' + t("File a First Appeal →","प्रथम अपील करें →") + '</a></p></div>' : '') + (appeals.length ? '<h3 style="margin-top:22px">' + t("My First Appeals","मेरी प्रथम अपीलें") + '</h3><table class="tbl responsive"><thead><tr><th>' + t("Appeal ref.","अपील संदर्भ") + '</th><th>' + t("Against application","आवेदन") + '</th><th>' + t("Date","तिथि") + '</th><th>' + t("Submission","प्रस्तुति") + '</th><th>' + t("Actions","कार्य") + '</th></tr></thead><tbody>' + arows + '</tbody></table>' : "");
}
document.addEventListener("click", async e => {
  const b = e.target.closest("[data-view],[data-dl],[data-del],[data-dlap],[data-delap]"); if (!b) return;
  if (b.dataset.view) { $("#refInput").value = b.dataset.view; lookup(b.dataset.view); $("#trackResult").scrollIntoView({ behavior:"smooth" }); }
  if (b.dataset.dl) { const a = R.Store.findApp(b.dataset.dl); (await R.buildApplicationPdf(a)).save(R.pdfName(a.ref)); R.toast(t("PDF downloaded","PDF डाउनलोड हुआ")); }
  if (b.dataset.dlap) { const a = R.Store.appeals().find(x => x.ref === b.dataset.dlap); (await R.buildAppealPdf(a)).save(R.pdfName(a.ref)); }
  if (b.dataset.del) { if (!confirm(t("Delete " + b.dataset.del + " from this browser? This cannot be undone.","इस ब्राउज़र से " + b.dataset.del + " हटाएँ?"))) return; R.Store.delApp(b.dataset.del); if (R.Store.findApp($("#refInput").value) == null) out.innerHTML = ""; renderList(); R.toast(t("Deleted","हटाया गया")); }
  if (b.dataset.delap) { if (!confirm(t("Delete this appeal from this browser?","यह अपील हटाएँ?"))) return; R.Store.delAppeal(b.dataset.delap); renderList(); }
});
document.addEventListener("langchange", () => { renderList(); const v = $("#refInput").value; if (v && v.trim()) lookup(v); });
renderList();
const q = new URLSearchParams(location.search).get("ref"); if (q) { $("#refInput").value = q; lookup(q); }
})();
