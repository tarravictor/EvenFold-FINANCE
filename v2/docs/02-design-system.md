# EvenFold 2.0: Design system

Live version with every component and both themes: run the app and open **`/design`**.
Tokens live in `src/styles/tokens.css`; Tailwind maps them in `tailwind.config.ts`.

## Design reference and what was verified

The brief asks for a look "heavily inspired by the Maya Philippines app": minimalist, green-on-black, lots of breathing space, monochrome line icons, balance-first layout. A few things to be clear about:

- **I did not inspect the Maya app or verify its design details.** The characteristics in the brief (palette hex values `#2DF29F` / `#75EEA5`, tab names, icon grid layout) come from the brief itself and are treated as Vik's stated direction, not as confirmed facts about Maya.
- **EvenFold does not use Maya's name, logo, wordmark, screenshots, or brand assets.** The EvenFold mark (three folded lines) is original. The aim is a shared *design philosophy* (calm, minimal, one accent), not an imitation. Before marketing EvenFold as "the Maya alternative", check with legal on comparative-advertising and trademark use in the Philippines.
- **The mint `#2DF29F` comes from the brief.** If it turns out to be Maya's exact brand green, consider shifting EvenFold's accent a few degrees so the two brands stay distinct. Everything is tokenised, so it's a one-line change.

## Principles
1. **Balance first.** The most important number is the largest thing on the screen.
2. **One accent, used sparingly.** Mint marks the primary action, the active state and positive money. Nothing else.
3. **Breathing space over density.** 8px grid, generous padding, few items per view. When in doubt, remove.
4. **Monochrome hairline icons.** One family, one weight, `currentColor`. Filled ("active") only for the current selection.
5. **Calm motion.** 150–250ms, ease-out, no bounce on content. Respect reduced motion.
6. **Private by default, and say so.** Lock icons and "Private" labels make the default visible.

## Colour tokens
| Token | Dark (default) | Light | Use |
|---|---|---|---|
| `--bg` | `#0E0F13` | `#FFFFFF` | Page background |
| `--surface` | `#16181D` | `#F6F7F8` | Cards, inputs |
| `--surface-2` | `#1E2127` | `#ECEEF1` | Hover, raised, track |
| `--line` | `#2A2E36` | `#E0E3E8` | Hairline borders, dividers |
| `--ink` | `#F5F7F8` | `#0E0F13` | Primary text |
| `--muted` | `#A0A6B0` | `#545A64` | Secondary text |
| `--subtle` | `#7E848E` | `#6B717B` | Tertiary text (timestamps, placeholders) |
| `--accent` | `#2DF29F` | `#2DF29F` | **The only accent.** Primary button fill, active underline, progress |
| `--accent-ink` | `#0E0F13` | `#0E0F13` | Text on accent fills |
| `--accent-text` | `#2DF29F` | `#037A4B` | Accent used as text or icon. Mint fails contrast on white (1.47:1), so light mode uses a deep jade |
| `--danger` | `#FF7A7A` | `#C42B2B` | Functional status only (over budget, destructive) |
| `--warn` | `#F5C45C` | `#9A6700` | Functional status only (watch spending) |

`#75EEA5` from the brief is not used. Two greens weakened the "single accent" rule. Danger and warn are *functional* colours, not brand accents, and never appear without a text label.

### Measured contrast (WCAG 2.x formula, computed for this build)
| Pair | Ratio | AA normal text |
|---|---|---|
| ink on bg (dark) | 17.8:1 | ✓ |
| muted on surface (dark) | 7.3:1 | ✓ |
| subtle on surface (dark) | 4.7:1 | ✓ |
| accent on bg (dark) | 13.1:1 | ✓ |
| accent-ink on accent | 13.1:1 | ✓ |
| danger on surface (dark) | 7.0:1 | ✓ |
| muted on bg (light) | 7.0:1 | ✓ |
| accent-text on bg (light) | 5.4:1 | ✓ |
| subtle on surface (light) | 4.6:1 | ✓ |
| warn on surface (light) | 4.5:1 | ✓ (just) |

