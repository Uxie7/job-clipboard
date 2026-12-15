const SAMPLE = {
  personal: {
    "first name": "Your", "last name": "Name", "full name": "Your Name",
    email: "you@example.com", phone: "+91 98765 43210",
    address: "Street, Jaipur, Rajasthan, India", city: "Jaipur", state: "Rajasthan",
    pincode: "302001", country: "India"
  },
  links: {
    linkedin: "https://linkedin.com/in/yourname",
    github: "https://github.com/yourname",
    portfolio: "https://yourname.dev"
  },
  education: [
    { school: "Your University", degree: "B.Tech", field: "Computer Science", start: "2020", end: "2024", gpa: "8.5" }
  ],
  experience: [
    { company: "Company A", title: "Software Engineer", start: "Jan 2024", end: "Present",
      description: "Built and shipped X. Improved Y by 30%." },
    { company: "Company B", title: "Intern", start: "Jun 2023", end: "Aug 2023",
      description: "Worked on Z." }
  ],
  extras: { "notice period": "30 days", "expected salary": "", "work authorization": "" }
};
const SAMPLE_TEXT = JSON.stringify(SAMPLE, null, 2);

const $ = (id) => document.getElementById(id);
const MAX_VERSIONS = 10;

let data = SAMPLE;     // parsed profile used by the view
let savedText = "";    // the exact text last saved (order preserved)
let current = "view";  // which panel is showing: view | editor | logger

/* ---------- shared helpers ---------- */

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Stop Chrome from opening a dropped file inside the panel
document.addEventListener("dragover", (e) => e.preventDefault());
document.addEventListener("drop", (e) => e.preventDefault());

/* ---------- profile storage ---------- */

async function load() {
  const s = await chrome.storage.local.get(["profileText", "profile"]);
  if (s.profileText) {
    savedText = s.profileText;
  } else if (s.profile) {
    // migrate data saved by v1.0 (stored as an object)
    savedText = JSON.stringify(s.profile, null, 2);
    await chrome.storage.local.set({ profileText: savedText });
  } else {
    savedText = SAMPLE_TEXT;
  }
  try { data = JSON.parse(savedText); } catch { data = SAMPLE; }
  render();
}

/* ---------- main view (unchanged layout) ---------- */

function isPlainObject(v) { return v && typeof v === "object" && !Array.isArray(v); }

function item(key, value) {
  const b = document.createElement("button");
  b.className = "item";
  b.dataset.search = (key + " " + value).toLowerCase();
  b.innerHTML = `<span class="k"></span><span class="v"></span>`;
  b.querySelector(".k").textContent = key;
  b.querySelector(".v").textContent = value;
  b.addEventListener("click", () => copy(String(value), b));
  return b;
}

function group(obj) {
  const g = document.createElement("div");
  g.className = "group";
  for (const [k, v] of Object.entries(obj)) {
    if (v === "" || v == null || typeof v === "object") continue;
    g.appendChild(item(k, v));
  }
  return g;
}

function render() {
  const view = $("view");
  view.innerHTML = "";
  for (const [section, val] of Object.entries(data)) {
    const h = document.createElement("h2");
    h.textContent = section;
    view.appendChild(h);
    if (Array.isArray(val)) {
      val.forEach((entry, i) => {
        if (!isPlainObject(entry)) return;
        const label = entry.title || entry.degree || entry.company || entry.school || `#${i + 1}`;
        const sub = entry.company || entry.school || "";
        const h3 = document.createElement("h3");
        h3.textContent = sub && sub !== label ? `${label} · ${sub}` : label;
        view.appendChild(h3);
        view.appendChild(group(entry));
      });
    } else if (isPlainObject(val)) {
      view.appendChild(group(val));
    }
  }
  applyFilter();
}

function applyFilter() {
  const q = $("search").value.trim().toLowerCase();
  document.querySelectorAll(".item").forEach((el) => {
    el.hidden = q && !el.dataset.search.includes(q);
  });
  document.querySelectorAll(".group").forEach((g) => {
    g.hidden = ![...g.querySelectorAll(".item")].some((i) => !i.hidden);
  });
}

