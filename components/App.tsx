"use client";
import React, { useEffect, useRef, useState } from "react";
import type { Facts } from "@/lib/types";
import { type Lang, translator, LANGS } from "@/lib/narrate";
import { type Mandate, seedMandates } from "@/lib/splitpay";
import { cx } from "./ui";
import Switcher from "./Switcher";
import AskDock from "./AskDock";
import Overview from "./views/Overview";
import Sales from "./views/Sales";
import Customers from "./views/Customers";
import Payments from "./views/Payments";
import SplitPay from "./views/SplitPay";
import Ask from "./views/Ask";

type View = "overview" | "sales" | "customers" | "payments" | "splitpay" | "ask";

const ICONS: Record<View, React.ReactNode> = {
  overview: <><rect x="3" y="3" width="7" height="8" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="11" width="7" height="10" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /></>,
  sales: <><path d="M3 17l5.5-6 4 4L21 6" /><path d="M15 6h6v6" /></>,
  customers: <><circle cx="9" cy="8" r="3.4" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M17 5.2a3.4 3.4 0 0 1 0 6.6M18 20a6.3 6.3 0 0 0-2-4.6" /></>,
  payments: <><rect x="2.5" y="5" width="19" height="14" rx="2.5" /><path d="M2.5 10h19" /></>,
  splitpay: <><rect x="2.5" y="4.5" width="19" height="16" rx="2.5" /><path d="M2.5 9.5h19M8 14h3M8 17h6" /></>,
  ask: <><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9 9 0 0 1-3.6-.7L3 21l1.9-5A8.3 8.3 0 0 1 4 11.5 8.4 8.4 0 0 1 12.5 3 8.4 8.4 0 0 1 21 11.5Z" /></>,
};