`--line` against `--bg` is 1.4:1. Borders are decorative; no state is conveyed by a border alone.

## Typography
**Inter Variable**, self-hosted via `@fontsource-variable/inter` (OFL). Tabular numerals (`.tnum`) on every amount so columns align. Inter isn't rounded; if you want the "subtly rounded" feel the brief mentions, test a rounded alternative before committing.

| Role | Size / weight | Tracking | Example |
|---|---|---|---|
| Balance | 48–60 / 600 | -0.025em | ₱86,423.50 |
| Page title | 30 / 600 | -0.025em | Friends & Groups |
| Section title | 18 / 600 | 0 | Fewest payments to settle |
| Body | 16 / 400, line-height 1.6 | 0 | |
| Secondary | 14 / 400 | 0 | |
| Eyebrow | 12 / 500 uppercase | +0.08em | TOTAL BALANCE |

## Spacing, radii, elevation
- **8px grid.** Tailwind steps used: 4, 8, 12, 16, 24, 32, 40, 48 px. Card padding 24. Section gaps 40–48.
- **Radii:** `sm` 8px (chips, small controls), `md` 12px (buttons, inputs), `lg` 16px (cards, modals). Avatars and icon tiles are circles.
- **Elevation:** flat. Cards separate by 1px border, not shadow. Only floating layers (modal, toast, menus) get `--shadow-pop`.

## Motion
| Token | Value | Use |
|---|---|---|
| `duration-fast` | 150ms | Colour/hover, button press |
| `duration-base` | 200ms | Card lift, switch, modal scale-in |
| `duration-slow` | 250ms | Tab underline, sidebar width, page fade-up |
| `ease-out` | `cubic-bezier(.22,1,.36,1)` | Default |
| `ease-spring` | `cubic-bezier(.34,1.4,.64,1)` | Switch thumb only |

Icon "morph": icons switch outline → solid when active (nav, category chips, cover picker). Hairline ships both drawings; true path morphing is not implemented. With `prefers-reduced-motion: reduce`, all animation and transition durations collapse to ~0.

## Icons: Hairline Icons

