"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import type { Facts } from "@/lib/types";
import { type Lang, translator } from "@/lib/narrate";
import { cx } from "./ui";

type Turn = { role: "you" | "saathi"; text: string; pending?: boolean };

const CHIPS: Record<Lang, string[]> = {
  en: [
    "Why did sales drop this week?",
    "When are refunds happening?",
    "Which customers stopped coming?",
    "What offer should I run?",
    "When is my busiest time?",
  ],
  hi: [
    "इस हफ़्ते बिक्री क्यों गिरी?",
    "रिफ़ंड कब ज़्यादा हो रहे हैं?",
    "कौन से ग्राहक आना बंद हो गए?",
    "कौन सा ऑफ़र चलाऊँ?",
    "सबसे ज़्यादा भीड़ कब होती है?",
  ],
  mr: [
    "या आठवड्यात विक्री का घसरली?",
    "रिफंड कधी जास्त होत आहेत?",
    "कोणते ग्राहक येणे बंद झाले?",
    "कोणती ऑफर चालवावी?",
    "सर्वाधिक गर्दी कधी असते?",
  ],
};

/** Sits above the mobile bottom nav, tucks into the corner on desktop. */
const DOCK_BOTTOM = "bottom-[calc(74px_+_env(safe-area-inset-bottom))] lg:bottom-6";