export default function App({ merchants }: { merchants: Facts[] }) {
  const [idx, setIdx] = useState(0);
  const [view, setView] = useState<View>("overview");
  const [lang, setLang] = useState<Lang>("en");
  const scrollRef = useRef<HTMLDivElement>(null);
  const facts = merchants[idx];
  const t = translator(lang);

  // split-pay plans live here so they survive tab changes
  const [plans, setPlans] = useState<Record<string, Mandate[]>>(() =>
    Object.fromEntries(merchants.map((m) => [m.merchant.merchant_id, seedMandates(m)]))
  );
  // names the merchant gives their own regulars. Never from Paytm, never PII.
  const [nicks, setNicks] = useState<Record<string, Record<string, string>>>({});
  const mid = facts.merchant.merchant_id;

  useEffect(() => { if (scrollRef.current) scrollRef.current.scrollTop = 0; }, [view, idx]);

  const NAV: [View, string, string][] = [
    ["overview", t("Overview", "सारांश", "आढावा"), t("Home", "होम", "होम")],
    ["sales", t("Sales", "बिक्री", "विक्री"), t("Sales", "बिक्री", "विक्री")],
    ["customers", t("Customers", "ग्राहक", "ग्राहक"), t("Buyers", "ग्राहक", "ग्राहक")],
    ["payments", t("Payments", "पेमेंट", "पेमेंट"), t("Payments", "पेमेंट", "पेमेंट")],
    ["splitpay", "Split-Pay", "Split-Pay"],
  ];
  const TITLE: Record<View, string> = {
    overview: t("Overview", "सारांश", "आढावा"),
    sales: t("Sales", "बिक्री", "विक्री"),
    customers: t("Customers", "ग्राहक", "ग्राहक"),
    payments: t("Payments", "पेमेंट", "पेमेंट"),
    splitpay: "Split-Pay",
    ask: t("Ask Saathi", "साथी से पूछें", "साथीला विचारा"),
  };

  const LangToggle = () => (
    <div className="inline-flex p-[3px] bg-surface-c rounded-md shrink-0">
      {LANGS.map((l) => (
        <button key={l.k} onClick={() => setLang(l.k)} title={l.full} aria-label={l.full}
          className={cx("state inline-flex items-center justify-center px-[9px] sm:px-[11px] h-[30px] rounded-sm text-[12px] font-bold leading-none transition-colors",
            lang === l.k ? "bg-primary text-primary-on" : "text-ink-2")}>
          {l.short}
        </button>
      ))}
    </div>
  );

  const AskButton = ({ compact }: { compact?: boolean }) => (
    <button onClick={() => setView("ask")}
      className={cx("state inline-flex items-center gap-2 rounded-md font-bold transition-colors h-[40px]",
        compact ? "w-[40px] justify-center" : "px-[14px] text-[13px]",
        view === "ask" ? "bg-primary text-primary-on" : "bg-brand-container text-brand-onContainer")}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {ICONS.ask}
      </svg>
      {!compact && t("Ask Saathi", "पूछें", "विचारा")}
    </button>
  );

  return (
    <div className="h-dvh flex bg-surface">
      <aside className="hidden lg:flex w-[244px] shrink-0 flex-col bg-primary text-white">
        <div className="h-[64px] flex items-center px-5">
          <span className="flex items-center gap-[9px]">
            <span className="w-[28px] h-[28px] rounded-sm bg-gradient-to-br from-brand to-[#0A7FD4] flex items-center justify-center">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#001943" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 17l5.5-6 4 4L21 6" />
              </svg>
            </span>
            <span className="text-[17px] font-bold tracking-[-.02em] text-white">Saathi</span>
          </span>
        </div>

        <div className="px-3 pb-3">
          <Switcher merchants={merchants} idx={idx} onPick={setIdx} wide onDark />
        </div>

        <nav className="flex-1 px-3 space-y-[3px]">
          {NAV.map(([k, label]) => (
            <button key={k} onClick={() => setView(k)}
              className={cx("state relative w-full flex items-center gap-[12px] h-[40px] pl-[14px] pr-[11px] rounded-md text-[13.5px] transition-colors",
                view === k ? "bg-white/[.14] text-white font-bold" : "text-primary-dim font-medium")}>
              {view === k && <span className="absolute left-0 top-[9px] bottom-[9px] w-[3px] rounded-full bg-brand" />}
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                {ICONS[k]}
              </svg>
              {label}
            </button>
          ))}
        </nav>

        <div className="p-4">
          <div className="text-[11.5px] text-white/55 leading-[1.5]">
            Paytm for Business
            <br />
            <span className="tnum">{facts.range.txns.toLocaleString("en-IN")}</span> {t("payments analysed", "पेमेंट जाँचे गए", "पेमेंट तपासले")}
          </div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-[64px] shrink-0 border-b border-outline-variant bg-surface-lowest flex items-center justify-between gap-3 px-4 lg:px-6">
          <div className="min-w-0 flex items-center gap-3">
            <span className="lg:hidden"><Switcher merchants={merchants} idx={idx} onPick={setIdx} /></span>
            <h1 className="hidden lg:block text-[18px] font-bold tracking-[-.025em] text-ink">{TITLE[view]}</h1>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:block"><AskButton /></span>
            <span className="sm:hidden"><AskButton compact /></span>
            <LangToggle />
          </div>
        </header>

        <div ref={scrollRef}
          className={cx("flex-1 min-h-0", view === "ask" ? "overflow-hidden px-4 lg:px-6 pt-5 pb-5" : "scroll p-4 lg:p-6")}>
          <div className={cx("mx-auto w-full", view === "ask" ? "h-full" : "max-w-[1180px]")}>
            {view === "overview" && <Overview facts={facts} lang={lang} go={(v) => setView(v as View)} />}
            {view === "sales" && <Sales facts={facts} lang={lang} />}
            {view === "customers" && <Customers facts={facts} lang={lang} />}
            {view === "payments" && <Payments facts={facts} lang={lang} />}
            {view === "splitpay" && (
              <SplitPay facts={facts} lang={lang}
                mandates={plans[mid] ?? []}
                setMandates={(m) => setPlans({ ...plans, [mid]: m })}
                nicknames={nicks[mid] ?? {}}
                setNicknames={(n) => setNicks({ ...nicks, [mid]: n })} />
            )}
            {view === "ask" && <Ask facts={facts} lang={lang} />}
          </div>
        </div>

        <nav className="lg:hidden shrink-0 border-t border-outline-variant bg-surface-lowest flex"
          style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
          {NAV.map(([k, , short]) => (
            <button key={k} onClick={() => setView(k)}
              className={cx("relative flex-1 flex flex-col items-center gap-[4px] pt-[11px] pb-[9px] transition-colors min-w-0",
                view === k ? "text-primary" : "text-ink-3")}>
              {view === k && <span className="absolute top-[4px] left-1/2 -translate-x-1/2 w-[20px] h-[3px] rounded-full bg-brand" />}
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                {ICONS[k]}
              </svg>
              <span className={cx("text-[10px] leading-[1.45] truncate max-w-full px-[2px]", view === k ? "font-bold" : "font-semibold")}>{short}</span>
            </button>
          ))}
        </nav>
      </main>

      {/* second route to the same assistant, always within reach */}
      {view !== "ask" && <AskDock facts={facts} lang={lang} />}
    </div>
  );
}