async function copy(text, el) {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const t = document.createElement("textarea");
    t.value = text; document.body.appendChild(t); t.select();
    document.execCommand("copy"); t.remove();
  }
  el.classList.add("copied");
  setTimeout(() => el.classList.remove("copied"), 400);
  const toast = $("toast");
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 700);
}

$("search").addEventListener("input", applyFilter);

/* ---------- switching panels ---------- */

async function go(name) {
  if (name === current) name = "view";
  if (current === "editor" && name !== "editor" && isDirty() &&
      !confirm("You have unsaved changes. They are kept as a draft, but not applied. Leave the editor?")) return;
  current = name;
  $("view").hidden = name !== "view";
  $("editor").hidden = name !== "editor";
  $("logger").hidden = name !== "logger";
  $("toggleEdit").textContent = name === "editor" ? "Done" : "Edit";
  $("toggleLog").textContent = name === "logger" ? "Done" : "Log";
  if (name === "editor") await prepEditor();
  if (name === "logger") await prepLogger();
}

$("toggleEdit").addEventListener("click", () => go("editor"));
$("toggleLog").addEventListener("click", () => go("logger"));

/* ---------- editor ---------- */

function setMsg(text, kind = "") {
  $("msg").className = kind;
  $("msg").textContent = text;
}

function isDirty() { return $("json").value !== savedText; }

function updateDirtyHint() {
  if (isDirty()) setMsg("Unsaved changes (kept as a draft until you press Save).");
  else setMsg("");
}

async function refreshVersions() {
  const { versions = [] } = await chrome.storage.local.get("versions");
  const sel = $("versions");
  sel.innerHTML = "";
  if (!versions.length) {
    sel.innerHTML = `<option value="">No earlier versions yet</option>`;
    $("restore").disabled = true;
    return;
  }
  $("restore").disabled = false;
  versions.forEach((v, i) => {
    const o = document.createElement("option");
    o.value = i;
    o.textContent = new Date(v.t).toLocaleString();
    sel.appendChild(o);
  });
}

async function prepEditor() {
  const { draftText } = await chrome.storage.local.get("draftText");
  if (draftText && draftText !== savedText) {
    $("json").value = draftText;
    setMsg("Restored your unsaved draft. Press Save to keep it.");
  } else {
    $("json").value = savedText;
    setMsg("");
  }
  refreshVersions();
  const { syncSettings } = await chrome.storage.local.get("syncSettings");
  $("cloudUrl").value = (syncSettings && syncSettings.url) || "";
  $("cloudSheet").value = (syncSettings && syncSettings.sheetUrl) || "";
  $("cloudFolder").value = (syncSettings && syncSettings.folderUrl) || "";
  $("cloudSecret").value = (syncSettings && syncSettings.secret) || "";
}

// auto-save a draft while typing
let draftTimer;
$("json").addEventListener("input", () => {
  updateDirtyHint();
  clearTimeout(draftTimer);
  draftTimer = setTimeout(() => {
    const text = $("json").value;
    if (text !== savedText) chrome.storage.local.set({ draftText: text });
    else chrome.storage.local.remove("draftText");
  }, 400);
});

window.addEventListener("beforeunload", (e) => {
  if (current === "editor" && isDirty()) { e.preventDefault(); e.returnValue = ""; }
});

$("save").addEventListener("click", async () => {
  const text = $("json").value;
  let parsed;
  try { parsed = JSON.parse(text); }
  catch (e) { setMsg("Not saved. Invalid JSON: " + e.message, "err"); return; }

  try {
    const { versions = [] } = await chrome.storage.local.get("versions");
    if (savedText && savedText !== text) {
      versions.unshift({ t: Date.now(), text: savedText });
      versions.length = Math.min(versions.length, MAX_VERSIONS);
    }
    await chrome.storage.local.set({ profileText: text, versions });
    await chrome.storage.local.remove("draftText");

    // read it back to make sure it really was written
    const check = await chrome.storage.local.get("profileText");
    if (check.profileText !== text) throw new Error("read-back mismatch");

    savedText = text;
    data = parsed;
    render();
    refreshVersions();
    enqueueProfile();
    setMsg("Saved and verified.", "ok");
  } catch (e) {
    setMsg("Save failed: " + e.message + ". Use Export to keep a copy.", "err");
  }
});

