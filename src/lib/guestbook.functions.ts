import { createServerFn } from "@tanstack/react-start";
import { getSql } from "@/lib/db";
import type {
  BookSnapshot,
  Cover,
  DeskEntry,
  EntryStatus,
  Err,
  FailCode,
  NoteTag,
  PublicEntry,
  Result,
} from "@/lib/guestbook-types";

type EntryRow = {
  id: string;
  authorName: string;
  place: string | null;
  body: string;
  status: string;
  createdAt: string;
  tag: string | null;
  hostReply: string | null;
};

const ENTRY_SQL = `
  select id,
         author_name as "authorName",
         place,
         body,
         status,
         created_at::text as "createdAt",
         tag,
         host_reply as "hostReply"
  from guestbook_entries
`;

function fail(code: FailCode): Err {
  return { ok: false, code };
}

function asStatus(value: string): EntryStatus | null {
  if (value === "pending" || value === "published" || value === "held") return value;
  return null;
}

function asTag(value: string | null): NoteTag | null {
  if (value === "thanks" || value === "visit" || value === "farewell") return value;
  return null;
}

function toDesk(row: EntryRow): DeskEntry | null {
  const status = asStatus(row.status);
  if (!status) return null;
  return {
    id: row.id,
    authorName: row.authorName,
    place: row.place,
    body: row.body,
    createdAt: row.createdAt,
    status,
    tag: asTag(row.tag),
    hostReply: row.hostReply,
  };
}

function toPublic(row: DeskEntry): PublicEntry {
  return {
    id: row.id,
    authorName: row.authorName,
    place: row.place,
    body: row.body,
    createdAt: row.createdAt,
    tag: row.tag,
    hostReply: row.hostReply,
  };
}

function asCount(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
}

function asBool(value: unknown): boolean {
  return value === true || value === 1 || value === "t" || value === "true";
}

async function hashKey(key: string): Promise<string> {
  const { createHash } = await import("node:crypto");
  return createHash("sha256").update(`guest-ledger:v1:${key}`).digest("hex");
}

async function keysMatch(stored: string, key: string): Promise<boolean> {
  const { timingSafeEqual } = await import("node:crypto");
  const given = await hashKey(key);
  const a = Buffer.from(stored);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

function clean(value: string, max: number): string {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max);
}

function hasContact(value: string): boolean {
  const normalized = value.replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(normalized)) return true;
  return /(?:\+?\d[\d\s().-]{6,}\d)/.test(normalized);
}

function readText(input: unknown, key: string): string {
  if (!input || typeof input !== "object" || !(key in input)) return "";
  const value = (input as Record<string, unknown>)[key];
  return typeof value === "string" ? value : "";
}

async function loadRows(): Promise<DeskEntry[]> {
  const sql = await getSql();
  const rows = await sql.query<EntryRow>(
    `${ENTRY_SQL} order by created_at desc limit 120`,
  );
  return rows.flatMap((row) => {
    const entry = toDesk(row);
    return entry ? [entry] : [];
  });
}

async function hostHash(): Promise<string | null> {
  const sql = await getSql();
  const rows = await sql<{ host_key_hash: string | null }>`
    select host_key_hash from guestbook_meta where id = 1
  `;
  return rows[0]?.host_key_hash ?? null;
}

async function requireHost(key: string): Promise<FailCode | null> {
  const phrase = key.trim();
  if (phrase.length < 4 || phrase.length > 48) return "KEY";
  const stored = await hostHash();
  if (!stored) return "UNCLAIMED";
  if (!(await keysMatch(stored, phrase))) return "BAD_KEY";
  return null;
}

export const getBook = createServerFn({ method: "GET" }).handler(async (): Promise<BookSnapshot> => {
  const sql = await getSql();
  const rows = await sql.query<EntryRow>(
    `${ENTRY_SQL} where status = 'published' order by created_at desc limit 80`,
  );
  const published = await sql<{ n: number }>`
    select count(*)::int as n from guestbook_entries where status = 'published'
  `;
  const pending = await sql<{ n: number }>`
    select count(*)::int as n from guestbook_entries where status = 'pending'
  `;
  const meta = await sql<{ claimed: boolean; houseName: string | null; welcome: string | null }>`
    select host_key_hash is not null as claimed,
           house_name as "houseName",
           welcome
    from guestbook_meta where id = 1
  `;
  const desk = [...rows].reverse().flatMap((row) => {
    const entry = toDesk(row);
    return entry ? [toPublic(entry)] : [];
  });
  const cover: Cover = {
    houseName: meta[0]?.houseName || null,
    welcome: meta[0]?.welcome || null,
  };
  return {
    entries: desk,
    publishedCount: asCount(published[0]?.n),
    pendingCount: asCount(pending[0]?.n),
    hostClaimed: asBool(meta[0]?.claimed),
    cover,
  };
});

