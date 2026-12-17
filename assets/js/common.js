/* CCSU Online RTI – shared helpers (no data ever leaves the browser except via user-initiated mailto) */
(function(){
"use strict";
const C = window.CCSU_RTI_CONFIG;
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => Array.from(r.querySelectorAll(s));
const KEYS = { apps:"ccsu_rtiind_apps_v1", appeals:"ccsu_rtiind_appeals_v1", draft:"ccsu_rtiind_draft_v1", lang:"ccsu_rtiind_lang" };

/* ---------- language ---------- */
function getLang(){ try{ return localStorage.getItem(KEYS.lang) || "en"; }catch(e){ return "en"; } }
function setLang(l){
  document.documentElement.setAttribute("data-lang", l);
  document.documentElement.lang = l === "hi" ? "hi" : "en";
  try{ localStorage.setItem(KEYS.lang, l); }catch(e){}
  $$(".lang-toggle button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.lang === l)));
  $$("[data-ph-en]").forEach(el => { el.placeholder = (l==="hi" && el.dataset.phHi) ? el.dataset.phHi : el.dataset.phEn; });
  document.dispatchEvent(new CustomEvent("langchange", { detail:l }));
}
const t = (en, hi) => getLang()==="hi" && hi ? hi : en;

/* ---------- storage ---------- */
function load(k){ try{ return JSON.parse(localStorage.getItem(k) || "[]"); }catch(e){ return []; } }
function save(k, v){ localStorage.setItem(k, JSON.stringify(v)); }
const Store = {
  apps: () => load(KEYS.apps),
  saveApp(a){ const all = load(KEYS.apps).filter(x => x.ref !== a.ref); all.unshift(a); save(KEYS.apps, all); },
  delApp(ref){ save(KEYS.apps, load(KEYS.apps).filter(x => x.ref !== ref)); },
  findApp(ref){ ref = norm(ref); return load(KEYS.apps).find(x => norm(x.ref) === ref); },
  appeals: () => load(KEYS.appeals),
  saveAppeal(a){ const all = load(KEYS.appeals).filter(x => x.ref !== a.ref); all.unshift(a); save(KEYS.appeals, all); },
  delAppeal(ref){ save(KEYS.appeals, load(KEYS.appeals).filter(x => x.ref !== ref)); },
  appealsFor(ref){ ref = norm(ref); return load(KEYS.appeals).filter(x => norm(x.appRef) === ref); },
  getDraft(){ try{ return JSON.parse(localStorage.getItem(KEYS.draft) || "null"); }catch(e){ return null; } },
  setDraft(d){ localStorage.setItem(KEYS.draft, JSON.stringify(d)); },
  clearDraft(){ localStorage.removeItem(KEYS.draft); }
};
function norm(s){ return String(s||"").trim().toUpperCase().replace(/\s+/g,""); }

/* ---------- dates ---------- */
const DAY = 86400000;
function addDays(d, n){ const x = new Date(d); x.setDate(x.getDate()+n); return x; }
function fmtDate(d){ d = new Date(d); return d.toLocaleDateString("en-IN", { day:"2-digit", month:"short", year:"numeric" }); }
function fmtDateTime(d){ d = new Date(d); return d.toLocaleString("en-IN", { day:"2-digit", month:"short", year:"numeric", hour:"2-digit", minute:"2-digit" }); }
function startOfDay(d){ const x = new Date(d); x.setHours(0,0,0,0); return x; }
function daysBetween(a, b){ return Math.round((startOfDay(b) - startOfDay(a)) / DAY); }

/* ---------- reference numbers ---------- */
const REF_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
/* check character: weighted sum (weights 2..8) of the 7 payload chars, mod 31, mapped into the alphabet.
   Catches every single-character error and most transpositions. */
function refCheck(code7){
  let sum = 0;
  for (let i = 0; i < code7.length; i++) { const v = REF_ABC.indexOf(code7[i]); if (v < 0) return ""; sum += (i + 2) * v; }
  return REF_ABC[sum % 31];
}
function makeRef(prefix){
  // CCSU/<TYPE>/<YEAR>/<7 random chars + 1 check char>, crypto-random, no ambiguous chars (O, 0, I, 1), unique among saved items
  const y = new Date().getFullYear();
  const used = new Set();
  try {
    for (const k of ["ccsu_rtiind_apps_v1", "ccsu_rtiind_appeals_v1", "ccsu_rtiind_verif_v1"]) (JSON.parse(localStorage.getItem(k) || "[]") || []).forEach(x => x && x.ref && used.add(String(x.ref).toUpperCase()));
  } catch (e) {}
  for (let tries = 0; tries < 50; tries++) {
    const buf = new Uint8Array(7); crypto.getRandomValues(buf);
    let code = ""; for (const b of buf) code += REF_ABC[b % REF_ABC.length]; // 256 % 32 === 0, so uniform
    const ref = prefix + "/" + y + "/" + code + refCheck(code);
    if (!used.has(ref.toUpperCase())) return ref;
  }
  let code = ""; const t0 = Date.now().toString(32).toUpperCase().replace(/[01OI]/g, "2"); code = (t0 + "ABCDEFG").slice(-7);
  return prefix + "/" + y + "/" + code + refCheck(code);
}
/* Classify a reference typed by a user: returns { ok, kind: rti|appeal|verify, ref } */
function parseRef(input){
  const raw = String(input || "").toUpperCase().replace(/\s+/g, "");
  const m = /^CCSU\/(RTI\/FA|RTI|FA|VER)\/(\d{4})\/([A-Z2-9]{8})$/.exec(raw);
  if (!m) return { ok: false, ref: raw };
  const year = +m[2], now = new Date().getFullYear();
  const code = m[3];
  const kind = m[1] === "VER" ? "verify" : (m[1] === "RTI" ? "rti" : "appeal");
  const norm = "CCSU/" + (kind === "appeal" ? "RTI/FA" : m[1]) + "/" + m[2] + "/" + code;
  if (year < 2026 || year > Math.max(now, 2026)) return { ok: false, ref: norm, kind };
  if (/[01OI]/.test(code)) return { ok: false, ref: norm, kind };
  return { ok: refCheck(code.slice(0, 7)) === code[7], ref: norm, kind };
}

/* ---------- officers / email ---------- */
function officer(o){ return [o.name, o.designation].filter(Boolean).join(", ") || o.title; }
const pioEmail = () => C.pio.email || C.rtiEmail;
const faaEmail = () => C.faa.email || C.rtiEmail;
function mailto(to, subject, body){
  // keep URL within safe length for mail clients
  let b = body; if (b.length > 1700) b = b.slice(0, 1700) + "\n...[truncated – full text is in the attached PDF]";
  return "mailto:" + encodeURIComponent(to).replace(/%40/g,"@").replace(/%2C/g,",") + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(b);
}

/* ---------- UI bits ---------- */
function toast(msg){
  let el = $(".toast"); if(!el){ el = document.createElement("div"); el.className="toast"; el.setAttribute("role","status"); el.setAttribute("aria-live","polite"); document.body.appendChild(el); }
  el.textContent = msg; el.classList.add("show"); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("show"), 2600);
}
function esc(s){ return String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c])); }

