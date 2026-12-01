# Accessibility and performance checklist

Status key: ✅ done and checked in this build · 🟡 done, needs manual or device testing · ⬜ not done

## Measured (1 Dec 2026, local production build)
Lighthouse 12.2.1, default mobile emulation (simulated throttling), headless Chromium, `vite preview`, page `/people` on first visit (What's New dialog open):

| Category | Score | Target |
|---|---|---|
| Performance | 98 | ≥ 90 |
| Accessibility | 100 | 100 |
| Best practices | 100 | ≥ 95 |

FCP 1.7s · LCP 1.9s · TBT 90ms · CLS 0.001. JS 376 KB raw / 108 KB gzip; CSS 31 KB / 6.8 KB gzip.

These are one run on one page in a lab setting. Lighthouse's automated accessibility checks catch only part of WCAG, so a 100 is **not** a claim of full WCAG AA conformance. Re-measure on a real mid-range Android phone over 4G before launch.

## WCAG 2.2 AA
| Item | Status | Notes |
|---|---|---|
| Text contrast ≥ 4.5:1 (normal) / 3:1 (large) | ✅ | Computed for every token pair, both themes; see design-system doc. `--subtle` was raised to pass |
| Mint never used as text on white | ✅ | Light theme uses `--accent-text` `#037A4B` (5.4:1) |
| Status not by colour alone | ✅ | Health badges = dot + label; progress always has a text % or amount |
| Keyboard: everything reachable and operable | ✅ | Native buttons and links; tabs use arrow keys; search combobox uses arrows + Enter + Esc |
| Visible focus | ✅ | 2px mint `:focus-visible` ring, 2px offset, on every control |
| Skip link | ✅ | "Skip to content" appears on first Tab |
| Focus management on route change | ✅ | `<main>` gets focus on navigation |
| Dialogs | ✅ | Focus trap, Esc, focus restore, `aria-modal`, labelled + described |
| Onboarding | ✅ | Full-screen dialog, heading focused on each step, "Step n of 3" live region, Skip on every step |
| Form errors | ✅ | Inline, `aria-invalid`, `aria-describedby`, `role="alert"` |
| Toasts | ✅ | Polite live region; errors assertive; dismiss button; Retry where useful |
| Loading announced | ✅ | Skeletons wrapped in `role="status"` with sr-only text |
| Icons | ✅ | Decorative icons `aria-hidden`; icon-only buttons have `aria-label` |
| Target size ≥ 24×24 (2.5.8) | ✅ | Icon buttons 40px; quick actions 48px; segmented 32px tall |
| Reflow at 320px, no horizontal scroll | 🟡 | Checked at 390px (iPhone 13 emulation): no overflow. 320px not yet checked |
| Reduced motion | ✅ | `prefers-reduced-motion` collapses all animations and transitions |
| Screen reader pass (VoiceOver iOS, TalkBack) | ⬜ | Not tested on real assistive tech yet |
| Zoom 200% | 🟡 | Layout is fluid; not formally tested |
| `Segmented` arrow-key navigation | ⬜ | Each option is tabbable; WAI-ARIA radio arrow keys not implemented yet |

## Performance
| Item | Status | Notes |
|---|---|---|
| LCP < 2.5s (mobile lab) | ✅ | 1.9s |
| CLS < 0.1 | ✅ | 0.001; skeletons reserve space |
| TBT < 200ms | ✅ | 90ms |
| Only used icons shipped | ✅ | 98 vendored SVGs, inlined as strings |
| Self-hosted font, `font-display: swap` | ✅ | Fontsource Inter Variable; Latin subset loads first |
| Route-level code splitting | ⬜ | Single bundle today; add `React.lazy` for `/design` and Settings when the bundle grows |
| Image assets | ✅ | None besides inline SVG |
| Optimistic UI | ✅ | Expenses, settle, accept/decline, sharing, roles, mark-read all update instantly with rollback |
