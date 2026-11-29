"use client";
import React, { useEffect, useRef, useState } from "react";
import type { Facts } from "@/lib/types";
import { type Lang, translator } from "@/lib/narrate";
import { cx } from "../ui";

type Turn = { role: "you" | "saathi"; text: string; pending?: boolean };

const CHIPS: Record<Lang, string[]> = {
  en: ["Why did sales drop this week?", "When are refunds happening?", "Which customers stopped coming?", "What offer should I run?", "When is my busiest time?"],
  hi: ["इस हफ़्ते बिक्री क्यों गिरी?", "रिफ़ंड कब ज़्यादा हो रहे हैं?", "कौन से ग्राहक आना बंद हो गए?", "कौन सा ऑफ़र चलाऊँ?", "सबसे ज़्यादा भीड़ कब होती है?"],
  mr: ["या आठवड्यात विक्री का घसरली?", "रिफंड कधी जास्त होत आहेत?", "कोणते ग्राहक येणे बंद झाले?", "कोणती ऑफर चालवावी?", "सर्वाधिक गर्दी कधी असते?"],
};

export default function Ask({ facts, lang }: { facts: Facts; lang: Lang }) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const t = translator(lang);

  useEffect(() => setTurns([]), [facts.merchant.merchant_id, lang]);
  useEffect(() => { if (turns.length) endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [turns]);

  async function send(q: string) {
    const question = q.trim();
    if (!question || busy) return;
    setDraft(""); setBusy(true);
    setTurns((p) => [...p, { role: "you", text: question }, { role: "saathi", text: "", pending: true }]);
    try {
      const res = await fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ merchantId: facts.merchant.merchant_id, question, lang }) });
      const d = await res.json();
      setTurns((p) => [...p.slice(0, -1), { role: "saathi", text: d.answer }]);
    } catch {
      setTurns((p) => [...p.slice(0, -1), { role: "saathi", text: t("Could not reach Saathi. Try again.", "साथी से संपर्क नहीं हो पाया। फिर कोशिश कीजिए।", "साथीशी संपर्क होऊ शकला नाही. पुन्हा प्रयत्न करा.") }]);
    } finally { setBusy(false); }
  }

  return (
    <div className="h-full flex flex-col max-w-[760px] mx-auto w-full">
      <div className="flex-1 scroll min-h-0 pb-4">
        {turns.length === 0 && (
          <div className="pt-6 pb-8">
            <h2 className="text-[26px] font-bold tracking-[-.03em] leading-tight">
              {t("Ask about your shop", "अपनी दुकान के बारे में पूछिए", "तुमच्या दुकानाबद्दल विचारा")}
            </h2>
            <p className="text-[14.5px] text-ink-2 mt-[10px] leading-[1.6] max-w-[52ch]">
              {t(
                `Every answer comes from your own ${facts.range.txns.toLocaleString("en-IN")} payments. English, Hindi or Marathi.`,
                `हर जवाब आपके अपने ${facts.range.txns.toLocaleString("en-IN")} पेमेंट से आता है। अंग्रेज़ी, हिंदी या मराठी में पूछिए।`,
                `प्रत्येक उत्तर तुमच्या स्वतःच्या ${facts.range.txns.toLocaleString("en-IN")} पेमेंटमधून येते. इंग्रजी, हिंदी किंवा मराठीत विचारा.`
              )}
            </p>
          </div>
        )}

        <div className="space-y-4">
          {turns.map((m, i) =>
            m.role === "you" ? (
              <div key={i} className="flex justify-end">
                <div className="max-w-[80%] bg-primary text-primary-on rounded-lg rounded-br-[5px] px-[15px] py-[11px] text-[14px] leading-[1.5]">{m.text}</div>
              </div>
            ) : (
              <div key={i} className="flex justify-start">
                <div className="max-w-[88%] bg-surface-lowest border border-outline-variant rounded-lg rounded-bl-[5px] px-[15px] py-[12px]">
                  {m.pending ? (
                    <div className="flex gap-[5px] py-[4px]">
                      {[0, 1, 2].map((d) => <span key={d} className="w-[6px] h-[6px] rounded-full bg-outline-variant animate-breathe" style={{ animationDelay: d * .18 + "s" }} />)}
                    </div>
                  ) : (
                    <p className="text-[14.5px] leading-[1.62] text-ink">{m.text}</p>
                  )}
                </div>
              </div>
            )
          )}
          <div ref={endRef} />
        </div>
      </div>

      <div className="shrink-0 pt-1">
        <div className="flex gap-2 overflow-x-auto hidescroll pb-3">
          {CHIPS[lang].map((c) => (
            <button key={c} onClick={() => send(c)} disabled={busy}
              className="shrink-0 text-[12.5px] font-medium text-ink-2 bg-surface-lowest border border-outline-variant rounded-full px-[14px] h-[34px] hover:text-ink transition-colors disabled:opacity-50">
              {c}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send(draft)}
            placeholder={t("Ask anything about your sales", "अपनी बिक्री के बारे में कुछ भी पूछिए", "तुमच्या विक्रीबद्दल काहीही विचारा")}
            className="flex-1 h-[46px] rounded-md bg-surface-lowest border border-outline px-4 text-[14px] outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 placeholder:text-ink-3"
          />
          <button onClick={() => send(draft)} disabled={busy || !draft.trim()}
            className={cx("state w-[46px] h-[46px] rounded-md flex items-center justify-center shrink-0 transition-colors",
              busy || !draft.trim() ? "bg-outline-variant" : "bg-primary")}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h13M12 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
