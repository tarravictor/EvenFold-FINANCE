/**
 * Product copy lives here so it can be reviewed and translated in one place.
 * Rule: navigation and buttons stay in English; light Taglish only in
 * announcements, celebrations and empty states. Full copy pack: docs/06-copy-pack.md
 */
import type { IconName } from '@/icons/Icon';

export const copy = {
  announcement: {
    kicker: 'The December 2026 update',
    title: 'EvenFold 2.0 is here',
    body: 'You asked for a way to stay organized with the people you spend with. Ito na ’yon. Friends & Groups is live, along with a cleaner, calmer EvenFold.',
    points: [
      { icon: 'user-plus', title: 'Connect your way', body: 'Invite friends with a link, a QR, a code like EVFN-7K2Q, or their username.' },
      { icon: 'split', title: 'Groups that keep it even', body: 'Add shared expenses once. We fold them into the fewest payments to settle.' },
      { icon: 'lock', title: 'Private by default', body: 'Friends see nothing about your money unless you choose to share a status.' },
    ] as Array<{ icon: IconName; title: string; body: string }>,
    signoff: 'Salamat sa feedback. This one’s for you.',
    primary: 'Take the tour',
    secondary: 'Maybe later',
  },
  onboarding: [
    { eyebrow: 'Friends & Groups', title: 'Money is easier together', body: 'Connect with friends by link, QR or code. Make groups for trips, bills or the barkada fund.' },
    { eyebrow: 'Privacy first', title: 'You decide what’s shared', body: 'Nobody sees your balance or transactions. Ever. You can choose to show a simple status like “On track”, per person.' },
    { eyebrow: 'Even-fold splits', title: 'Split once. Settle simply.', body: 'Add an expense and we split it evenly, then fold everyone’s balances into the fewest payments.' },
  ],
};
