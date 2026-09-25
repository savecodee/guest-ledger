import { Link } from "@tanstack/react-router";
import { BookOpen, KeyRound, Lamp } from "lucide-react";
import type { ReactNode } from "react";
import type { Copy, Lang } from "@/lib/copy";
import { useLamp } from "@/lib/use-lang";

export function Shell({
  t,
  lang,
  onLang,
  houseName,
  children,
}: {
  t: Copy;
  lang: Lang;
  onLang: (lang: Lang) => void;
  houseName?: string | null;
  children: ReactNode;
}) {
  const { lamp, toggleLamp } = useLamp();
  const title = houseName || t.name;

  return (
    <div className="paper-desk min-h-screen text-ink">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-5 sm:gap-8 sm:px-6 sm:py-10">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="flex min-w-0 items-center gap-3 rounded-full">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-seal font-arabic text-lg text-sheet">
              ض
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="display truncate text-xl leading-none">{title}</span>
              <span className="truncate text-sm text-muted">{houseName ? t.name : t.otherName}</span>
            </span>
          </Link>
          <nav className="flex items-center gap-2">
            <button
              type="button"
              className={
                lamp
                  ? "grid size-11 place-items-center rounded-full bg-seal text-sheet"
                  : "grid size-11 place-items-center rounded-full border border-line bg-sheet text-ink"
              }
              aria-pressed={lamp}
              aria-label={lamp ? t.lampOff : t.lampOn}
              onClick={toggleLamp}
            >
              <Lamp className="size-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="inline-flex h-11 items-center rounded-full border border-line bg-sheet px-4 text-sm text-ink"
              onClick={() => onLang(lang === "ar" ? "en" : "ar")}
            >
              {t.switchLang}
            </button>
            <Link
              to="/desk"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-4 text-sm text-sheet"
            >
              <KeyRound className="size-4" aria-hidden="true" />
              {t.desk}
            </Link>
          </nav>
        </header>
        {children}
      </div>
    </div>
  );
}

export function BookLink({ label }: { label: string }) {
  return (
    <Link
      to="/"
      className="inline-flex h-11 items-center gap-2 text-sm text-muted underline-offset-4 hover:text-ink hover:underline"
    >
      <BookOpen className="size-4" aria-hidden="true" />
      {label}
    </Link>
  );
}