/* ---------- seal for PDFs ---------- */
let sealData = null;
async function getSeal(){
  if (sealData !== null) return sealData;
  try{
    const img = new Image(); img.src = document.querySelector("link[rel=icon]") ? new URL("assets/img/ccsu-seal-256.png", document.baseURI).href : "";
    await img.decode();
    const c = document.createElement("canvas"); c.width = c.height = 256;
    c.getContext("2d").drawImage(img, 0, 0, 256, 256);
    sealData = c.toDataURL("image/png");
  }catch(e){ sealData = ""; }
  return sealData;
}

/* ---------- PDF ---------- */
function pdfSafe(s){ // jsPDF core fonts are Latin-1 only
  return String(s ?? "").replace(/₹/g,"Rs. ").replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/[–—]/g,"-").replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g,"?");
}
function hasNonLatin(s){ return /[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF₹‘’“”–—]/.test(String(s||"")); }

async function newDoc(title, ref){
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit:"mm", format:"a4" });
  const seal = await getSeal();
  const W = 210, M = 16;
  const header = () => {
    doc.setFillColor(20,41,122); doc.rect(0,0,W,30,"F");
    doc.setFillColor(244,199,81); doc.rect(0,30,W,2,"F");
    if (seal) { doc.setFillColor(255,255,255); doc.circle(M+11,15,11.5,"F"); doc.addImage(seal,"PNG",M,4,22,22); }
    doc.setTextColor(255,255,255); doc.setFont("helvetica","bold"); doc.setFontSize(14.5);
    doc.text("CHAUDHARY CHARAN SINGH UNIVERSITY, MEERUT", M+27, 13);
    doc.setFont("helvetica","normal"); doc.setFontSize(8.5);
    doc.text("(Formerly Meerut University)  |  Ramgarhi, Meerut, Uttar Pradesh 250004", M+27, 19);
    doc.setTextColor(244,199,81); doc.setFont("helvetica","bold"); doc.setFontSize(9.5);
    doc.text(pdfSafe(title), M+27, 25.5);
    doc.setTextColor(255,255,255); doc.setFont("helvetica","bold"); doc.setFontSize(9);
    doc.text(pdfSafe("Ref: " + ref), W-M, 25.5, { align:"right" });
  };
  const footer = (n, total) => {
    doc.setDrawColor(244,199,81); doc.setLineWidth(.6); doc.line(M, 284, W-M, 284);
    doc.setFont("helvetica","normal"); doc.setFontSize(7.5); doc.setTextColor(90,100,117);
    doc.text(pdfSafe("Ref: " + ref + "   |   Generated " + fmtDateTime(new Date()) + " via the CCSU Online RTI Portal"), M, 289);
    doc.text("Page " + n + " of " + total, W-M, 289, { align:"right" });
  };
  let y = 42;
  const api = {
    doc, M, W,
    get y(){ return y; }, set y(v){ y = v; },
    ensure(h){ if (y + h > 278) { doc.addPage(); header(); y = 42; } },
    h1(s){ api.ensure(14); doc.setTextColor(20,41,122); doc.setFont("helvetica","bold"); doc.setFontSize(13); doc.text(pdfSafe(s), M, y); y += 2.5; doc.setDrawColor(244,199,81); doc.setLineWidth(.8); doc.line(M, y, M+40, y); y += 6.5; },
    h2(s){ api.ensure(12); doc.setFillColor(251,246,233); doc.rect(M, y-4.6, W-2*M, 7, "F"); doc.setFillColor(244,199,81); doc.rect(M, y-4.6, 1.4, 7, "F"); doc.setTextColor(20,41,122); doc.setFont("helvetica","bold"); doc.setFontSize(10.5); doc.text(pdfSafe(s), M+4, y); y += 7; },
    p(s, opt={}){ doc.setTextColor(29,36,51); doc.setFont("helvetica", opt.bold?"bold":"normal"); doc.setFontSize(opt.size||9.8);
      const lines = doc.splitTextToSize(pdfSafe(s), W-2*M-(opt.indent||0)); for (const ln of lines){ api.ensure(5); doc.text(ln, M+(opt.indent||0), y); y += (opt.lh||4.7); } y += (opt.after ?? 1.5); },
    kv(rows){ const lw = 58; for (const [k, v] of rows){ const vl = doc.splitTextToSize(pdfSafe(v || "-"), W-2*M-lw-2);
        api.ensure(5 * vl.length + 1.5); doc.setFont("helvetica","bold"); doc.setFontSize(9.3); doc.setTextColor(91,100,117); doc.text(pdfSafe(k), M+2, y);
        doc.setFont("helvetica","normal"); doc.setTextColor(29,36,51); vl.forEach((ln,i)=>doc.text(ln, M+lw, y + i*4.6)); y += 4.6*vl.length + 1.6;
        doc.setDrawColor(235,237,242); doc.setLineWidth(.2); doc.line(M, y-3, W-M, y-3); } y += 2; },
    box(lines, color=[20,41,122]){ const h = lines.length*6+8; api.ensure(h+2); doc.setDrawColor(...color); doc.setLineWidth(.6); doc.setFillColor(238,243,255); doc.roundedRect(M, y, W-2*M, h, 2, 2, "FD");
        let yy = y+7; lines.forEach(([txt, bold, size]) => { doc.setFont("helvetica", bold?"bold":"normal"); doc.setFontSize(size||10); doc.setTextColor(20,41,122); doc.text(pdfSafe(txt), W/2, yy, { align:"center" }); yy += 6; }); y += h + 6; },
    finish(){ const n = doc.getNumberOfPages(); for (let i=1;i<=n;i++){ doc.setPage(i); footer(i, n); } return doc; },
    newPage(){ doc.addPage(); header(); y = 42; }
  };
  header();
  return api;
}

