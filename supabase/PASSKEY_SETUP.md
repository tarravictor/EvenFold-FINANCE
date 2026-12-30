# Face ID and fingerprint sign-in

EvenFold uses passkeys through Supabase Auth (beta: <https://supabase.com/docs/guides/auth/passkeys>).
The face or fingerprint check happens on the person's device. Supabase stores a public key, never a face or fingerprint.

The buttons stay hidden until passkeys are switched on in Supabase, so the app can be deployed first.

## Switch it on

Supabase → Authentication → Passkeys:

| Setting | Value |
| --- | --- |
| Passkey authentication | on |
| Relying Party display name | `EvenFold Finance` |
| Relying Party ID | `tarravictor.github.io` |
| Relying Party origins | `https://tarravictor.github.io` |

The ID has no `https://` and no path. Origins have no path either.

## Know before changing the address

A passkey only works on the Relying Party ID it was made for. If the app moves to its own domain, everyone has to turn
Face ID on again there. Passwords keep working, so nobody is locked out.

## Test

On a real phone: sign in with a password, accept the offer, sign out, then use the Face ID button.
Then remove the passkey in Account and check that it no longer signs in.
To switch the feature off again, turn passkeys off in Supabase; the buttons disappear.