export const signBook = createServerFn({ method: "POST" })
  .validator((input: unknown) => ({
    authorName: readText(input, "authorName"),
    place: readText(input, "place"),
    body: readText(input, "body"),
    tag: readText(input, "tag"),
  }))
  .handler(async ({ data }): Promise<Result<{ id: string }>> => {
    const authorName = clean(data.authorName, 40);
    const place = clean(data.place, 40);
    const body = clean(data.body, 480);
    const tag = asTag(data.tag);
    if (authorName.length < 2) return fail("NAME");
    if (data.place.trim().length > 0 && place.length < 1) return fail("PLACE");
    if (body.length < 8) return fail("BODY");
    if (hasContact(`${authorName}\n${place}\n${body}`)) return fail("CONTACT");

    const sql = await getSql();
    const recent = await sql<{ n: number }>`
      select count(*)::int as n
      from guestbook_entries
      where created_at > now() - interval '10 minutes'
    `;
    if (asCount(recent[0]?.n) >= 8) return fail("RATE");

    const dup = await sql<{ id: string }>`
      select id from guestbook_entries
      where body = ${body} and created_at > now() - interval '2 days'
      limit 1
    `;
    if (dup.length > 0) return fail("DUPLICATE");

    const id = crypto.randomUUID();
    await sql`
      insert into guestbook_entries (id, author_name, place, body, status, tag, reviewed_at)
      values (${id}, ${authorName}, ${place || null}, ${body}, 'published', ${tag}, now())
    `;
    return { ok: true, id };
  });

export const entryStatus = createServerFn({ method: "GET" })
  .validator((input: unknown) => ({ id: readText(input, "id") }))
  .handler(async ({ data }): Promise<Result<{ status: EntryStatus }>> => {
    if (!/^[0-9a-f-]{36}$/i.test(data.id) && !data.id.startsWith("seed-")) {
      return fail("NOT_FOUND");
    }
    const sql = await getSql();
    const rows = await sql<{ status: string }>`
      select status from guestbook_entries where id = ${data.id}
    `;
    const status = rows[0] ? asStatus(rows[0].status) : null;
    if (!status) return fail("NOT_FOUND");
    return { ok: true, status };
  });

export const claimHost = createServerFn({ method: "POST" })
  .validator((input: unknown) => ({ hostKey: readText(input, "hostKey") }))
  .handler(async ({ data }): Promise<Result<{ entries: DeskEntry[] }>> => {
    const phrase = data.hostKey.trim();
    if (phrase.length < 4 || phrase.length > 48) return fail("KEY");
    const sql = await getSql();
    const hash = await hashKey(phrase);
    const claimed = await sql<{ id: number }>`
      update guestbook_meta
      set host_key_hash = ${hash}, claimed_at = now()
      where id = 1 and host_key_hash is null
      returning id
    `;
    if (claimed.length === 0) return fail("TAKEN");
    return { ok: true, entries: await loadRows() };
  });

export const openDesk = createServerFn({ method: "POST" })
  .validator((input: unknown) => ({ hostKey: readText(input, "hostKey") }))
  .handler(async ({ data }): Promise<Result<{ entries: DeskEntry[] }>> => {
    const denied = await requireHost(data.hostKey);
    if (denied) return fail(denied);
    return { ok: true, entries: await loadRows() };
  });

export const reviewEntry = createServerFn({ method: "POST" })
  .validator((input: unknown) => ({
    hostKey: readText(input, "hostKey"),
    id: readText(input, "id"),
    action: readText(input, "action"),
  }))
  .handler(async ({ data }): Promise<Result<{ entries: DeskEntry[] }>> => {
    const denied = await requireHost(data.hostKey);
    if (denied) return fail(denied);
    const next = data.action === "publish" ? "published" : data.action === "hold" ? "held" : null;
    if (!next) return fail("INVALID");
    const sql = await getSql();
    const updated = await sql<{ id: string }>`
      update guestbook_entries
      set status = ${next}, reviewed_at = now()
      where id = ${data.id}
      returning id
    `;
    if (updated.length === 0) return fail("NOT_FOUND");
    return { ok: true, entries: await loadRows() };
  });

export const setCover = createServerFn({ method: "POST" })
  .validator((input: unknown) => ({
    hostKey: readText(input, "hostKey"),
    houseName: readText(input, "houseName"),
    welcome: readText(input, "welcome"),
  }))
  .handler(async ({ data }): Promise<Result<{ cover: Cover }>> => {
    const denied = await requireHost(data.hostKey);
    if (denied) return fail(denied);
    const houseName = clean(data.houseName, 40);
    const welcome = clean(data.welcome, 160);
    if (houseName.length > 0 && houseName.length < 2) return fail("COVER");
    if (hasContact(`${houseName}\n${welcome}`)) return fail("CONTACT");
    const sql = await getSql();
    await sql`
      update guestbook_meta
      set house_name = ${houseName || null}, welcome = ${welcome || null}
      where id = 1
    `;
    return { ok: true, cover: { houseName: houseName || null, welcome: welcome || null } };
  });

export const setReply = createServerFn({ method: "POST" })
  .validator((input: unknown) => ({
    hostKey: readText(input, "hostKey"),
    id: readText(input, "id"),
    reply: readText(input, "reply"),
  }))
  .handler(async ({ data }): Promise<Result<{ entries: DeskEntry[] }>> => {
    const denied = await requireHost(data.hostKey);
    if (denied) return fail(denied);
    const reply = clean(data.reply, 160);
    if (hasContact(reply)) return fail("CONTACT");
    const sql = await getSql();
    const updated = await sql<{ id: string }>`
      update guestbook_entries
      set host_reply = ${reply || null}
      where id = ${data.id}
      returning id
    `;
    if (updated.length === 0) return fail("NOT_FOUND");
    return { ok: true, entries: await loadRows() };
  });
