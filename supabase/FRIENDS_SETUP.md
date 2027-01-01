# Switching on Friends & Groups

Friends & Groups needs two database migrations on the live Supabase project before the app can use it.
`supabase/friends-setup.sql` holds both, in the right order, in one transaction. It is safe to run twice.

1. Open the Supabase dashboard, pick the EvenFold project, and go to **SQL Editor → New query**.
2. Paste all of `supabase/friends-check.sql` and press **Run**. It only reads. If every row says `yes`, skip to step 5.
3. Open a new query, paste all of `supabase/friends-setup.sql`, and press **Run**. If it shows an error, nothing was changed: copy the error and send it over.
4. Run `supabase/friends-check.sql` again. Every row should now say `yes`.
5. Merge the pull request that sets `friendsComingSoon = false` in `app/circles.tsx`. GitHub Pages redeploys on its own.
6. On the live site, sign in with two different accounts (for example in a normal and a private window) and test:
   create a group with one, join it by code with the other, add an expense, settle up, and send a friend request by friend code.

Do not run `20261031000000_friend_circles.sql` on its own after `friends_groups` is applied: it would put back the
older versions of the group functions. Use `friends-setup.sql`, which always runs them in order.

## Cash or online payments with proof (December 2026)

Run `supabase/migrations/20261229000000_payment_proof.sql` once, after the setup above and before deploying the app
version that asks for the payment method. It is one transaction and safe to run twice. Then run `friends-check.sql` again.

## Profile photos (December 2026)

Run `supabase/migrations/20261231000000_profile_photos.sql` once. It is one transaction and safe to run twice. Until it
is applied the app hides "Profile photo" in Account settings and shows initials in Groups, so the app can be
deployed before or after it. Then run `friends-check.sql` again.

## Goal and payment icons, GCash number (December 2026)

Run `supabase/migrations/20261231010000_icons_and_gcash.sql` once. It is one transaction and safe to run twice. Until it
is applied the app hides the icon choices in Groups and does not ask for a GCash number, so the app can be deployed
before or after it. Then run `friends-check.sql` again.

## Speed (January 2027)

Run `supabase/migrations/20270101000000_speed.sql` once, after everything above. It is one transaction and safe to run
twice. It adds indexes and rewrites the access rules so they run once per query instead of once per row. Who can read
what does not change, and the app works before and after it. Then run `friends-check.sql` again. If you ever run
`friends-setup.sql` again, run this file again after it.
