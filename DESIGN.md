# Saathi — Paytm × Material Design 3 visual spec

Light theme only. Implementation-ready. Every hex below is computed, not estimated.

---

## 0. Sources and what they settled

| Fact | Value | Source |
|---|---|---|
| Paytm navy | `#002E6E` — "Dark Midnight Blue", PMS 294 C | brandpalettes |
| Paytm cyan | `#00B9F1` PMS 306 C; web properties use `#00BAF2` | brandpalettes / color.codes |
| MD3 light surface tones | surface T98, container-lowest T100, low T96, container T94, high T92, highest T90, dim T87 | material-color-utilities `ColorSpec2025.kt` |
| MD3 elevation | tonal surface roles replace `surfaceTintColor`; opacity-overlay model is **deprecated** | Flutter breaking-change doc |
| State layers | hover `.08`, focus `.10`, pressed `.10`, dragged `.16` | Flutter `state.json` |
| Corner radius | 0 / 4 / 8 / 12 / 16 / 28 / full | MD3 shape scale |
| Easing | standard & emphasized `cubic-bezier(.2,0,0,1)`; emph-decel `(.05,.7,.1,1)`; emph-accel `(.3,0,.8,.15)` | MD3 motion tokens |
| Durations | short1-4 = 50/100/150/200; medium1-4 = 250/300/350/400; long1-4 = 450/500/550/600 | MD3 motion tokens |

**Two findings that change the design:**

1. **Both Paytm brand colours land on MD3 tones almost exactly.** Navy `#002E6E` is tone 20 of its own ramp (`#002d6c`). Cyan `#00BAF2` is tone 70 (`#00b8f0`). So we do not have to choose between "MD3 correct" and "Paytm branded" — pin `primary` to the brand navy at T20 and `secondary` to the brand cyan at T70 and the whole system follows.

2. **Paytm cyan measures 2.16:1 on white. It can never be text or a hairline.** This is the root cause of "pale": the current build uses cyan as thin 2px chart strokes and 11px badge text, which is both inaccessible and visually weightless. Cyan must be a **fill** carrying dark text (navy T10 on cyan = 7.63:1), or dropped to T40 `#006686` (6.18:1) when it must be a foreground.

---

## 1. Colour tokens

Declare on `:root` in `app/globals.css`.

```css
:root{
  /* primary — Paytm navy */
  --primary:#002E6E;            --on-primary:#FFFFFF;
  --primary-container:#D9E2FF;  --on-primary-container:#001943;
  --primary-dim:#AFC6FF;        /* chips sitting on navy */
  --primary-hover:#224585;      /* T30 */
  --primary-active:#001943;     /* T10 */

  /* secondary — Paytm cyan. FILL ONLY. */
  --secondary:#00BAF2;          --on-secondary:#001943;
  --secondary-container:#C0E8FF;--on-secondary-container:#001E2B;
  --secondary-text:#006686;     /* T40, the only cyan safe as a foreground */

  /* surfaces — tonal elevation ramp */
  --surface:#FAF9FF;
  --surface-dim:#DAD9E0;
  --surface-container-lowest:#FFFFFF;
  --surface-container-low:#F3F3FA;
  --surface-container:#EEEDF4;
  --surface-container-high:#E8E7EF;
  --surface-container-highest:#E2E2E9;
  --on-surface:#1A1B20;
  --on-surface-variant:#424754;
  --outline:#727785;            /* interactive boundaries */
  --outline-variant:#C2C6D6;    /* decorative dividers ONLY */
  --inverse-surface:#2F3036;    --inverse-on-surface:#F1F0F7;
  --scrim:rgb(0 0 0 / .32);

  /* semantic */
  --error:#B4271F;   --on-error:#FFFFFF;  --error-container:#FFDAD5;  --on-error-container:#410001;
  --success:#006C4E; --success-container:#97F5CC; --on-success-container:#002115;
  --warning:#A43D00; --warning-container:#FFDBCD; --on-warning-container:#360F00;
}
```

