# Information architecture and user flows

## Sitemap
```
/                     Home (dashboard): balance readout · quick-action grid · tabs Overview / Friends / Groups / Activity
/people               Friends & Groups hub: tabs Friends / Groups / Requests          (?tab=, ?focus=)
/groups/:id           Group detail: balance readout · tabs Balances / Expenses / Goals / Members / Activity
/notifications        Notifications center: All / Unread, Today / Earlier, inline Accept/Decline
/settings             Privacy · Connections · Account · Appearance · Demo tools        (#anchors)
/join/:code           Invite landing: pre-filled code, person confirms
/design               Living design system (not linked from the app nav)
Global overlays       Invite modal (Link & QR / Code / Username / Enter code) · New group · What's new · Onboarding (3 steps) · Toasts
```

Navigation: a collapsible sidebar on desktop, a 4-item bottom bar on mobile (Home, People, Notifications, Settings). The top bar has search (friends and groups), a notifications bell with an unread dot, and the avatar (goes to Settings).

## Flow 1: Invite and connect
```mermaid
flowchart LR
  A[Tap Invite] --> B{Method}
  B -->|Link / QR| C[Copy link · Share sheet · QR]
  B -->|Code| D[Show EVFN-XXXX · Copy · New code]
  B -->|Username / email| E[Search directory] --> F[Connect] --> P
  C & D --> G[Friend opens /join/CODE or Enter code] --> H[Redeem] --> P[Pending]
  P --> I[Recipient: notification + Requests tab]
  I -->|Accept| J[Connected · sharing = my default, which starts as Nothing]
  I -->|Decline| K[Removed quietly · sender not notified]
  P -->|Sender cancels| L[Request withdrawn]
  J -->|Remove| M[Disconnected · sharing stops at once]
```
States: **pending → accepted → connected**, with decline, cancel (revoke a pending request) and remove (revoke a connection). A link or code only lets someone *request*; the owner always approves. Regenerating a code kills the old one.

## Flow 2: Create a group
```mermaid
flowchart LR
  A[New group] --> B[Name + cover icon] --> C[Pick connections, optional] --> D[Create] --> E[Group page]
  E --> F[Share group code / link] --> G[Others join via Enter code]
  E --> H[Add first expense] --> I[Balances computed]
```
Roles: **owner** (one; changes roles, can't leave while others remain), **admin** (invites, removes members), **member** (adds expenses, records payments, contributes to goals). Anyone with the group code can join; in production, make this a setting with an owner-approval option.

## Flow 3: Expense → settle
1. **Add expense:** description, amount (₱), category, paid by, split between (default everyone). A live per-person preview shows the even split; leftover centavos go to the first people listed so the total always matches.
2. **Optimistic insert:** the row appears at once ("saving…"), and rolls back with an error toast and Retry if the request fails.
3. **Balances tab:** *Fewest payments to settle* (greedy fold, at most n−1 transfers) plus net per member.
4. **Record payment:** a confirm dialog, then the balance updates and a toast says "Quits na kayo!".

## Flow 4: Privacy
```mermaid
flowchart TD
  S[Settings › Privacy] --> D[Default for new connections: Nothing / Status / Status + goals]
  S --> G[Show my status in new groups: off]
  S --> U[Discoverable by username: on · by email: off]
  F[Friend card / Settings › Connections] --> P[Per-person: Nothing / Status / Status + goals]
  GR[Group › Members] --> T[Show my status to this group: off by default]
```
**What a connection can ever see:** a status label (On track / Watch spending / Over budget), the percentage of budget used, and (with Status + goals) goal name and percent. **Never** balances, income, transactions or amounts. No setting reveals them.

Group expenses are visible to group members by definition (that's the point of a group). Personal finances are not.

## Empty, loading and error states
| Screen | Loading | Empty (with next action) | Error |
|---|---|---|---|
| Home balance | Skeleton number | n/a | Card with Try again |
| Home tabs | Skeleton cards/rows | Invite a friend · New group · "Nothing yet" | Try again |
| Friends | 3 skeleton cards | "No connections yet" → Invite | Try again |
| Groups | Skeleton group cards | "Start your first group" → New group | Try again |
| Requests | Skeleton | "No pending requests" → Share your invite | Try again |
| Group detail | Full-page skeleton | Per tab: Add expense / Start a goal / "Quiet for now" | Back link + Try again |
| Invite modal | QR + link skeleton | Username: "No one found" + hint | Inline error, Try again |
| Enter code | Button spinner | n/a | Inline field error (format, own code, not found) |
| Notifications | Skeleton rows | "Nothing here yet" → Friends & Groups · "No unread" → Show all | Try again |
| Settings | Skeleton per section | "No connections yet" | Inline Try again |
| Unknown route | n/a | "This page wandered off" → Back to Home | n/a |

Use **Settings › Demo tools** to simulate a flaky or slow network and see each of these.
