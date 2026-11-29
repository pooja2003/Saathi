"use client";
import React from "react";
import type { Facts } from "@/lib/types";
import { type Lang, translator, refundFinding, failFinding } from "@/lib/narrate";
import { Panel, Figure, Delta, Label, Badge } from "../ui";
import { Bars, Split } from "../charts";
import { inr, inrShort } from "@/lib/analytics";

export default function Payments({ facts, lang }: { facts: Facts; lang: Lang }) {
  const t = translator(lang);
  const r = facts.refunds, x = facts.failed;

  return (
    <div className="view space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Panel><Figure size="md" label={t("Refund rate", "रिफ़ंड दर", "रिफंड दर")} value={r.rateNow + "%"} tone="neg"
          delta={<Delta v={Math.round((r.rateNow - r.rateBefore) * 10) / 10} suffix="pp" invert />} sub={`${t("was", "पहले", "पूर्वी")} ${r.rateBefore}%`} /></Panel>
        <Panel><Figure size="md" label={t("Refunded, 90 days", "90 दिनों में रिफ़ंड", "90 दिवसांत रिफंड")} value={inrShort(r.value)} sub={`${r.count} ${t("bills", "बिल", "बिल")}`} /></Panel>
        <Panel><Figure size="md" label={t("Failed, 7 days", "7 दिनों में फ़ेल", "7 दिवसांत फेल")} value={String(x.count7)} tone="neg" /></Panel>
        <Panel><Figure size="md" label={t("Revenue lost", "गया हुआ पैसा", "गेलेला पैसा")} value={inr(x.lostValue7)} tone="neg" sub={t("last 7 days", "पिछले 7 दिन", "मागचे 7 दिवस")} /></Panel>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel title={t("Refunds", "रिफ़ंड", "रिफंड")} action={<Badge tone="neg">{r.multiple}&times; {t("normal", "सामान्य से", "नेहमीपेक्षा")}</Badge>}>
          <div className="bg-surface-c rounded-md p-4 text-[14px] leading-[1.6] text-ink font-medium">{refundFinding(lang, facts)}</div>
          <div className="mt-6 pt-5 border-t border-outline-variant">
            <Label className="mb-4">{t("By time of day", "दिन के समय के हिसाब से", "दिवसाच्या वेळेनुसार")}</Label>
            <Bars rows={r.byHour} color="#B4271F" peak={r.hotspot} />
          </div>
          <div className="mt-6 pt-5 border-t border-outline-variant">
            <Label className="mb-4">{t("By bill size", "बिल के आकार के हिसाब से", "बिलाच्या आकारानुसार")}</Label>
            <Bars rows={r.byBand} color="#B54708" />
          </div>
        </Panel>

        <Panel title={t("Failed payments", "फ़ेल हुए पेमेंट", "फेल झालेले पेमेंट")}>
          <div className="bg-surface-c rounded-md p-4 text-[14px] leading-[1.6] text-ink font-medium">{failFinding(lang, facts)}</div>
          <div className="mt-6 pt-5 border-t border-outline-variant">
            <Label className="mb-4">{t("Why they failed, last 14 days", "क्यों फ़ेल हुए, पिछले 14 दिन", "का फेल झाले, मागचे 14 दिवस")}</Label>
            <Split parts={[
              { label: t("Bank timeout", "बैंक टाइमआउट", "बँक टाइमआउट"), value: x.technical, color: "#002E6E" },
              { label: t("Customer left mid payment", "ग्राहक बीच में चला गया", "ग्राहक मध्येच निघून गेला"), value: x.congestion, color: "#B4271F" },
              { label: t("Low balance", "खाते में पैसे कम", "खात्यात पैसे कमी"), value: x.insufficient, color: "#C3CEDC" },
            ]} />
          </div>
          <div className="mt-6 pt-5 border-t border-outline-variant">
            <Label className="mb-4">{t("When they fail", "कब फ़ेल होते हैं", "कधी फेल होतात")}</Label>
            <Bars rows={x.byHour} color="#002E6E" peak={x.peakHourLabel} />
          </div>
        </Panel>
      </div>

      <Panel title={t("Refund reasons", "रिफ़ंड की वजह", "रिफंडचे कारण")}>
        <Bars rows={r.byReason} color="#424754" />
      </Panel>
    </div>
  );
}
