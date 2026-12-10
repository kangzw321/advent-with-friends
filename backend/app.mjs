import { randomBytes } from "node:crypto";

const encoder = new TextEncoder();
const now = () => new Date().toISOString();
const clean = (value, max) => String(value ?? "").trim().slice(0, max);
const tokenOf = (value) => String(value ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
const codeOf = (token) => `${token.slice(0, 5)}-${token.slice(5)}`;
const json = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
const error = (code, message, status = 400) => json({ code, error: code, message }, status);

async function digest(value) {
  const hash = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
function randomToken(length = 10) {
  return randomBytes(32).toString("base64url").replace(/[^a-zA-Z0-9]/g, "").slice(0, length).toUpperCase();
}
async function inputOf(request) {
  try { return await request.json(); } catch { return null; }
}
function localDay(timeZone, date = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
    return Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
  } catch {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
    return Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
  }
}
async function calendarByToken(env, rawToken) {
  const token = tokenOf(rawToken);
  if (token.length !== 10) return null;
  return env.DB.prepare("SELECT * FROM calendars WHERE token=?").bind(token).first();
}
function publicCalendar(calendar, todayDay) {
  const year = Number(calendar.season);
  return {
    id: calendar.id,
    token: calendar.token,
    code: codeOf(calendar.token),
    name: calendar.name,
    owner_name: calendar.owner_name,
    theme: calendar.theme,
    season: year,
    today: Math.max(1, Math.min(24, todayDay)),
    note_count: Number(calendar.note_count || 0),
    doors: Array.from({ length: 24 }, (_, index) => ({
      number: index + 1,
      filled: index < Number(calendar.note_count || 0),
      unlocked: index + 1 <= todayDay || index < Number(calendar.note_count || 0),
    })),
  };
}
function payment(env) {
  const test = env.SHIPSITE_ENVIRONMENT !== "production";
  const key = test ? env.PAYMENT_TEST_SECRET_KEY : env.PAYMENT_SECRET_KEY;
  return { key, mode: key?.startsWith("sk_live_") || key?.startsWith("rk_live_") ? "live" : "test" };
}

export async function handleApi(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;

  if (path === "/api/pay/plan" && request.method === "GET") {
    const { key, mode } = payment(env);
    return json({
      project: env.SHIPSITE_PROJECT_ID || null,
      mode: key ? mode : "test",
      keysBound: Boolean(key),
      products: {},
      tiers: [
        { id: "free", name: "Free", amount: 0, currency: "USD", available: true, limits: { note_characters: 400, notes_per_writer: 5, writers_per_door: 3 } },
        { id: "door_wrap", name: "Door Wrap", amount: 299, currency: "USD", available: Boolean(key && env.PAYMENT_PRICE_DOOR_WRAP) },
        { id: "gold_calendar", name: "Gold Calendar", amount: 699, currency: "USD", available: Boolean(key && env.PAYMENT_PRICE_GOLD_CALENDAR) },
        { id: "gold_bundle", name: "Gold Bundle", amount: 999, currency: "USD", available: Boolean(key && env.PAYMENT_PRICE_GOLD_BUNDLE) },
      ],
    });
  }
  if (path === "/api/pay/status" && request.method === "GET") {
    const { key, mode } = payment(env);
    return json({ project: env.SHIPSITE_PROJECT_ID || null, keysBound: Boolean(key), mode: key ? mode : "test", products: {} });
  }
  if (path === "/api/pay/checkout") {
    if (request.method !== "GET" && request.method !== "POST") return error("method_not_allowed", "Use GET or POST.", 405);
    const { key } = payment(env);
    if (!key) return error("payments_not_connected", "Payments are not connected yet. Every calendar and note remains free.", 503);
    return error("payments_not_configured", "This extra is not available yet.", 503);
  }
  if (path === "/api/pay/webhook") {
    if (request.method !== "POST") return error("method_not_allowed", "Use POST.", 405);
    if (!env.PAYMENT_WEBHOOK_SECRET) return error("webhook_not_connected", "Payment webhooks are not connected.", 503);
    return error("unsupported_provider", "This payment provider is not configured.", 503);
  }
  if (path === "/api/pay/success" && request.method === "GET") {
    const destination = new URL("/", url.origin);
    if (url.searchParams.get("calendar")) destination.searchParams.set("calendar", url.searchParams.get("calendar"));
    if (url.searchParams.get("session_id")) destination.searchParams.set("checkout", "complete");
    return Response.redirect(destination.href, 303);
  }

  if (path === "/api/calendars" && request.method === "POST") {
    const input = await inputOf(request);
    if (!input) return error("invalid_json", "Send a valid JSON request.", 400);
    const name = clean(input.name, 40);
    if (!name) return error("invalid_name", "Give your calendar a name of 1 to 40 characters.", 422);
    const theme = clean(input.theme, 20);
    if (!["classic", "storybook", "midnight"].includes(theme)) return error("invalid_theme", "Choose classic, storybook or midnight.", 422);
    const password = clean(input.manage_password, 120);
    if (password.length < 8) return error("weak_password", "Use a manage password of at least 8 characters.", 422);
    const timeZone = clean(input.timezone, 64) || "UTC";
    const day = localDay(timeZone);
    const token = randomToken(10);
    const salt = randomToken(16);
    const manage_hash = await digest(`${salt}:${password}`);
    const created = now();
    try {
      const result = await env.DB.prepare("INSERT INTO calendars (token,code,name,owner_name,theme,season,start_date,end_date,timezone,manage_hash,manage_salt,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)").bind(token, codeOf(token), name, clean(input.owner_name, 40), theme, day.year, `${day.year}-12-01`, `${day.year}-12-24`, timeZone, manage_hash, salt, created).run();
      const share = new URL(`/c/${token}`, url.origin).href;
      return json({ id: Number(result.meta.last_row_id), token, code: codeOf(token), manage_password: password, share_url: share, calendar_url: share, season: day.year, start_date: `${day.year}-12-01`, end_date: `${day.year}-12-24`, note_count: 0 }, 201);
    } catch {
      return error("create_failed", "The calendar could not be saved. Please try again.", 500);
    }
  }

  const calendarMatch = path.match(/^\/api\/calendars\/([A-Za-z0-9-]+)$/);
  if (calendarMatch && request.method === "GET") {
    const calendar = await calendarByToken(env, calendarMatch[1]);
    if (!calendar) return error("calendar_not_found", "Check all 10 characters, or ask the calendar owner for a fresh link.", 404);
    if (calendar.deleted_at) return error("calendar_deleted", "This calendar was deleted by its owner. You can create a new one for your group.", 410);
    return json(publicCalendar(calendar, Number(localDay(calendar.timezone).day)));
  }
  if (calendarMatch && request.method === "DELETE") {
    const calendar = await calendarByToken(env, calendarMatch[1]);
    if (!calendar || calendar.deleted_at) return error("calendar_not_found", "That calendar is not available.", 404);
    const input = await inputOf(request);
    const password = clean(input?.manage_password, 120);
    if (!password || await digest(`${calendar.manage_salt}:${password}`) !== calendar.manage_hash) return error("invalid_manage_password", "That manage password does not match.", 403);
    await env.DB.prepare("UPDATE calendars SET deleted_at=? WHERE id=?").bind(now(), calendar.id).run();
    return json({ status: "deleted", deleted: true });
  }

  const notesMatch = path.match(/^\/api\/calendars\/([A-Za-z0-9-]+)\/notes$/);
  if (notesMatch && request.method === "GET") {
    const calendar = await calendarByToken(env, notesMatch[1]);
    if (!calendar) return error("calendar_not_found", "That calendar is not available.", 404);
    if (calendar.deleted_at) return error("calendar_deleted", "This calendar was deleted by its owner.", 410);
    const rows = await env.DB.prepare("SELECT n.id,n.door_number,n.writer_name,n.text AS body,n.sticker,n.writer_token,n.created_at,r.body AS reply FROM notes n LEFT JOIN replies r ON r.note_id=n.id WHERE n.calendar_id=? ORDER BY n.door_number,n.id").bind(calendar.id).all();
    return json({ notes: rows.results.map(({ writer_token, ...note }) => ({ ...note, reply: note.reply || null })) });
  }
  if (notesMatch && request.method === "POST") {
    const calendar = await calendarByToken(env, notesMatch[1]);
    if (!calendar || calendar.deleted_at) return error("calendar_not_found", "That calendar is not available.", 404);
    const input = await inputOf(request);
    if (!input) return error("invalid_json", "Send a valid request.", 400);
    const door = Number(input.door_number);
    const text = clean(input.text ?? input.body, 400);
    if (!Number.isInteger(door) || door < 1 || door > 24) return error("invalid_door", "Choose a door from 1 to 24.", 422);
    if (!text) return error("invalid_note", "Write a note of 1 to 400 characters.", 422);
    if (String(input.text ?? input.body ?? "").length > 400) return error("note_too_long", "Keep your note to 400 characters.", 422);
    const day = localDay(calendar.timezone);
    if (Number(day.year) > Number(calendar.season) || (Number(day.year) === Number(calendar.season) && (Number(day.month) > 12 || (Number(day.month) === 12 && Number(day.day) > 24)))) {
      // Notes stay open after December 24 by product promise.
    } else if (door > Number(day.day)) return error("door_locked", "That door has not opened yet in the owner's timezone.", 409);
    const writer = clean(input.writer_token, 80) || randomToken(24);
    const writerCount = await env.DB.prepare("SELECT COUNT(*) AS count FROM notes WHERE calendar_id=? AND writer_token=?").bind(calendar.id, writer).first();
    if (Number(writerCount.count) >= 5) return error("writer_limit", "Each friend can write up to 5 notes in this calendar.", 429);
    const doorCount = await env.DB.prepare("SELECT COUNT(*) AS count FROM notes WHERE calendar_id=? AND door_number=?").bind(calendar.id, door).first();
    if (Number(doorCount.count) >= 3) return error("door_limit", "This door already has notes from 3 friends.", 409);
    const sticker = clean(input.sticker, 24);
    const created = now();
    const result = await env.DB.prepare("INSERT INTO notes (calendar_id,door_number,text,writer_name,sticker,writer_token,created_at) VALUES (?,?,?,?,?,?,?)").bind(calendar.id, door, text, clean(input.writer_name, 40), sticker, writer, created).run();
    const count = Number(calendar.note_count || 0) + 1;
    await env.DB.prepare("UPDATE calendars SET note_count=? WHERE id=?").bind(count, calendar.id).run();
    const share = new URL(`/c/${calendar.token}`, url.origin).href;
    return json({ id: Number(result.meta.last_row_id), status: "created", note_id: Number(result.meta.last_row_id), writer_token: writer, door_number: door, text, body: text, thank_you: "Thank you for making my December brighter.", reciprocity: { checked: input.make_own !== false, create_url: new URL("/#create", url.origin).href, share_url: share } }, 201);
  }

  if (path === "/api/contact" && request.method === "POST") {
    const input = await inputOf(request);
    const email = clean(input?.email, 160).toLowerCase();
    const message = clean(input?.message, 5000);
    if (!/^\S+@\S+\.\S+$/.test(email)) return error("invalid_email", "Enter a valid reply email.", 422);
    if (!message) return error("invalid_message", "Write a message before sending.", 422);
    if (String(input?.message ?? "").length > 5000) return error("message_too_long", "Keep your message to 5,000 characters.", 422);
    await env.DB.prepare("INSERT INTO contact_messages (email,message,created_at) VALUES (?,?,?)").bind(email, message, now()).run();
    return json({ status: "sent", stored: true, reply_email: email }, 201);
  }

  const noteMatch = path.match(/^\/api\/notes\/(\d+)\/(thank-you|reply)$/);
  if (noteMatch && request.method === "POST") {
    const note = await env.DB.prepare("SELECT n.*,c.manage_hash,c.manage_salt FROM notes n JOIN calendars c ON c.id=n.calendar_id WHERE n.id=? AND c.deleted_at IS NULL").bind(Number(noteMatch[1])).first();
    if (!note) return error("note_not_found", "That note is no longer available.", 404);
    const input = await inputOf(request);
    if (!input) return error("invalid_json", "Send a valid request.", 400);
    const bodyText = clean(input.body, 400);
    if (!bodyText) return error("invalid_note", "Write a reply of 1 to 400 characters.", 422);
    if (noteMatch[2] === "thank-you") {
      if (clean(input.writer_token, 80) !== note.writer_token) return error("forbidden", "Only the friend who wrote this note can send a thank-you.", 403);
      await env.DB.prepare("INSERT INTO replies (note_id,body,created_at) VALUES (?,?,?) ON CONFLICT(note_id) DO UPDATE SET body=excluded.body,created_at=excluded.created_at").bind(note.id, bodyText, now()).run();
      return json({ status: "thanked", body: bodyText });
    }
    if (await digest(`${note.manage_salt}:${clean(input.manage_password, 120)}`) !== note.manage_hash) return error("invalid_manage_password", "That manage password does not match.", 403);
    await env.DB.prepare("INSERT INTO replies (note_id,body,created_at) VALUES (?,?,?) ON CONFLICT(note_id) DO UPDATE SET body=excluded.body,created_at=excluded.created_at").bind(note.id, bodyText, now()).run();
    return json({ status: "replied", body: bodyText }, 201);
  }
  return error("not_found", "That API route does not exist.", 404);
}
