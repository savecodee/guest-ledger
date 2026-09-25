import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Eye, EyeOff, KeyRound } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { BookLink, Shell } from "@/components/guestbook/chrome";
import { errorText } from "@/lib/copy";
import { claimHost, getBook, openDesk, reviewEntry, setCover, setReply } from "@/lib/guestbook.functions";
import type { DeskEntry, EntryStatus } from "@/lib/guestbook-types";
import { formatCount, formatWhen, readHostKey, useLang, writeHostKey } from "@/lib/use-lang";

export const Route = createFileRoute("/desk")({
  loader: () => getBook(),
  component: DeskPage,
});

type Shelf = EntryStatus;

function DeskPage() {
  const snapshot = Route.useLoaderData();
  const router = useRouter();
  const { lang, t, setLang } = useLang();
  const claim = useServerFn(claimHost);
  const open = useServerFn(openDesk);
  const review = useServerFn(reviewEntry);
  const saveCover = useServerFn(setCover);
  const saveReply = useServerFn(setReply);
  const [claimed, setClaimed] = useState(snapshot.hostClaimed);
  const [hostKey, setHostKey] = useState("");
  const [reveal, setReveal] = useState(false);
  const [entries, setEntries] = useState<DeskEntry[] | null>(null);
  const [shelf, setShelf] = useState<Shelf>("published");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const [houseName, setHouseName] = useState(snapshot.cover.houseName ?? "");
  const [welcome, setWelcome] = useState(snapshot.cover.welcome ?? "");
  const [coverNote, setCoverNote] = useState("");
  const [replies, setReplies] = useState<Record<string, string>>({});

  const tried = useRef(false);

  useEffect(() => {
    setClaimed(snapshot.hostClaimed);
    setHouseName(snapshot.cover.houseName ?? "");
    setWelcome(snapshot.cover.welcome ?? "");
  }, [snapshot.hostClaimed, snapshot.cover.houseName, snapshot.cover.welcome]);

  useEffect(() => {
    if (tried.current || !snapshot.hostClaimed) return;
    const saved = readHostKey();
    if (!saved) return;
    tried.current = true;
    setHostKey(saved);
    let cancel = false;
    void open({ data: { hostKey: saved } }).then((result) => {
      if (!cancel && result.ok) setEntries(result.entries);
    });
    return () => {
      cancel = true;
    };
  }, [open, snapshot.hostClaimed]);

  const visible = useMemo(
    () => (entries ?? []).filter((entry) => entry.status === shelf),
    [entries, shelf],
  );

  async function onClaim(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await claim({ data: { hostKey } });
      if (!result.ok) {
        setError(errorText(lang, result.code));
        return;
      }
      writeHostKey(hostKey.trim());
      setEntries(result.entries);
      setClaimed(true);
      await router.invalidate();
    } catch {
      setError(t.genericErr);
    } finally {
      setBusy(false);
    }
  }

  async function onUnlock(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await open({ data: { hostKey } });
      if (!result.ok) {
        setError(errorText(lang, result.code));
        return;
      }
      writeHostKey(hostKey.trim());
      setEntries(result.entries);
    } catch {
      setError(t.genericErr);
    } finally {
      setBusy(false);
    }
  }

  async function onReview(id: string, action: "publish" | "hold") {
    setActingId(id);
    setError("");
    try {
      const result = await review({ data: { hostKey, id, action } });
      if (!result.ok) {
        setError(errorText(lang, result.code));
        if (result.code === "BAD_KEY") setEntries(null);
        return;
      }
      setEntries(result.entries);
      await router.invalidate();
    } catch {
      setError(t.genericErr);
    } finally {
      setActingId(null);
    }
  }

  return (
    <Shell t={t} lang={lang} onLang={setLang} houseName={snapshot.cover.houseName}>
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        <div className="flex flex-col gap-2">
          <BookLink label={t.book} />
          <p className="text-sm text-seal">{t.deskKicker}</p>
          <h1 className="display text-4xl leading-tight">{t.deskTitle}</h1>
          <p className="text-muted">{entries ? t.deskLede : claimed ? t.unlockLede : t.claimLede}</p>
        </div>

        {entries ? (
          <section className="flex flex-col gap-4">
            <form
              className="sheet flex flex-col gap-3 p-5"
              onSubmit={async (event) => {
                event.preventDefault();
                setBusy(true);
                setError("");
                setCoverNote("");
                try {
                  const result = await saveCover({ data: { hostKey, houseName, welcome } });
                  if (!result.ok) {
                    setError(errorText(lang, result.code));
                    return;
                  }
                  setCoverNote(t.coverSaved);
                  await router.invalidate();
                } catch {
                  setError(t.genericErr);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label className="flex flex-col gap-1.5 text-sm" htmlFor="house-name">
                {t.coverHouse}
                <input
                  id="house-name"
                  className="field"
                  maxLength={40}
                  value={houseName}
                  onChange={(event) => setHouseName(event.target.value)}
                />
              </label>
              <label className="flex flex-col gap-1.5 text-sm" htmlFor="welcome">
                {t.coverWelcome}
                <textarea
                  id="welcome"
                  className="field short"
                  maxLength={160}
                  value={welcome}
                  onChange={(event) => setWelcome(event.target.value)}
                />
              </label>
              <button
                type="submit"
                className="inline-flex h-11 items-center self-start rounded-full bg-ink px-4 text-sm text-sheet disabled:opacity-60"
                disabled={busy}
              >
                {busy ? t.savingCover : t.saveCover}
              </button>
              {coverNote ? <p className="text-sm text-muted">{coverNote}</p> : null}
            </form>
            <div className="grid grid-cols-3 gap-2" role="tablist">
              {(
                [
                  ["pending", t.pendingTab],
                  ["published", t.publishedTab],
                  ["held", t.heldTab],
                ] as const
              ).map(([id, label]) => {
                const n = entries.filter((entry) => entry.status === id).length;
                const selected = shelf === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    className={
                      selected
                        ? "h-11 rounded-full bg-ink text-sm text-sheet"
                        : "h-11 rounded-full border border-line bg-sheet text-sm text-ink"
                    }
                    onClick={() => setShelf(id)}
                  >
                    {label} · {formatCount(n, lang)}
                  </button>
                );
              })}
            </div>
            {error ? (
              <p className="text-sm text-seal" role="alert">
                {error}
              </p>
            ) : null}
            {visible.length === 0 ? (
              <p className="sheet p-6 text-muted">{t.emptyQueue}</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {visible.map((entry) => (
                  <li key={entry.id} className="sheet flex flex-col gap-3 p-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="display text-2xl leading-none">{entry.authorName}</p>
                      <time className="text-sm text-muted" dateTime={entry.createdAt}>
                        {formatWhen(entry.createdAt, lang)}
                      </time>
                    </div>
                    {entry.place ? <p className="text-sm text-seal">{entry.place}</p> : null}
                    <p className="text-lg leading-relaxed break-words">{entry.body}</p>
                    <label className="flex flex-col gap-1.5 text-sm" htmlFor={`reply-${entry.id}`}>
                      {t.replyLabel}
                      <input
                        id={`reply-${entry.id}`}
                        className="field"
                        maxLength={160}
                        placeholder={t.replyPh}
                        value={replies[entry.id] ?? entry.hostReply ?? ""}
                        onChange={(event) =>
                          setReplies((current) => ({ ...current, [entry.id]: event.target.value }))
                        }
                      />
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="inline-flex h-11 items-center rounded-full border border-line bg-sheet px-4 text-sm disabled:opacity-60"
                        disabled={actingId === entry.id}
                        onClick={async () => {
                          setActingId(entry.id);
                          setError("");
                          try {
                            const result = await saveReply({
                              data: {
                                hostKey,
                                id: entry.id,
                                reply: replies[entry.id] ?? entry.hostReply ?? "",
                              },
                            });
                            if (!result.ok) {
                              setError(errorText(lang, result.code));
                              if (result.code === "BAD_KEY") setEntries(null);
                              return;
                            }
                            setEntries(result.entries);
                            await router.invalidate();
                          } catch {
                            setError(t.genericErr);
                          } finally {
                            setActingId(null);
                          }
                        }}
                      >
                        {actingId === entry.id ? t.working : t.saveReply}
                      </button>
                      {entry.status !== "published" ? (
                        <button
                          type="button"
                          className="inline-flex h-11 items-center rounded-full bg-seal px-4 text-sm text-sheet disabled:opacity-60"
                          disabled={actingId === entry.id}
                          onClick={() => onReview(entry.id, "publish")}
                        >
                          {actingId === entry.id ? t.working : t.publish}
                        </button>
                      ) : null}
                      {entry.status !== "held" ? (
                        <button
                          type="button"
                          className="inline-flex h-11 items-center rounded-full border border-line bg-sheet px-4 text-sm disabled:opacity-60"
                          disabled={actingId === entry.id}
                          onClick={() => onReview(entry.id, "hold")}
                        >
                          {actingId === entry.id ? t.working : t.hold}
                        </button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : (
          <form className="sheet flex flex-col gap-4 p-5 sm:p-7" onSubmit={claimed ? onUnlock : onClaim}>
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-full bg-ink text-sheet">
                <KeyRound className="size-4" aria-hidden="true" />
              </span>
              <h2 className="display text-2xl leading-snug">{claimed ? t.unlockTitle : t.claimTitle}</h2>
            </div>
            <label className="flex flex-col gap-1.5 text-sm" htmlFor="host-key">
              {t.keyLabel}
              <span className="relative">
                <input
                  id="host-key"
                  className="field pe-14"
                  type={reveal ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={4}
                  maxLength={48}
                  placeholder={t.keyPh}
                  value={hostKey}
                  onChange={(event) => setHostKey(event.target.value)}
                  required
                />
                <button
                  type="button"
                  className="absolute inset-y-1 end-1 grid w-11 place-items-center rounded-full text-muted"
                  aria-label={reveal ? t.hideKey : t.showKey}
                  onClick={() => setReveal((value) => !value)}
                >
                  {reveal ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </span>
            </label>
            {error ? (
              <p className="text-sm text-seal" role="alert">
                {error}
              </p>
            ) : null}
            <button
              type="submit"
              className="inline-flex h-12 items-center justify-center rounded-full bg-seal px-5 text-sheet disabled:opacity-60"
              disabled={busy}
            >
              {busy ? (claimed ? t.unlocking : t.claiming) : claimed ? t.unlock : t.claim}
            </button>
          </form>
        )}
      </main>
    </Shell>
  );
}
