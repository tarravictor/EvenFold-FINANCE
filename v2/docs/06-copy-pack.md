# Copy pack: EvenFold 2.0

**Voice:** warm, appreciative, clear. Short sentences. Talk about the person's money, not our features.
**Language rule:** navigation, buttons, labels, errors and settings stay in **English**. Light **Taglish** appears only in announcements, celebrations and a few empty states. Never more than one Taglish phrase per message, and never where meaning has to be precise (money amounts, privacy, errors).

> Taglish lines are my drafts. Have a native speaker review them for tone before launch.

---

## 1. Support reply (improved)

**Subject:** You asked, we built it: Friends & Groups is here

> Hi [first name],
>
> Thank you for taking the time to write to us. A while back you suggested a way to connect with friends through an invite link, code or invitation, and to keep track of each other's finances. That idea shaped our biggest update yet.
>
> **EvenFold 2.0 (December 2026) introduces Friends & Groups.** You can now:
> - invite friends with a link, a QR code, a code like EVFN-7K2Q, or their username;
> - create groups for trips, bills or savings, split expenses evenly, and see the fewest payments needed to settle up;
> - cheer each other on with an optional status like "On track". Your balances and transactions stay private, and nothing is shared unless you turn it on.
>
> Update the app and look for **Friends & Groups** in the menu. We'd love to hear what you think, and if you have more ideas, just reply to this email. Feedback like yours is how EvenFold gets better.
>
> Salamat ulit,
> The EvenFold team

*Why this is better than the original:* it confirms the feature shipped instead of promising to "consider" it, names concrete things the user can do, states the privacy promise plainly, gives one clear next step, and is about 40% shorter.

---

## 2. In-app announcement (What's New dialog, implemented)
- **Kicker:** The December 2026 update
- **Title:** EvenFold 2.0 is here
- **Body:** You asked for a way to stay organized with the people you spend with. Ito na 'yon. Friends & Groups is live, along with a cleaner, calmer EvenFold.
- **Points:**
  - **Connect your way:** Invite friends with a link, a QR, a code like EVFN-7K2Q, or their username.
  - **Groups that keep it even:** Add shared expenses once. We fold them into the fewest payments to settle.
  - **Private by default:** Friends see nothing about your money unless you choose to share a status.
- **Sign-off:** Salamat sa feedback. This one's for you.
- **Buttons:** Take the tour · Maybe later