$("export").addEventListener("click", () => {
  saveBlob(new Blob([savedText], { type: "application/json" }), `job-clipboard-${todayStr()}.json`);
  setMsg(isDirty() ? "Exported your last saved version (not the unsaved edits)." : "Exported.", "ok");
});

$("import").addEventListener("click", () => $("file").click());
$("file").addEventListener("change", async (e) => {
  const f = e.target.files[0];
  e.target.value = "";
  if (!f) return;
  const text = await f.text();
  try { JSON.parse(text); }
  catch (err) { setMsg("Import failed. That file isn't valid JSON: " + err.message, "err"); return; }
  $("json").value = text;
  chrome.storage.local.set({ draftText: text });
  setMsg("Imported into the editor. Review it, then press Save.", "ok");
});

$("restore").addEventListener("click", async () => {
  const { versions = [] } = await chrome.storage.local.get("versions");
  const v = versions[$("versions").value];
  if (!v) return;
  $("json").value = v.text;
  chrome.storage.local.set({ draftText: v.text });
  setMsg("Older version loaded into the editor. Press Save to apply it.", "ok");
});

$("reset").addEventListener("click", () => {
  if (!confirm("Replace the editor contents with the sample data? Nothing is applied until you press Save, and earlier versions are kept.")) return;
  $("json").value = SAMPLE_TEXT;
  chrome.storage.local.set({ draftText: SAMPLE_TEXT });
  setMsg("Sample data loaded into the editor. Press Save to apply it.");
});

/* ---------- resume files (IndexedDB) ---------- */

let dbPromise;
function db() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const r = indexedDB.open("jobclip", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("resumes", { keyPath: "id" });
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  return dbPromise;
}

async function idb(mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction("resumes", mode);
    const req = fn(t.objectStore("resumes"));
    t.oncomplete = () => resolve(req ? req.result : undefined);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}
const idbPut = (rec) => idb("readwrite", (s) => s.put(rec));
const idbGet = (id) => idb("readonly", (s) => s.get(id));
const idbDelete = (id) => idb("readwrite", (s) => s.delete(id));

/* ---------- application logger ---------- */

let apps = [];
let pickedFile = null;
let linkTouched = false;
let skipUrl = "";

async function loadApps() {
  const { applications = [] } = await chrome.storage.local.get("applications");
  apps = applications;
}

function setLogStatus(text, kind = "", undoId = null) {
  const el = $("logStatus");
  el.className = kind;
  el.textContent = text;
  if (undoId) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "undo";
    b.textContent = "Undo";
    b.addEventListener("click", () => undoEntry(undoId));
    el.append(" ", b);
  }
}

async function currentTabUrl() {
  try {
    const [t] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    return t && /^https?:/i.test(t.url || "") ? t.url : "";
  } catch { return ""; }
}

async function syncLinkFromTab(force = false) {
  if (current !== "logger") return;
  if (!force && linkTouched) return;
  const url = await currentTabUrl();
  if (!url) return;
  if (!force && skipUrl && normLink(url) === normLink(skipUrl)) return;
  $("lgLink").value = url;
  checkDupe();
}

chrome.tabs.onActivated.addListener(() => syncLinkFromTab());

function findDupe(link) {
  const n = normLink(link);
  if (!n) return null;
  return apps.find((a) => normLink(a.link) === n) || null;
}

function checkDupe() {
  const d = findDupe($("lgLink").value);
  const el = $("dupe");
  if (d) {
    el.hidden = false;
    el.textContent = `Already logged on ${d.date}: ${d.company}, ${d.role}`;
  } else {
    el.hidden = true;
  }
}

function setFile(f) {
  pickedFile = f || null;
  $("picked").hidden = !pickedFile;
  $("drop").hidden = !!pickedFile;
  $("pickedName").textContent = pickedFile ? pickedFile.name : "";
}

async function prepLogger() {
  await loadApps();
  $("lgDate").value = todayStr();
  linkTouched = false;
  if (!$("lgLink").value) await syncLinkFromTab(true);
  checkDupe();
  $("lgCompany").focus();
}

$("lgLink").addEventListener("input", () => { linkTouched = true; checkDupe(); });
$("useTab").addEventListener("click", () => { linkTouched = false; syncLinkFromTab(true); });