### Verified contrast

| Pair | Ratio | Verdict |
|---|---|---|
| white on `--primary` | 13.00 | AA |
| `--on-primary-container` on `--primary-container` | 13.34 | AA |
| `--on-surface` on `--surface` | 16.42 | AA |
| `--on-surface` on `--surface-container` | 14.78 | AA |
| `--on-surface-variant` on `--surface-container` | 7.99 | AA |
| `--outline` on `--surface` | 4.27 | AA-large / UI boundary |
| `--secondary-text` on `--surface` | 6.18 | AA |
| `--on-secondary` on `--secondary` | 7.63 | AA |
| `--error` / `--success` / `--warning` on surface | 6.17 / 6.16 / 6.18 | AA |
| **raw cyan on surface** | **2.16** | **FAIL — never as foreground** |
| **`--outline-variant` on surface** | **1.63** | **decorative only, never a control boundary** |

---

## 2. Elevation — tonal, not shadow

Delete every `box-shadow` in the content area. Depth comes from the surface ramp.

| Layer | Token | Use |
|---|---|---|
| 0 — page | `--surface` | app background |
| 1 — resting card | `--surface-container-low` | Panel default |
| 2 — raised | `--surface-container` | KPI tiles, nested blocks, table header |
| 3 — emphasis | `--surface-container-high` | selected rows, active segmented item |
| 4 — overlay | `--surface-container-lowest` + shadow | dropdowns, dialogs **only** |

Shadow survives in exactly two places: the merchant Switcher dropdown and the WhatsApp dialog. Both keep `--shadow-overlay`.

Panels get `border: 1px solid var(--outline-variant)` **only** when they sit directly on `--surface`. A panel nested inside another container drops the border and relies on the tone step.

---

## 3. Shape

| Token | px | Applied to |
|---|---|---|
| xs | 4 | bar fills, sparkline caps |
| sm | 8 | badges, chips, inputs, small buttons |
| md | 12 | buttons, segmented control, KPI tiles |
| lg | 16 | Panels |
| xl | 28 | dialogs, the QR card |
| full | 999 | risk dots, avatar, pill toggles |

---

## 4. State layers

Overlay `currentColor` at the MD3 opacity. Never swap the base colour.

```css
.state{position:relative;isolation:isolate}
.state::after{content:"";position:absolute;inset:0;border-radius:inherit;
  background:currentColor;opacity:0;transition:opacity 150ms cubic-bezier(.2,0,0,1);pointer-events:none}
.state:hover::after{opacity:.08}
.state:focus-visible::after{opacity:.10}
.state:active::after{opacity:.10}
:focus-visible{outline:2px solid var(--primary);outline-offset:2px}
```

---

## 5. Tailwind config — drop-in replacement

