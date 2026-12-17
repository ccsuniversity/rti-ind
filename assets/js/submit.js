/* CCSU Online RTI – one-click online submission through FormSubmit (https://formsubmit.co).
   Sends a multipart/form-data POST (fields + generated PDF + uploaded files) to the standard endpoint,
   which supports attachments (the /ajax/ endpoint is reported not to deliver files). */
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

function buildFormData(o){
  const fd = new FormData();
  fd.append("_subject", o.subject);
  if (ccList().length) fd.append("_cc", ccList().join(","));   // no CC configured -> no _cc field
  fd.append("_template", "table");
  fd.append("_captcha", FS.captcha ? "true" : "false");
  if (o.replyto) fd.append("_replyto", o.replyto);
  fd.append("_honey", "");
  fd.append("_url", location.href.split("#")[0]);
  (o.fields || []).forEach(([k, v]) => fd.append(k, v === undefined || v === null || v === "" ? "-" : String(v)));
  const notes = [];
  let total = 0;
  if (o.pdf) { fd.append("attachment", o.pdf, o.pdfName); total += o.pdf.size; }
  (o.files || []).forEach(f => {
    if (!f || !f.file) return;
    if (total + f.file.size > MAX()) { notes.push(f.file.name); return; }
    fd.append("attachment", f.file, f.file.name); total += f.file.size;
  });
  if (notes.length) fd.append("Attachments not sent (over the " + (FS.maxTotalMB || 10) + " MB limit)", notes.join(", ") + " - please e-mail these separately to " + FS.to);
  return { fd, skipped: notes, total };
}

async function send(o){
  if (!enabled()) return { ok: false, disabled: true, message: "online submission disabled" };
  const { fd, skipped } = buildFormData(o);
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
