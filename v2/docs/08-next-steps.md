# Next steps: from mock to production

## 1. Swap the mock API for a real backend
The UI only talks to `api` in `src/api/mockServer.ts` through the cache in `src/api/query.ts`. To go live:

1. Replace each method in `mockServer.ts` with an HTTP call that keeps the **same name, arguments and return type** (types in `src/api/types.ts`). No component changes are needed.
2. Throw `ApiError(message, code)` for failures so existing toasts and error states keep working.
3. Replace `src/api/query.ts` with TanStack Query (same ideas: keys, invalidation, optimistic rollback). `mutate({ optimistic, invalidates })` maps directly onto `useMutation` with `onMutate` / `onError` / `onSettled`.
4. Delete the Demo tools section and `getSim`/`setSim`.

### Suggested endpoints
| Method | Path | Notes |
|---|---|---|
| GET | `/v2/me`, `/v2/overview` | |
| GET/POST/DELETE | `/v2/connections`, `/v2/connections/:id` | POST body `{ userId }` |
| POST | `/v2/connections/:id/respond` | `{ accept }` |
| PATCH | `/v2/connections/:id/share` | `{ level }` |
| GET/POST | `/v2/invites/me`, `/v2/invites/me/rotate` | |
| POST | `/v2/invites/redeem` | `{ code }` → person or group |
| GET | `/v2/people/search?q=` | Respect discoverability flags server-side |
| CRUD | `/v2/groups`, `/v2/groups/:id/{expenses,settlements,goals,members}` | |
| GET/PATCH | `/v2/notifications`, `/v2/notifications/read-all` | Push via WebSocket/SSE later |
| GET/PATCH | `/v2/privacy` | |

## 2. Data and migration notes (1.x → 2.0)
- **Money:** store integer centavos (`BIGINT`). If 1.x stores decimals, migrate with `ROUND(amount * 100)` and reconcile totals per account before and after.
- **New tables:** `connections` (unique pair, status, via, created_at), `share_settings` (owner_id, viewer_id, level, default `none`), `groups`, `group_members` (role, share_status default false), `expenses` (+ `expense_splits` so uneven splits can be added later without migration), `settlements`, `group_goals`, `goal_contributions`, `invites` (code, owner, kind, expires_at, revoked_at), `notifications`.
- **Backfill:** every existing user gets `privacy.default_share = 'none'`, `show_in_groups_by_default = false`, `discoverable_by_email = false`. Do not turn on any sharing for existing users.
- **Summaries are computed server-side.** The client must never receive another user's raw numbers; the API returns only `{ status, budgetUsedPct, savingsGoal? }` and only when the share setting allows it. Enforce this in the API layer, not the UI.
- **Feature flag** Friends & Groups for a staged rollout (e.g. 5% → 25% → 100%).

## 3. Security and abuse
- Rate-limit `/invites/redeem` per user and IP. 4-character codes give ~1M combinations; consider 6 characters for person codes, and expire codes after 7 days.
- Group codes: add an owner setting "Approve new members", default on.
- Block/report a user; blocked users can't find or invite you.
- Audit log for share-setting changes.
- Data Privacy Act of 2012 (RA 10173) review for the sharing feature and consent copy. This is a pointer, not legal advice.

## 4. Product follow-ups
- Uneven splits (by amount, percentage, shares) and receipts.
- Real settlement via a payment partner (deep link to the user's wallet app with amount pre-filled).
- Recurring group expenses (rent, utilities).
- Camera QR scanning in "Enter code".
- Push notifications.
- Filipino (Tagalog) localisation of the whole UI, beyond the light Taglish in marketing copy.

## 5. Engineering follow-ups
- Component tests (Testing Library) for Modal focus trap, Tabs keyboard and AddExpense validation; Playwright smoke tests in CI.
- Route-level code splitting.
- `Segmented` arrow-key radio behaviour.
- Screen reader passes on iOS VoiceOver and Android TalkBack.