**Short variants**
- Push: *EvenFold 2.0 is here. Invite your barkada, split costs evenly, and keep your numbers private. I-check mo na!*
- Banner: *New: Friends & Groups. Split evenly, settle simply, share only what you choose.* [See what's new]
- Social: *Ang dami n'yong nag-request, kaya ginawa namin. EvenFold 2.0 brings Friends & Groups: invite by link, QR or code, split expenses evenly, and settle in the fewest payments. Your balance stays yours. Update na!*

---

## 3. Release notes: EvenFold 2.0 (December 2026)

### Friends & Groups is here
Money is easier when you're organized together. EvenFold 2.0 lets you connect with the people you share costs with, without giving up your privacy.

**Connect your way.** Share an invite link or QR, give out your code (it looks like EVFN-7K2Q), or find someone by username. Every request needs your OK, and you can cancel or remove a connection anytime.

**Groups that keep it even.** Make a group for a trip, your condo's bills or the barkada fund. Add an expense once and we split it evenly down to the centavo, then fold everyone's balances into the fewest payments. Record a payment and everyone's balance updates.

**Save together.** Set shared goals, add to them, and watch the progress bar fill.

**Private by default.** No one ever sees your balance or transactions. If you want, show a simple status such as "On track" or goal progress, choosing per friend and per group. The default is to share nothing.

### A cleaner, calmer EvenFold
A full redesign: balance-first home, quick actions you can reach in one tap, thin monochrome icons, more breathing room, smoother motion, and dark mode by default (light mode is in Settings).

Thank you to everyone who sent feedback. This release is built on it.

---

## 4. Changelog (2.0.0)

**Added**
- Friends: invite by link, QR, code or username; accept, decline, cancel and remove.
- Per-connection sharing: Nothing / Status / Status + goals (default Nothing).
- Groups: create with name and cover icon; owner, admin and member roles; invite by code, link or from connections.
- Even splits with centavo-accurate rounding; "fewest payments to settle"; record payments.
- Shared savings goals with contributions.
- Group and home activity feeds.
- Notifications center with inline Accept/Decline, unread filter and mark-all-read.
- Privacy settings: default sharing, group default, discoverability.
- 3-step onboarding and What's New announcement.
- Light theme.

**Improved**
- Redesigned home: balance readout, hide-balance toggle, 8 quick actions, Overview / Friends / Groups / Activity tabs.
- Collapsible sidebar on desktop; bottom navigation on mobile.
- Instant (optimistic) updates with automatic rollback when something fails.
- Skeleton loading, helpful empty states, retry on every error.
- Keyboard navigation, visible focus, screen-reader labels, reduced-motion support.

**Fixed**
- *Placeholder:* list real 1.x bug fixes here. This build is a fresh 2.0 codebase, so there's no 1.x fix history to report.

---

## 5. Empty states (implemented)
| Where | Title | Body | Action |
|---|---|---|---|
| Friends | No connections yet | Invite a friend with a link, a code or a QR. You both choose what to share. Nothing is visible until you do. | Invite a friend |
| Groups | Start your first group | Trips, bills, a barkada fund. Add expenses once and EvenFold folds them into the fewest payments. | New group |
| Requests | No pending requests | When someone uses your link or code, you'll see them here to accept or decline. | Share your invite |
| Group › Balances | Everyone's even | No one owes anything right now. | Add expense |
| Group › Expenses | No expenses yet | Add what you've spent together. We'll split it evenly and keep the math honest. | Add the first expense |
| Group › Goals | No shared goals yet | Saving for a trip, a gift or the next bill? Set a target and watch it fill up together. | Start a goal |
| Group › Activity | Quiet for now | Expenses, payments and new members will show up here. | n/a |
| Home › Friends | Better together | Connect with friends to keep each other on track. You choose what they see. | Invite a friend |
| Notifications | Nothing here yet | Requests, new expenses and payments will appear here. | Go to Friends & Groups |
| Notifications (Unread) | No unread notifications | Nice. Everything has been seen. | Show all |
| Username search | n/a | No one found. Try their exact username, or share your link instead. | n/a |
| 404 | This page wandered off | The link may be old, or the page moved. | Back to Home |

## 6. Notifications
The first, second, fourth and fifth rows appear in the demo. The rest are written for the real backend.
| Event | Title | Body |
|---|---|---|
| Incoming request | {Name} wants to connect | Joined with your invite code {CODE}. *(Inline: Accept · Decline)* |
| Request accepted | You're now connected with {First} | Nothing is shared until either of you opts in. |
| Added to group | You're in {Group} | {First} added you. Your status stays private unless you turn it on. |
| Expense added | New expense in {Group} | {First} added {Title}. Your share is {₱amount}. |
| Payment recorded | {First} settled up | {First} paid you {₱amount} for {Group}. |
| Goal reached | {Goal} reached! | Ang galing! {Group} hit {₱target}. |
| Status shared with you | {First} is sharing their status | You can now see how they're tracking. You don't have to share back. |

## 7. Toasts and confirmations
- Expense added: *Added {Title} · {₱amount}*
- Payment recorded: *Recorded {₱amount} to {First}. Quits na kayo!*
- Connected: *You and {First} are connected. Nothing is shared until you choose.*
- Sharing changed: *{First} can now see your status* / *{First} can't see anything now*
- Removed: *Removed {First}. They can no longer see your status.*
- New code: *New code ready. The old one stops working.*
- Goal contribution: *Added {₱amount}. Konting push pa!*
- All read: *All caught up*

## 8. Errors (English only, always say what to do next)
| Case | Message |
|---|---|
| Network | We couldn't reach EvenFold. Check your connection and try again. *(Retry)* |
| Load failed (generic) | This didn't load. *(Try again)* |
| Code format | Codes look like EVFN-7K2Q. Check the letters and try again. |
| Own code | That's your own code. Share it with a friend instead. |
| Code not found | This code doesn't match anyone. It may have expired. |
| Already connected | You're already connected or have a pending request. |
| Request handled | This request was already handled. |
| Missing description | What was this for? |
| Bad amount | Enter an amount above ₱0. |
| No one in split | Pick at least one person to split with. |
| Group name missing | Give your group a name. |
| Leave with balance | Settle up first. You still have an open balance in this group. |
| Owner leaving | Make someone else the owner before you leave. |
| Permission | Only owners and admins can do that. |
| Group gone | This group no longer exists, or you were removed from it. |
| Clipboard blocked | Couldn't copy automatically. Select the link and copy it. |
