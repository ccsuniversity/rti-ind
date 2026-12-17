/* CCSU Online RTI – refresh-proof drafts: IndexedDB storage for uploaded files (blobs) + small helpers */
(function(){
"use strict";
const R = window.RTI, t = R.t;
const DB = "ccsu_rtiind_files_v1", STORE = "files";
let dbp = null;
function db(){
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    if (!window.indexedDB) return rej(new Error("no IndexedDB"));
    const rq = indexedDB.open(DB, 1);
    rq.onupgradeneeded = () => { if (!rq.result.objectStoreNames.contains(STORE)) rq.result.createObjectStore(STORE); };
    rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error);
  }).catch(e => { dbp = null; throw e; });
  return dbp;
}
function tx(mode, fn){
  return db().then(d => new Promise((res, rej) => {
    const t = d.transaction(STORE, mode), s = t.objectStore(STORE); let out;
    const rq = fn(s); if (rq) rq.onsuccess = () => { out = rq.result; };
    t.oncomplete = () => res(out); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
  })).catch(e => { console.warn("IndexedDB", e); return undefined; });
}
const Files = {
  put: (key, file) => tx("readwrite", s => s.put({ blob: file.slice(0, file.size, file.type), name: file.name, type: file.type, size: file.size, savedAt: Date.now() }, key)),
  async get(key){ const v = await tx("readonly", s => s.get(key)); if (!v || !v.blob) return null; try { return new File([v.blob], v.name, { type: v.type }); } catch (e) { const b = v.blob; b.name = v.name; return b; } },
  del: key => tx("readwrite", s => s.delete(key)),
  clearPrefix: prefix => tx("readwrite", s => { const rq = s.openCursor(); rq.onsuccess = () => { const c = rq.result; if (c) { if (String(c.key).startsWith(prefix)) c.delete(); c.continue(); } }; })
};

const hhmm = d => new Date(d || Date.now()).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });
function savedPill(el, when){ if (!el) return; el.textContent = t("Saved ✓ ", "सहेजा गया ✓ ") + hhmm(when); el.classList.add("show"); el.dataset.when = when || Date.now(); }

/* restored-draft banner */
function banner(host, onFresh){
  let el = host;
  if (!el) { el = document.createElement("div"); el.className = "banner restored-banner"; el.id = "restoredBanner"; el.setAttribute("role", "status"); }
  el.classList.add('banner', 'restored-banner'); if (!el.id) el.id = 'restoredBanner'; el.setAttribute('role', 'status');
  el.innerHTML = '<div>💾 <b><span class="en">Your saved details were restored</span><span class="hi" lang="hi">आपका सहेजा गया विवरण पुनर्स्थापित किया गया</span></b> · <button type="button" class="linklike" data-fresh><span class="en">Start fresh</span><span class="hi" lang="hi">नए सिरे से शुरू करें</span></button></div>';
  el.hidden = false;
  el.querySelector("[data-fresh]").addEventListener("click", onFresh);
  return el;
}

/* beforeunload guard: warn only while dirty() is true */
function guardUnload(dirty){
  window.addEventListener("beforeunload", e => { if (dirty()) { e.preventDefault(); e.returnValue = ""; return ""; } });
}

/* restored file chip: filename + remove button */
function fileChip(okEl, name, size, onRemove){
  okEl.innerHTML = "";
  const s = document.createElement("span"); s.className = "restored-file";
  s.textContent = "✓ " + name + (size ? " (" + Math.ceil(size / 1024) + " KB)" : "") + " — " + t("restored from your saved draft", "आपके सहेजे ड्राफ़्ट से पुनर्स्थापित") + " ";
  const b = document.createElement("button"); b.type = "button"; b.className = "btn sm ghost file-remove"; b.dataset.removeFile = "1";
  b.textContent = "✕ " + t("Remove", "हटाएँ"); b.setAttribute("aria-label", t("Remove ", "हटाएँ ") + name);
  b.addEventListener("click", onRemove);
  s.appendChild(b); okEl.appendChild(s);
}

/* last acknowledgement (so a refresh of the acknowledgement page still shows it) */
const ACK = "ccsu_rtiind_lastack_v1";
const LastAck = {
  get(kind){ try { const o = JSON.parse(localStorage.getItem(ACK) || "{}"); return o[kind] || null; } catch (e) { return null; } },
  set(kind, ref){ try { const o = JSON.parse(localStorage.getItem(ACK) || "{}"); o[kind] = ref; localStorage.setItem(ACK, JSON.stringify(o)); } catch (e) {} },
  clear(kind){ try { const o = JSON.parse(localStorage.getItem(ACK) || "{}"); delete o[kind]; localStorage.setItem(ACK, JSON.stringify(o)); } catch (e) {} }
};

R.drafts = { Files, savedPill, banner, guardUnload, fileChip, LastAck, hhmm };
})();