$("drop").addEventListener("click", () => $("lgFile").click());
$("drop").addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("lgFile").click(); }
});
$("lgFile").addEventListener("change", (e) => { setFile(e.target.files[0]); e.target.value = ""; });
$("clearFile").addEventListener("click", () => setFile(null));
$("drop").addEventListener("dragover", (e) => { e.preventDefault(); $("drop").classList.add("over"); });
$("drop").addEventListener("dragleave", () => $("drop").classList.remove("over"));
$("drop").addEventListener("drop", (e) => {
  e.preventDefault();
  $("drop").classList.remove("over");
  const f = e.dataTransfer.files[0];
  if (f) setFile(f);
});

$("logForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const company = $("lgCompany").value.trim();
  const role = $("lgRole").value.trim();
  const link = $("lgLink").value.trim();
  const date = $("lgDate").value;
  if (!company || !role || !date) { setLogStatus("Company, role and date are required.", "err"); return; }

  const dupe = findDupe(link);
  if (dupe && !confirm(`You already logged this link on ${dupe.date} (${dupe.company}, ${dupe.role}). Log it again?`)) return;

  const id = crypto.randomUUID();
  const entry = { id, company, role, link, date, resume: "", loggedAt: Date.now() };
  const file = pickedFile;

  try {
    if (file) {
      entry.resume = resumeFileName(file.name);
      await idbPut({ id, name: entry.resume, type: file.type, blob: file });
    }
    const next = [...apps, entry];
    // keep the previous list as a one-step backup, written in the same call
    await chrome.storage.local.set({ applications: next, applicationsBackup: apps });
    const check = await chrome.storage.local.get("applications");
    if (!check.applications || !check.applications.some((a) => a.id === id)) throw new Error("read-back mismatch");
    apps = next;
  } catch (err) {
    if (file) idbDelete(id).catch(() => {});
    setLogStatus("Not logged: " + err.message, "err");
    return;
  }

  const todayCount = apps.filter((a) => a.date === todayStr()).length;
  setLogStatus(`Logged ${company}, ${role}. ${todayCount} today.`, "ok", id);
  enqueueLog(id);

  $("lgCompany").value = "";
  $("lgRole").value = "";
  $("lgLink").value = "";
  $("dupe").hidden = true;
  setFile(null);
  linkTouched = false;
  skipUrl = link;
  $("lgCompany").focus();
});

async function undoEntry(id) {
  const entry = apps.find((a) => a.id === id);
  if (!entry) return;
  try {
    const next = apps.filter((a) => a.id !== id);
    await chrome.storage.local.set({ applications: next, applicationsBackup: apps });
    apps = next;
    if (entry.resume) await idbDelete(id);
    enqueueUndo(id);
    setLogStatus(`Removed ${entry.company}, ${entry.role}.`, "ok");
    checkDupe();
  } catch (err) {
    setLogStatus("Could not undo: " + err.message, "err");
  }
}

/* ---------- export ---------- */

function selectedApps() {
  const from = $("expFrom").value;
  const to = $("expTo").value;
  return apps
    .filter((a) => (!from || a.date >= from) && (!to || a.date <= to))
    .sort((a, b) => (a.date === b.date ? a.loggedAt - b.loggedAt : a.date < b.date ? -1 : 1));
}

$("expCsv").addEventListener("click", async () => {
  await loadApps();
  const rows = selectedApps();
  if (!rows.length) { setLogStatus("No applications in that range.", "err"); return; }
  saveBlob(new Blob([buildCsv(rows)], { type: "text/csv;charset=utf-8" }), `applications-${todayStr()}.csv`);
  setLogStatus(`Exported ${rows.length} application${rows.length === 1 ? "" : "s"}.`, "ok");
});

$("expZip").addEventListener("click", async () => {
  await loadApps();
  const rows = selectedApps().filter((a) => a.resume);
  if (!rows.length) { setLogStatus("No saved resumes in that range.", "err"); return; }
  setLogStatus("Preparing zip…");
  try {
    const files = [];
    const used = new Set();
    let missing = 0;
    for (const a of rows) {
      const rec = await idbGet(a.id);
      if (!rec) { missing++; continue; }
      let name = a.resume;
      if (used.has(name)) name = name.replace(/(\.[^.]*)?$/, `-${a.id.slice(0, 4)}$1`);
      used.add(name);
      files.push({ name, data: new Uint8Array(await rec.blob.arrayBuffer()) });
    }
    if (!files.length) { setLogStatus("Resume files were not found in browser storage.", "err"); return; }
    saveBlob(makeZip(files), `resumes-${todayStr()}.zip`);
    setLogStatus(`Downloaded ${files.length} resume${files.length === 1 ? "" : "s"}.` +
      (missing ? ` ${missing} not stored in this browser (check your Drive folder).` : ""), "ok");
  } catch (err) {
    setLogStatus("Zip failed: " + err.message, "err");
  }
});

