/* CCSU Online RTI – one-click online submission through FormSubmit (https://formsubmit.co).
   Sends a multipart/form-data POST (fields + generated PDF + uploaded files) to the standard endpoint,
   which supports attachments (the /ajax/ endpoint is reported not to deliver files).
   FormSubmit keeps only one file per "attachment" field, so the summary PDF and all uploads are
   merged into ONE bundled PDF (pdf-lib, vendored) before sending. */
(function(){
"use strict";
const R = window.RTI, C = R.C, t = R.t;
const FS = C.formSubmit || {};
const enabled = () => C.onlineSubmit !== false && !!FS.endpoint && !!FS.to;
const MAX = () => (FS.maxTotalMB || 10) * 1024 * 1024;
const ccList = () => (FS.cc || []).filter(Boolean);
const ccText = () => ccList().join(" and ");
// Addresses shown to applicants in the success message (the University's published e-mails); the FormSubmit recipient itself is FS.to.
const SHOWN_TO = "registrar@ccsuniversity.ind.in", SHOWN_CC = ["vigilance@ccsuniversity.ind.in"];

/* ---- Single bundled PDF attachment --------------------------------------------------
   FormSubmit delivers only ONE file per "attachment" field, so the generated summary PDF
   and every uploaded document (PDF / JPG / PNG) are merged in the browser into ONE PDF:
   summary pages first, then each upload (PDF pages copied; images placed on an A4 page
   under a label line). Unreadable or password-protected PDFs get a note page instead.
   Uses the locally vendored pdf-lib (MIT), loaded only when there are uploads to merge. */
const BUNDLE_LIMIT = () => (FS.bundleMaxMB || 5) * 1024 * 1024;   // FormSubmit: attachments max 5 MB (formsubmit.co/help)
let libP = null;
function loadPdfLib(){
  if (window.PDFLib) return Promise.resolve(window.PDFLib);
  if (libP) return libP;
  libP = new Promise((res, rej) => { const s = document.createElement("script"); s.src = "assets/js/vendor/pdf-lib.min.js"; s.onload = () => window.PDFLib ? res(window.PDFLib) : rej(new Error("pdf-lib not available")); s.onerror = () => { libP = null; rej(new Error("pdf-lib failed to load")); }; document.head.appendChild(s); });
  return libP;
}
const bundleName = n => String(n || "CCSU-submission.pdf").replace(/\.pdf$/i, "") + "-bundle.pdf";
const ascii = s => String(s || "").replace(/[^\x20-\x7E]/g, "?");
async function sniff(file){
  const b = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return "pdf";
  if (b[0] === 0xFF && b[1] === 0xD8) return "jpg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47) return "png";
  const ty = (file.type || "").toLowerCase(), nm = (file.name || "").toLowerCase();
  if (ty === "application/pdf" || nm.endsWith(".pdf")) return "pdf";
  if (ty === "image/jpeg" || /\.jpe?g$/.test(nm)) return "jpg";
  if (ty === "image/png" || nm.endsWith(".png")) return "png";
  return "other";
}
function notePage(out, font, bold, title, lines){
  const p = out.addPage([595.28, 841.89]);
  p.drawText(ascii(title), { x: 50, y: 770, size: 15, font: bold });
  let y = 735;
  lines.forEach(l => { const words = ascii(l).split(" "); let cur = ""; const put = s => { p.drawText(s, { x: 50, y, size: 11, font }); y -= 16; };
    words.forEach(w => { if ((cur + " " + w).trim().length > 85) { put(cur); cur = w; } else cur = (cur + " " + w).trim(); }); if (cur) put(cur); y -= 6; });
  return p;
}
async function recompress(bytes, kind, maxEdge, q){
  const blob = new Blob([bytes], { type: kind === "png" ? "image/png" : "image/jpeg" });
  const bmp = await createImageBitmap(blob);
  const sc = Math.min(1, maxEdge / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(bmp.width * sc)); c.height = Math.max(1, Math.round(bmp.height * sc));
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  const out = await new Promise(r => c.toBlob(r, "image/jpeg", q));
  return new Uint8Array(await out.arrayBuffer());
}
async function buildBundle(o, imgOpts){
  const L = await loadPdfLib();
  const { PDFDocument, StandardFonts, rgb } = L;
  const out = await PDFDocument.create();
  const font = await out.embedFont(StandardFonts.Helvetica), bold = await out.embedFont(StandardFonts.HelveticaBold);
  const notes = [];
  const summary = await PDFDocument.load(await o.pdf.arrayBuffer());
  (await out.copyPages(summary, summary.getPageIndices())).forEach(p => out.addPage(p));
  const ups = (o.files || []).filter(f => f && f.file);
  for (let i = 0; i < ups.length; i++) {
    const f = ups[i].file, label = ups[i].label ? ups[i].label + ": " + f.name : f.name;
    const kind = await sniff(f);
    try {
      if (kind === "pdf") {
        const src = await PDFDocument.load(await f.arrayBuffer());
        if (src.isEncrypted) throw new Error("encrypted");
        (await out.copyPages(src, src.getPageIndices())).forEach(p => out.addPage(p));
      } else if (kind === "jpg" || kind === "png") {
        let bytes = new Uint8Array(await f.arrayBuffer());
        let img;
        try { img = kind === "png" ? await out.embedPng(bytes) : await out.embedJpg(bytes); }
        catch (e) { bytes = await recompress(bytes, kind, 2000, 0.85); img = await out.embedJpg(bytes); }
        if (imgOpts && (bytes.length > 350 * 1024 || Math.max(img.width, img.height) > imgOpts.maxEdge)) {
          try { const rb = await recompress(bytes, kind, imgOpts.maxEdge, imgOpts.q); const ri = await out.embedJpg(rb); img = ri; } catch (e) {}
        }
        const p = out.addPage([595.28, 841.89]);
        p.drawText(ascii("Attachment " + (i + 1) + " of " + ups.length + " - " + label), { x: 40, y: 805, size: 11, font: bold, color: rgb(0.08, 0.16, 0.48) });
        p.drawLine({ start: { x: 40, y: 798 }, end: { x: 555, y: 798 }, thickness: 0.8, color: rgb(0.08, 0.16, 0.48) });
        const maxW = 515, maxH = 740, sc = Math.min(maxW / img.width, maxH / img.height, 1.5);
        const w = img.width * sc, h = img.height * sc;
        p.drawImage(img, { x: (595.28 - w) / 2, y: 790 - h, width: w, height: h });
      } else {
        throw new Error("unsupported type");
      }
    } catch (e) {
      notes.push(f.name);
      notePage(out, font, bold, "Attachment could not be included: " + f.name, [
        "The uploaded file \"" + f.name + "\" could not be added to this combined PDF (it may be password-protected, encrypted or damaged).",
        "It will follow separately by e-mail from the applicant (see the compulsory e-mail step on the portal)."
      ]);
    }
  }
  out.setTitle("Combined submission " + (o.pdfName || ""));
  const bytes = await out.save({ useObjectStreams: true });
  return { blob: new Blob([bytes], { type: "application/pdf" }), notes, pages: out.getPageCount() };
}
async function makeAttachment(o){
  const ups = (o.files || []).filter(f => f && f.file);
  if (!o.pdf) return null;
  if (!ups.length) return { blob: o.pdf, name: o.pdfName, notes: [], bundled: false };
  let r;
  try { r = await buildBundle(o, null); }
  catch (e) { return { blob: o.pdf, name: o.pdfName, notes: ups.map(x => x.file.name), bundled: false, failed: true }; }
  const steps = [{ maxEdge: 1600, q: 0.72 }, { maxEdge: 1200, q: 0.6 }, { maxEdge: 1000, q: 0.5 }];
  for (let i = 0; r.blob.size > BUNDLE_LIMIT() && i < steps.length; i++) {
    try { const rr = await buildBundle(o, steps[i]); if (rr.blob.size < r.blob.size) r = rr; } catch (e) { break; }
  }
  return { blob: r.blob, name: bundleName(o.pdfName), notes: r.notes, bundled: true, oversize: r.blob.size > BUNDLE_LIMIT() };
}

async function buildFormData(o){
  const fd = new FormData();
  fd.append("_subject", o.subject);
  if (ccList().length) fd.append("_cc", ccList().join(","));
  fd.append("_template", "table");
  fd.append("_captcha", FS.captcha ? "true" : "false");
  if (o.replyto) fd.append("_replyto", o.replyto);
  fd.append("_honey", "");
  fd.append("_url", location.href.split("#")[0]);
  (o.fields || []).forEach(([k, v]) => fd.append(k, v === undefined || v === null || v === "" ? "-" : String(v)));
  const att = await makeAttachment(o);
  const notes = att ? att.notes.slice() : [];
  if (att) fd.append("attachment", att.blob, att.name);   // exactly ONE attachment: the summary PDF, or the combined bundle
  if (att && att.bundled) fd.append("Combined attachment", att.name + " contains the summary PDF followed by every uploaded document.");
  if (notes.length) fd.append("Uploaded files not included in the attachment", notes.join(", ") + " - these will follow separately by e-mail from the applicant.");
  if (att && att.oversize) fd.append("Attachment size note", "The combined PDF is " + (att.blob.size / 1048576).toFixed(1) + " MB, above FormSubmit's 5 MB attachment limit; some uploaded files may follow separately by e-mail from the applicant.");
  return { fd, skipped: notes, total: att ? att.blob.size : 0, attachmentName: att ? att.name : "" };
}

async function send(o){
  if (!enabled()) return { ok: false, disabled: true, message: "online submission disabled" };
  const { fd, skipped } = await buildFormData(o);
  const url = FS.endpoint.replace(/\/?$/, "/") + FS.to;
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), FS.timeoutMs || 180000);
  try {
    const res = await fetch(url, { method: "POST", body: fd, signal: ctl.signal });
    const text = await res.text();
    const plain = text.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    let json = null; try { json = JSON.parse(text); } catch (e) {}
    const activation = /needs activation|activate form/i.test(plain) || (json && /activation/i.test(json.message || ""));
    const success = /submitted successfully/i.test(plain) || (json && String(json.success) === "true");
    if (res.ok && (success || activation)) return { ok: true, activation: !!activation, skipped, url };
    return { ok: false, status: res.status, message: plain.slice(0, 200), url };
  } catch (e) {
    return { ok: false, message: e.name === "AbortError" ? "timeout" : (e.message || "network error"), url };
  } finally { clearTimeout(timer); }
}

