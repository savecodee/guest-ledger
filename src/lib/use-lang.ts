import { useEffect, useState } from "react";
import { copy, type Lang } from "@/lib/copy";

const LANG_KEY = "guest-ledger-lang";
const HOST_KEY = "guest-ledger-host";

export function useLang() {
  const [lang, setLangState] = useState<Lang>("ar");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === "en" || saved === "ar") setLangState(saved);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    document.title = copy[lang].name;
    localStorage.setItem(LANG_KEY, lang);
  }, [lang, ready]);

  return {
    lang,
    t: copy[lang],
    setLang: (next: Lang) => setLangState(next),
  };
}

const LAMP_KEY = "guest-ledger-lamp";

export function useLamp() {
  const [lamp, setLamp] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setLamp(localStorage.getItem(LAMP_KEY) === "on");
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.dataset.lamp = lamp ? "on" : "off";
    localStorage.setItem(LAMP_KEY, lamp ? "on" : "off");
  }, [lamp, ready]);

  return { lamp, toggleLamp: () => setLamp((value) => !value) };
}

export function readHostKey(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(HOST_KEY) ?? "";
}

export function writeHostKey(value: string) {
  if (value) localStorage.setItem(HOST_KEY, value);
  else localStorage.removeItem(HOST_KEY);
}

export function formatCount(n: number, lang: Lang): string {
  return new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-GB").format(n);
}

export function formatWhen(value: string, lang: Lang): string {
  let v = value.includes("T") ? value : value.replace(" ", "T");
  v = v.replace(/([+-]\d{2})$/, "$1:00");
  if (!/(Z|[+-]\d{2}:\d{2})$/.test(v)) v += "Z";
  const date = new Date(v);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}