export default function AskDock({ facts, lang }: { facts: Facts; lang: Lang }) {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);

  const panelRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const openRef = useRef(open);

  const t = translator(lang);

  useEffect(() => { openRef.current = open; }, [open]);

  // a different shop, or a different language, is a different conversation
  useEffect(() => { setTurns([]); setDraft(""); setUnread(false); }, [facts.merchant.merchant_id, lang]);

  useEffect(() => { if (open && turns.length) endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [turns, open]);

  useEffect(() => {
    if (!open) return;
    setUnread(false);
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const onDown = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open]);

  const send = useCallback(async (q: string) => {
    const question = q.trim();
    if (!question || busy) return;
    setDraft("");
    setBusy(true);
    setTurns((p) => [...p, { role: "you", text: question }, { role: "saathi", text: "", pending: true }]);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ merchantId: facts.merchant.merchant_id, question, lang }),
      });
      const d = await res.json();
      setTurns((p) => [...p.slice(0, -1), { role: "saathi", text: String(d?.answer ?? "") }]);
    } catch {
      setTurns((p) => [...p.slice(0, -1), {
        role: "saathi",
        text: t("Could not reach Saathi. Try again.", "साथी से संपर्क नहीं हो पाया। फिर कोशिश कीजिए।", "साथीशी संपर्क होऊ शकला नाही. पुन्हा प्रयत्न करा."),
      }]);
    } finally {
      setBusy(false);
      if (!openRef.current) setUnread(true);
    }
  }, [busy, facts.merchant.merchant_id, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        aria-label={t("Ask Saathi", "साथी से पूछें", "साथीला विचारा")}
        className={cx(
          "state fixed z-40 right-4 lg:right-6", DOCK_BOTTOM,
          "w-[56px] h-[56px] rounded-full bg-primary text-primary-on",
          "flex items-center justify-center shadow-overlay"
        )}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9 9 0 0 1-3.6-.7L3 21l1.9-5A8.3 8.3 0 0 1 4 11.5 8.4 8.4 0 0 1 12.5 3 8.4 8.4 0 0 1 21 11.5Z" />
        </svg>
        {unread && (
          <span className="absolute top-[3px] right-[3px] w-[13px] h-[13px] rounded-full bg-brand ring-2 ring-primary" />
        )}
      </button>
    );
  }

  return (
    <div
      ref={panelRef}
      className={cx(
        "fixed z-40 flex flex-col animate-popIn shadow-overlay bg-surface-lowest overflow-hidden",
        "left-3 right-3 top-[68px]", DOCK_BOTTOM,
        "lg:left-auto lg:top-auto lg:right-6 lg:w-[380px] lg:h-[560px] lg:max-h-[calc(100dvh_-_48px)]",
        "rounded-xl"
      )}
    >
      {/* header */}
      <header className="shrink-0 h-[56px] bg-primary text-primary-on flex items-center gap-[10px] pl-4 pr-2">
        <span className="w-[26px] h-[26px] rounded-sm bg-white/15 flex items-center justify-center shrink-0">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 17l5.5-6 4 4L21 6" />
          </svg>
        </span>
        <span className="flex-1 min-w-0 text-[14.5px] font-bold tracking-[-.01em] truncate">
          {t("Ask Saathi", "साथी से पूछें", "साथीला विचारा")}
        </span>
        <button
          onClick={() => setOpen(false)}
          aria-label={t("Close", "बंद करें", "बंद करा")}
          className="state w-[36px] h-[36px] rounded-sm flex items-center justify-center shrink-0"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2.2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </header>

      {/* transcript */}
      <div className="flex-1 min-h-0 scroll bg-surface-low px-4 py-4">
        {turns.length === 0 ? (
          <div className="pt-2">
            <h3 className="text-[17px] font-bold tracking-[-.02em] leading-tight text-ink">
              {t("Ask about your shop", "अपनी दुकान के बारे में पूछिए", "तुमच्या दुकानाबद्दल विचारा")}
            </h3>
            <p className="text-[13.5px] text-ink-2 mt-[8px] leading-[1.6]">
              {t(
                `Every answer comes from your own ${facts.range.txns.toLocaleString("en-IN")} payments. English, Hindi or Marathi.`,
                `हर जवाब आपके अपने ${facts.range.txns.toLocaleString("en-IN")} पेमेंट से आता है। अंग्रेज़ी, हिंदी या मराठी में पूछिए।`,
                `प्रत्येक उत्तर तुमच्या स्वतःच्या ${facts.range.txns.toLocaleString("en-IN")} पेमेंटमधून येते. इंग्रजी, हिंदी किंवा मराठीत विचारा.`
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {turns.map((m, i) =>
              m.role === "you" ? (
                <div key={i} className="flex justify-end">
                  <div className="max-w-[86%] bg-primary text-primary-on rounded-md rounded-br-xs px-[13px] py-[9px] text-[13.5px] leading-[1.5]">
                    {m.text}
                  </div>
                </div>
              ) : (
                <div key={i} className="flex justify-start">
                  <div className="max-w-[92%] bg-surface-lowest border border-outline-variant rounded-md rounded-bl-xs px-[13px] py-[10px]">
                    {m.pending ? (
                      <div className="flex gap-[5px] py-[4px]">
                        {[0, 1, 2].map((d) => (
                          <span key={d} className="w-[6px] h-[6px] rounded-full bg-outline-variant animate-breathe"
                            style={{ animationDelay: d * 0.18 + "s" }} />
                        ))}
                      </div>
                    ) : (
                      <p className="text-[13.5px] leading-[1.6] text-ink">{m.text}</p>
                    )}
                  </div>
                </div>
              )
            )}
            <div ref={endRef} />
          </div>
        )}
      </div>

      {/* composer */}
      <div className="shrink-0 border-t border-outline-variant bg-surface-lowest px-3 pt-3 pb-3">
        {turns.length === 0 && (
          <div className="flex gap-2 overflow-x-auto hidescroll pb-3">
            {CHIPS[lang].map((c) => (
              <button key={c} onClick={() => send(c)} disabled={busy}
                className="state shrink-0 text-[12px] font-semibold text-ink-2 bg-surface-lowest border border-outline-variant rounded-full px-[12px] h-[30px] disabled:opacity-50">
                {c}
              </button>
            ))}
          </div>
        )}
        <div className="flex gap-2">
          <input
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") send(draft); }}
            placeholder={t("Ask anything about your sales", "अपनी बिक्री के बारे में कुछ भी पूछिए", "तुमच्या विक्रीबद्दल काहीही विचारा")}
            className="flex-1 min-w-0 h-[42px] rounded-md bg-surface-lowest border border-outline px-[13px] text-[13.5px] text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 placeholder:text-ink-3"
          />
          <button
            onClick={() => send(draft)}
            disabled={busy || !draft.trim()}
            aria-label={t("Send", "भेजें", "पाठवा")}
            className={cx("state w-[42px] h-[42px] rounded-md flex items-center justify-center shrink-0",
              busy || !draft.trim() ? "bg-surface-high text-ink-3" : "bg-primary text-primary-on")}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h13M12 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
