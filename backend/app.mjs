const enc = new TextEncoder();
const dec = new TextDecoder();
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const fail = (error, status = 400, extra = {}) => json({ error, ...extra }, status);
const nowIso = () => new Date().toISOString();
const text = (v, max = 500) => String(v ?? "").trim().slice(0, max);
const token = (n = 16) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"[b % 62]).join("");
const code = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");
const normCode = v => String(v ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
const parseDate = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? String(v) : null;
function validZone(zone) { try { new Intl.DateTimeFormat("en", { timeZone: zone }).format(); return zone; } catch { return null; } }
function zonedNow(zone, offset) {
  const d = new Date(Date.now() + Math.max(-7, Math.min(7, Number(offset) || 0)) * 86400000);
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d);
  const get = t => parts.find(p => p.type === t)?.value;
  return { date: `${get("year")}-${get("month")}-${get("day")}`, season: Number(get("year")) };
}
function daysBetween(a, b) { return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000); }
async function digest(value, salt) {
  const key = await crypto.subtle.importKey("raw", enc.encode(value), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: enc.encode(salt), iterations: 120000, hash: "SHA-256" }, key, 256);
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}
async function verified(row, password, env) {
  if (!row || !password) return false;
  const legacy = row.owner_salt ? await digest(password, row.owner_salt) : await digest(password, "legacy");
  if (legacy === row.owner_hash) return true;
  const key = await crypto.subtle.importKey("raw", enc.encode(password), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`advent-owner-v1:${row.calendar_token}:${env.OWNER_SECRET || "adventwithfriends"}`));
  return btoa(String.fromCharCode(...new Uint8Array(sig))) === row.owner_hash;
}
async function ownerHash(password, calendarToken, env) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(`advent-owner-v1:${calendarToken}:${env.OWNER_SECRET || "adventwithfriends"}`));
  return btoa(String.fromCharCode(...new Uint8Array(sig)));
}
const getCalendar = async (db, key) => db.prepare("SELECT * FROM calendars WHERE calendar_token=? OR (code IS NOT NULL AND code=?)").bind(key, normCode(key)).first();
function ownerPassword(req, body) { return text(body?.managePassword || body?.password || req.headers.get("x-manage-password") || (req.headers.get("authorization")?.replace(/^Bearer\s+/i, "")), 200); }
async function publicCalendar(row, env, request, managePassword = "") {
  const today = zonedNow(row.timezone, request.headers.get("x-shipsite-date-offset")).date;
  const elapsed = daysBetween(row.start_date, today);
  const owned = managePassword ? await verified(row, managePassword, env) : false;
  const notes = await env.DB.prepare("SELECT id,door,content,author_name,anonymous,sticker,theme FROM notes WHERE calendar_id=? ORDER BY door,created_at").bind(row.id).all();
  const doors = Array.from({ length: 24 }, (_, i) => {
    const day = i + 1;
    const open = row.deleted_at ? false : (row.season < Number(today.slice(0, 4)) || (elapsed >= i && elapsed < 24) || (elapsed >= 24 && row.deadline_at && today <= row.deadline_at.slice(0, 10)));
    const dayNotes = notes.results.filter(n => n.door === day);
    return { day, open, filled: dayNotes.length > 0, noteCount: dayNotes.length, notes: owned && open ? dayNotes.map(n => ({ id: n.id, content: n.content, author: n.anonymous ? "Anonymous" : n.author_name, sticker: n.sticker, theme: n.theme })) : [] };
  });
  return { token: row.calendar_token, name: row.name, theme: row.theme, code: row.code, season: row.season, timeZone: row.timezone, startDate: row.start_date, endDate: row.end_date, deleted: Boolean(row.deleted_at), owner: owned, filledCount: notes.results.length, doors };
}
async function createCalendar(request, env, body = null) {
  body ||= await request.json().catch(() => ({}));
  const name = text(body.name || body.calendarName, 80);
  if (name.length < 2) return fail("Enter a calendar name with at least 2 characters");
  const season = Math.max(2020, Math.min(2200, Number(body.season) || zonedNow("UTC", request.headers.get("x-shipsite-date-offset")).season));
  const zone = validZone(text(body.timeZone || body.timezone, 80) || "UTC") || "UTC";
  const start = parseDate(body.startDate || body.start_date) || `${season}-12-01`;
  const duration = Math.max(1, Math.min(24, Number(body.durationDays) || 24));
  const end = new Date(Date.parse(`${start}T00:00:00Z`) + (duration - 1) * 86400000).toISOString().slice(0, 10);
  const managePassword = token(18);
  const calendarToken = token(18);
  let calendarCode = code();
  for (let i = 0; i < 5 && await env.DB.prepare("SELECT 1 FROM calendars WHERE code=?").bind(calendarCode).first(); i++) calendarCode = code();
  const theme = ["paper", "midnight", "holly"].includes(body.theme) ? body.theme : "paper";
  const id = crypto.randomUUID();
  const deadline = new Date(Date.parse(`${end}T23:59:59Z`) + 86400000).toISOString();
  await env.DB.prepare("INSERT INTO calendars(id,calendar_token,code,name,season,start_date,end_date,deadline_at,timezone,owner_hash,owner_salt,theme) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").bind(id, calendarToken, calendarCode, name, season, start, end, deadline, zone, await ownerHash(managePassword, calendarToken, env), null, theme).run();
  return json({ token: calendarToken, calendarToken, code: calendarCode, managePassword, calendar: await publicCalendar(await getCalendar(env.DB, calendarToken), env, request), url: `/c/${calendarToken}` }, 201);
}
async function postNote(request, env, calendarToken) {
  const row = await getCalendar(env.DB, calendarToken);
  if (!row || row.deleted_at) return fail("This calendar has been deleted by its owner.", row ? 410 : 404);
  const body = await request.json().catch(() => ({}));
  const content = text(body.note || body.content, 401);
  if (!content || content.length > 400) return fail("Write a note of 1 to 400 characters");
  const day = Math.max(1, Math.min(24, Number(body.door || body.day) || 0));
  const cal = await publicCalendar(row, env, request);
  if (!cal.doors[day - 1]?.open) return fail("That door is still locked. Choose an open door.", 409);
  const writer = text(body.writerToken, 100) || token(18);
  const count = await env.DB.prepare("SELECT COUNT(*) n FROM notes WHERE calendar_id=? AND writer_token=?").bind(row.id, writer).first();
  if (count.n >= 5) return fail("Each friend can seal up to 5 notes in this calendar.", 409);
  const doorCount = await env.DB.prepare("SELECT COUNT(*) n FROM notes WHERE calendar_id=? AND door=?").bind(row.id, day).first();
  if (doorCount.n >= 3) return fail("Three friends have already written on this door. Choose another open door.", 409);
  const anonymous = Boolean(body.anonymous);
  const authorName = anonymous ? null : text(body.authorName || body.friendName, 60);
  if (!anonymous && authorName.length < 2) return fail("Add your name or send anonymously");
  const noteId = crypto.randomUUID();
  await env.DB.prepare("INSERT INTO notes(id,calendar_id,door,content,author_name,anonymous,writer_token,sticker,theme) VALUES(?,?,?,?,?,?,?,?,?)").bind(noteId, row.id, day, content, authorName, anonymous ? 1 : 0, writer, text(body.sticker, 30), text(body.theme, 30) || row.theme).run();
  return json({ noteId, writerToken: writer, door: day, calendar: await publicCalendar(row, env, request), thankYou: `I added a note to your ${row.name} calendar. I'd love to open one from you too!` }, 201);
}
export async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, "") || "/";
  if (request.method === "OPTIONS") return json({}, 204);
  if (path === "/api/health") return json({ ok: true });
  if (path === "/api/calendars" && request.method === "POST") return createCalendar(request, env);
  let match = path.match(/^\/api\/calendars\/code\/([^/]+)$/);
  if (match && request.method === "GET") {
    const row = await getCalendar(env.DB, decodeURIComponent(match[1]));
    if (!row) return fail("not-found", 404, { message: "We could not find a calendar with that code. Check each letter and number and try again." });
    return json({ calendar: await publicCalendar(row, env, request) });
  }
  match = path.match(/^\/api\/calendars\/([^/]+)$/);
  if (match && request.method === "GET") {
    const row = await getCalendar(env.DB, decodeURIComponent(match[1]));
    if (!row) return fail("not-found", 404);
    return json({ calendar: await publicCalendar(row, env, request, ownerPassword(request, null)) });
  }
  if (match && request.method === "DELETE") {
    const body = await request.json().catch(() => ({}));
    const row = await getCalendar(env.DB, decodeURIComponent(match[1]));
    if (!row || row.deleted_at) return fail("Calendar not found", 404);
    if (!await verified(row, ownerPassword(request, body), env)) return fail("Manage password doesn't match", 403);
    await env.DB.batch([env.DB.prepare("DELETE FROM notes WHERE calendar_id=?").bind(row.id), env.DB.prepare("UPDATE calendars SET deleted_at=? WHERE id=?").bind(nowIso(), row.id)]);
    return json({ deleted: true });
  }
  match = path.match(/^\/api\/calendars\/([^/]+)\/notes$/);
  if (match && request.method === "POST") return postNote(request, env, decodeURIComponent(match[1]));
  match = path.match(/^\/api\/calendars\/([^/]+)\/my-notes$/);
  if (match && request.method === "GET") {
    const row = await getCalendar(env.DB, decodeURIComponent(match[1]));
    const writer = request.headers.get("x-writer-token");
    if (!row || !writer) return json({ notes: [] });
    const notes = await env.DB.prepare("SELECT id,door,content,author_name,anonymous,sticker,theme,created_at FROM notes WHERE calendar_id=? AND writer_token=? ORDER BY created_at").bind(row.id, writer).all();
    return json({ notes: notes.results });
  }
  match = path.match(/^\/api\/notes\/([^/]+)\/thank-you$/);
  if (match && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    const note = await env.DB.prepare("SELECT n.*,c.name,c.calendar_token,c.deleted_at FROM notes n JOIN calendars c ON c.id=n.calendar_id WHERE n.id=?").bind(match[1]).first();
    if (!note || note.deleted_at || !body.writerToken || body.writerToken !== note.writer_token) return fail("Note not found", 404);
    if (text(body.message, 2000).length > 400) return fail("Thank-you message must be 400 characters or fewer");
    await env.DB.prepare("UPDATE notes SET thank_you=?,thanked_at=? WHERE id=?").bind(text(body.message, 400) || `I added a note to your ${note.name} calendar. I'd love to open one from you too!`, nowIso(), note.id).run();
    return json({ saved: true });
  }
  match = path.match(/^\/api\/notes\/([^/]+)\/report$/);
  if (match && request.method === "POST") {
    const note = await env.DB.prepare("SELECT id FROM notes WHERE id=?").bind(match[1]).first();
    if (!note) return fail("Note not found", 404);
    await env.DB.prepare("UPDATE notes SET flagged=1 WHERE id=?").bind(note.id).run();
    return json({ reported: true });
  }
  if (path === "/api/contact" && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    const email = text(body.email, 254).toLowerCase();
    const message = text(body.message, 10000);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Enter a valid email address");
    if (message.length < 5) return fail("Write a message so we know how to help.");
    const ip = request.headers.get("cf-connecting-ip") || "unknown";
    const recent = await env.DB.prepare("SELECT COUNT(*) n FROM contact_messages WHERE ip_hash=? AND created_at>?").bind(await digest(ip, "contact"), new Date(Date.now() - 3600000).toISOString()).first();
    if (recent.n >= 5) return fail("Too many messages. Please try again in an hour.", 429);
    await env.DB.prepare("INSERT INTO contact_messages(id,email,message,page_url,referrer,ip_hash) VALUES(?,?,?,?,?,?)").bind(crypto.randomUUID(), email, message, text(body.pageUrl, 500), text(body.calendarCode, 30), await digest(ip, "contact")).run();
    return json({ sent: true, message: "Message sent", email }, 201);
  }
  if (path === "/api/pay/plan") return json({ keysBound: false, mode: "test", project: env.SHIPSITE_PROJECT_ID || null, plans: [], products: [] });
  if (path === "/api/pay/status") return json({ keysBound: false, mode: "test", project: env.SHIPSITE_PROJECT_ID || null, products: [] });
  if (path === "/api/pay/checkout") return fail("Payments are not connected yet", 503);
  if (path === "/api/pay/webhook") return fail("Payments are not connected yet", 503);
  return fail("Not found", 404);
}