const STATUS = {
  online: ["Submitted online", "ऑनलाइन जमा"],
  draft: ["Draft email only", "केवल ई-मेल ड्राफ़्ट"],
  sending: ["Sending…", "भेजा जा रहा है…"],
  failed: ["Online submission failed", "ऑनलाइन जमा विफल"]
};
function badge(st){
  if (!st) st = "draft";
  const s = STATUS[st] || STATUS.draft;
  return '<span class="sub-status sub-' + st + '">' + t(s[0], s[1]) + '</span>';
}

/* status box on an acknowledgement panel: box = element, kind = rti|appeal|verify */
function panel(box, kind){
  const names = {
    rti: ["Your RTI", "आपका आरटीआई आवेदन"],
    appeal: ["Your First Appeal", "आपकी प्रथम अपील"],
    verify: ["Your verification request", "आपका सत्यापन अनुरोध"]
  }[kind];
  const what = () => t(names[0], names[1]);
  function renderSending(){
    box.innerHTML = '<span class="spinner" aria-hidden="true"></span><span>' + (api.slow
      ? t("Still sending to the University… this can take up to 3 minutes. Please don't close this page.", "विश्वविद्यालय को भेजा जा रहा है… इसमें 3 मिनट तक लग सकते हैं। कृपया यह पृष्ठ बंद न करें।")
      : t("Sending " + names[0].toLowerCase() + " to the University…", "विश्वविद्यालय को भेजा जा रहा है…")) + '</span>';
  }
  function setRetryDisabled(on){ const rb = box.querySelector(".online-retry"); if (rb) rb.disabled = !!on; }
  const api = {
    state: "draft", lastRes: null,
    sending(){
      if (api.state !== "sending") { api.slow = false; clearTimeout(api.slowTimer); api.slowTimer = setTimeout(() => { if (api.state === "sending") { api.slow = true; renderSending(); } }, FS.slowNoticeMs || 15000); }
      api.state = "sending";
      box.hidden = false; box.className = "online-box sending";
      renderSending();
      setRetryDisabled(true);
    },
    done(res){
      api.lastRes = res; clearTimeout(api.slowTimer);
      if (res && res.ok) {
        api.state = "online";
        box.className = "online-box ok";
        box.innerHTML = '<b>✓ ' + what() + t(" has been emailed to the University (", " विश्वविद्यालय को ई-मेल कर दिया गया है (") + R.esc(SHOWN_TO) + (SHOWN_CC.length ? t(", with ", ", CC: ") + R.esc(SHOWN_CC.join(", ")) + t(" in CC", "") : "") + ")" + '.</b>' +
          (res.skipped && res.skipped.length ? '<br><span class="small">' + t("Not attached (size limit): ", "आकार सीमा के कारण संलग्न नहीं: ") + R.esc(res.skipped.join(", ")) + '</span>' : '') +
          '<br><span class="small">' + t("Keep your PDF copy and reference number for your records.", "अपनी PDF प्रति एवं संदर्भ संख्या अपने पास रखें।") + '</span>';
      } else {
        api.state = "failed";
        box.className = "online-box err";
        const timedOut = !!(res && res.message === "timeout");
        if (timedOut) {
          box.className = "online-box warn";
          box.innerHTML = '<b>⏳ ' + t("We couldn't confirm delivery (the mail service is slow).", "डिलीवरी की पुष्टि नहीं हो सकी (मेल सेवा धीमी है)।") + '</b> ' +
            t(names[0] + " is saved and the PDF is ready — please complete the email step below; do not resubmit unless asked.", "यह सहेजा गया है और PDF तैयार है — कृपया नीचे दिया गया ई-मेल चरण पूरा करें; जब तक कहा न जाए दोबारा जमा न करें।");
        } else {
        box.innerHTML = '<b>⚠ ' + t("Online submission failed.", "ऑनलाइन जमा विफल रहा।") + '</b> ' +
          t(names[0] + " was saved in this browser and the PDF is ready, but it could not be emailed automatically" + (res && res.message ? " (" + res.message + ")" : "") + ".", "यह इस ब्राउज़र में सहेजा गया है और PDF तैयार है, किंतु स्वतः ई-मेल नहीं हो सका।") +
          ' ' + t("Please retry, or use the \"Email\" button below and attach the PDF.", "कृपया पुनः प्रयास करें, या नीचे \"ई-मेल\" बटन से PDF संलग्न कर भेजें।") +
          '<div class="btn-row" style="margin-top:10px"><button type="button" class="btn sm maroon online-retry">↻ ' + t("Retry online submission", "पुनः ऑनलाइन जमा करें") + '</button></div>';
        const rb = box.querySelector(".online-retry"); if (rb && api.onRetry) rb.onclick = api.onRetry;
        }
      }
    },
    draftOnly(){
      api.state = "draft";
      box.className = "online-box info"; box.hidden = false;
      box.innerHTML = t("Draft email only: online submission is switched off. Please use the Email button and attach the PDF.", "केवल ई-मेल ड्राफ़्ट: ऑनलाइन जमा बंद है। कृपया ई-मेल बटन से PDF संलग्न कर भेजें।");
    }
  };
  document.addEventListener("langchange", () => {
    if (box.hidden) return;
    if (api.state === "sending") api.sending();
    else if (api.state === "draft") api.draftOnly();
    else if (api.lastRes) { const rr = api.onRetry; api.done(api.lastRes); api.onRetry = rr; const b = box.querySelector(".online-retry"); if (b && rr) b.onclick = rr; }
  });
  return api;
}

R.online = { enabled, send, buildFormData, badge, panel, ccList, FS };
})();
