/* Pure helpers: dates, file names, link matching, CSV, ZIP. */

function todayStr(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function slug(s, max = 40) {
  const out = String(s || "")
    .normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max)
    .replace(/-+$/, "");
  return out || "x";
}

// Keeps the name exactly as the user named it and adds ddmmyyyy at the start: "26102026_My Resume.pdf"
function resumeFileName(originalName, when = new Date()) {
  const name = String(originalName || "resume")
    .replace(/[\\/:*?"<>|]/g, "-")   // only characters that are illegal in file names
    .trim() || "resume";
  const p = (n) => String(n).padStart(2, "0");
  const stamp = `${p(when.getDate())}${p(when.getMonth() + 1)}${when.getFullYear()}`;
  return `${stamp}_${name}`;
}

// Normalise a job link so the same posting matches even with #hash, trailing /, or utm_ tracking
function normLink(u) {
  u = String(u || "").trim();
  if (!u) return "";
  try {
    const x = new URL(u);
    x.hash = "";
    for (const k of [...x.searchParams.keys()]) if (/^utm_/i.test(k)) x.searchParams.delete(k);
    return x.origin.toLowerCase() + x.pathname.replace(/\/+$/, "") + x.search;
  } catch {
    return u.toLowerCase().replace(/\/+$/, "");
  }
}

// Accepts a full Google Sheet link, a Drive folder link, or a bare ID, and returns the ID ("" if none)
function googleId(input, kind) {
  const s = String(input || "").trim();
  if (!s) return "";
  const re = kind === "folder" ? /\/folders\/([-\w]{15,})/ : /\/d\/([-\w]{15,})/;
  const m = s.match(re) || s.match(/[?&]id=([-\w]{15,})/);
  if (m) return m[1];
  return /^[-\w]{20,}$/.test(s) ? s : "";
}

function csvCell(v) {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stop spreadsheet formula injection
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function buildCsv(rows) {
  const head = ["Date", "Company", "Role", "Link", "Resume file"];
  const lines = [head, ...rows.map((a) => [a.date, a.company, a.role, a.link, a.resume])];
  return "\ufeff" + lines.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

/* Minimal ZIP writer (no compression, which is fine for PDFs/DOCX) */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function makeZip(files) {
  const enc = new TextEncoder();
  const now = new Date();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const parts = [];
  const central = [];
  let offset = 0;

  for (const f of files) {
    const name = enc.encode(f.name);
    const crc = crc32(f.data);
    const size = f.data.length;

    const local = new Uint8Array(30 + name.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, time, true);
    lv.setUint16(12, date, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, name.length, true);
    lv.setUint16(28, 0, true);
    local.set(name, 30);
    parts.push(local, f.data);

    const cen = new Uint8Array(46 + name.length);
    const cv = new DataView(cen.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, time, true);
    cv.setUint16(14, date, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, name.length, true);
    cv.setUint32(42, offset, true);
    cen.set(name, 46);
    central.push(cen);

    offset += local.length + size;
  }

  const cenSize = central.reduce((a, c) => a + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cenSize, true);
  ev.setUint32(16, offset, true);

  return new Blob([...parts, ...central, end], { type: "application/zip" });
}

if (typeof module !== "undefined") {
  module.exports = { googleId, todayStr, slug, resumeFileName, normLink, csvCell, buildCsv, crc32, makeZip };
}
