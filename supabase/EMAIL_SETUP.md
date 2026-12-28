# Sending the sign-up email

New users get one email: `templates/confirm-signup.html`, a welcome from Victor with the **Verify My Email** button.
Supabase Auth makes the one-time token, sends the email and checks the token. The app only shows the screens around it.

## Why it did not arrive

Without custom SMTP, Supabase only delivers to members of the project's own team, at 2 emails an hour
([docs](https://supabase.com/docs/guides/auth/auth-smtp)). Custom SMTP was off, so nobody else could get the email.
Supabase also locks the email templates on this project until custom SMTP is on.

## Set up, in this order

1. **Deploy the app first.** The button opens `#token_hash=...`, which only the updated app understands.
2. **Get a sender.** With a Gmail account: turn on 2-Step Verification, then make an app password at
   <https://myaccount.google.com/apppasswords>. New users see this address, so a separate account for EvenFold is better
   than a personal one. Changing that Google password cancels the app password.
3. **Supabase → Authentication → Emails → SMTP Settings.** Turn on custom SMTP and fill in the table below.
4. **Supabase → Authentication → Emails → Templates → Confirm sign up.**
   Subject: `Welcome to EvenFold Finance: verify your email`. Body: all of `templates/confirm-signup.html`.
5. **Test** with an address that is not on the Supabase team: sign up, open the email, press the button, confirm.
   Then open the same link again; it should say it no longer works and offer a new one.

## Settings

| Setting | Where | Value |
| --- | --- | --- |
| Sender address | SMTP Settings | the Gmail address |
| Sender name | SMTP Settings | `EvenFold Finance` |
| Host / port | SMTP Settings | `smtp.gmail.com` / `465` |
| Username | SMTP Settings | the Gmail address |
| Password | SMTP Settings | the app password. **Never put it in this repository or in a `VITE_` variable; those are public.** |
| Emails per hour | Authentication → Rate Limits | becomes 30 when custom SMTP is turned on; raise it if needed |
| Link expiry | Sign In / Providers → Email → Email OTP expiration | `3600` seconds. If you change it, change "1 hour" in both templates. |
| Verification URL base | URL Configuration → Site URL | `https://tarravictor.github.io/EvenFold-FINANCE/` (keep the final `/`) |
| Redirect URLs | URL Configuration | the same address |
| Logo | `public/email-logo.png` | served at `<Site URL>email-logo.png`; the address is written in the template |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | GitHub repository variables | unchanged |

No new environment variables are needed.

## Good to know

- **Plain text.** Supabase's SMTP sender only sends the HTML part. `templates/confirm-signup.txt` is ready for the day
  sending moves to a [Send Email hook](https://supabase.com/docs/guides/auth/auth-hooks/send-email-hook), which can send both.
- **The extra tap.** Some mail services open links to scan them, which would use up a one-time link. So the link opens a
  "Confirm your email" screen and the token is only used when the button there is pressed.
- **HTML comments** are removed by Supabase's template engine, so Outlook-only `<!--[if mso]>` code does not work here.
