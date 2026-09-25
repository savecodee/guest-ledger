import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Feather } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Shell } from "@/components/guestbook/chrome";
import { errorText, type Copy } from "@/lib/copy";
import { getBook, signBook } from "@/lib/guestbook.functions";
import type { NoteTag, PublicEntry } from "@/lib/guestbook-types";
import { formatCount, formatWhen, useLang } from "@/lib/use-lang";

const RECEIPT_KEY = "guest-ledger-receipt";
const PAGE = 4;
const TAGS = ["thanks", "visit", "farewell"] as const;

export const Route = createFileRoute("/")({
  loader: () => getBook(),
  component: Home,
});

function lastPage(count: number) {
  return Math.max(0, Math.ceil(count / PAGE) - 1);
}

function tagText(t: Copy, tag: NoteTag) {
  if (tag === "thanks") return t.tagThanks;
  if (tag === "visit") return t.tagVisit;
  return t.tagFarewell;
}

function Note({
  entry,
  stamped,
  stampPlay,
  lang,
  t,
}: {
  entry: PublicEntry;
  stamped: boolean;
  stampPlay: boolean;
  lang: "ar" | "en";
  t: Copy;
}) {
  const meta = [entry.place, entry.tag ? tagText(t, entry.tag) : null].filter(Boolean).join(" · ");
  return (
    <li id={`entry-${entry.id}`} className="border-b border-line py-4 last:border-b-0">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p className="display text-2xl leading-none">{entry.authorName}</p>
        <span className="flex items-center gap-2">
          {stamped ? <span className={stampPlay ? "stamp stamp-land" : "stamp"}>{t.stamp}</span> : null}
          <time className="text-sm text-muted" dateTime={entry.createdAt}>
            {formatWhen(entry.createdAt, lang)}
          </time>
        </span>
      </div>
      {meta ? <p className="mt-1 text-sm text-seal">{meta}</p> : null}
      <p className="mt-3 text-lg leading-relaxed break-words">{entry.body}</p>
      {entry.hostReply ? (
        <p className="host-note text-base leading-relaxed break-words">
          <span className="text-seal">{t.hostSigned}. </span>
          {entry.hostReply}
        </p>
      ) : null}
    </li>
  );
}

