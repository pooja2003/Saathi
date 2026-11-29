"use client";
import React, { useState } from "react";
import type { Facts } from "@/lib/types";
import { type Lang, translator, rootCause, paydayAdvice, dayBand, timeBand, peerLabel } from "@/lib/narrate";
import { Panel, Figure, Delta, Segmented, Label } from "../ui";
import { RevenueChart, Legend, Heatmap, Columns, Bars } from "../charts";
import { inr, inrShort } from "@/lib/analytics";

export default function Sales({ facts, lang }: { facts: Facts; lang: Lang }) {
  const [days, setDays] = useState(30);
  const t = translator(lang);
  const s = facts.sales, pd = facts.payday;
  const slice = s.daily.slice(-days);
  const total = slice.reduce((a, b) => a + b.revenue, 0);

  return (
    <div className="view space-y-4">
      <Panel
        title={t("Revenue", "कमाई", "उत्पन्न")}
        action={
          <Segmented
            value={days}
            onChange={setDays}
            options={[{ k: 7, label: "7D" }, { k: 30, label: "30D" }, { k: 90, label: "90D" }, { k: 182, label: "6M" }]}
          />
        }
      >
        <div className="flex flex-wrap items-end justify-between gap-6 mb-6">
          <Figure
            label={days === 182 ? t("Last 6 months", "पिछले 6 महीने", "मागचे 6 महिने") : t(`Last ${days} days`, `पिछले ${days} दिन`, `मागचे ${days} दिवस`)}
            value={inr(total)}
            delta={<Delta v={s.changePct} />}
          />
          <Legend items={[
            { color: "#002E6E", label: t("Your sales", "आपकी बिक्री", "तुमची विक्री") },
            { color: "#727785", label: peerLabel(lang, facts), dash: true },
          ]} />
        </div>
        <RevenueChart data={slice} height={260} />
      </Panel>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Panel className="lg:col-span-2" title={t("What moved", "क्या बदला", "काय बदलले")}>
          <p className="text-[14.5px] leading-[1.6] text-ink font-medium mb-5">{rootCause(lang, facts)}</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            {[
              { l: t("Average bill", "औसत बिल", "सरासरी बिल"), a: inr(s.ticketBefore), b: inr(s.ticketNow), d: s.ticketChangePct },
              { l: t("Number of bills", "कितने बिल", "किती बिल"), a: String(s.countBefore), b: String(s.countNow), d: s.countChangePct },
              { l: t("Peer group", "आस-पास की दुकानें", "जवळची दुकाने"), a: "—", b: (s.cohortChangePct >= 0 ? "+" : "−") + Math.abs(s.cohortChangePct) + "%", d: s.cohortChangePct },
            ].map((m) => (
              <div key={m.l} className="bg-surface-c rounded-md p-4">
                <Label>{m.l}</Label>
                <div className="flex items-baseline gap-[7px] mt-[8px]">
                  <span className="text-[21px] font-bold tracking-[-.028em] tnum text-ink">{m.b}</span>
                  {m.d !== null && <Delta v={m.d} />}
                </div>
                {m.a !== "—" && <div className="text-[12px] text-ink-3 mt-[5px] tnum font-medium">{t("from", "पहले", "पूर्वी")} {m.a}</div>}
              </div>
            ))}
          </div>
        </Panel>

        <Panel title={t("By time of day", "दिन के समय के हिसाब से", "दिवसाच्या वेळेनुसार")}>
          <Bars
            peak={timeBand(lang, facts.keys.worstBand.from, facts.keys.worstBand.to, facts.keys.worstBand.k)}
            color="#B4271F"
            rows={[
              { ...s.worstBand, key: facts.keys.worstBand },
              { ...s.steadyBand, key: facts.keys.steadyBand },
            ].map((b) => ({
              label: timeBand(lang, b.key.from, b.key.to, b.key.k),
              value: Math.abs(b.changePct),
              display: (b.changePct < 0 ? "\u2212" : "+") + Math.abs(b.changePct) + "%",
            }))}
          />
          <div className="mt-5 pt-4 border-t border-outline-variant">
            <Label>{t("Busiest window", "सबसे ज़्यादा भीड़", "सर्वाधिक गर्दी")}</Label>
            <div className="text-[19px] font-bold tracking-[-.025em] mt-[8px] text-ink">{dayBand(lang, facts.keys.peak.day, facts.keys.peak.from, facts.keys.peak.to)}</div>
          </div>
        </Panel>
      </div>

      <Panel title={t("Sales density", "बिक्री कब होती है", "विक्री कधी होते")}>
        <div className="overflow-x-auto hidescroll"><Heatmap heat={s.heat} /></div>
      </Panel>

      <Panel title={t("Purchasing power through the month", "महीने भर की ख़रीद क्षमता", "महिनाभराची खरेदी क्षमता")}
        action={<span className="text-[13px] font-semibold text-primary tnum">{pd.paydayMultiple}&times; {t("payday lift", "पगार हफ़्ते की बढ़त", "पगार आठवड्यातील वाढ")}</span>}>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2">
            <Columns rows={pd.weeks.map((w, i) => ({ label: w.label, value: w.avgTicket, highlight: i === 0 }))} format={inrShort} />
          </div>
          <div className="flex flex-col justify-center">
            <Figure label={t("Payday week bill", "पगार हफ़्ते का बिल", "पगार आठवड्याचे बिल")} value={inr(pd.paydayAvgTicket)} size="md"
              sub={`${t("rest of month", "बाक़ी महीने", "उरलेल्या महिन्यात")} ${inr(pd.restAvgTicket)}`} />
            <p className="text-[13.5px] leading-[1.6] text-ink-2 mt-5 pt-5 border-t border-outline-variant">{paydayAdvice(lang, facts)}</p>
          </div>
        </div>
      </Panel>
    </div>
  );
}
