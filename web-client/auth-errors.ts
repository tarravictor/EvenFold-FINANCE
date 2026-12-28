/** An error reply from Supabase Auth, with its machine-readable code (for example "otp_expired"). */
export class AuthError extends Error {
  constructor(message: string, readonly code = "") { super(message); }
}
/** The server answered and refused. Anything else (no signal, timeout, server trouble) may work on another try. */
export class AuthRejected extends AuthError {}

const support = "tickets@evenfold-finance.p.tawk.email";
const notSent = `We could not send the email. This is a problem on our side, not with your details. Please try again later or write to ${support}.`;

// Codes: https://supabase.com/docs/guides/auth/debugging/error-codes
const messages: Record<string, string> = {
  email_address_not_authorized: notSent,
  over_email_send_rate_limit: "An email was sent a moment ago, or too many went out this hour. Check your inbox and spam folder, then try again in a few minutes.",
  over_request_rate_limit: "Too many tries. Please wait a few minutes and try again.",
  user_already_exists: "This email already has an account. Sign in, or reset your password.",
  email_exists: "This email already has an account. Sign in, or reset your password.",
  email_address_invalid: "That email address cannot be used. Check it for typos or use another one.",
  signup_disabled: "New accounts are paused right now. Please try again later.",
  otp_expired: "This link has expired or was already used.",
};

/** What to show someone when an account request fails. */
export function authErrorText(error: unknown) {
  if (error instanceof AuthError) {
    if (/^Error sending /i.test(error.message)) return notSent;
    return messages[error.code] || error.message;
  }
  if (error instanceof TypeError) return "Could not reach EvenFold. Check your connection and try again.";
  return error instanceof Error ? error.message : "Please try again.";
}

export const hasCode = (error: unknown, code: string) => error instanceof AuthError && error.code === code;
