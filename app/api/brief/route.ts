import { NextResponse } from "next/server";
import { getFacts } from "@/lib/store";
import { factSheet, buildBrief, fallbackHeadline, type Lang } from "@/lib/narrate";
import { complete, GUARD, activeProvider } from "@/lib/llm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const { merchantId, lang } = (await req.json()) as { merchantId: string; lang: Lang };
  const facts = getFacts(merchantId);
  const L: Lang = lang === "hi" ? "hi" : lang === "mr" ? "mr" : "en";
  const cards = buildBrief(facts, L);

  const style =
    L === "hi"
      ? "Write in Hindi, in the Devanagari script. Never transliterate Hindi into the Roman or Latin alphabet. Widely used English business terms such as UPI, QR, cashback, Autopay and offer may stay in Latin script; everything else must be Devanagari."
      : L === "mr"
      ? "Write in Marathi, in the Devanagari script. Write natural Marathi, not Hindi. Never transliterate Marathi into the Roman or Latin alphabet. Widely used English business terms such as UPI, QR, cashback, Autopay and offer may stay in Latin script; everything else must be Devanagari."
      : "Write in simple Indian English.";

  const text = await complete(
    [
      {
        role: "system",
        content: `${GUARD}\n${style}\n\nWrite the single most important thing this shop owner should know this morning, as two sentences and nothing else. No greeting, no sign off.\n\nFACTS\n${factSheet(facts)}`,
      },
      { role: "user", content: "What is the one thing I need to know today?" },
    ],
    160
  );

  return NextResponse.json({
    headline: text ?? fallbackHeadline(facts, L),
    cards,
    source: text ? activeProvider() : "offline",
  });
}
