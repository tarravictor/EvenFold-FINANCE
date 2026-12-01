# Screen by screen: design decisions

Each screen follows the same idea: **the number that matters is the biggest thing on the screen, the next action is one tap away, and everything else stays quiet.** Where the brief referenced Maya, I've written down which principle a screen borrows. These are design interpretations, not claims about how Maya is built.

## 1. Home (dashboard)
![Home](./screenshots/05-dashboard.png)
- **Balance-first readout.** "Total balance" in 60px semibold with tabular numerals. An eye toggle hides every amount on the page (remembered per device). This is useful in public, and the brief's reference style also puts the balance first.
- **Four supporting figures** (money in, money out, you're owed, you owe) in a single quiet row. Only "You're owed" turns mint, because it's good news.
- **Monochrome icon grid:** 8 quick actions in two rows of four on mobile (one row of eight on desktop), each a 48px hairline circle. This is the "two rows of monochrome icons" pattern from the brief. Hover lifts 2px and the ring tints mint.
- **Section tabs** (Overview / Friends / Groups / Activity) under the grid, so the top of the page stays about the person's own money and the social layer comes after.
- **Mobile:** bottom navigation replaces the sidebar ("overlaid shortcuts" at the bottom, as the brief describes).

## 2. Friends & Groups hub
![Friends](./screenshots/07-friends.png)
- **Privacy note first**, before any friend card. The first thing a new user learns is what's never shared.
- **Friend card** = who, *their* status (only if they opted in, otherwise a lock and "keeps their status private"), and *what you share with them* as a 3-option segmented control right on the card. Changing it is one tap, optimistic, with a toast that says exactly what they can now see.
- **Requests** tab with a count; Accept is the primary button, Decline is ghost.
- **Groups** tab: cards lead with the cover icon and *your* net in that group.

## 3. Group detail
![Group](./screenshots/10-group-detail.png)
- **Balance-first again:** "Your balance here" leads. A Settle up button appears only if you owe.
- **Fewest payments to settle** turns a messy web of IOUs into at most n−1 transfers. "Even-fold" is the product idea made visible.
- **Tabs:** Balances / Expenses / Goals / Members / Activity. Counts appear only where they help.
- **Members** shows role badges, a Private/Status badge per person, and your own "Show my status to this group" switch (off by default).
- **Add expense** shows a live per-person split preview, so there's no surprise about centavos.

## 4. Invite flow
![Invite](./screenshots/14-invite-link.png)
- **Four tabs in one dialog:** Link & QR, Code, Username, Enter code. Sending and receiving live in the same place.
- The **QR sits on a white tile** even in dark mode, because dark-on-light QR codes scan more reliably.
- The **code** (EVFN-XXXX) is shown in large monospace with letter-spacing; it avoids look-alike characters (no 0/O, 1/I).
- Microcopy under the link: *"It only lets someone send you a request; you still approve."*
- `/join/CODE` links open a small landing page with the code pre-filled; the person still taps Continue.

## 5. Notifications center
![Notifications](./screenshots/18-notifications.png)
- Grouped **Today / Earlier**, with an **All / Unread** filter and Mark all read.
- A connection request can be **accepted or declined inline**, and the row then shows the outcome.
- Unread = a mint dot plus a subtle background (and "(unread)" for screen readers).

## 6. Settings
![Settings](./screenshots/19-settings.png)
- **Privacy comes first**, with "Nothing" as the recommended default.
- Connections, Account, Appearance (Dark/Light) and **Demo tools** (simulate a flaky or slow network, reset data) for reviewing states.

## 7. Onboarding (3 steps)
![Onboarding](./screenshots/03-onboarding-2.png)
- Full-screen, one idea per step: **connect → privacy → even-fold splits**. Three hairline icons per step, with the middle one filled in mint.
- Skip on every step, Back from step 2, and the final step offers *Invite a friend* or *Explore first*.
- Triggered from the **What's New** announcement ("Take the tour"), so returning users aren't forced through it.

## 8. Light mode
![Light](./screenshots/21-dashboard-light.png)
Same layout; mint stays the fill colour, but mint *text* becomes deep jade `#037A4B` to keep contrast.

## 9. States
| Error | Loading | Mobile group |
|---|---|---|
| ![](./screenshots/23-error-state.png) | ![](./screenshots/24-skeleton.png) | ![](./screenshots/26-mobile-group.png) |
