---
name: "Apna Bazaar"
description: "Warm, editorial Indian neighbourhood grocery commerce design system balancing local kirana familiarity with modern retail clarity."
---

## Overview

Apna Bazaar is a digital storefront and store-operations platform for a traditional Indian neighbourhood kirana shop. The design communicates freshness, reliability, affordability, and local-shop familiarity without decorative clutter.

The visual language is **editorial and practical**: warm off-white paper grounds (`#FAFAF6`), crisp white product surfaces (`#FFFFFF`), deep forest green (`#245C43`) for trust and primary actions, fresh leaf green (`#6E9F63`) for produce and availability cues, and muted saffron (`#E9B85A`) used sparingly for offers and highlights. Copy supports English, Hindi, and Hinglish seamlessly, with clear Indian Rupee (`₹`) pricing and pack sizes.

### Do's and Don'ts
- **Do** keep layouts calm, scannable, and grid-aligned with generous breathing room.
- **Do** pair every price with its exact pack size or unit (`₹65 / 1 kg`, `₹120 / 500 g`) using `tabular-nums`.
- **Do** use realistic product photography on clean neutral backgrounds; never use emojis as product images or icons.
- **Don't** use purple or blue gradients, glassmorphism (`backdrop-blur`), heavy drop shadows, or decorative `01/02/03` badges.
- **Don't** wrap every section inside a bordered card; use whitespace and subtle tonal shifts first.

## Colors

Deep forest green anchors primary actions and navigation. Warm off-white (`#FAFAF6`) serves as the canvas background so white (`#FFFFFF`) product cards and operational tables lift naturally with subtle hairline borders (`#DCE5DD`). Muted saffron (`#E9B85A`) is reserved strictly for discount tags, loyalty highlights, and key callouts.

```yaml
colors:
  primary: "#245C43"
  on-primary: "#FFFFFF"
  primary-container: "#C2FEDC"
  on-primary-container: "#003824"
  secondary: "#6E9F63"
  on-secondary: "#002201"
  secondary-container: "#EAF3EB"
  on-secondary-container: "#23501E"
  accent: "#E9B85A"
  on-accent: "#271900"
  accent-container: "#FFEED7"
  on-accent-container: "#412D00"
  background: "#FAFAF6"
  on-background: "#252B27"
  surface: "#FFFFFF"
  on-surface: "#252B27"
  surface-container: "#F3F4EE"
  surface-container-low: "#FAFAF6"
  surface-container-high: "#EBF3E9"
  surface-variant: "#EBF3E9"
  on-surface-variant: "#414942"
  muted: "#737B73"
  outline: "#737B73"
  outline-variant: "#DCE5DD"
  error: "#B9382C"
  on-error: "#FFFFFF"
  error-container: "#FFEDEA"
  on-error-container: "#690002"
  success: "#2E7D4F"
  on-success: "#FFFFFF"
  success-container: "#C2FFD2"
  on-success-container: "#00391D"
  warning: "#997017"
  on-warning: "#060606"
  warning-container: "#FFEED7"
  on-warning-container: "#271900"
```

## Typography

**Instrument Sans** brings crisp geometric clarity to store headings, category titles, and price callouts. **Manrope** handles body copy, product descriptions, and dense operational tables with high legibility at small mobile sizes. **Fragment Mono** is reserved for order IDs, SKU codes, and stock quantities. Every numeric price, weight, and metric uses `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Instrument Sans"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Instrument Sans"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Instrument Sans"
    fontSize: 28px
    fontWeight: 600
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Instrument Sans"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.15px
  title-lg:
    fontFamily: "Instrument Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Manrope"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Manrope"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Manrope"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Manrope"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Manrope"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Manrope"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Manrope"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.25px
  mono-md:
    fontFamily: "Fragment Mono"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
```

## Layout & Spacing

Mobile-first 4-column fluid grid (`16px` page margin, `12px` gutter) scaling to an 8-column tablet grid (`24px` margin, `16px` gutter) and a 12-column desktop grid (`max-width: 1280px`, `24px` gutter). All spacing follows a strict `4px` / `8px` base unit. Customer mobile screens use a sticky compact header and a fixed bottom navigation bar (`64px` height) with safe bottom padding; owner desktop screens use a persistent `240px` left sidebar that collapses to a bottom bar or drawer on mobile.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 16px
```

## Elevation & Depth

Flat-first hierarchy using **low-contrast hairline borders** (`1px solid #DCE5DD`) and **tonal surface shifts** (`#FAFAF6` ground → `#FFFFFF` cards → `#F3F4EE` recessed containers). Shadows are avoided on cards and lists; only sticky floating bars and modals use a subtle `0 4px 16px rgba(37, 43, 39, 0.08)` elevation.

## Shapes

Restrained, practical corner radii that feel structured rather than bubbly. Cards and inputs use `8px`–`12px`; buttons and badges use `8px` or `9999px` (pill) for category chips and status tags. Nested inner elements step down by `4px`.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp and immediate. Button presses, cart quantity steppers, and tab switches respond in `100ms` with `ease-out`. Drawers, modals, and AI assistant sheets enter over `220ms` with deceleration and exit in `150ms`. No decorative looping animations.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone:** Warm, neighbourhood-trustworthy, and direct — like a helpful shopkeeper who knows your household staples. Supports English, Hindi, and Hinglish naturally.
- **Capitalisation:** Sentence case for headings, buttons, and labels ("Add to cart", "Ready for pickup", "Today's fresh arrivals").
- **Terminology:** Use "Pickup" or "Collect at shop" consistently; use "Kirana" or "Shop" rather than "Warehouse"; use "Order" rather than "Ticket".
- **Prices & Units:** Always format as `₹65 / 1 kg` or `₹120 / 500 g` with space around the slash.
- **States:** Empty states name what is missing and offer one clear action ("Your cart is empty — Browse daily staples"). Error states explain what happened and how to retry.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