/* ---------- cloud backup (Google Sheets via Apps Script) ---------- */

let syncing = false;
let lastCloudError = "";
let queueChain = Promise.resolve();

// Serialise every read-modify-write of the queue so jobs are never lost
function withQueue(fn) {
  const p = queueChain.then(fn, fn);
  queueChain = p.catch(() => {});
  return p;
}
async function getQueue() {
  const { syncQueue = [] } = await chrome.storage.local.get("syncQueue");
  return syncQueue;
}
const setQueue = (q) => chrome.storage.local.set({ syncQueue: q });

async function cloudConfigured() {
  const { syncSettings } = await chrome.storage.local.get("syncSettings");
  return !!(syncSettings && syncSettings.url && googleId(syncSettings.sheetUrl, "sheet"));
}

async function enqueue(job) {
  if (!(await cloudConfigured())) return;
  await withQueue(async () => {
    const q = await getQueue();
    if (!q.some((j) => j.key === job.key)) { q.push(job); await setQueue(q); }
  });
  processQueue();
}
const enqueueLog = (id) => enqueue({ key: "log:" + id, type: "log", id });
const enqueueProfile = () => enqueue({ key: "profile", type: "profile" });

async function enqueueUndo(id) {
  if (!(await cloudConfigured())) return;
  await withQueue(async () => {
    // drop a not-yet-sent log job for this entry, but always send the removal too (safe if never sent)
    const q = (await getQueue()).filter((j) => j.key !== "log:" + id && j.key !== "undo:" + id);
    q.push({ key: "undo:" + id, type: "undo", id });
    await setQueue(q);
  });
  processQueue();
}

async function cloudCall(payload) {
  const { syncSettings } = await chrome.storage.local.get("syncSettings");
  if (!syncSettings || !syncSettings.url || !googleId(syncSettings.sheetUrl, "sheet")) throw new Error("Cloud backup is not set up");
  const res = await fetch(syncSettings.url, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },   // keeps it a simple request (no preflight)
    body: JSON.stringify({
      token: syncSettings.secret || "",
      sheetId: googleId(syncSettings.sheetUrl, "sheet"),
      folderId: googleId(syncSettings.folderUrl, "folder"),
      ...payload,
    }),
    redirect: "follow",
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); }
  catch { throw new Error("Unexpected reply. Check the Web app is deployed with access set to Anyone."); }
  if (!json.ok) throw new Error(json.error || "Cloud error");
  return json;
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] || "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

async function runJob(job) {
  if (job.type === "log") {
    await loadApps();
    const entry = apps.find((a) => a.id === job.id);
    if (!entry) return;                                   // undone before it was sent
    const payload = {
      action: "logApplication",
      entry: { id: entry.id, date: entry.date, company: entry.company, role: entry.role,
               link: entry.link, resume: entry.resume, loggedAt: entry.loggedAt },
    };
    if (entry.resume) {
      const rec = await idbGet(entry.id);
      if (rec) payload.resume = { name: entry.resume, mime: rec.type, base64: await blobToBase64(rec.blob) };
    }
    await cloudCall(payload);
  } else if (job.type === "undo") {
    await cloudCall({ action: "undoApplication", id: job.id });
  } else if (job.type === "profile") {
    const { profileText } = await chrome.storage.local.get("profileText");
    if (profileText) await cloudCall({ action: "saveProfile", text: profileText });
  }
}

async function processQueue() {
  if (syncing) return;
  syncing = true;
  try {
    if (await cloudConfigured()) {
      while (true) {
        const q = await getQueue();
        if (!q.length) break;
        const job = q[0];
        try {
          await runJob(job);
          lastCloudError = "";
          await withQueue(async () => setQueue((await getQueue()).filter((j) => j.key !== job.key)));
        } catch (e) {
          lastCloudError = e.message || String(e);
          break;
        }
      }
    }
  } finally {
    syncing = false;
    updateCloudStatus();
  }
}

