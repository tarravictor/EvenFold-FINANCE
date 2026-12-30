import { useState, type RefObject } from "react";
import { Check, Eye, EyeOff, TriangleAlert, XIcon } from "@/components/icons";
import { passwordOk, passwordRules, passwordStrength } from "./password-strength";

type Props = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  /** True once the person has tried to submit: rules that are still open turn red. */
  showErrors: boolean;
  /** Name and email from the same form, so a password built from them is rated Weak. */
  personal?: string[];
  inputRef?: RefObject<HTMLInputElement | null>;
};

/** Password box for choosing a new password: show/hide, strength meter and a live checklist of the rules. */
export function NewPasswordField({ id, value, onChange, showErrors, personal, inputRef }: Props) {
  const [visible, setVisible] = useState(false);
  const invalid = showErrors && !passwordOk(value);
  const strength = passwordStrength(value, personal);
  const steps = strength ? { Weak: 1, Fair: 2, Strong: 3 }[strength.level] : 0;
  return <div className="signin-field new-password" data-invalid={invalid || undefined}>
    <label htmlFor={id}>Password</label>
    <div className="signin-password">
      <input ref={inputRef} id={id} type={visible ? "text" : "password"} autoComplete="new-password" autoCapitalize="none" spellCheck={false} aria-required="true" aria-invalid={invalid} aria-describedby={`${invalid ? `${id}-error ` : ""}${id}-rules`} value={value} onChange={event => onChange(event.target.value)} placeholder="Enter your password"/>
      <button type="button" aria-label={visible ? "Hide password" : "Show password"} aria-controls={id} onClick={() => setVisible(on => !on)}>{visible ? <EyeOff size={18}/> : <Eye size={18}/>}</button>
    </div>
    {invalid && <p id={`${id}-error`} className="new-password-error" role="alert"><TriangleAlert size={16}/>{value ? "Finish the items marked below." : "Enter a password to continue."}</p>}
    <div className="strength" data-level={strength?.level}>
      <div className="strength-bar" role="meter" aria-label="Password strength" aria-valuemin={0} aria-valuemax={3} aria-valuenow={steps} aria-valuetext={strength?.level ?? "Not entered yet"}>{[1, 2, 3].map(step => <i key={step} data-on={step <= steps || undefined}/>)}</div>
      <p aria-hidden="true"><span>Password strength</span><b>{strength?.level}</b></p>
      {strength?.guessable && <small>Easy to guess. Avoid common words, your name and repeated characters.</small>}
    </div>
    {/* Each row is read out whole when its state changes. */}
    <ul id={`${id}-rules`} className="password-rules" aria-label="Password requirements" aria-live="polite">{passwordRules.map(rule => {
      const state = rule.test(value) ? "met" : invalid ? "missing" : "open";
      return <li key={rule.id} data-state={state} aria-atomic="true">
        <span className="rule-icon" aria-hidden="true">{state === "met" ? <Check size={12}/> : state === "missing" ? <XIcon size={12}/> : null}</span>
        {rule.label}<span className="sr-only">{state === "met" ? ", done" : state === "missing" ? ", missing" : ", not yet"}</span>
      </li>;
    })}</ul>
  </div>;
}
