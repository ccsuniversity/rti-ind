/* CCSU Online RTI – journey extras:
   before-you-start card, live completion progress bar, compulsory "email your documents" step,
   upload previews + in-browser photo compression, copy reference, QR code, print, calendar (.ics), WhatsApp share.
   Everything runs in the browser; no new external services. */
(function(){
"use strict";
const R = window.RTI; if (!R) return;
const $ = R.$, $$ = R.$$, t = R.t;
const REG = "registrar@ccsuniversity.ind.in", CC = ["vigilance@ccsuniversity.ind.in", "ccsu.vigilance@ccsuniversity.ind.in"];
const SITE = "https://ccsuniversity.github.io/rti-ind/";
const EK = "ccsu_rti_emailstep_v1";
const bi = (en, hi) => '<span class="en">' + en + '</span><span class="hi" lang="hi">' + hi + '</span>';
const esc = R.esc;
const page = (location.pathname.split("/").pop() || "index.html").toLowerCase();

/* ---------------- email-step state (persisted per reference) ---------------- */
const loadES = () => { try { return JSON.parse(localStorage.getItem(EK) || "{}") || {}; } catch (e) { return {}; } };
const getES = ref => loadES()[ref] || { clicked: false, confirmed: false };
function setES(ref, patch){ const all = loadES(); all[ref] = Object.assign({ clicked: false, confirmed: false }, all[ref] || {}, patch); try { localStorage.setItem(EK, JSON.stringify(all)); } catch (e) {} }
const isDone = ref => !!getES(ref).confirmed;

const STORES = { rti: "ccsu_rti_apps_v1", appeal: "ccsu_rti_appeals_v1", verify: "ccsu_rti_verif_v1" };
const lsAll = k => { try { return JSON.parse(localStorage.getItem(k) || "[]") || []; } catch (e) { return []; } };
function findRec(kind, ref){ return lsAll(STORES[kind]).find(x => x && x.ref === ref) || null; }

/* ---------------- QR ---------------- */
function qrCanvas(text, px){
  if (typeof qrcode !== "function") return null;
  const q = qrcode(0, "M"); q.addData(text); q.make();
  const n = q.getModuleCount(), quiet = 2, scale = Math.max(2, Math.floor(px / (n + quiet * 2)));
  const c = document.createElement("canvas"); c.width = c.height = (n + quiet * 2) * scale;
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "#14297A";
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect((k + quiet) * scale, (r + quiet) * scale, scale, scale);
  return c;
}
const trackUrl = ref => SITE + "track.html?ref=" + encodeURIComponent(ref);
if (typeof R.newDoc === "function") {
  const origNewDoc = R.newDoc;
  R.newDoc = async function(title, ref){
    const P = await origNewDoc(title, ref);
    const fin = P.finish;
    P.finish = function(){
      try {
        const c = qrCanvas(trackUrl(ref), 240);
        if (c) { const d = P.doc; d.setPage(1); const s = 19, x = P.W - P.M - s, y = 34.5;
          d.addImage(c.toDataURL("image/png"), "PNG", x, y, s, s);
          d.setFont("helvetica", "normal"); d.setFontSize(5.5); d.setTextColor(91, 100, 117); d.text("Scan to track", x + s / 2, y + s + 2.2, { align: "center" }); }
      } catch (e) { console.warn("qr", e); }
      return fin.call(P);
    };
    return P;
  };
}

/* ---------------- helpers ---------------- */
function copyText(s){
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(s);
  return new Promise((res, rej) => { const ta = document.createElement("textarea"); ta.value = s; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy") ? res() : rej(); } catch (e) { rej(e); } ta.remove(); });
}
function download(blob, name){ const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
const fileSafe = ref => ref.replace(/[^A-Za-z0-9]+/g, "-");
function addDaysISO(iso, n){ const d = new Date(iso); d.setDate(d.getDate() + n); return d; }
const icsDate = d => { const x = new Date(d); return x.getFullYear() + String(x.getMonth() + 1).padStart(2, "0") + String(x.getDate()).padStart(2, "0"); };
function buildICS(app){
  const start = app.submittedAt || new Date().toISOString();
  const reply = addDaysISO(start, R.C.replyDays || 30), appealEnd = addDaysISO(start, (R.C.replyDays || 30) + (R.C.firstAppealDays || 30));
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const ev = (uid, day, sum, desc) => ["BEGIN:VEVENT", "UID:" + uid + "@ccsuniversity.github.io", "DTSTAMP:" + stamp, "DTSTART;VALUE=DATE:" + icsDate(day), "DTEND;VALUE=DATE:" + icsDate(addDaysISO(day, 1)), "SUMMARY:" + sum, "DESCRIPTION:" + desc, "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + sum, "TRIGGER:-P1D", "END:VALARM", "END:VEVENT"];
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//CCSU Online RTI Portal//EN", "CALSCALE:GREGORIAN"]
    .concat(ev(fileSafe(app.ref) + "-reply", reply, "RTI reply due (30 days) - " + app.ref, "Indicative last date for the PIO's reply to RTI application " + app.ref + " (30 days from submission\, Sec 7(1) RTI Act 2005)."))
    .concat(ev(fileSafe(app.ref) + "-appeal", appealEnd, "First Appeal window ends - " + app.ref, "Indicative last date to file a First Appeal for RTI application " + app.ref + " (30 days after the reply period\, Sec 19(1) RTI Act 2005)."))
    .concat(["END:VCALENDAR"]);
  return lines.join("\r\n") + "\r\n";
}

/* ---------------- before-you-start card ---------------- */
const BEFORE = {
  apply: { time: ["about 10 minutes", "लगभग 10 मिनट"], items: [
    ["Your name, e-mail, mobile number and postal address.", "आपका नाम, ई-मेल, मोबाइल नंबर एवं डाक पता।"],
    ["The details of the information you want (department, subject and description). A supporting PDF (max 2 MB) is optional.", "आपको चाहिए सूचना का विवरण (विभाग, विषय एवं विवरण)। सहायक PDF (अधिकतम 2 MB) वैकल्पिक है।"],
    ["Fee Rs 390/- paid to the university account, and the payment UTR / transaction ID.", "विश्वविद्यालय खाते में जमा Rs 390/- शुल्क एवं भुगतान UTR / लेन-देन आईडी।"],
    ["After submitting, e-mail your PDF and payment receipt to the Registrar – this last step is required.", "जमा करने के बाद अपनी PDF एवं भुगतान रसीद कुलसचिव को ई-मेल करें – यह अंतिम चरण आवश्यक है।"] ] },
  appeal: { time: ["about 5–10 minutes", "लगभग 5–10 मिनट"], items: [
    ["Your RTI application reference number and the date you applied (pick a saved application to prefill).", "आपके आरटीआई आवेदन की संदर्भ संख्या एवं आवेदन तिथि (भरने हेतु सहेजा आवेदन चुनें)।"],
    ["The date of the PIO's reply, or whether no reply came within 30 days.", "लोक सूचना अधिकारी के उत्तर की तिथि, या 30 दिन में उत्तर न मिलने की जानकारी।"],
    ["The grounds of appeal and the relief you seek.", "अपील के आधार एवं माँगी गई राहत।"],
    ["After submitting, e-mail the appeal PDF to the Registrar – this last step is required.", "जमा करने के बाद अपील PDF कुलसचिव को ई-मेल करें – यह अंतिम चरण आवश्यक है।"] ] },
  verify: { time: ["about 5 minutes", "लगभग 5 मिनट"], items: [
    ["Marksheet – compulsory upload (PDF, JPG or PNG, max 2 MB).", "अंकतालिका – अनिवार्य अपलोड (PDF, JPG या PNG, अधिकतम 2 MB)।"],
    ["Payment receipt for Rs 390/- – compulsory upload.", "Rs 390/- की भुगतान रसीद – अनिवार्य अपलोड।"],
    ["Degree and other letters – optional uploads.", "उपाधि एवं अन्य पत्र – वैकल्पिक अपलोड।"],
    ["Student name, enrolment / roll number, course, year and payment UTR / transaction ID.", "छात्र का नाम, नामांकन / अनुक्रमांक, पाठ्यक्रम, वर्ष एवं भुगतान UTR / लेन-देन आईडी।"],
    ["After submitting, e-mail your documents and receipt to the Registrar – this last step is required.", "जमा करने के बाद अपने दस्तावेज़ एवं रसीद कुलसचिव को ई-मेल करें – यह अंतिम चरण आवश्यक है।"] ] }
};
function beforeCard(kind, form){
  const B = BEFORE[kind]; if (!B || !form) return;
  const ackVisible = ["#ackPanel", "#appealAck", "#verAck"].some(s => { const a = $(s); return a && !a.hidden; });
  const card = document.createElement("section"); card.className = "card before-card no-print"; card.id = "beforeStart";
  card.setAttribute("aria-labelledby", "beforeStartH");
  card.innerHTML = '<div class="before-head"><h2 id="beforeStartH" class="mb0">📋 ' + bi("Before you start", "शुरू करने से पहले") + '</h2><span class="before-time">⏱ ' + bi(B.time[0], B.time[1]) + '</span></div>' +
    '<p class="small muted">' + bi("Keep these ready:", "ये तैयार रखें:") + '</p><ul class="before-list">' + B.items.map(i => '<li>' + bi(i[0], i[1]) + '</li>').join("") + '</ul>' +
    '<div class="btn-row"><button type="button" class="btn gold" id="readyStart">' + bi("I am ready – start", "मैं तैयार हूँ – शुरू करें") + ' →</button></div>';
  const host = kind === "apply" ? $("#wizard") : form;
  host.parentNode.insertBefore(card, host);
  if (ackVisible) card.hidden = true;
  $("#readyStart").addEventListener("click", () => {
    card.classList.add("started");
    const first = $$("input,select,textarea", form).find(e => e.type !== "hidden" && !e.disabled && e.offsetParent !== null);
    form.scrollIntoView({ behavior: "smooth", block: "start" });
    if (first) setTimeout(() => first.focus({ preventScroll: true }), 350);
  });
}

/* ---------------- progress bar ---------------- */
const KINDS = {
  "apply.html": { kind: "rti", form: "#rtiForm", ack: "#ackPanel", ref: "#ackRef", noun: ["Application", "आवेदन"] },
  "appeal.html": { kind: "appeal", form: "#appealForm", ack: "#appealAck", ref: "#apRef", noun: ["Appeal", "अपील"] },
  "verify.html": { kind: "verify", form: "#verForm", ack: "#verAck", ref: "#verRef", noun: ["Request", "अनुरोध"] }
};
const P = KINDS[page];
let prog = null;
function makeProgress(){
  const nav = $("nav.mainnav"); if (!nav) return;
  prog = document.createElement("div"); prog.className = "progress-strip no-print"; prog.id = "progressStrip";
  prog.innerHTML = '<div class="container"><div class="ps-text"><b id="psLabel"></b><span id="psNext" class="ps-next"></span></div><div class="ps-track" role="progressbar" id="psBar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-labelledby="psLabel"><div class="ps-fill" id="psFill"></div><span class="ps-pct" id="psPct">0%</span></div>' +
    '<button type="button" class="btn sm ps-go" id="psGo">' + bi("Go to it", "वहाँ जाएँ") + ' →</button></div>';
  nav.insertAdjacentElement("afterend", prog);
  const setTop = () => document.documentElement.style.setProperty("--navh", nav.offsetHeight + "px");
  setTop(); window.addEventListener("resize", setTop);
  $("#psGo").addEventListener("click", () => { const tg = prog._target; if (!tg) return; const el = typeof tg === "string" ? $(tg) : tg; if (!el) return; el.scrollIntoView({ behavior: "smooth", block: "center" }); setTimeout(() => { try { (el.matches("input,select,textarea,button") ? el : el.querySelector("input,select,textarea,button") || el).focus({ preventScroll: true }); } catch (e) {} }, 400); });
}
function setProgress(pct, nextEn, nextHi, target, complete){
  if (!prog) return;
  pct = Math.max(0, Math.min(100, Math.round(pct)));
  const noun = P.noun;
  $("#psLabel").innerHTML = bi(noun[0] + " " + pct + "% complete", noun[1] + " " + pct + "% पूर्ण");
  $("#psNext").innerHTML = nextEn ? " – " + bi(nextEn, nextHi) : "";
  $("#psFill").style.width = pct + "%";
  $("#psPct").textContent = pct + "%";
  $("#psBar").setAttribute("aria-valuenow", String(pct));
  $("#psBar").setAttribute("aria-valuetext", noun[0] + " " + pct + "% complete" + (nextEn ? ", " + nextEn : ""));
  prog.classList.toggle("complete", !!complete);
  prog._target = target || null;
  $("#psGo").hidden = !target || !!complete;
}
const vOf = (form, n) => { const els = $$('[name="' + n + '"]', form); if (!els.length) return ""; const e = els[0]; if (e.type === "radio") { const c = els.find(x => x.checked); return c ? c.value : ""; } if (e.type === "checkbox") return e.checked; return (e.value || "").trim(); };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const todayISO = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
function itemsFor(kind, form){
  const v = n => vOf(form, n), items = [];
  const add = (ok, en, hi, sel) => items.push({ ok: !!ok, en, hi, sel });
  if (kind === "rti") {
    const step = [1, 2, 3].find(n => { const p = $("#step" + n); return p && !p.hidden; }) || 1;
    add(v("applyingFor"), "choose who you are applying for", "चुनें कि आप किसके लिए आवेदन कर रहे हैं", '[name="applyingFor"]');
    add(v("nationality") === "Indian", "select nationality", "राष्ट्रीयता चुनें", '[name="nationality"]');
    add(v("name").length >= 3, "enter your name", "अपना नाम लिखें", '[name="name"]');
    add(EMAIL.test(v("email")), "enter your e-mail", "अपना ई-मेल लिखें", '[name="email"]');
    add(/^[6-9]\d{9}$/.test(v("mobile")), "enter your mobile number", "अपना मोबाइल नंबर लिखें", '[name="mobile"]');
    const up = v("comm.state") === "Uttar Pradesh";
    add(v("comm.house") && v("comm.locality") && v("comm.po") && v("comm.state") && (up ? v("comm.districtUP") : v("comm.district")) && /^[1-9]\d{5}$/.test(v("comm.pin")), "complete your address", "अपना पता पूरा करें", '[name="comm.house"]');
    if (!v("sameAddr")) { const pup = v("perm.state") === "Uttar Pradesh"; add(v("perm.house") && v("perm.locality") && v("perm.po") && v("perm.state") && (pup ? v("perm.districtUP") : v("perm.district")) && /^[1-9]\d{5}$/.test(v("perm.pin")), "complete your permanent address", "अपना स्थायी पता पूरा करें", '[name="perm.house"]'); }
    add(v("department") && (v("department") !== "Other" || v("departmentOther").length >= 3), "select the department", "विभाग चुनें", '[name="department"]');
    add(v("subject").length >= 5, "give a short subject", "संक्षिप्त विषय लिखें", '[name="subject"]');
    add(v("info").length >= 20, "describe the information you need", "आवश्यक सूचना का विवरण दें", '[name="info"]');
    add(v("mode"), "choose how to receive the information", "सूचना प्राप्त करने का माध्यम चुनें", '[name="mode"]');
    add(/^[A-Za-z0-9\/-]{6,30}$/.test(v("pay.ref")), "enter the payment UTR / transaction ID", "भुगतान UTR / लेन-देन आईडी लिखें", '[name="pay.ref"]');
    add(step === 3, "review your application", "अपने आवेदन की समीक्षा करें", null);
    add(v("declare"), "accept the declaration", "घोषणा स्वीकार करें", '[name="declare"]');
  } else if (kind === "appeal") {
    add(v("appRef").length >= 6, "enter the RTI application reference", "आरटीआई आवेदन संदर्भ संख्या लिखें", '[name="appRef"]');
    add(v("appDate") && v("appDate") <= todayISO(), "enter the date of your RTI application", "आवेदन की तिथि लिखें", '[name="appDate"]');
    add(v("noReply") || v("replyDate"), "enter the PIO reply date or tick 'No reply'", "उत्तर तिथि लिखें या 'उत्तर नहीं' चुनें", '[name="replyDate"]');
    add(v("name").length >= 3, "enter your name", "अपना नाम लिखें", '[name="name"]');
    add(EMAIL.test(v("email")), "enter your e-mail", "अपना ई-मेल लिखें", '[name="email"]');
    add(v("address").length >= 10, "enter your postal address", "अपना डाक पता लिखें", '[name="address"]');
    add(v("grounds").length >= 30, "explain the grounds of appeal", "अपील के आधार लिखें", '[name="grounds"]');
    const dl = $("#delayField"); if (dl && !dl.classList.contains("closed")) add(v("delayReason").length >= 10, "explain the reason for delay", "विलंब का कारण बताएँ", '[name="delayReason"]');
    add(v("declare"), "accept the declaration", "घोषणा स्वीकार करें", '[name="declare"]');
  } else if (kind === "verify") {
    const yr = +v("year");
    add(v("name").length >= 3, "enter the student's name", "छात्र का नाम लिखें", '[name="name"]');
    add(/^[A-Za-z0-9\/-]{3,25}$/.test(v("roll")), "enter the enrolment / roll number", "नामांकन / अनुक्रमांक लिखें", '[name="roll"]');
    add(v("course").length >= 2, "enter the course", "पाठ्यक्रम लिखें", '[name="course"]');
    add(/^\d{4}$/.test(v("year")) && yr >= 1966 && yr <= new Date().getFullYear(), "enter the year", "वर्ष लिखें", '[name="year"]');
    add(v("docType"), "select the document type", "दस्तावेज़ का प्रकार चुनें", '[name="docType"]');
    add(v("purpose"), "select the purpose", "उद्देश्य चुनें", '[name="purpose"]');
    add(EMAIL.test(v("email")), "enter the reply e-mail", "उत्तर हेतु ई-मेल लिखें", '[name="email"]');
    add(/^[A-Za-z0-9\/-]{6,30}$/.test(v("payRef")), "enter the payment UTR / transaction ID", "भुगतान UTR / लेन-देन आईडी लिखें", '[name="payRef"]');
    const has = k => { const l = $("#l-f-" + k); return !!(l && l.querySelector(".file-chip")); };
    add(has("marksheetFile"), "upload the marksheet", "अंकतालिका अपलोड करें", '[name="marksheetFile"]');
    add(has("receiptFile"), "upload the payment receipt", "भुगतान रसीद अपलोड करें", '[name="receiptFile"]');
    add(v("declare"), "accept the declaration", "पुष्टि करें", '[name="declare"]');
  }
  return items;
}
function updateProgress(){
  if (!P || !prog) return;
  const form = $(P.form), ack = $(P.ack);
  if (ack && !ack.hidden) {
    const ref = ($(P.ref) || {}).textContent.trim();
    if (isDone(ref)) setProgress(100, "all steps complete", "सभी चरण पूर्ण", null, true);
    else setProgress(90, "next: email your documents to the Registrar", "अगला: अपने दस्तावेज़ कुलसचिव को ई-मेल करें", "#emailStep", false);
    const bc = $("#beforeStart"); if (bc) bc.hidden = true;
    return;
  }
  const bc = $("#beforeStart"); if (bc) bc.hidden = false;
  if (!form) return;
  const items = itemsFor(P.kind, form);
  const done = items.filter(i => i.ok).length, total = items.length + 2;
  const pct = done / total * 90;
  const nx = items.find(i => !i.ok);
  if (nx) setProgress(pct, "next: " + nx.en, "अगला: " + nx.hi, nx.sel, false);
  else setProgress(pct, "next: submit online", "अगला: ऑनलाइन जमा करें", P.kind === "rti" ? "#submitBtn" : P.kind === "appeal" ? "#appealSubmit" : "#verSubmit", false);
}

/* ---------------- acknowledgement extras + compulsory email step ---------------- */
const TYPE = {
  rti: ["RTI Application", "आरटीआई आवेदन"],
  appeal: ["First Appeal", "प्रथम अपील"],
  verify: ["Document Verification Request", "दस्तावेज़ सत्यापन अनुरोध"]
};
function emailContent(kind, ref){
  const rec = findRec(kind, ref) || {};
  const name = kind === "rti" ? ((rec.p || {}).name || "") : (rec.name || "");
  const subject = TYPE[kind][0] + " " + ref + " – documents";
  const lines = ["To,", "The Registrar,", "Chaudhary Charan Singh University, Meerut", "", "Subject: " + TYPE[kind][0] + " – " + ref, "",
    "Applicant name: " + (name || "-"), "Reference number: " + ref];
  if (kind === "appeal" && rec.appRef) lines.push("RTI application reference: " + rec.appRef);
  if (kind === "verify") { lines.push("Enrolment / Roll no.: " + (rec.roll || "-")); lines.push("Payment UTR / Transaction ID: " + (rec.payRef || "-")); }
  if (kind === "rti" && rec.pay && rec.pay.ref) lines.push("Payment UTR / Transaction ID: " + rec.pay.ref);
  lines.push("", "Please attach these files before sending:");
  const check = [];
  if (kind === "verify") {
    const files = rec.files || [];
    const of = k => files.filter(f => f.field === k).map(f => f.name);
    check.push(["Marksheet (compulsory)", "अंकतालिका (अनिवार्य)", of("marksheetFile")]);
    check.push(["Payment receipt for Rs 390/- (compulsory)", "Rs 390/- की भुगतान रसीद (अनिवार्य)", of("receiptFile")]);
    if (of("degreeFile").length) check.push(["Degree (if any)", "उपाधि (यदि हो)", of("degreeFile")]);
    if (of("otherFiles").length) check.push(["Other letters / documents (if any)", "अन्य पत्र / दस्तावेज़ (यदि हों)", of("otherFiles")]);
    check.push(["Request summary PDF " + R.pdfName(ref) + " (recommended)", "अनुरोध सारांश PDF " + R.pdfName(ref) + " (अनुशंसित)", []]);
  } else if (kind === "rti") {
    check.push(["Your RTI application PDF " + R.pdfName(ref), "आपका आरटीआई आवेदन PDF " + R.pdfName(ref), []]);
    check.push(["Payment receipt for Rs 390/-", "Rs 390/- की भुगतान रसीद", []]);
    if (rec.r && rec.r.docFile) check.push(["Supporting document: " + rec.r.docFile, "सहायक दस्तावेज़: " + rec.r.docFile, []]);
  } else {
    check.push(["Your First Appeal PDF " + R.pdfName(ref), "आपकी प्रथम अपील PDF " + R.pdfName(ref), []]);
    check.push(["Copy of your RTI application and the PIO's reply, if any", "आपके आरटीआई आवेदन एवं लोक सूचना अधिकारी के उत्तर (यदि हो) की प्रति", []]);
  }
  check.forEach(c => lines.push("[ ] " + c[0] + (c[2].length ? ": " + c[2].join(", ") : "")));
  lines.push("", "Regards,", name || "");
  return { subject, body: lines.join("\n"), check, name };
}
function mailtoDocs(c){
  return "mailto:" + REG + "?cc=" + CC.join(",") + "&subject=" + encodeURIComponent(c.subject) + "&body=" + encodeURIComponent(c.body);
}
function gmailLink(c){
  return "https://mail.google.com/mail/?view=cm&fs=1&to=" + encodeURIComponent(REG) + "&cc=" + encodeURIComponent(CC.join(",")) + "&su=" + encodeURIComponent(c.subject) + "&body=" + encodeURIComponent(c.body);
}
function detailsText(c){
  return "To: " + REG + "\nCC: " + CC.join(", ") + "\nSubject: " + c.subject + "\n\n" + c.body;
}
function ackExtras(kind, ack, refEl){
  if (!ack || ack.hidden) return;
  const ref = refEl.textContent.trim(); if (!ref) return;
  let ex = $("#ackExtras", ack);
  if (!ex || ex.dataset.ref !== ref) {
    if (ex) ex.remove();
    ex = document.createElement("div"); ex.className = "ack-extras"; ex.id = "ackExtras"; ex.dataset.ref = ref;
    const rec = kind === "rti" ? findRec("rti", ref) : null;
    ex.innerHTML = '<div class="qr-wrap"><canvas id="ackQR" class="qr" role="img" aria-label="QR code for reference ' + esc(ref) + '"></canvas><span class="small muted">' + bi("Scan to track this reference", "इस संदर्भ को ट्रैक करने हेतु स्कैन करें") + '</span></div>' +
      '<div class="btn-row ack-tools no-print" style="justify-content:center">' +
      '<button type="button" class="btn sm ghost" id="copyRefBtn">⧉ ' + bi("Copy reference", "संदर्भ कॉपी करें") + '</button>' +
      '<button type="button" class="btn sm ghost" id="printAckBtn">🖨 ' + bi("Print acknowledgement", "पावती प्रिंट करें") + '</button>' +
      (kind === "rti" && rec ? '<button type="button" class="btn sm ghost" id="icsBtn">📅 ' + bi("Add reply deadline to calendar", "उत्तर की अंतिम तिथि कैलेंडर में जोड़ें") + '</button>' : '') +
      '<a class="btn sm ghost" id="waBtn" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent("CCSU Online RTI reference: " + ref + "\n" + trackUrl(ref)) + '">🟢 ' + bi("Share reference on WhatsApp", "संदर्भ WhatsApp पर साझा करें") + '</a>' +
      '</div>';
    refEl.insertAdjacentElement("afterend", ex);
    const c = qrCanvas(trackUrl(ref), 150); if (c) { const cv = $("#ackQR", ex); cv.width = c.width; cv.height = c.height; cv.getContext("2d").drawImage(c, 0, 0); }
    $("#copyRefBtn", ex).addEventListener("click", () => copyText(ref).then(() => R.toast(t("Reference copied: ", "संदर्भ कॉपी किया: ") + ref), () => R.toast(ref)));
    $("#printAckBtn", ex).addEventListener("click", () => { document.body.classList.add("print-ack"); window.print(); setTimeout(() => document.body.classList.remove("print-ack"), 500); });
    const ib = $("#icsBtn", ex); if (ib && rec) ib.addEventListener("click", () => download(new Blob([buildICS(rec)], { type: "text/calendar" }), fileSafe(ref) + "-deadlines.ics"));
  }
  emailStep(kind, ack, ref);
}
function emailStep(kind, ack, ref){
  let box = $("#emailStep", ack);
  const c = emailContent(kind, ref);
  if (!box || box.dataset.ref !== ref) {
    if (box) box.remove();
    box = document.createElement("section"); box.id = "emailStep"; box.className = "email-step"; box.dataset.ref = ref; box.tabIndex = -1;
    box.setAttribute("aria-labelledby", "emailStepH");
    box.innerHTML = '<div class="es-head"><h3 id="emailStepH" class="mb0"></h3><span class="es-badge" id="esBadge"></span></div>' +
      '<p class="es-status" id="esStatus" role="status" aria-live="polite"></p>' +
      '<p>' + bi("Your documents must reach the Registrar by e-mail. Please send them from your own e-mail account:", "आपके दस्तावेज़ ई-मेल द्वारा कुलसचिव तक पहुँचने चाहिए। कृपया उन्हें अपने ई-मेल खाते से भेजें:") + '</p>' +
      '<dl class="es-details"><dt>' + bi("To", "प्रति") + '</dt><dd>' + REG + '</dd><dt>CC</dt><dd>' + CC.join(", ") + '</dd><dt>' + bi("Subject", "विषय") + '</dt><dd>' + esc(c.subject) + '</dd></dl>' +
      '<p class="mb0"><b>' + bi("Attach these files:", "ये फ़ाइलें संलग्न करें:") + '</b></p><ul class="es-check">' + c.check.map(x => '<li>☐ ' + bi(esc(x[0]) + (x[2].length ? ": " + esc(x[2].join(", ")) : ""), esc(x[1]) + (x[2].length ? ": " + esc(x[2].join(", ")) : "")) + '</li>').join("") + '</ul>' +
      '<p class="notice info small es-note">📎 ' + bi("Your mail app cannot attach files automatically. After the e-mail opens, attach the files listed above before you press Send.", "आपका मेल ऐप फ़ाइलें अपने आप संलग्न नहीं कर सकता। ई-मेल खुलने के बाद, भेजने से पहले ऊपर दी गई फ़ाइलें संलग्न करें।") + '</p>' +
      '<div class="btn-row no-print">' +
      '<a class="btn gold es-mail" id="esMailBtn" href="' + esc(mailtoDocs(c)) + '">✉ ' + bi("Email your documents to the Registrar", "अपने दस्तावेज़ कुलसचिव को ई-मेल करें") + '</a>' +
      '<a class="btn ghost" id="esGmailBtn" target="_blank" rel="noopener" href="' + esc(gmailLink(c)) + '">' + bi("Open in Gmail", "Gmail में खोलें") + '</a>' +
      '<button type="button" class="btn ghost" id="esCopyBtn">⧉ ' + bi("Copy email details", "ई-मेल विवरण कॉपी करें") + '</button></div>' +
      '<p class="small muted es-copied" id="esCopied" aria-live="polite"></p>' +
      '<label class="check es-confirm"><input type="checkbox" id="esConfirm"> <span>' + bi("I have emailed my documents and receipt to registrar@ccsuniversity.ind.in", "मैंने अपने दस्तावेज़ एवं रसीद registrar@ccsuniversity.ind.in को ई-मेल कर दिए हैं") + '</span></label>' +
      '<p class="small es-hint" id="esHint"></p>';
    const anchor = $(".btn-row", ack);
    if (anchor) anchor.insertAdjacentElement("beforebegin", box); else ack.appendChild(box);
    const mark = () => { setES(ref, { clicked: true }); renderES(kind, box, ref, ack); updateProgress(); decorateLists(); };
    $("#esMailBtn", box).addEventListener("click", mark);
    $("#esGmailBtn", box).addEventListener("click", mark);
    $("#esCopyBtn", box).addEventListener("click", () => copyText(detailsText(c)).then(() => { $("#esCopied", box).textContent = t("Email details copied. Paste them into your webmail, attach the files and send.", "ई-मेल विवरण कॉपी हो गया। इसे अपने वेबमेल में पेस्ट करें, फ़ाइलें संलग्न करें और भेजें।"); }, () => { $("#esCopied", box).textContent = detailsText(c); }));
    $("#esConfirm", box).addEventListener("change", e => { setES(ref, { confirmed: e.target.checked && getES(ref).clicked }); renderES(kind, box, ref, ack); updateProgress(); decorateLists(); });
  }
  renderES(kind, box, ref, ack);
}
function renderES(kind, box, ref, ack){
  const st = getES(ref);
  const cb = $("#esConfirm", box);
  cb.disabled = !st.clicked;
  cb.checked = !!st.confirmed;
  box.classList.toggle("done", !!st.confirmed);
  $("#esBadge", box).innerHTML = st.confirmed ? "✓ " + bi("Submitted", "जमा") : "⚠ " + bi("Required step", "आवश्यक चरण");
  $("#emailStepH", box).innerHTML = st.confirmed ? bi("Documents emailed to the Registrar", "दस्तावेज़ कुलसचिव को ई-मेल किए गए") : bi("Final step: email your documents to the Registrar", "अंतिम चरण: अपने दस्तावेज़ कुलसचिव को ई-मेल करें");
  $("#esStatus", box).innerHTML = st.confirmed ? '<b class="ok-text">✓ ' + bi("Submitted – thank you. Keep your PDF copy and reference number.", "जमा – धन्यवाद। अपनी PDF प्रति एवं संदर्भ संख्या अपने पास रखें।") + '</b>'
    : '<b class="es-action">' + bi("Action required: email your documents", "कार्रवाई आवश्यक: अपने दस्तावेज़ ई-मेल करें") + '</b>';
  $("#esHint", box).innerHTML = st.confirmed ? "" : !st.clicked ? bi("First click “Email your documents to the Registrar” (or “Open in Gmail”), then tick the box after you have sent the e-mail.", "पहले “अपने दस्तावेज़ कुलसचिव को ई-मेल करें” (या “Gmail में खोलें”) पर क्लिक करें, फिर ई-मेल भेजने के बाद बॉक्स पर टिक करें।")
    : bi("After you have sent the e-mail with the files attached, tick the box to finish.", "फ़ाइलें संलग्न कर ई-मेल भेजने के बाद, पूरा करने हेतु बॉक्स पर टिक करें।");
  ack.classList.toggle("es-pending", !st.confirmed);
  ack.classList.toggle("es-complete", !!st.confirmed);
  const h2 = $("h2", ack);
  if (h2) { let sb = $(".es-title-badge", ack); if (!sb) { sb = document.createElement("p"); sb.className = "es-title-badge"; h2.insertAdjacentElement("afterend", sb); }
    sb.innerHTML = st.confirmed ? '<span class="sub-status sub-online">✓ ' + bi("Submitted", "जमा") + '</span>' : '<span class="sub-status es-req">⚠ ' + bi("Action required: email your documents", "कार्रवाई आवश्यक: अपने दस्तावेज़ ई-मेल करें") + '</span>'; }
}

/* ---------------- Track / My Applications decorations ---------------- */
function statusChip(ref){
  return isDone(ref) ? '<span class="sub-status sub-online es-chip">✓ ' + bi("Submitted · 100%", "जमा · 100%") + '</span>'
    : '<span class="sub-status es-req es-chip">⚠ ' + bi("Action required: email your documents · 90%", "कार्रवाई आवश्यक: अपने दस्तावेज़ ई-मेल करें · 90%") + '</span>';
}
function decorateLists(){
  $$("[data-es-chip]").forEach(e => e.remove());
  const tag = (cell, ref, kind) => { if (!cell) return; const s = document.createElement("div"); s.dataset.esChip = "1"; s.className = "es-chip-wrap";
    const link = isDone(ref) ? "" : ' <a class="small" href="' + (kind === "verify" ? "verify.html" : kind === "appeal" ? "appeal.html" : "apply.html") + '" data-es-open="' + esc(ref) + '" data-es-kind="' + kind + '">' + bi("Complete this step →", "यह चरण पूरा करें →") + '</a>';
    s.innerHTML = statusChip(ref) + link; cell.appendChild(s); };
  $$("#myApps [data-view]").forEach(b => tag(b.closest("tr").children[3], b.dataset.view, "rti"));
  $$("#myApps [data-dlap]").forEach(b => { const tr = b.closest("tr"); if (tr && tr.children.length >= 5 && !b.closest("#trackResult")) tag(tr.children[3], b.dataset.dlap, "appeal"); });
  $$("#verList [data-vdl]").forEach(b => tag(b.closest("tr").children[2], b.dataset.vdl, "verify"));
  const tr = $("#trackResult");
  if (tr && tr.children.length) {
    const refEl = $(".refno", tr);
    if (refEl && !$("[data-es-chip]", tr)) { const ref = refEl.textContent.trim(); const kind = /\/FA\//.test(ref) ? "appeal" : /CCSU\/VER\//.test(ref) ? "verify" : "rti";
      if (findRec(kind, ref)) { const s = document.createElement("p"); s.dataset.esChip = "1"; s.className = "es-chip-wrap"; s.innerHTML = statusChip(ref); refEl.insertAdjacentElement("afterend", s); } }
  }
}
document.addEventListener("click", e => {
  const a = e.target.closest("[data-es-open]"); if (!a) return;
  try { const k = a.dataset.esKind; const key = "ccsu_rti_lastack_v1"; const cur = JSON.parse(localStorage.getItem(key) || "{}") || {}; cur[k] = a.dataset.esOpen; localStorage.setItem(key, JSON.stringify(cur)); } catch (err) {}
});

/* ---------------- upload helpers: compression + previews ---------------- */
const MAX_FILE = 2 * 1024 * 1024;
const fmtKB = n => n >= 1024 * 1024 ? (n / 1024 / 1024).toFixed(1) + " MB" : Math.ceil(n / 1024) + " KB";
function loadImg(file){
  return new Promise((res, rej) => { const u = URL.createObjectURL(file); const im = new Image(); im.onload = () => { URL.revokeObjectURL(u); res(im); }; im.onerror = () => { URL.revokeObjectURL(u); rej(new Error("decode")); }; im.src = u; });
}
async function compressImage(file){
  const img = await loadImg(file);
  let maxSide = 2400, q = 0.85;
  for (let i = 0; i < 8; i++) {
    const sc = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(img.naturalWidth * sc)); c.height = Math.max(1, Math.round(img.naturalHeight * sc));
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, "image/jpeg", q));
    if (blob && blob.size <= MAX_FILE * 0.95) return new File([blob], file.name.replace(/\.(png|jpe?g)$/i, "") + ".jpg", { type: "image/jpeg", lastModified: Date.now() });
    if (q > 0.55) q -= 0.1; else maxSide = Math.round(maxSide * 0.8);
  }
  return null;
}
const notes = new WeakMap();
function note(inp, html, cls){
  let n = notes.get(inp);
  if (!n) { n = document.createElement("div"); n.className = "small upload-note"; n.setAttribute("aria-live", "polite"); const f = inp.closest(".field") || inp.parentNode; f.appendChild(n); notes.set(inp, n); }
  n.innerHTML = html; n.className = "small upload-note " + (cls || "");
}
const compressing = new WeakSet();
document.addEventListener("change", async e => {
  const inp = e.target; if (!inp || inp.type !== "file" || compressing.has(inp)) return;
  const files = Array.from(inp.files || []); if (!files.length) return;
  const big = files.filter(f => /^image\/(jpeg|png)$/.test(f.type) && f.size > MAX_FILE);
  const bigPdf = files.filter(f => (/pdf/.test(f.type) || /\.pdf$/i.test(f.name)) && f.size > MAX_FILE);
  if (bigPdf.length) note(inp, "⚠ " + bi(esc(bigPdf.map(f => f.name).join(", ")) + " is " + fmtKB(bigPdf[0].size) + ". PDFs cannot be compressed in the browser – please use a PDF under 2 MB (for example, scan at a lower resolution or save as JPG).", esc(bigPdf.map(f => f.name).join(", ")) + " का आकार " + fmtKB(bigPdf[0].size) + " है। PDF को ब्राउज़र में छोटा नहीं किया जा सकता – कृपया 2 MB से कम की PDF उपयोग करें।"), "err-text");
  if (!big.length) return;
  e.stopImmediatePropagation();
  note(inp, bi("Compressing photo…", "फ़ोटो छोटी की जा रही है…"));
  const out = [], msgs = [];
  for (const f of files) {
    if (big.includes(f)) {
      try { const c = await compressImage(f); if (c) { out.push(c); msgs.push(bi(esc(f.name) + " (" + fmtKB(f.size) + ") was compressed to " + fmtKB(c.size) + ".", esc(f.name) + " (" + fmtKB(f.size) + ") को छोटा करके " + fmtKB(c.size) + " किया गया।")); } else out.push(f); }
      catch (err) { out.push(f); }
    } else out.push(f);
  }
  try { const dt = new DataTransfer(); out.forEach(f => dt.items.add(f)); compressing.add(inp); inp.files = dt.files; inp.dispatchEvent(new Event("change", { bubbles: true })); } finally { compressing.delete(inp); }
  if (msgs.length) note(inp, "✓ " + msgs.join(" "), "ok-text");
}, true);

/* previews with thumbnail + replace */
const previews = new Map();
function previewHost(inp){
  const f = inp.closest(".field") || inp.parentNode;
  let h = $(".upload-preview[data-for='" + inp.name + "']", f);
  if (!h) { h = document.createElement("div"); h.className = "upload-preview"; h.dataset.for = inp.name; const chipList = $(".upload-list", f); (chipList || inp).insertAdjacentElement("afterend", h); }
  return h;
}
async function showPreview(inp, file){
  const h = previewHost(inp); const old = previews.get(inp.name); if (old) URL.revokeObjectURL(old);
  h.innerHTML = ""; if (!file) { h.hidden = true; return; } h.hidden = false;
  if (/^image\//.test(file.type)) { const im = document.createElement("img"); im.className = "thumb"; im.alt = file.name; const u = URL.createObjectURL(file); previews.set(inp.name, u); im.src = u; h.appendChild(im); }
  else { const ic = document.createElement("span"); ic.className = "thumb pdf"; ic.textContent = "PDF"; h.appendChild(ic); }
  const nm = document.createElement("span"); nm.className = "pv-name"; nm.textContent = file.name + " (" + fmtKB(file.size) + ")"; h.appendChild(nm);
  const rep = document.createElement("button"); rep.type = "button"; rep.className = "btn sm ghost"; rep.innerHTML = "↻ " + bi("Replace", "बदलें");
  rep.addEventListener("click", () => inp.click()); h.appendChild(rep);
}
document.addEventListener("change", e => {
  const inp = e.target; if (!inp || inp.name !== "docFile") return;
  setTimeout(() => { const f = inp.files && inp.files[0]; const ok = $(".file-ok", inp.closest(".field")); if (f && ok && /✓/.test(ok.textContent)) showPreview(inp, f); else if (!f) showPreview(inp, null); }, 50);
});
function decorateVerifyChips(){
  $$(".file-chip").forEach(chip => {
    if ($(".chip-replace", chip)) return;
    const rm = $("[data-up-remove]", chip); if (!rm) return;
    const rb = document.createElement("button"); rb.type = "button"; rb.className = "btn sm ghost chip-replace"; rb.innerHTML = "↻ " + bi("Replace", "बदलें");
    rb.addEventListener("click", () => { const inp = document.querySelector('[name="' + rm.dataset.upRemove + '"]'); if (!inp) return; if (!inp.multiple) rm.click(); inp.click(); });
    chip.insertBefore(rb, rm);
    const txt = chip.textContent.replace(/^✓\s*/, "");
    if (/\.(jpe?g|png)\b/i.test(txt) && !$("img.thumb", chip)) {
      const k = rm.dataset.upRemove, i = +rm.dataset.idx;
      R.drafts.Files.get("ver:" + k + ":" + i).then(f => { if (f && /^image\//.test(f.type) && !$("img.thumb", chip)) { const im = document.createElement("img"); im.className = "thumb"; im.alt = ""; im.src = URL.createObjectURL(f); chip.insertBefore(im, chip.firstChild); } }).catch(() => {});
    }
  });
}

/* ---------------- smooth journey: hint when a disabled Next / Submit is tried ---------------- */
function nudgeSetup(){
  document.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    const dis = b.disabled ? b : null; if (!dis) return;
  });
  // disabled buttons do not fire click; catch pointer clicks on their wrapper area instead
  document.addEventListener("pointerdown", e => {
    const row = e.target.closest(".btn-row"); if (!row) return;
    const btn = $$("button", row).find(b => b.disabled && ["nextBtn", "submitBtn", "appealSubmit", "verSubmit"].includes(b.id));
    if (!btn) return;
    const r = btn.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    if (!P) return;
    const form = $(P.form);
    if (P.kind === "rti") {
      const bad = $$(".field", form).find(f => f.offsetParent !== null && !f.closest("[hidden]") && !f.closest(".closed") && $$("[name]", f).some(i => i.required && !(i.type === "checkbox" || i.type === "radio" ? vOf(form, i.name) : (i.value || "").trim())));
      const tg = bad ? $("[name]", bad) : null;
      if (tg) { tg.scrollIntoView({ behavior: "smooth", block: "center" }); tg.focus({ preventScroll: true }); }
    }
    updateProgress();
    if (prog && prog._target) { const el = $(prog._target); if (el && P.kind !== "rti") { el.scrollIntoView({ behavior: "smooth", block: "center" }); } }
  }, true);
}

/* ---------------- init ---------------- */
function init(){
  if (P) {
    const form = $(P.form);
    makeProgress();
    beforeCard(P.kind === "rti" ? "apply" : P.kind, form);
    const ack = $(P.ack), refEl = $(P.ref);
    const refresh = () => { if (ack && !ack.hidden) ackExtras(P.kind, ack, refEl); updateProgress(); if (P.kind === "verify") decorateVerifyChips(); };
    ["input", "change"].forEach(ev => document.addEventListener(ev, () => setTimeout(refresh, 30)));
    document.addEventListener("click", () => setTimeout(refresh, 60));
    document.addEventListener("langchange", () => setTimeout(refresh, 30));
    const mo = new MutationObserver(() => { clearTimeout(mo._t); mo._t = setTimeout(refresh, 40); });
    mo.observe(document.querySelector("main") || document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "class"] });
    nudgeSetup();
    setTimeout(refresh, 200); setTimeout(refresh, 900);
  }
  if (page === "track.html" || page === "verify.html") {
    const run = () => { decorateLists(); };
    const mo = new MutationObserver(() => { clearTimeout(mo._t); mo._t = setTimeout(run, 50); });
    ["#myApps", "#trackResult", "#verList"].forEach(s => { const el = $(s); if (el) mo.observe(el, { childList: true, subtree: true }); });
    document.addEventListener("langchange", () => setTimeout(run, 60));
    setTimeout(run, 300);
  }
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
window.CCSU_EXTRAS = { getES, isDone, updateProgress };
})();
