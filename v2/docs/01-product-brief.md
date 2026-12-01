# EvenFold Finance 2.0: Product brief

**Release:** December 2026 major update · **Flagship:** Friends & Groups · **Also:** full visual redesign

## Why
Users asked for a way to connect with friends through an invite link, code or invitation, and to keep track of each other's financial status. 2.0 delivers that, with one non-negotiable rule: **nobody sees your money unless you choose to share, and even then only a summary.**

## Goals
1. **Make shared money simple.** Groups split costs evenly and fold balances into the fewest payments.
2. **Make connecting effortless.** Link, QR, code (`EVFN-7K2Q`) or username, in under 30 seconds.
3. **Make privacy the default.** Sharing is opt-in, per person and per group, and limited to a status label and goal progress.
4. **Feel premium and calm.** A minimalist, balance-first, dark-by-default interface with one accent colour.

## Non-goals (2.0)
- Moving money between users (payments are recorded, not transferred).
- Sharing raw transactions or balances with connections. Not offered at any setting.
- Custom (uneven) splits. Even split only; see Next steps.

## Personas
- **Bea, 26, barkada organizer.** Plans trips and fronts costs. Wants to know who owes what without awkward chats.
- **Paolo, 31, shares a condo unit.** Splits utilities monthly with two flatmates.
- **Jessa, 24, private saver.** Wants accountability buddies but refuses to show numbers.

## User stories
| # | As a… | I want to… | So that… |
|---|---|---|---|
| F1 | user | share an invite link or QR | a friend can connect in one tap |
| F2 | user | give someone my code `EVFN-XXXX` | they can connect without a link |
| F3 | user | find someone by username or email | I can send a request directly |
| F4 | recipient | accept or decline a request from a notification | I stay in control of who connects |
| F5 | user | cancel a pending request or remove a connection | sharing stops immediately |
| P1 | user | choose Nothing / Status / Status + goals per friend | each person sees only what I allow |
| P2 | user | set my default to Nothing | new connections see nothing until I decide |
| P3 | group member | toggle "Show my status to this group" | groups don't leak my status by default |
| G1 | user | create a group with a name, cover icon and members | I can track a trip or household |
| G2 | member | add an expense and split it evenly | the math is done for me |
| G3 | member | see who owes whom in the fewest transfers | settling is quick |
| G4 | member | record a payment | balances stay correct |
| G5 | member | share savings goals and contribute | we save toward something together |
| G6 | owner | make members admins, remove members | the group stays well-run |
| G7 | member | see an activity feed | I know what changed |
| N1 | user | see notifications with inline actions | I don't hunt for requests |

## Success metrics (proposed targets, to be validated against current baselines)
| Metric | Target at 90 days | Why it matters |
|---|---|---|
| Users with ≥1 connection | 35% of MAU | Adoption of the flagship |
| Invite → accepted connection | ≥ 55% within 7 days | Invite flow is working |
| Groups with ≥ 3 expenses | 50% of created groups | Groups are useful, not abandoned |
| Median time to first settle | < 5 days | Balances get resolved |
| Users sharing any status | Tracked, no target | Privacy is truly opt-in; we should not push this up |
| Privacy-related support tickets | ↓ vs. 1.x | Defaults are understood |
| Crash-free sessions | ≥ 99.5% | Quality bar for a major release |

The targets are my proposal, not industry benchmarks. Set them against EvenFold's real 1.x baselines before launch.

## Risks
- **Social pressure to share.** Mitigation: no nudges to share; "Nothing" is the default and the first option.
- **Wrong balances destroy trust.** Mitigation: integer centavos, leftover centavos assigned deterministically, unit tests on split math.
- **Code guessing.** 4-character codes have ~1M combinations (32^4). The real backend must rate-limit redemption and expire codes (see Next steps).