- **Source:** [hairlineui.com/icons](https://hairlineui.com/icons), repo `Hairline-UI/hairline-icons`.
- **Licence:** MIT, "Copyright (c) 2026 Hairline UI". I read the LICENSE file in the repo directly. The site's FAQ adds "no credit line needed"; MIT still requires the notice to travel with copies, so it's vendored at `src/icons/LICENSE-hairline-icons.txt`.
- **Vendored:** 98 icons (outline + solid) as SVGs in `src/icons/svg/`, compiled to `icons.generated.ts` by `npm run icons`. Only these 98 ship.
- **Stroke weight: this differs from the brief.** The brief asks for 1px. Hairline's drawings are on a 20px grid with `stroke-width="1.75"`; there is no 1px variant. I render them at **1.5** through the `--icon-stroke` token. That's thinner than the native weight but still crisp at 16–20px. True 1px at 20px goes faint on non-retina screens. Change the token if you want a different weight; don't mix in another icon family.
- **No mixed styles.** Every icon in the UI is Hairline. The only non-Hairline graphics are the EvenFold logo and the QR code.
- **Naming:** use the Hairline file name as-is (`hand-coins`, `panel-left-close`). Never alias. The **Lucide equivalent** column helps developers coming from Lucide.

### Icon mapping table
_Generated from `src/icons/mapping.ts` with `npm run docs:icons`._

| Area | Meaning | Hairline icon | Component | Group | Lucide equivalent |
|---|---|---|---|---|---|
| Navigation | Home / dashboard | `home` | `HomeIcon` | Navigation | `house` |
| Navigation | Friends & Groups | `users` | `UsersIcon` | People | `users` |
| Navigation | Notifications | `bell` | `BellIcon` | Communication | `bell` |
| Navigation | Settings | `settings` | `SettingsIcon` | Interface | `settings` |
| Navigation | Search | `search` | `SearchIcon` | Navigation | `search` |
| Navigation | Collapse / expand sidebar | `panel-left-close` | `PanelLeftCloseIcon` | Interface | `panel-left-close` |
| Navigation | Expand sidebar | `panel-left-open` | `PanelLeftOpenIcon` | Interface | `panel-left-open` |
| Navigation | Back | `chevron-left` | `ChevronLeftIcon` | Arrows | `chevron-left` |
| Navigation | Row disclosure | `chevron-right` | `ChevronRightIcon` | Arrows | `chevron-right` |
| Navigation | Open group card | `arrow-up-right` | `ArrowUpRightIcon` | Arrows | `arrow-up-right` |
| Balance | Show balance | `eye` | `EyeIcon` | Actions | `eye` |
| Balance | Hide balance | `eye-off` | `EyeOffIcon` | Actions | `eye-off` |
| Balance | Money in | `arrow-down-left` | `ArrowDownLeftIcon` | Arrows | `arrow-down-left` |
| Balance | Money out | `arrow-up-right` | `ArrowUpRightIcon` | Arrows | `arrow-up-right` |
| Balance | You're owed / settle up | `hand-coins` | `HandCoinsIcon` | Commerce | `hand-coins` |
| Balance | You owe / expense | `receipt` | `ReceiptIcon` | Commerce | `receipt` |
| Balance | Savings goal | `piggy-bank` | `PiggyBankIcon` | Commerce | `piggy-bank` |
| Quick actions | New group | `house-plus` | `HousePlusIcon` | Navigation | `house-plus` |
| Quick actions | Invite friend | `user-plus` | `UserPlusIcon` | People | `user-plus` |
| Quick actions | Enter invite code | `hash` | `HashIcon` | Development | `hash` |
| Quick actions | Group goals | `target` | `TargetIcon` | Objects | `target` |
| Quick actions | Requests inbox | `inbox` | `InboxIcon` | Communication | `inbox` |
| Quick actions | Privacy | `shield` | `ShieldIcon` | Security | `shield` |
| Invites | QR invite | `qr-code` | `QrCodeIcon` | Commerce | `qr-code` |
| Invites | Copy link or code | `copy` | `CopyIcon` | Actions | `copy` |
| Invites | Native share | `share` | `ShareIcon` | Actions | `share` |
| Invites | Username / email search | `at-sign` | `AtSignIcon` | Communication | `at-sign` |
| Invites | Regenerate code | `refresh` | `RefreshIcon` | Actions | `rotate-cw` |
| Connections | Accepted connection | `user-check` | `UserCheckIcon` | People | `user-check` |
| Connections | Remove connection | `user-x` | `UserXIcon` | People | `user-x` |
| Connections | Remove group member | `user-minus` | `UserMinusIcon` | People | `user-minus` |
| Connections | Pending | `clock` | `ClockIcon` | Status | `clock` |
| Privacy | Private / not shared | `lock` | `LockIcon` | Security | `lock` |
| Privacy | Privacy assurance | `shield-check` | `ShieldCheckIcon` | Security | `shield-check` |
| Groups | Owner role | `crown` | `CrownIcon` | Objects | `crown` |
| Groups | Even split | `split` | `SplitIcon` | Development | `split` |
| Groups | Activity feed | `activity` | `ActivityIcon` | Data | `activity` |
| Group covers | Trip / outdoors | `tent` | `TentIcon` | Nature | `tent` |
| Group covers | Household | `home` | `HomeIcon` | Navigation | `house` |
| Group covers | Condo / shared unit | `building` | `BuildingIcon` | Objects | `building-2` |
| Group covers | Travel | `plane` | `PlaneIcon` | Navigation | `plane` |
| Group covers | Celebration | `party-popper` | `PartyPopperIcon` | Objects | `party-popper` |
| Group covers | Family / partner | `heart` | `HeartIcon` | Objects | `heart` |
| Group covers | Work | `briefcase` | `BriefcaseIcon` | Objects | `briefcase` |
| Group covers | School | `graduation-cap` | `GraduationCapIcon` | Objects | `graduation-cap` |
| Group covers | Gift pool | `gift` | `GiftIcon` | Commerce | `gift` |
| Group covers | Car / carpool | `car` | `CarIcon` | Navigation | `car` |
| Group covers | Coffee / food | `coffee` | `CoffeeIcon` | Objects | `coffee` |
| Categories | Food | `utensils` | `UtensilsIcon` | Objects | `utensils` |
| Categories | Groceries | `shopping-cart` | `ShoppingCartIcon` | Commerce | `shopping-cart` |
| Categories | Transport | `bus` | `BusIcon` | Navigation | `bus` |
| Categories | Bills / utilities | `zap` | `ZapIcon` | Objects | `zap` |
| Categories | Internet | `globe` | `GlobeIcon` | Objects | `globe` |
| Categories | Shopping | `shopping-bag` | `ShoppingBagIcon` | Commerce | `shopping-bag` |
| Feedback | Success toast | `circle-check` | `CircleCheckIcon` | Status | `circle-check` |
| Feedback | Error toast | `alert` | `AlertIcon` | Status | `circle-alert` |
| Feedback | Info toast | `info` | `InfoIcon` | Status | `info` |
| Feedback | Load failed | `cloud-off` | `CloudOffIcon` | Status | `cloud-off` |
| Feedback | Spinner | `loader` | `LoaderIcon` | Interface | `loader-circle` |
| Feedback | No notifications | `bell-off` | `BellOffIcon` | Communication | `bell-off` |
| Feedback | Mark all read | `check-check` | `CheckCheckIcon` | Interface | `check-check` |
| Feedback | Announcement | `sparkles` | `SparklesIcon` | AI | `sparkles` |
| Actions | Add | `plus` | `PlusIcon` | Interface | `plus` |
| Actions | Close / dismiss | `x` | `XIcon` | Interface | `x` |
| Actions | Confirm | `check` | `CheckIcon` | Interface | `check` |
| Actions | Next / back (onboarding) | `arrow-right` | `ArrowRightIcon` | Arrows | `arrow-right` |
| Settings | Account | `user` | `UserIcon` | People | `user` |
| Settings | Appearance | `sun` | `SunIcon` | Interface | `sun` |
| Settings | Demo tools | `sparkle` | `SparkleIcon` | AI | `sparkle` |
| Settings | Sign out | `log-out` | `LogOutIcon` | Actions | `log-out` |

## Components
All in `src/components/ui/`, shown live at `/design`.

| Component | Variants / states | Accessibility notes |
|---|---|---|
| `Button` | primary (mint, one per view), secondary, ghost, danger; sm/md/lg; icon left/right; loading; disabled | Native `<button>`, `aria-busy` while loading, press scale 0.98 |
| `IconButton` | default, active, with badge dot | Required `label` → `aria-label` + tooltip |
| `Input` | label, hint, error, leading icon, prefix (₱), trailing slot | `aria-invalid`, `aria-describedby` to hint/error, error is `role="alert"` |
| `Card` / `SectionHeader` | static, interactive (lift on hover) | |
| `Avatar` / `AvatarStack` | sm/md/lg; low-saturation hue tint | Decorative (`aria-hidden`); name always shown nearby |
| `Badge` / `HealthBadge` | neutral, accent, warn, danger | Status = dot + text, never colour alone |
| `Tabs` / `TabPanel` | sliding mint underline, count pill | WAI-ARIA tabs; ←/→/Home/End; roving tabindex |
| `Segmented` | 2–3 options | `radiogroup` / `radio` + `aria-checked` |
| `Switch` | on/off/disabled | `role="switch"`, labelled + described |
| `Progress` | accent, warn, danger | `role="progressbar"` with value; always paired with a text %/amount |
| `Modal` | sm/md/lg; bottom sheet on mobile | Focus trap, Esc, focus restore, scroll lock, `aria-modal`, labelled |
| `Toast` | success, error (with Retry), info | Polite live region; errors `role="alert"`; max 3; auto-dismiss 3.5s / 6s |
| `Skeleton` / `LoadingBlock` | shimmer | Wrapped in `role="status"` with an sr-only "Loading…" |
| `EmptyState` / `ErrorState` | full, compact | Every one has a next action |
