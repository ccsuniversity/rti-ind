/* CCSU Online RTI – 3-step application wizard (reactive vanilla JS state) */
(function(){
"use strict";
const R = window.RTI, C = R.C, $ = R.$, $$ = R.$$, t = R.t;
const form = $("#rtiForm"); if (!form) return;

const STATES = ["Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat","Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal","Andaman and Nicobar Islands","Chandigarh","Dadra and Nagar Haveli and Daman and Diu","Delhi (NCT)","Jammu and Kashmir","Ladakh","Lakshadweep","Puducherry"];
const UP_DISTRICTS = ["Agra","Aligarh","Ambedkar Nagar","Amethi","Amroha","Auraiya","Ayodhya","Azamgarh","Baghpat","Bahraich","Ballia","Balrampur","Banda","Barabanki","Bareilly","Basti","Bhadohi","Bijnor","Budaun","Bulandshahr","Chandauli","Chitrakoot","Deoria","Etah","Etawah","Farrukhabad","Fatehpur","Firozabad","Gautam Buddha Nagar","Ghaziabad","Ghazipur","Gonda","Gorakhpur","Hamirpur","Hapur","Hardoi","Hathras","Jalaun","Jaunpur","Jhansi","Kannauj","Kanpur Dehat","Kanpur Nagar","Kasganj","Kaushambi","Kheri","Kushinagar","Lalitpur","Lucknow","Maharajganj","Mahoba","Mainpuri","Mathura","Mau","Meerut","Mirzapur","Moradabad","Muzaffarnagar","Pilibhit","Pratapgarh","Prayagraj","Raebareli","Rampur","Saharanpur","Sambhal","Sant Kabir Nagar","Shahjahanpur","Shamli","Shravasti","Siddharthnagar","Sitapur","Sonbhadra","Sultanpur","Unnao","Varanasi"];

/* fill selects */
$$("select[data-states]").forEach(s => STATES.forEach(n => s.add(new Option(n, n))));
$$("select[data-updistricts]").forEach(s => UP_DISTRICTS.forEach(n => s.add(new Option(n, n))));

/* ---------- state ---------- */
const state = { step: 1, data: {}, files: {}, fileObjs: {}, touched: new Set(), maxStep: 1 };
const fields = () => $$("[name]", form);
function getVal(el){
  if (el.type === "checkbox") return el.checked;
  if (el.type === "radio") { const c = form.querySelector('[name="' + el.name + '"]:checked'); return c ? c.value : ""; }
  if (el.type === "file") return state.files[el.name] ? state.files[el.name].name : "";
  return el.value.trim();
}
function readAll(){ const d = {}; fields().forEach(el => { if (!(el.name in d) || el.type !== "radio") d[el.name] = getVal(el); }); state.data = d; return d; }
const V = n => state.data[n];

/* visibility rules (conditional fields) */
const SHOW = {
  "org": () => V("applyingFor") === "org",
  "perm": () => !V("sameAddr"),
  "commUP": () => V("comm.state") === "Uttar Pradesh",
  "commOther": () => V("comm.state") !== "Uttar Pradesh",
  "permUP": () => V("perm.state") === "Uttar Pradesh",
  "permOther": () => V("perm.state") !== "Uttar Pradesh",
  "deptOther": () => V("department") === "Other",
};
function applyVisibility(){
  $$("[data-show]", form).forEach(el => {
    const on = el.dataset.show.split(" ").every(k => SHOW[k] ? SHOW[k]() : true);
    el.classList.toggle("closed", !on); el.setAttribute("aria-hidden", String(!on));
    $$("input,select,textarea", el).forEach(i => { i.disabled = !on; });
  });
}
function isVisible(el){ return !el.disabled && !el.closest(".closed"); }

/* ---------- validation ---------- */
function verhoeff(num){
  const d=[[0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],[5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]];
  const p=[[0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],[9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]];
  let c = 0; const a = num.split("").reverse().map(Number); for (let i=0;i<a.length;i++) c = d[c][p[i%8][a[i]]]; return c === 0;
}
const words = s => (s.trim().match(/\S+/g) || []).length;
const today = () => new Date().toISOString().slice(0,10);
const RULES = {
  applyingFor: v => v ? "" : t("Please choose who you are applying for.","कृपया चुनें कि आप किसके लिए आवेदन कर रहे हैं।"),
  orgName: v => v.length >= 3 ? "" : t("Enter the organisation's name.","संस्था का नाम लिखें।"),
  nationality: v => v === "Indian" ? "" : t("Only citizens of India can seek information under the RTI Act.","केवल भारतीय नागरिक ही आरटीआई अधिनियम के अंतर्गत सूचना माँग सकते हैं।"),
  name: v => !v ? t("Enter your full name.","अपना पूरा नाम लिखें।") : v.length < 3 ? t("Name looks too short.","नाम बहुत छोटा है।") : /^[\p{L}\p{M} .'-]+$/u.test(v) ? "" : t("Use letters, spaces, dots or hyphens only.","केवल अक्षर, स्पेस, बिंदु या हाइफ़न का प्रयोग करें।"),
  aadhaar: v => { if (!v) return ""; const n = v.replace(/\s/g,""); if (!/^\d{12}$/.test(n)) return t("Aadhaar must be exactly 12 digits (or leave it blank).","आधार ठीक 12 अंकों का होना चाहिए (या खाली छोड़ें)।"); if (/^[01]/.test(n) || !verhoeff(n)) return t("This is not a valid Aadhaar number (checksum failed).","यह मान्य आधार संख्या नहीं है।"); return ""; },
  email: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? "" : t("Enter a valid e-mail address.","मान्य ई-मेल पता लिखें।"),
  mobile: v => /^[6-9]\d{9}$/.test(v) ? "" : t("Enter a 10-digit Indian mobile number starting with 6–9.","6–9 से शुरू होने वाला 10 अंकों का मोबाइल नंबर लिखें।"),
  house: v => v ? "" : t("Required.","आवश्यक।"),
  locality: v => v ? "" : t("Required.","आवश्यक।"),
  po: v => v ? "" : t("Required.","आवश्यक।"),
  state: v => v ? "" : t("Select a state / UT.","राज्य / केंद्र शासित प्रदेश चुनें।"),
  district: v => v ? "" : t("Enter / select the district.","ज़िला लिखें / चुनें।"),
  pin: v => /^[1-9]\d{5}$/.test(v) ? "" : t("PIN code must be 6 digits.","पिन कोड 6 अंकों का होना चाहिए।"),
  department: v => v ? "" : t("Select the department / section.","विभाग / अनुभाग चुनें।"),
  departmentOther: v => v.length >= 3 ? "" : t("Name the department / section.","विभाग / अनुभाग का नाम लिखें।"),
  subject: v => v.length < 5 ? t("Give a short subject (at least 5 characters).","संक्षिप्त विषय लिखें (कम से कम 5 अक्षर)।") : v.length > 150 ? t("Keep the subject under 150 characters.","विषय 150 अक्षरों से कम रखें।") : "",
  info: v => v.length < 20 ? t("Describe the information you need (at least 20 characters).","आवश्यक सूचना का विवरण दें (कम से कम 20 अक्षर)।") : v.length > 3000 ? t("Maximum 3000 characters.","अधिकतम 3000 अक्षर।") : "",
  mode: v => v ? "" : t("Choose how you want to receive the information.","सूचना प्राप्त करने का माध्यम चुनें।"),
  "pay.ref": v => /^[A-Za-z0-9\/-]{6,30}$/.test(v) ? "" : t("Enter the payment UTR / transaction ID (6–30 letters or digits).","भुगतान UTR / लेन-देन आईडी लिखें (6–30 अक्षर या अंक)।"),
  declare: v => v ? "" : t("Please accept the declaration.","कृपया घोषणा स्वीकार करें।")
};
function ruleFor(name){ if (RULES[name]) return RULES[name]; const k = name.split(".").pop(); return RULES[k === "districtUP" ? "district" : k]; }
const OPTIONAL = new Set(["aadhaar","period","docFile","sameAddr"]);
function validateField(name){
  const el = form.querySelector('[name="' + name + '"]'); if (!el || !isVisible(el)) return "";
  const v = V(name); let msg = "";
  if (state.fileErr && state.fileErr[name]) msg = state.fileErr[name];
  else if (OPTIONAL.has(name)) { const r = ruleFor(name); msg = r && v ? r(v) : ""; }
  else { const r = ruleFor(name); msg = r ? r(v ?? "") : (v ? "" : t("Required.","आवश्यक।")); }
  return msg;
}
function paint(name){
  const el = form.querySelector('[name="' + name + '"]'); if (!el) return;
  const box = el.closest(".field"); if (!box) return;
  const msg = validateField(name), touched = state.touched.has(name), v = V(name);
  const err = box.querySelector(".err-msg");
  box.classList.toggle("invalid", !!msg && touched);
  box.classList.toggle("valid", !msg && touched && !!v && isVisible(el));
  if (err) err.textContent = touched ? msg : "";
  $$('[name="' + name + '"]', form).forEach(i => i.setAttribute("aria-invalid", String(!!msg && touched)));
}
function stepFields(n){ const p = $("#step" + n); return [...new Set($$("[name]", p).filter(isVisible).map(e => e.name))]; }
function stepErrors(n){ return stepFields(n).filter(nm => validateField(nm)); }
function stepValid(n){ return stepErrors(n).length === 0; }

/* ---------- rendering ---------- */
const nextBtn = $("#nextBtn"), backBtn = $("#backBtn"), submitBtn = $("#submitBtn"), gate = $("#gateMsg");
function renderStepper(){
  $$(".stepper li").forEach((li, i) => {
    const n = i + 1; li.classList.toggle("active", n === state.step); li.classList.toggle("done", n < state.step || (n < state.maxStep && stepValid(n) && n !== state.step));
    const b = li.querySelector("button"); b.disabled = n > state.maxStep; b.setAttribute("aria-current", n === state.step ? "step" : "false");
    b.querySelector(".dot").textContent = li.classList.contains("done") ? "✓" : n;
  });
  $(".stepper .bar").style.width = ((state.step - 1) / 2 * 76) + "%";
}
function renderNav(){
  const errs = stepErrors(state.step), ok = errs.length === 0;
  backBtn.hidden = state.step === 1;
  nextBtn.hidden = state.step === 3; submitBtn.hidden = state.step !== 3;
  (state.step === 3 ? submitBtn : nextBtn).disabled = !ok;
  gate.textContent = ok ? t("All fields on this step look good.","इस चरण के सभी फ़ील्ड सही हैं।") : t(errs.length + " field(s) still need attention.", errs.length + " फ़ील्ड पर अभी ध्यान देना है।");
  gate.className = "small " + (ok ? "ok-text" : "muted");
  gate.style.color = ok ? "var(--ok)" : "";
}
function renderFee(){
  $$("[data-fee-amt]").forEach(el => { el.textContent = C.fee.label || ("Rs " + C.fee.amount + "/-"); });
}
function renderCounter(){
  const v = V("info") || "", c = v.length, w = words(v);
  const el = $("#infoCounter"); if (!el) return;
  el.textContent = c + " / 3000 " + t("characters","अक्षर") + " · " + w + " / 500 " + t("words","शब्द");
  el.className = "counter" + (c > 3000 ? " over" : (c > 2600 || w > 500) ? " warn" : "");
  const m = $("#infoMeter i"); const pct = Math.min(100, Math.max(c/30, w/5));
  m.style.width = pct + "%"; m.style.background = c > 3000 ? "var(--err)" : (c > 2600 || w > 500) ? "#d99a00" : "var(--ok)";
  if (w > 500) el.textContent += " · " + t("tip: keep within 500 words","सुझाव: 500 शब्दों के भीतर रखें");
  const s = $("#subjCounter"); if (s) s.textContent = (V("subject")||"").length + " / 150";
  const hn = $("#hindiNote"); if (hn) hn.hidden = !R.hasNonLatin(v + (V("subject")||"") + (V("name")||""));
}
const DEPT_LABEL = () => V("department") + (V("department") === "Other" && V("departmentOther") ? " – " + V("departmentOther") : "");
function renderSummary(){
  const dl = $("#liveSummary"); if (!dl) return;
  const rows = [[t("Applicant","आवेदक"), V("name")], [t("E-mail","ई-मेल"), V("email")], [t("Department","विभाग"), DEPT_LABEL()], [t("Subject","विषय"), V("subject")], [t("Mode","माध्यम"), V("mode") ? R.MODE[V("mode")] : ""], [t("Fee","शुल्क"), C.fee.label || ("Rs " + C.fee.amount + "/-")]];
  dl.innerHTML = rows.map(([k, v]) => "<dt>" + R.esc(k) + "</dt><dd>" + (v ? R.esc(v) : '<span class="muted">—</span>') + "</dd>").join("");
}
function addr(p){ return R.addrStr({ house:V(p+".house"), locality:V(p+".locality"), po:V(p+".po"), state:V(p+".state"), district: V(p+".state") === "Uttar Pradesh" ? V(p+".districtUP") : V(p+".district"), pin:V(p+".pin") }); }
function renderReview(){
  const box = $("#review"); if (!box) return;
  const row = (k, v) => "<tr><td>" + R.esc(k) + "</td><td class='pre'>" + (v ? R.esc(v) : "<span class='muted'>—</span>") + "</td></tr>";
  const sec = (n, title, rows) => "<section class='review-sec'><header><h3>" + title + "</h3><button type='button' class='btn ghost sm' data-edit='" + n + "'>✎ " + t("Edit","संपादित करें") + "</button></header><table>" + rows.join("") + "</table></section>";
  box.innerHTML =
    sec(1, t("Step 1 · Personal details","चरण 1 · व्यक्तिगत विवरण"), [
      row(t("Applying for","आवेदन"), V("applyingFor") === "org" ? t("On behalf of an organisation","संस्था की ओर से") + " – " + V("orgName") : t("Self","स्वयं")),
      row(t("Nationality","राष्ट्रीयता"), V("nationality")), row(t("Name","नाम"), V("name")),
      row("Aadhaar", V("aadhaar") ? "XXXX XXXX " + V("aadhaar").replace(/\s/g,"").slice(-4) : t("Not provided (optional)","नहीं दिया (वैकल्पिक)")),
      row(t("E-mail","ई-मेल"), V("email")), row(t("Mobile","मोबाइल"), V("mobile") ? "+91 " + V("mobile") : ""),
      row(t("Communication address","पत्राचार का पता"), addr("comm")),
      row(t("Permanent address","स्थायी पता"), V("sameAddr") ? t("Same as communication address","पत्राचार के पते के समान") : addr("perm"))]) +
    sec(2, t("Step 2 · RTI details","चरण 2 · आरटीआई विवरण"), [
      row(t("Department / Section","विभाग / अनुभाग"), DEPT_LABEL()), row(t("Subject","विषय"), V("subject")),
      row(t("Information sought","माँगी गई सूचना"), V("info")), row(t("Period","अवधि"), V("period")),
      row(t("Preferred mode","माध्यम"), V("mode") ? R.MODE[V("mode")] : ""), row(t("Supporting document","सहायक दस्तावेज़"), V("docFile") || t("None","कोई नहीं"))]);
}
function render(){
  readAll(); applyVisibility(); readAll();
  fields().forEach(el => { if (el.type !== "radio" || el.checked || !form.querySelector('[name="'+el.name+'"]:checked')) paint(el.name); });
  renderStepper(); renderNav(); renderFee(); renderCounter(); renderSummary(); if (state.step === 3) renderReview();
}

/* ---------- steps ---------- */
function goStep(n, focusName){
  if (n > state.step && !stepValid(state.step)) { stepFields(state.step).forEach(f => state.touched.add(f)); render(); focusFirstError(); return; }
  state.step = n; state.maxStep = Math.max(state.maxStep, n);
  $$(".step-panel").forEach((p, i) => { p.hidden = (i + 1) !== n; });
  render(); scheduleSave();
  const panel = $("#step" + n);
  const target = focusName ? form.querySelector('[name="' + focusName + '"]') : panel.querySelector("h2");
  window.scrollTo({ top: $("#wizard").offsetTop - 70, behavior: "smooth" });
  if (target) setTimeout(() => target.focus({ preventScroll:true }), 250);
}
function focusFirstError(){ const n = stepErrors(state.step)[0]; const el = n && form.querySelector('[name="' + n + '"]'); if (el) el.focus(); }
nextBtn.addEventListener("click", () => goStep(state.step + 1));
backBtn.addEventListener("click", () => goStep(state.step - 1));
$$(".stepper button").forEach((b, i) => b.addEventListener("click", () => { if (i + 1 <= state.maxStep) { if (i + 1 > state.step && !stepValid(state.step)) return goStep(i + 1); state.step = i + 1; goStep(i + 1); } }));
form.addEventListener("click", e => { const b = e.target.closest("[data-edit]"); if (b) goStep(+b.dataset.edit); });

/* ---------- inputs ---------- */
function onInput(e){
  const el = e.target; if (!el.name) return;
  if (el.name === "mobile" || el.name.endsWith(".pin")) el.value = el.value.replace(/\D/g, "").slice(0, el.name === "mobile" ? 10 : 6);
  if (el.name === "aadhaar") { const d = el.value.replace(/\D/g,"").slice(0,12); el.value = d.replace(/(\d{4})(?=\d)/g, "$1 "); }
  if (el.type !== "file") state.touched.add(el.name);
  if (el.name === "sameAddr" && el.checked) copyComm();
  if (el.name.startsWith("comm.") && V("sameAddr")) copyComm();
  render(); scheduleSave();
}
form.addEventListener("input", onInput);
form.addEventListener("change", onInput);
form.addEventListener("focusout", e => { if (e.target.name && e.target.type !== "file") { state.touched.add(e.target.name); paint(e.target.name); renderNav(); } });
function copyComm(){ ["house","locality","po","state","district","districtUP","pin"].forEach(k => { const s = form.querySelector('[name="comm.' + k + '"]'), d = form.querySelector('[name="perm.' + k + '"]'); if (s && d) d.value = s.value; }); }

/* files: instant type/size check */
state.fileErr = {};
$$("input[type=file]", form).forEach(inp => inp.addEventListener("change", () => {
  const f = inp.files[0], max = +inp.dataset.maxKb, name = inp.name, ok = inp.closest(".field").querySelector(".file-ok");
  state.touched.add(name); delete state.fileErr[name]; delete state.files[name]; delete state.fileObjs[name]; R.drafts.Files.del("rti:" + name); ok.textContent = "";
  if (f) {
    const isPdf = f.type === "application/pdf" || /\.pdf$/i.test(f.name);
    if (!isPdf) state.fileErr[name] = t("Only PDF files are allowed.","केवल PDF फ़ाइल की अनुमति है।");
    else if (f.size > max * 1024) state.fileErr[name] = t("File is " + Math.ceil(f.size/1024) + " KB – the limit is " + (max >= 1024 ? (max/1024) + " MB" : max + " KB") + ".", "फ़ाइल " + Math.ceil(f.size/1024) + " KB है – सीमा " + (max >= 1024 ? (max/1024) + " MB" : max + " KB") + " है।");
    else { state.files[name] = { name: f.name, size: f.size }; state.fileObjs[name] = new File([f.slice(0, f.size, f.type || "application/pdf")], f.name, { type: f.type || "application/pdf" }); R.drafts.Files.put("rti:" + name, state.fileObjs[name]); ok.textContent = "✓ " + f.name + " (" + Math.ceil(f.size/1024) + " KB) — " + t("remember to attach it to your e-mail.","इसे अपने ई-मेल में संलग्न करना याद रखें।"); }
    if (state.fileErr[name]) inp.value = "";
  }
  render(); scheduleSave();
}));

/* ---------- draft autosave (refresh-proof) ---------- */
let saveT = null; const pill = $("#savedPill");
const DF = R.drafts;
state.dirty = false;
function scheduleSave(){ clearTimeout(saveT); saveT = setTimeout(saveDraft, 400); }
function saveDraft(){
  if (state.submitted) return; readAll();
  const any = Object.entries(state.data).some(([k, v]) => v && k !== "nationality") || Object.keys(state.files).length > 0;
  if (!any && state.step === 1) return;
  try { R.Store.setDraft({ data: state.data, files: state.files, step: state.step, maxStep: state.maxStep, savedAt: Date.now() }); } catch (e) { console.warn("draft save", e); }
  DF.savedPill(pill);
}
function markDirty(){ state.dirty = true; }
async function restore(d){
  Object.entries(d.data || {}).forEach(([k, v]) => {
    $$('[name="' + k + '"]', form).forEach(el => {
      if (el.type === "radio") el.checked = el.value === v; else if (el.type === "checkbox") el.checked = !!v; else if (el.type !== "file") el.value = v;
    });
    if (v && k !== "declare") state.touched.add(k);
  });
  state.files = d.files || {};
  for (const [k, f] of Object.entries(state.files)) {
    const inp = form.querySelector('[name="' + k + '"]'); if (!inp) continue;
    const ok = inp.closest(".field").querySelector(".file-ok");
    const blob = await DF.Files.get("rti:" + k);
    if (blob) {
      state.fileObjs[k] = blob;
      DF.fileChip(ok, f.name, blob.size, () => removeFile(k));
    } else {
      ok.textContent = "✓ " + f.name + " — " + t("selected earlier; please attach it again.","पहले चुनी गई; कृपया दोबारा संलग्न करें।");
    }
  }
  render(); state.maxStep = d.maxStep || 1;
  const want = Math.min(d.step || 1, 3);
  // go to the saved step directly (validation still guards Next)
  state.step = want; $$(".step-panel").forEach((p, i) => { p.hidden = (i + 1) !== want; }); render();
  state.dirty = true;
}
function removeFile(k){
  const inp = form.querySelector('[name="' + k + '"]');
  delete state.files[k]; delete state.fileObjs[k]; DF.Files.del("rti:" + k);
  if (inp) { inp.value = ""; inp.closest(".field").querySelector(".file-ok").textContent = ""; }
  render(); scheduleSave();
}
function startFresh(){
  clearTimeout(saveT);
  form.reset(); state.files = {}; state.fileObjs = {}; state.fileErr = {}; state.touched.clear(); state.maxStep = 1; state.dirty = false;
  R.Store.clearDraft(); DF.Files.clearPrefix("rti:");
  $$(".file-ok", form).forEach(e => e.textContent = ""); if (pill) pill.classList.remove("show");
  const rb = $("#restoredBanner"); if (rb) rb.hidden = true;
  state.step = 1; $$(".step-panel").forEach((p, i) => { p.hidden = i !== 0; }); render();
  R.toast(t("Started fresh","नए सिरे से शुरू किया"));
}
DF.guardUnload(() => state.dirty && !state.submitted);
form.addEventListener("input", markDirty); form.addEventListener("change", markDirty);
window.addEventListener("pagehide", () => { if (state.dirty && !state.submitted) saveDraft(); });

$("#clearForm").addEventListener("click", () => { if (!confirm(t("Clear all entered data and the saved draft?","सभी दर्ज जानकारी और सहेजा ड्राफ़्ट हटाएँ?"))) return; startFresh(); });

/* ---------- payment block ---------- */

/* ---------- submit ---------- */
form.addEventListener("submit", async e => {
  e.preventDefault();
  if (![1,2,3].every(stepValid)) { const bad = [1,2,3].find(n => !stepValid(n)); stepFields(bad).forEach(f => state.touched.add(f)); goStep(bad); setTimeout(focusFirstError, 300); return; }
  submitBtn.disabled = true; submitBtn.textContent = t("Generating…","तैयार हो रहा है…");
  readAll();
  const D = state.data, a = p => ({ house:D[p+".house"], locality:D[p+".locality"], po:D[p+".po"], state:D[p+".state"], district: D[p+".state"] === "Uttar Pradesh" ? D[p+".districtUP"] : D[p+".district"], pin:D[p+".pin"] });
  const app = {
    ref: R.makeRef(C.referencePrefix), submittedAt: new Date().toISOString(), version: 1,
    p: { applyingFor:D.applyingFor, orgName: D.applyingFor === "org" ? D.orgName : "", nationality:"Indian", name:D.name, aadhaar:(D.aadhaar||"").replace(/\s/g,""), email:D.email, mobile:D.mobile, comm:a("comm"), sameAddr:!!D.sameAddr, perm: D.sameAddr ? a("comm") : a("perm") },
    r: { department:D.department, departmentOther: D.department === "Other" ? D.departmentOther : "", subject:D.subject, info:D.info, period:D.period, mode:D.mode, docFile:(state.files.docFile||{}).name || "" },
    pay: { ref:D["pay.ref"] }
  };
  try {
    const doc = await R.buildApplicationPdf(app);
    app.online = R.online && R.online.enabled() ? "sending" : "draft";
    R.Store.saveApp(app); state.submitted = true; state.dirty = false; R.Store.clearDraft(); R.drafts.Files.clearPrefix("rti:"); R.drafts.LastAck.set("rti", app.ref);
    showAck(app, doc);
    if (R.online && R.online.enabled()) sendOnline(app, doc);
  } catch (err) { console.error(err); alert(t("Could not generate the PDF: ","PDF नहीं बन सका: ") + err.message); submitBtn.disabled = false; }
  submitBtn.textContent = t("Submit application","आवेदन जमा करें");
});
const ONLINE = !!(R.online && R.online.enabled());
if (ONLINE) submitBtn.innerHTML = '<span class="en">Submit RTI online</span><span class="hi" lang="hi">ऑनलाइन RTI जमा करें</span>';
function appFields(app){
  return [
    ["Reference Number", app.ref], ["Submitted On", R.fmtDateTime(app.submittedAt)],
    ["Applicant Name", app.p.name], ["Applying As", app.p.applyingFor === "org" ? "On behalf of an organisation" + (app.p.orgName ? " (" + app.p.orgName + ")" : "") : "Self"],
    ["Email", app.p.email], ["Mobile", "+91 " + app.p.mobile],
    ["Aadhaar (optional)", app.p.aadhaar ? "XXXX XXXX " + app.p.aadhaar.slice(-4) : "Not provided"],
    ["Address for Communication", R.addrStr(app.p.comm)], ["Permanent Address", app.p.sameAddr ? "Same as communication address" : R.addrStr(app.p.perm)],
    ["Department / Section", app.r.department + (app.r.departmentOther ? " - " + app.r.departmentOther : "")],
    ["Subject", app.r.subject], ["Information Sought", app.r.info], ["Period", app.r.period || "-"],
    ["Preferred Mode of Receiving Information", R.MODE[app.r.mode] || app.r.mode],
    ["Supporting Document", app.r.docFile || "None"],
    ["Fee", "Rs 390/-"], ["Payment UTR / Transaction ID", app.pay.ref]
  ];
}
let ackOnline = null;
async function sendOnline(app, doc){
  const box = $("#ackOnline"); if (!ackOnline) ackOnline = R.online.panel(box, "rti");
  ackOnline.onRetry = () => sendOnline(app, doc);
  ackOnline.sending();
  const sup = state.fileObjs.docFile;
  const res = await R.online.send({
    subject: "Online RTI Application \u2013 " + app.ref,
    replyto: app.p.email,
    fields: appFields(app),
    pdf: doc.output("blob"), pdfName: R.pdfName(app.ref),
    files: sup ? [{ file: sup }] : []
  });
  app.online = res.ok ? "online" : "failed";
  const saved = R.Store.findApp(app.ref); if (saved) { saved.online = app.online; R.Store.saveApp(saved); }
  ackOnline.done(res);
  $("#ackManual").hidden = !!res.ok;
  $("#ackMail").classList.toggle("gold", !res.ok);
  $("#ackMail").classList.toggle("ghost", !!res.ok);
}
function showAck(app, doc, restored){
  $("#wizard").hidden = true; const ack = $("#ackPanel"); ack.hidden = false;
  $("#ackRef").textContent = app.ref;
  $("#ackDue").textContent = R.fmtDate(R.addDays(app.submittedAt, C.replyDays));
  $("#ackName").textContent = app.p.name;
  $("#ackEmail").textContent = R.pioEmail();
  const dl = () => doc.save(R.pdfName(app.ref));
  $("#ackDownload").onclick = dl;
  if (!restored) { try { dl(); $("#ackAuto").hidden = false; } catch (e) { console.warn("auto-download", e); } }
  $("#ackMail").href = R.mailto(R.pioEmail(), "RTI Application " + app.ref + " – " + app.r.subject, R.appMailBody(app));
  $("#ackTrack").href = "track.html?ref=" + encodeURIComponent(app.ref);
  $("#ackPrint").onclick = () => window.open(doc.output("bloburl"), "_blank");
  window.__lastPdf = doc; window.__lastApp = app;
  if (restored) restoreOnlineStatus(app);
  window.scrollTo({ top: 0, behavior: "smooth" }); $("#ackPanel h2").focus();
}
$("#newApp").addEventListener("click", () => { R.drafts.LastAck.clear("rti"); location.href = "apply.html"; });

function restoreOnlineStatus(app){
  const box = $("#ackOnline"); if (!box || !R.online) return;
  const st = (R.Store.findApp(app.ref) || app).online;
  if (!st) return;
  if (!ackOnline) ackOnline = R.online.panel(box, "rti");
  if (st === "online") { ackOnline.done({ ok: true }); $("#ackManual").hidden = true; $("#ackMail").classList.remove("gold"); $("#ackMail").classList.add("ghost"); }
  else if (st === "failed" || st === "sending") {
    ackOnline.onRetry = async () => { const d2 = await R.buildApplicationPdf(app); sendOnline(app, d2); };
    ackOnline.done({ ok: false });
  } else if (st === "draft") ackOnline.draftOnly();
}
/* restore acknowledgement after a refresh */
async function restoreAck(){
  const ref = R.drafts.LastAck.get("rti"); if (!ref) return false;
  const app = R.Store.findApp(ref); if (!app) { R.drafts.LastAck.clear("rti"); return false; }
  state.submitted = true;
  const doc = await R.buildApplicationPdf(app);
  showAck(app, doc, true);
  return true;
}
/* restore saved draft automatically */
async function restoreDraftOnLoad(){
  const d = R.Store.getDraft(), bn = $("#draftBanner");
  if (bn) bn.hidden = true;
  if (!d || !d.data) return;
  await restore(d);
  if (bn) { R.drafts.banner(bn, startFresh); }
  if (pill && d.savedAt) R.drafts.savedPill(pill, d.savedAt);
}

/* initial */
document.addEventListener("langchange", render);
$$(".step-panel").forEach((p, i) => p.hidden = i !== 0);
render();
restoreAck().then(done => { if (!done) restoreDraftOnLoad(); });
})();