```ts
import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT:"#002E6E", hover:"#224585", active:"#001943",
                   on:"#FFFFFF", container:"#D9E2FF", onContainer:"#001943", dim:"#AFC6FF" },
        brand:   { DEFAULT:"#00BAF2", on:"#001943",
                   container:"#C0E8FF", onContainer:"#001E2B", text:"#006686" },
        surface: { DEFAULT:"#FAF9FF", dim:"#DAD9E0",
                   lowest:"#FFFFFF", low:"#F3F3FA", c:"#EEEDF4", high:"#E8E7EF", highest:"#E2E2E9" },
        ink:     { DEFAULT:"#1A1B20", 2:"#424754", 3:"#727785" },
        outline: { DEFAULT:"#727785", variant:"#C2C6D6" },
        inverse: { surface:"#2F3036", on:"#F1F0F7" },
        pos:  { DEFAULT:"#006C4E", container:"#97F5CC", on:"#002115" },
        neg:  { DEFAULT:"#B4271F", container:"#FFDAD5", on:"#410001" },
        warn: { DEFAULT:"#A43D00", container:"#FFDBCD", on:"#360F00" },
      },
      fontFamily: {
        sans: ["Inter","Segoe UI","system-ui","-apple-system","Helvetica Neue","Arial","sans-serif"],
      },
      fontSize: {
        label: ["11px",{ lineHeight:"1.2", letterSpacing:".07em", fontWeight:"700" }],
        figure:["32px",{ lineHeight:"1.04", letterSpacing:"-.035em", fontWeight:"700" }],
        figureSm:["22px",{ lineHeight:"1.1", letterSpacing:"-.028em", fontWeight:"700" }],
      },
      borderRadius: { xs:"4px", sm:"8px", md:"12px", lg:"16px", xl:"28px" },
      boxShadow: {
        overlay:"0 12px 32px -8px rgb(12 21 36 / .20), 0 0 0 1px rgb(12 21 36 / .06)",
        none:"none",
      },
      transitionTimingFunction: {
        std:"cubic-bezier(.2,0,0,1)",
        emph:"cubic-bezier(.2,0,0,1)",
        decel:"cubic-bezier(.05,.7,.1,1)",
        accel:"cubic-bezier(.3,0,.8,.15)",
      },
      transitionDuration: { 50:"50ms",100:"100ms",150:"150ms",200:"200ms",
                            250:"250ms",300:"300ms",350:"350ms",400:"400ms",500:"500ms" },
      keyframes: {
        riseIn:   { from:{opacity:"0",transform:"translateY(10px)"}, to:{opacity:"1",transform:"none"} },
        growX:    { from:{transform:"scaleX(0)"}, to:{transform:"scaleX(1)"} },
        toastIn:  { from:{opacity:"0",transform:"translate(-50%,16px) scale(.96)"},
                    to:{opacity:"1",transform:"translate(-50%,0) scale(1)"} },
        popIn:    { from:{opacity:"0",transform:"scale(.94)"}, to:{opacity:"1",transform:"scale(1)"} },
        statusFlash:{ "0%":{backgroundColor:"var(--secondary-container)"}, "100%":{backgroundColor:"transparent"} },
        breathe:  { "0%,100%":{opacity:"1"}, "50%":{opacity:".45"} },
      },
      animation: {
        riseIn:"riseIn 300ms cubic-bezier(.05,.7,.1,1) both",
        growX:"growX 500ms cubic-bezier(.05,.7,.1,1) both 80ms",
        toastIn:"toastIn 300ms cubic-bezier(.05,.7,.1,1) both",
        popIn:"popIn 250ms cubic-bezier(.05,.7,.1,1) both",
        statusFlash:"statusFlash 600ms cubic-bezier(.2,0,0,1) both",
        breathe:"breathe 1400ms cubic-bezier(.2,0,0,1) infinite",
      },
    },
  },
  plugins: [],
};
export default config;
```

---

## 6. Per-surface fixes

### 6.1 Sidebar — the single biggest change

**Now:** white, 1px right border, navy only in a pale `navy-50` active pill. Reads as an unbranded admin tool.

**Change to:** solid `--primary` `#002E6E`. White wordmark. Nav items `--primary-dim` `#AFC6FF` at rest, white at 100% when active with a `rgb(255 255 255 / .14)` fill at radius `md`. A 3px `--secondary` cyan bar on the left edge of the active item — this is the one place raw cyan earns its keep, as a graphic element on dark. Footer text `rgb(255 255 255 / .55)`. Merchant Switcher inside the sidebar becomes `rgb(255 255 255 / .10)` fill, no border, white text.

That single change brands the entire product, because the sidebar is present on every screen.

### 6.2 Header

**Now:** white, hairline bottom border, floats disconnected from the sidebar.

**Change to:** `--surface-container-lowest` with `border-bottom: 1px solid var(--outline-variant)`. Page title `18px/700`, `--on-surface`. Ask Saathi becomes a **filled tonal button**: `--secondary-container` `#C0E8FF` with `--on-secondary-container` text — it is the AI affordance, it should read as the one special control. Language toggle stays a quiet segmented control on `--surface-container`.

### 6.3 Overview