function addrStr(a){ if(!a) return ""; return [a.house, a.locality, a.po ? "P.O. " + a.po : "", a.district, a.state, a.pin ? "PIN " + a.pin : ""].filter(Boolean).join(", "); }
const MODE = { email:"By e-mail", post:"By post (Registered / Speed Post)", inspection:"Inspection of records" };

async function buildApplicationPdf(app){
  const P = await newDoc("ONLINE RTI APPLICATION  -  Under Section 6(1), RTI Act 2005", app.ref);
  const due = addDays(app.submittedAt, C.replyDays);
  P.h1("Acknowledgement Slip");
  P.box([["Reference Number", false, 9], [app.ref, true, 15], ["Generated: " + fmtDateTime(app.submittedAt) + "   |   Indicative reply due: " + fmtDate(due), false, 9]]);
  P.kv([
    ["Applicant", app.p.name],
    ["Applying as", app.p.applyingFor === "org" ? "On behalf of an organisation" + (app.p.orgName ? " (" + app.p.orgName + ")" : "") : "Self"],
    ["Department / Section", app.r.department + (app.r.departmentOther ? " - " + app.r.departmentOther : "")],
    ["Subject", app.r.subject],
    ["Fee", "Rs. " + C.fee.amount + "/- - UTR / Transaction ID: " + (app.pay.ref || "-")],
    ["Paid to", "CCS University, Meerut - Main, SB A/C 20195822291 - IFSC IDIB000M690 - Indian Bank, Meerut University branch"],
    ["Addressed to", officer(C.pio)],
    ["Send to", pioEmail()]
  ]);
  P.h2("What happens next");
  P.p("1. E-mail this PDF (and any supporting document) together with the payment details (UTR/transaction ID, date, amount) to " + pioEmail() + " using the 'Email application' button, or send a printed, signed copy by post to: " + C.pio.address + ".");
  P.p("2. The Public Information Officer is required to reply within " + C.replyDays + " days of receiving the request (48 hours where life or liberty is involved) - Section 7(1), RTI Act 2005. The due date shown above is indicative, counted from the date this application was generated.");
  P.p("3. If you receive no reply in time, or are not satisfied, you may file a First Appeal within " + C.firstAppealDays + " days before the " + officer(C.faa) + " (Section 19(1)). A Second Appeal lies to the State Information Commission within " + C.secondAppealDays + " days of the first appeal decision (Section 19(3)).");
  P.p("Status updates are communicated by the University by e-mail / post. This portal does not store your data on any server.", { size: 8.5 });

  P.newPage();
  P.h1("Application under the RTI Act, 2005");
  P.p("To,", { after:0 }); P.p(officer(C.pio), { bold:true, after:0 }); P.p(C.pio.address, { after:4 });
  P.p("Sub: Request for information under Section 6(1) of the Right to Information Act, 2005 - " + app.r.subject, { bold:true, after:3 });
  P.h2("1. Applicant details");
  P.kv([
    ["Full name", app.p.name], ["Applying for", app.p.applyingFor === "org" ? "On behalf of an organisation" : "Self"],
    ...(app.p.applyingFor === "org" ? [["Organisation", app.p.orgName]] : []),
    ["Nationality", "Indian"], ["Aadhaar (optional)", app.p.aadhaar ? "XXXX XXXX " + app.p.aadhaar.slice(-4) : "Not provided (not required under the RTI Act)"],
    ["E-mail", app.p.email], ["Mobile", "+91 " + app.p.mobile],
    ["Address for communication", addrStr(app.p.comm)],
    ["Permanent address", app.p.sameAddr ? "Same as communication address" : addrStr(app.p.perm)]
  ]);
  P.h2("2. Particulars of information sought");
  P.kv([
    ["Department / Section", app.r.department + (app.r.departmentOther ? " - " + app.r.departmentOther : "")],
    ["Subject", app.r.subject], ["Period", app.r.period || "-"], ["Preferred mode", MODE[app.r.mode] || app.r.mode],
    ["Supporting document", app.r.docFile || "None"]
  ]);
  P.p("Information sought:", { bold:true, after:1 });
  P.p(app.r.info, { after:3 });
  P.h2("3. Fee and payment details");
  P.kv([["Application fee", "Rs. " + C.fee.amount + "/-"], ["UTR / Transaction ID", app.pay.ref], ["Account Name", "CCS University, Meerut"], ["Account", "Main, SB A/C 20195822291"], ["IFSC", "IDIB000M690"], ["Bank / Branch", "Indian Bank, Meerut University, Meerut"], ["Payment details", "E-mail the payment details (UTR/transaction ID, date, amount) along with the application/documents to " + C.rtiEmail]]);
  P.h2("4. Declaration");
  P.p("I hereby declare that I am a citizen of India and that the information furnished above is true to the best of my knowledge. The information sought does not fall within the restrictions contained in Sections 8 and 9 of the RTI Act, 2005 to the best of my knowledge.");
  P.ensure(24); P.y += 8;
  P.kv([["Place", app.p.comm.district || "-"], ["Date", fmtDate(app.submittedAt)]]);
  P.doc.setFont("helvetica","normal"); P.doc.setFontSize(9.5); P.doc.text("Signature of the applicant: ____________________", P.W - P.M, P.y, { align:"right" });
  P.doc.setFont("helvetica","bold"); P.doc.text(pdfSafe(app.p.name), P.W - P.M, P.y + 6, { align:"right" });
  return P.finish();
}

