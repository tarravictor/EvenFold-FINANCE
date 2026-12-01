# EvenFold Finance 2.0

The December 2026 major update: **Friends & Groups** plus a full redesign. Calm, balance-first, dark by default, one mint accent, hairline icons.

This is a complete front end that runs **without a backend**: a typed mock API in the browser with simulated latency, failures and `localStorage` persistence.

![Home](docs/screenshots/05-dashboard.png)

## Run it
Requires Node 18+ (built with Node 22).

```bash
npm install
npm run dev        # http://localhost:5173
```

| Script | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Type-check and production build to `dist/` |
| `npm run preview` | Serve the production build |
| `npm test` | Unit tests (split and settle-up math) |
| `npm run typecheck` | TypeScript only |
| `npm run icons` | Rebuild `src/icons/icons.generated.ts` after adding an SVG |
| `npm run docs:icons` | Print the icon mapping table for the docs |

## Try these
- **First visit** shows the What's New announcement → "Take the tour" for 3-step onboarding.
- **Invite**: sidebar card or the Invite quick action. QR, copy link, code (with regenerate), username search (try `tess` or `jm`).
- **Enter code**: `EVFN-TESS` or `EVFN-JM88` (people), `EVFN-T2BH` (a group you're already in), or your own `EVFN-7K2Q` to see the error.
- **Group detail** → Add expense, record a payment, start a goal, change a member's role (you own *Baguio Barkada Trip*).
- **Notifications** → accept Mika's request inline.
- **Settings → Demo tools** → simulate a flaky or slow network to see error states, rollbacks and skeletons; **Reset** restores sample data.
- **`/design`** → live component library and icon table, both themes.

## Structure (by feature)
```
src/
  api/            types, mock server, query cache, hooks, split math (+ tests)
  app/            router, global UI state (theme, modals, sidebar)
  components/ui/  Button, Input, Modal, Card, Avatar, Badge, Tabs, Toast, Skeleton, Empty/Error, Switch, Progress
  components/layout/  App shell: sidebar, top bar, search, mobile bottom nav
  features/       dashboard · friends · groups · invites · notifications · settings · onboarding · announcement · design-system
  icons/          Hairline SVGs (MIT), generated module, <Icon>, usage mapping
  content/copy.ts Announcement and onboarding copy
  styles/         tokens.css (design tokens), index.css
docs/             01 brief · 02 design system · 03 IA & flows · 04 components · 05 screens · 06 copy pack · 07 a11y & perf · 08 next steps
```

## Docs
1. [Product brief](docs/01-product-brief.md)
2. [Design system + icon mapping](docs/02-design-system.md)
3. [IA & user flows](docs/03-ia-and-flows.md)
4. [Component library](docs/04-component-library.md)
5. [Screen-by-screen design decisions](docs/05-screens.md)
6. [Copy pack](docs/06-copy-pack.md) (release notes, announcement, changelog, microcopy)
7. [Accessibility & performance checklist](docs/07-accessibility-performance.md)
8. [Next steps: real backend & migration](docs/08-next-steps.md)

## Credits and licences
- Icons: [Hairline Icons](https://hairlineui.com/icons), MIT © 2026 Hairline UI. Licence in `src/icons/LICENSE-hairline-icons.txt`.
- Font: Inter (SIL Open Font License) via Fontsource.
- QR codes: [`qrcode`](https://www.npmjs.com/package/qrcode) (MIT).
- The visual direction is inspired by minimalist Philippine fintech design. EvenFold uses no third-party brand names, logos or assets in the product.