**Now:** AI insight in a white panel with a navy icon square. Four identical white KPI tiles. White chart panel. Everything the same weight.

**Change:**
- **AI insight panel → filled `--primary-container` `#D9E2FF`**, no border, radius `lg`, text `--on-primary-container` at `16px/1.55/500`. Icon square becomes `--primary` solid with white glyph. This is the first thing on the page and it should be the most saturated thing on the page.
- **KPI tiles → `--surface-container-low`** with `1px --outline-variant`. Value jumps to `figure` (32px/700). Label `label` token above it. Sparkline fills the full tile width at 32px tall, `--primary` for positive, `--error` for negative, with a 12% alpha area fill beneath.
- **Needs attention rows:** add a leading 6px round dot in the semantic colour. Row hover `--surface-container`. Value at `20px/700`.
- **Recommended campaign:** the economics block becomes `--surface-container` filled, no border. "You keep" row gets `--success-container` fill with `--on-success-container` text. Launch button full-width `--primary`.
- **Today's findings:** keep the list, but the leading dot becomes a 24px rounded square at radius `sm` filled with the semantic container colour, holding a 12px glyph in the matching `on-container`.

### 6.4 Sales

- Range Segmented: active item `--primary` fill with white text, not white-on-grey.
- The three "what moved" stats sit in `--surface-container` filled blocks at radius `md`, not naked under a divider.
- `RevenueChart`: merchant line `--primary` at 2.5px; peer line `--outline` dashed at 1.5px; area fill becomes a `--primary` → transparent vertical gradient at 18% → 0%. Grid lines `--outline-variant`. Axis labels `--ink-3` at 11px/600.
- Heatmap: ramp from `--surface-container-high` at 0 through `--primary` at max, via the sequential ramp `#224585 #3d5d9e #5776b9 #006686 #0081a8 #009ccc`. Cell radius `xs`, 18px tall.
- Payday Columns: highlighted column `--primary` solid, others `--surface-container-highest`. Value label above each column at `13px/700`.

### 6.5 Payments

- Four KPI tiles as §6.3.
- `Bars`: the peak row fills `--error` (refunds) or `--primary` (failures); all other rows `--outline-variant`. Track `--surface-container-high`. Bar height 8px, radius `full`.
- `Split`: segments keep 2px gaps, radius `full`, 10px tall. Legend swatches become 10px rounded squares.
- The finding sentence sits in a `--surface-container` filled block at radius `md`, 14px/1.6, not floating as bare text.

### 6.6 Customers

- Cohort `Split` as above.
- The tier `Table`: header row `--surface-container` filled with `label` type; body rows divided by `--outline-variant`; row hover `--surface-container-low`.
- "Revenue at risk" figure gets `--error-container` fill behind it at radius `md` with `--on-error-container` text — it is the number that should alarm.

### 6.7 Split-Pay — risk bands must be filled, not tinted text

**Now:** risk reads as a small coloured badge and a coloured number. Far too quiet for a decision about handing over ₹30,000 of stock.

**Change:**
- **Verdict panel background keyed to band:** LOW → `--success-container`, MEDIUM → `--warning-container`, HIGH → `--error-container`. Full-bleed fill, no border, radius `lg`. The verdict sentence takes the matching `on-container` colour at `15px/600`.
- **Score numeral → 48px/700** in the `on-container` colour, with `out of 100` beneath at `label`.
- **Factor bars:** track `rgb(0 0 0 / .08)` over the container fill; fill in the `on-container` colour at 70% alpha. They sit *on* the tinted panel, so they must not use white tracks.
- **Customer list:** the leading dot becomes a 8px `full` dot in band colour; the selected row fills `--primary-container` with `--on-primary-container` text; score numeral `16px/700`.
- **Payday recommendation strip:** `--secondary-container` `#C0E8FF` fill with `--on-secondary-container` text and a calendar glyph. This is the AI's recommendation and it should visually match the Ask Saathi button — same container colour, same meaning.
- **Eligibility badges:** `Zero-PIN eligible` → `--success-container`; over-cap → `--error-container`. Both filled, 24px tall, radius `sm`.
- **QR card:** radius `xl`, `--surface-container-lowest`, 16px padding around the QR, with the terms table in `--surface-container` filled rows.
- **Mandate status badges:** ACTIVE → `--secondary-container`; REMINDER_SENT → `--warning-container`; COLLECTED → `--success-container`; AT_RISK → `--error-container`. Filled, never outlined.