async function buildAppealPdf(ap){
  const P = await newDoc("FIRST APPEAL  -  Under Section 19(1), RTI Act 2005", ap.ref);
  P.h1("Memorandum of First Appeal");
  P.box([["Appeal Reference", false, 9], [ap.ref, true, 15], ["Against RTI application " + ap.appRef + "   |   Generated: " + fmtDateTime(ap.createdAt), false, 9]]);
  P.p("To,", { after:0 }); P.p(officer(C.faa), { bold:true, after:0 }); P.p(C.faa.address, { after:4 });
  P.h2("1. Appellant");
  P.kv([["Name", ap.name], ["E-mail", ap.email], ["Mobile", ap.mobile ? "+91 " + ap.mobile : "-"], ["Address", ap.address]]);
  P.h2("2. Particulars of the RTI application");
  P.kv([
    ["RTI reference no.", ap.appRef], ["Date of application", ap.appDate ? fmtDate(ap.appDate) : "-"], ["Subject", ap.subject || "-"],
    ["PIO", officer(C.pio)],
    ["PIO reply", ap.noReply ? "No reply received within " + C.replyDays + " days (deemed refusal, Sec 7(2))" : "Reply dated " + fmtDate(ap.replyDate)],
    ["Last date for appeal", ap.lastDate ? fmtDate(ap.lastDate) + (ap.late ? " (appeal filed after 30 days - condonation sought)" : "") : "-"]
  ]);
  P.h2("3. Grounds of appeal");
  P.p(ap.grounds, { after:3 });
  P.h2("4. Relief sought");
  P.p(ap.relief || "Direct the PIO to provide the complete information sought, free of cost under Section 7(6) where applicable.", { after:3 });
  if (ap.late && ap.delayReason){ P.h2("5. Reason for delay (proviso to Sec 19(1))"); P.p(ap.delayReason); }
  P.h2("Declaration");
  P.p("I declare that the facts stated above are true to the best of my knowledge.");
  P.ensure(20); P.y += 8;
  P.kv([["Date", fmtDate(ap.createdAt)]]);
  P.doc.setFont("helvetica","normal"); P.doc.setFontSize(9.5); P.doc.text("Signature of the appellant: ____________________", P.W-P.M, P.y, { align:"right" });
  P.doc.setFont("helvetica","bold"); P.doc.text(pdfSafe(ap.name), P.W-P.M, P.y+6, { align:"right" });
  return P.finish();
}
function pdfName(ref){ return ref.replace(/\//g,"-") + ".pdf"; }

function appMailBody(app){
  return "To,\n" + officer(C.pio) + "\n" + C.universityName + "\n\n" +
    "Sub: Request for information under Section 6(1) of the RTI Act, 2005\n\n" +
    "Reference No.: " + app.ref + "\nDate: " + fmtDate(app.submittedAt) + "\n\n" +
    "Applicant: " + app.p.name + "\nE-mail: " + app.p.email + "\nMobile: +91 " + app.p.mobile + "\nAddress: " + addrStr(app.p.comm) + "\n\n" +
    "Department/Section: " + app.r.department + (app.r.departmentOther ? " - " + app.r.departmentOther : "") + "\nSubject: " + app.r.subject +
    "\nPeriod: " + (app.r.period || "-") + "\nPreferred mode: " + (MODE[app.r.mode] || "") + "\n\nInformation sought:\n" + app.r.info + "\n\n" +
    ("Fee: Rs. " + C.fee.amount + "/- - UTR / Transaction ID: " + app.pay.ref + "\n") +
    "\nThe complete application (PDF " + pdfName(app.ref) + ") is attached.\n\nYours faithfully,\n" + app.p.name;
}
function appealMailBody(ap){
  return "To,\n" + officer(C.faa) + "\n" + C.universityName + "\n\nSub: First Appeal under Section 19(1) of the RTI Act, 2005\n\n" +
    "Appeal Ref.: " + ap.ref + "\nRTI application ref.: " + ap.appRef + "\nPIO reply: " + (ap.noReply ? "No reply within 30 days" : "dated " + fmtDate(ap.replyDate)) +
    "\n\nGrounds:\n" + ap.grounds + "\n\nRelief sought:\n" + (ap.relief || "-") + "\n\nThe appeal memorandum (PDF " + pdfName(ap.ref) + ") is attached.\n\nAppellant: " + ap.name + "\nE-mail: " + ap.email + (ap.mobile ? "\nMobile: +91 " + ap.mobile : "");
}

/* ---------- application status ---------- */
function appStatus(app){
  const due = addDays(app.submittedAt, C.replyDays);
  const left = daysBetween(new Date(), due);
  const appeals = Store.appealsFor(app.ref);
  let label, cls = "";
  if (appeals.length){ label = t("First Appeal prepared (" + appeals[0].ref + ")", "प्रथम अपील तैयार (" + appeals[0].ref + ")"); cls = "appeal"; }
  else if (left >= 0) label = t("Submitted (awaiting acknowledgement from PIO)", "प्रस्तुत (लोक सूचना अधिकारी की पावती प्रतीक्षित)");
  else { label = t("Reply period over – First Appeal may be filed", "उत्तर अवधि समाप्त – प्रथम अपील की जा सकती है"); cls = "over"; }
  return { due, left, label, cls, appeals, elapsed: daysBetween(app.submittedAt, new Date()) };
}

/* ---------- common init ---------- */
function init(){
  setLang(getLang());
  $$(".lang-toggle button").forEach(b => b.addEventListener("click", () => setLang(b.dataset.lang)));
  const nav = $(".mainnav"), mb = $(".menu-btn");
  if (mb) mb.addEventListener("click", () => { const o = nav.classList.toggle("open"); mb.setAttribute("aria-expanded", String(o)); });
  $$("[data-cfg]").forEach(el => {
    const v = el.dataset.cfg.split(".").reduce((o,k) => o && o[k], C);
    if (el.tagName === "A" && el.dataset.cfgHref === "mailto") { el.href = "mailto:" + v; el.textContent = v; }
    else el.textContent = v ?? "";
  });
  $$("[data-officer]").forEach(el => el.textContent = officer(C[el.dataset.officer]));
  $$("[data-cfg-mail]").forEach(el => { const v = el.dataset.cfgMail === "pio" ? pioEmail() : el.dataset.cfgMail === "faa" ? faaEmail() : C.rtiEmail; el.href = "mailto:" + v; if (!el.dataset.keepText) el.textContent = v; });
}
document.addEventListener("DOMContentLoaded", init);

window.RTI = { refCheck, parseRef, newDoc, C, $, $$, t, getLang, setLang, Store, KEYS, addDays, fmtDate, fmtDateTime, daysBetween, makeRef, officer, pioEmail, faaEmail, mailto,
  toast, esc, buildApplicationPdf, buildAppealPdf, pdfName, appMailBody, appealMailBody, appStatus, addrStr, MODE, hasNonLatin };
})();