function Home() {
  const book = Route.useLoaderData();
  const router = useRouter();
  const { lang, t, setLang } = useLang();
  const sign = useServerFn(signBook);
  const [authorName, setAuthorName] = useState("");
  const [place, setPlace] = useState("");
  const [body, setBody] = useState("");
  const [tag, setTag] = useState<NoteTag | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [writing, setWriting] = useState(false);
  const [landedId, setLandedId] = useState<string | null>(null);
  const [flipId, setFlipId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | NoteTag>("all");
  const [pageIndex, setPageIndex] = useState(() => lastPage(book.entries.length));
  const restored = useRef(false);
  const scrolledFor = useRef<string | null>(null);

  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    const saved = sessionStorage.getItem(RECEIPT_KEY);
    if (!saved) return;
    setLandedId(saved);
    const index = book.entries.findIndex((entry) => entry.id === saved);
    if (index >= 0) setPageIndex(Math.floor(index / PAGE));
  }, [book.entries]);

  useEffect(() => {
    if (!flipId || scrolledFor.current === flipId) return;
    let tries = 0;
    let timer = 0;
    const look = () => {
      const node = document.getElementById(`entry-${flipId}`);
      if (node) {
        scrolledFor.current = flipId;
        node.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      if (tries < 8) {
        tries += 1;
        timer = window.setTimeout(look, 120);
      }
    };
    timer = window.setTimeout(look, 60);
    return () => window.clearTimeout(timer);
  }, [flipId, pageIndex, book.entries]);

  const filtered =
    filter === "all" ? book.entries : book.entries.filter((entry) => entry.tag === filter);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE));
  const page = Math.min(pageIndex, pageCount - 1);
  const slice = filtered.slice(page * PAGE, page * PAGE + PAGE);
  const house = book.cover.houseName || t.name;
  const welcome = book.cover.welcome || t.lede;
  const countLabel = t.count(formatCount(book.publishedCount, lang));
  const showTurn = flipId !== null && slice.some((entry) => entry.id === flipId);

  function openWrite() {
    setWriting(true);
    setError("");
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: "smooth" });
      document.getElementById("author")?.focus();
    });
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await sign({ data: { authorName, place, body, tag: tag ?? "" } });
      if (!result.ok) {
        setError(errorText(lang, result.code));
        return;
      }
      sessionStorage.setItem(RECEIPT_KEY, result.id);
      setLandedId(result.id);
      setFlipId(result.id);
      scrolledFor.current = null;
      setFilter("all");
      setPageIndex(lastPage(book.entries.length + 1));
      setWriting(false);
      setAuthorName("");
      setPlace("");
      setBody("");
      setTag(null);
      await router.invalidate();
    } catch {
      setError(t.genericErr);
    } finally {
      setBusy(false);
    }
  }

  function chooseFilter(next: "all" | NoteTag) {
    const count =
      next === "all" ? book.entries.length : book.entries.filter((entry) => entry.tag === next).length;
    setFilter(next);
    setPageIndex(lastPage(count));
  }

  const pages = (
    <section className={`leaf leaf-end ${writing ? "hidden lg:block" : ""}`} aria-label={t.book}>
      <span className="dog-ear" aria-hidden="true" />
      <div className="leaf-pad flex h-full flex-col gap-4">
        <div className="flex gap-2 overflow-x-auto" role="tablist" aria-label={t.tagLabel}>
          {(
            [
              ["all", t.filterAll],
              ["thanks", t.tagThanks],
              ["visit", t.tagVisit],
              ["farewell", t.tagFarewell],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={filter === id}
              className={
                filter === id
                  ? "h-11 shrink-0 rounded-full bg-ink px-4 text-sm text-sheet"
                  : "h-11 shrink-0 rounded-full border border-line bg-paper px-4 text-sm"
              }
              onClick={() => chooseFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>
        {landedId && slice.some((entry) => entry.id === landedId) ? (
          <p className="text-sm text-seal">{t.yourLine}</p>
        ) : null}
        {slice.length === 0 ? (
          <p className="text-muted">{filtered.length === 0 && book.entries.length > 0 ? t.noMatch : t.empty}</p>
        ) : (
          <ol key={`${filter}-${page}-${showTurn ? "turn" : "rest"}`} className={showTurn ? "page-turn flex flex-col" : "rise flex flex-col"}>
            {slice.map((entry) => (
              <Note
                key={entry.id}
                entry={entry}
                stamped={entry.id === landedId}
                stampPlay={entry.id === flipId}
                lang={lang}
                t={t}
              />
            ))}
          </ol>
        )}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-2">
          <p className="text-sm text-muted tabular-nums">
            {t.pageOf(formatCount(page + 1, lang), formatCount(pageCount, lang))}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="inline-flex h-11 items-center rounded-full border border-line bg-paper px-4 text-sm disabled:opacity-40"
              disabled={page <= 0}
              onClick={() => setPageIndex(page - 1)}
            >
              {t.prev}
            </button>
            <button
              type="button"
              className="inline-flex h-11 items-center rounded-full border border-line bg-paper px-4 text-sm disabled:opacity-40"
              disabled={page >= pageCount - 1}
              onClick={() => setPageIndex(page + 1)}
            >
              {t.next}
            </button>
            <button
              type="button"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-seal px-4 text-sm text-sheet lg:hidden"
              onClick={openWrite}
            >
              <Feather className="size-4" aria-hidden="true" />
              {t.writeLine}
            </button>
          </div>
        </div>
      </div>
    </section>
  );

  return (
    <Shell t={t} lang={lang} onLang={setLang} houseName={book.cover.houseName}>
      <main className="book">
        <div className="book-spread">
          <section className={`leaf leaf-start ${writing ? "" : "hidden lg:block"}`}>
            <div className="leaf-pad flex flex-col gap-5">
              <button
                type="button"
                className="self-start text-sm text-muted underline-offset-4 hover:underline lg:hidden"
                onClick={() => setWriting(false)}
              >
                {t.backToBook}
              </button>
              <div className="flex flex-col gap-2">
                <p className="text-sm text-seal">{t.kicker}</p>
                <h1 className="display text-4xl leading-tight sm:text-5xl">{house}</h1>
                <p className="text-muted">{welcome}</p>
              </div>
              <p className="text-sm text-muted">{countLabel}</p>
              <form className="flex flex-col gap-4" onSubmit={onSubmit}>
                <label className="flex flex-col gap-1.5 text-sm" htmlFor="author">
                  {t.author}
                  <input
                    id="author"
                    className="field"
                    name="author"
                    autoComplete="name"
                    maxLength={40}
                    placeholder={t.authorPh}
                    value={authorName}
                    onChange={(event) => setAuthorName(event.target.value)}
                    required
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-sm" htmlFor="place">
                  <span className="flex items-baseline justify-between gap-3">
                    {t.place}
                    <span className="text-muted">{t.optional}</span>
                  </span>
                  <input
                    id="place"
                    className="field"
                    name="place"
                    maxLength={40}
                    placeholder={t.placePh}
                    value={place}
                    onChange={(event) => setPlace(event.target.value)}
                  />
                </label>
                <fieldset className="flex flex-col gap-2">
                  <legend className="text-sm">
                    {t.tagLabel} <span className="text-muted">{t.optional}</span>
                  </legend>
                  <div className="grid grid-cols-3 gap-2">
                    {TAGS.map((id) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={tag === id}
                        className={
                          tag === id
                            ? "h-11 rounded-full bg-seal text-sm text-sheet"
                            : "h-11 rounded-full border border-line bg-paper text-sm"
                        }
                        onClick={() => setTag((current) => (current === id ? null : id))}
                      >
                        {tagText(t, id)}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <label className="flex flex-col gap-1.5 text-sm" htmlFor="body">
                  {t.body}
                  <textarea
                    id="body"
                    className="field"
                    name="body"
                    maxLength={480}
                    placeholder={t.bodyPh}
                    value={body}
                    onChange={(event) => setBody(event.target.value)}
                    required
                  />
                </label>
                {error ? (
                  <p className="text-sm text-seal" role="alert">
                    {error}
                  </p>
                ) : null}
                <button
                  type="submit"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-seal px-5 text-sheet disabled:opacity-60"
                  disabled={busy}
                >
                  <Feather className="size-4" aria-hidden="true" />
                  {busy ? t.submitting : t.submit}
                </button>
              </form>
            </div>
          </section>

          <div className="spine hidden lg:block" aria-hidden="true" />
          {pages}
        </div>
      </main>
    </Shell>
  );
}