### 6.8 Mobile

- Bottom nav: `--surface-container-lowest`, top border `--outline-variant`. Active item `--primary` glyph + label, plus a 3px × 20px `--secondary` cyan bar centred above the glyph. Inactive `--ink-3`.
- Header merchant Switcher: `--surface-container` fill, no border.
- KPI tiles drop to `figureSm` (22px) and 2-up.
- Panels go edge-to-edge: `-mx-4` with `rounded-none` below `sm`, restoring radius at `sm:`.

---

## 7. Motion

Nine behaviours. Nothing else animates.

| # | Trigger | Property | Duration | Easing |
|---|---|---|---|---|
| 1 | View mount | opacity + translateY(10px→0) | 300ms | emph-decelerate |
| 2 | KPI value on mount/merchant change | count-up | 400ms | standard |
| 3 | Chart line on mount | stroke-dashoffset | 500ms | emph-decelerate |
| 4 | Bar / factor-bar on mount | scaleX(0→1) | 500ms, 80ms delay | emph-decelerate |
| 5 | Bharosa score reveal | count-up + scale(.94→1) | 400ms | emph-decelerate |
| 6 | Button press | state layer opacity 0→.10 | 150ms | standard |
| 7 | QR appear | opacity + scale(.94→1) | 250ms | emph-decelerate |
| 8 | Toast in / out | translateY(16px) + scale(.96) | 300ms in / 200ms out accel | decel / accel |
| 9 | Mandate status change | background flash from `--secondary-container` | 600ms | standard |

```css
/* 1, staggered per child */
.view > *{animation:riseIn 300ms cubic-bezier(.05,.7,.1,1) both}
.view > *:nth-child(2){animation-delay:40ms}
.view > *:nth-child(3){animation-delay:80ms}
.view > *:nth-child(4){animation-delay:120ms}
.view > *:nth-child(n+5){animation-delay:160ms}

/* 3 — set pathLength="1" on the path, then */
.chart-line{stroke-dasharray:1;stroke-dashoffset:1;
  animation:drawLine 500ms cubic-bezier(.05,.7,.1,1) forwards 120ms}
@keyframes drawLine{to{stroke-dashoffset:0}}

/* 4 */
.bar-fill{transform-origin:left;animation:growX 500ms cubic-bezier(.05,.7,.1,1) both 80ms}

/* 9 */
.status-changed{animation:statusFlash 600ms cubic-bezier(.2,0,0,1) both}
```

Count-up (2 and 5) uses the existing rAF helper with `easeOutCubic`; set duration to 400ms and skip entirely when reduced motion is requested — jump straight to the final value.

```ts
const reduced = typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if (reduced) { el.textContent = fmt(target); return; }
```

### Reduced motion — required

```css
@media (prefers-reduced-motion: reduce){
  *,*::before,*::after{
    animation-duration:1ms !important;
    animation-iteration-count:1 !important;
    transition-duration:1ms !important;
    scroll-behavior:auto !important;
  }
  .chart-line{stroke-dashoffset:0 !important}
  .bar-fill{transform:none !important}
}
```

State-layer opacity changes are exempt in spirit — they are instantaneous feedback, and the 1ms override leaves them functional.

---

## 8. Do not

- No gradient as decoration. The only gradients permitted are the chart area fill and the sidebar logo mark.
- No glow, no coloured drop shadows.
- No raw cyan as text, as a 1px rule, or as a border.
- No new explanatory captions. Density comes from colour and scale, not from added words.
- No dark mode.
