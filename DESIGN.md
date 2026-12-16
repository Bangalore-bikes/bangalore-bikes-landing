---
name: Bangalore Bikes
description: Motorcycling collective and route hub for Bengaluru riders across every brand and pace.
colors:
  dixie-bright: "#ffdb1e"
  dixie-amber: "#fcbc04"
  dixie-ink: "#9f5500"
  charcoal-ground: "#141414"
  light-ground: "#ffffff"
  muted-surface: "#f5f5f5"
  hairline: "#e0e0e0"
typography:
  display:
    fontFamily: "Archivo, Figtree, sans-serif"
    fontSize: "3.75rem"
    fontWeight: 700
    lineHeight: 1.03
    letterSpacing: "-0.03em"
  body:
    fontFamily: "Figtree, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  lead:
    fontFamily: "Figtree, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "0em"
  article-serif:
    fontFamily: "Source Serif 4, Georgia, serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.75
    letterSpacing: "0em"
  article-h2:
    fontFamily: "Archivo, Figtree, sans-serif"
    fontSize: "1.6rem"
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: "-0.011em"
  article-h3:
    fontFamily: "Archivo, Figtree, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: "-0.011em"
  article-table:
    fontFamily: "Figtree, sans-serif"
    fontSize: "0.95rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  code:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.9em"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
rounded:
  xs: "0.3em"
  md: "0.5rem"
  lg: "0.625rem"
spacing:
  section-gap: "4rem"
  gutter: "2rem"
components:
  button-primary:
    backgroundColor: "{colors.dixie-bright}"
    textColor: "{colors.charcoal-ground}"
    rounded: "{rounded.md}"
    padding: "0.625rem 1.5rem"
  button-primary-hover:
    backgroundColor: "{colors.dixie-amber}"
---

# Design System

## Overview

A utilitarian, ride-first editorial aesthetic built for early-morning route checking and community publishing. Real Sunday lineup photography, unvarnished highway copy, and structured tables lead every screen without synthetic chrome or decorative glassmorphism.

## Colors

- **Grounds**: Light ground `#ffffff` (`--background`), dark charcoal ground `#141414` (`--color-charcoal-900`), and subtle muted surface `#f5f5f5` (`--color-charcoal-50`) / `#1b1b1b` (`--color-charcoal-800`).
- **Primary accents**: Dixie bright `#ffdb1e` (`--color-dixie-400`) paired with `#141414` dark ink for primary CTAs, Dixie amber `#fcbc04` (`--color-dixie-500`) for active filters and hover states, and `#9f5500` (`--color-dixie-700`) for accessible amber links on light surfaces.

## Typography

- **Display headings (`--font-display`)**: `Archivo` (`500`, `600`, `700`), `-0.03em` display tracking, sentence case, zero mixed serif italic words inside display lines.
- **UI & body (`--font-sans`)**: `Figtree`, neutral tabular alignment, `16px`–`17px` lead copy.
- **Long-form reading (`.post-body`, `--font-serif`)**: `Source Serif 4` (`1.125rem`, `1.75` line height), restricted exclusively to published articles and guides.

## Layout

- Consistent `max-w-7xl px-4 sm:px-8` container width across navbar, homepage, and sub-routes so every primary `<h1>` left edge stays flush across routes (`<= 1px` alignment variance).
- **Homepage Hero (`src/components/home/HomeHero.tsx`)**: Asymmetric 12-column editorial head (`col-span-7` H1 + `col-span-5` factual summary and two buttons) anchored above a clean, uncropped panoramic lineup stage (`/hero-banner.webp`) at full container width.

## Shapes

- Standard `--radius` (`0.625rem`) for UI containers, buttons (`rounded-md`), and panoramic photography frames (`rounded-lg`), paired with sharp `1px` borders (`--border`) rather than ambient blurs or offset box shadows.

## Components

- All interactive controls (`Button`, `Input`, `Label`, `Select`, `Card`, `Dialog`) import exclusively from `@/components/ui/*`.
- Section headings (`SectionHeading`) open directly with `<h2>` display text and optional prose description, with zero eyebrow tags.
- Article callouts use full thin translucent borders instead of one-sided accent tabs.

## Do's and Don'ts

- **Do**: Keep headlines direct, show full horizontal motorcycle photography cleanly uncropped, and run `impeccable detect --json --changed` before committing UI edits.
- **Don't**: Add tracked ALL-CAPS eyebrow labels above headings, italicize single words in serif inside display titles, stamp glass pills onto photos, stack generic metric strips beneath heroes, or fall back to `Space Grotesk` / `Newsreader` / `Inter`.
