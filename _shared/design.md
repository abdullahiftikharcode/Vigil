# Design - direction B, "Jam ink + lime"

The chosen look (inspired by jam.dev's design language; our own code). Reference mock: https://claude.ai/artifact/4Jciy5XpUTZbCvcsutwkxV#artboard-JamInk

## Tokens

| Token | Value | Use |
|---|---|---|
| ground | `#FFFFFF` with a faint square grid (1px lines `#1F201C` at ~4% opacity, 32px cells, faded at edges with a mask) | page background |
| ink | `#1F201C` | text, icons |
| muted | `#62645E` | secondary text (passes 4.5:1 on white) |
| line | `#E7E8E3` | borders |
| surface | `#FAFAF8` | quiet fills, inputs |
| lime | `#A7F374` | primary buttons only (ink text on it); radius 12px; inset highlight `inset 0 1px 0 rgba(255,255,255,.24)` plus a soft dark-green under-shadow |
| pill blue | `#CEE3FF` | the word-pill behind one key headline word, with a small icon inside; radius 18px |
| status ok | teal-green `#0E9F6E` (never the lime) | ● OK |
| status watch | amber `#D97706` | ▲ Watch |
| status risk | red `#DC2626` | ■ Risk |

Statuses always show shape + label, never color alone.

## Type
- Headings and UI: Inter Tight. Hero 64px / weight 500 / tracking -0.04em / line-height 1.05. Section heads 28–36px / 500 / -0.03em.
- Body 15–16px Inter Tight 400. IDs, timestamps, numbers in tables: JetBrains Mono.
- Urdu script text: Noto Nastaliq Urdu, `dir="rtl"`, line-height 2.

## Components
- Nav: floating, centered, max-width ~1100px, white, 1px `line` border, radius 16px, soft shadow; logo left, links center (14px, medium), secondary "Log in"-style ghost button + lime primary on the right.
- Cards: white, 1px `line` border, radius 16px, padding 20–24px, very soft shadow. Reason cards use a dashed border.
- Buttons: primary lime; secondary white with border; all radius 12px, height 40–44px, `active:scale(0.97)`.
- Chips/badges: radius 999px, 12px medium text.
- Motion: 200–260ms, ease `cubic-bezier(0.23,1,0.32,1)`, transform and opacity only; respect reduced motion.
- Copy: sentence case, plain words, no hype, no em dashes.
