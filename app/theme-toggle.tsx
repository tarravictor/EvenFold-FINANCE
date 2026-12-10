import { useEffect, useState } from "react";
import { Moon, Sun } from "@/components/icons";
import { setPreference } from "./device-settings";

/** Calls back whenever the page theme changes, so the header button and the Settings picker stay in sync. */
export function useThemeSync(onChange: (theme: "light" | "dark") => void) {
  useEffect(() => {
    const root = document.documentElement;
    const observer = new MutationObserver(() => onChange(root.dataset.theme === "dark" ? "dark" : "light"));
    observer.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, [onChange]);
}

/** Header button that flips between light and dark mode and remembers the choice on this device. */
export function ThemeToggle() {
  const [theme, setTheme] = useState<"light" | "dark">(() => document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  useThemeSync(setTheme);
  const next = theme === "dark" ? "light" : "dark";
  return <button type="button" className="top-theme" aria-label={`Switch to ${next} mode`} title={`Switch to ${next} mode`} onClick={() => {
    document.documentElement.dataset.theme = next;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "dark" ? "#0e0f13" : "#f4f5f7");
    try { setPreference("theme", next); } catch { /* storage blocked: the theme still changes for this visit */ }
    setTheme(next);
  }}>{theme === "dark" ? <Sun size={18}/> : <Moon size={18}/>}</button>;
}
