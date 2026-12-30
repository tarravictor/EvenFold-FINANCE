export const passwordRules = [
  { id: "length", label: "At least 12 characters", test: (value: string) => value.length >= 12 },
  { id: "letter", label: "A letter", test: (value: string) => /[a-z]/i.test(value) },
  { id: "number", label: "A number", test: (value: string) => /\d/.test(value) },
] as const;
export const passwordOk = (value: string) => passwordRules.every(rule => rule.test(value));

export type Strength = "Weak" | "Fair" | "Strong";
const common = /p[a@]ssw[o0]rd|qwerty|asdfgh|letmein|iloveyou|welcome|evenfold|abcdef|12345|98765/i;

/** A rough guide only, worked out on the device: length, mix of characters, and patterns that are easy to guess.
    `personal` is the name and email typed in the same form. It never blocks a password that meets the rules. */
export function passwordStrength(value: string, personal: string[] = []): { level: Strength; guessable: boolean } | null {
  if (!value) return null;
  const lower = value.toLowerCase();
  const names = personal.flatMap(text => text.toLowerCase().split("@")[0].split(/[^\p{L}\d]+/u)).filter(part => part.length >= 4);
  const guessable = common.test(value) || /(.)\1{3}/.test(value) || new Set(lower).size < Math.min(7, value.length) || names.some(part => lower.includes(part));
  if (!passwordOk(value)) return { level: "Weak", guessable: false };
  if (guessable) return { level: "Weak", guessable: true };
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z\d]/].filter(kind => kind.test(value)).length;
  return { level: value.length >= 16 || (value.length >= 14 && kinds >= 3) ? "Strong" : "Fair", guessable: false };
}