async function updateCloudStatus() {
  const el = $("cloudStatus");
  if (!(await cloudConfigured())) {
    el.className = "";
    el.textContent = "Cloud backup: not set up (Edit > Cloud backup)";
    return;
  }
  const n = (await getQueue()).length;
  if (!n) { el.className = "ok"; el.textContent = "Cloud backup: up to date"; }
  else if (lastCloudError) { el.className = "err"; el.textContent = `Cloud backup: ${n} waiting. ${lastCloudError}`; }
  else { el.className = ""; el.textContent = `Cloud backup: sending ${n}...`; }
}

function setCloudMsg(text, kind = "") {
  $("cloudMsg").className = kind;
  $("cloudMsg").textContent = text;
}

$("cloudSave").addEventListener("click", async () => {
  const url = $("cloudUrl").value.trim();
  const secret = $("cloudSecret").value.trim();
  const sheetUrl = $("cloudSheet").value.trim();
  const folderUrl = $("cloudFolder").value.trim();

  if (!url && !sheetUrl) {   // clearing both turns it off
    await chrome.storage.local.remove(["syncSettings", "syncQueue"]);
    setCloudMsg("Cloud backup turned off.");
    updateCloudStatus();
    return;
  }
  if (!googleId(sheetUrl, "sheet")) {
    setCloudMsg("Paste the link of your Google Sheet (it contains /spreadsheets/d/...).", "err");
    return;
  }
  if (folderUrl && !googleId(folderUrl, "folder")) {
    setCloudMsg("That doesn't look like a Drive folder link (it contains /folders/...). Leave it empty to use an automatic folder.", "err");
    return;
  }
  if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url)) {
    setCloudMsg("Paste the connector URL from your Apps Script deployment. It starts with https://script.google.com and ends with /exec.", "err");
    return;
  }
  setCloudMsg("Connecting...");
  await chrome.storage.local.set({ syncSettings: { url, secret, sheetUrl, folderUrl } });
  let ping;
  try {
    ping = await cloudCall({ action: "ping" });
  } catch (e) {
    setCloudMsg("Could not connect: " + e.message, "err");
    updateCloudStatus();
    return;
  }
  // upload everything that already exists locally (safe to repeat, the script ignores duplicates)
  await loadApps();
  for (const a of apps) await enqueueLog(a.id);
  await enqueueProfile();
  setCloudMsg(`Connected to "${ping.sheetName}". Uploading ${apps.length} existing application${apps.length === 1 ? "" : "s"} and your profile.`, "ok");
});

$("cloudRestore").addEventListener("click", async () => {
  setCloudMsg("Restoring...");
  try {
    await processQueue();                       // send anything pending first
    const res = await cloudCall({ action: "getAll" });
    await loadApps();
    const have = new Set(apps.map((a) => a.id));
    const added = res.applications.filter((r) => !have.has(r.id)).map((r) => ({
      id: r.id, date: r.date, company: r.company, role: r.role, link: r.link,
      resume: r.resume || "", driveUrl: r.driveUrl || "", loggedAt: r.loggedAt || Date.now(),
    }));
    if (added.length) {
      const next = [...apps, ...added];
      await chrome.storage.local.set({ applications: next, applicationsBackup: apps });
      apps = next;
    }
    let profileNote = "No profile found in the cloud.";
    if (res.profile) {
      if (res.profile !== savedText) {
        $("json").value = res.profile;
        chrome.storage.local.set({ draftText: res.profile });
        updateDirtyHint();
        profileNote = "Cloud profile loaded into the editor. Press Save to apply it.";
      } else {
        profileNote = "Profile already matches the cloud.";
      }
    }
    setCloudMsg(`Restored ${added.length} application${added.length === 1 ? "" : "s"}. ${profileNote}`, "ok");
  } catch (e) {
    setCloudMsg("Restore failed: " + e.message, "err");
  }
});

load();
updateCloudStatus();
processQueue();
setInterval(processQueue, 60000);
window.addEventListener("online", processQueue);
