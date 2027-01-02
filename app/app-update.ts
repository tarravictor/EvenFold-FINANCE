import { useEffect, useState } from "react";

/** How to get the newest version, in words that fit the device. Ctrl+Shift+R means nothing on a phone. */
export function refreshSteps() {
  if (typeof window === "undefined" || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return "Close the web app fully and open it again.";
  return `Reopen the web app, or press ${/Mac/i.test(navigator.platform) ? "Cmd" : "Ctrl"}+Shift+R to refresh the page.`;
}
/** True when the site now serves a different build than the one running in this tab. Built files carry a fingerprint in their name. */
async function newerVersion() {
  const mine = document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/"]')?.src.split("/").pop();
  if (!mine || !navigator.onLine) return false;
  const response = await fetch(import.meta.env.BASE_URL, { cache: "no-store" });
  const page = response.ok ? await response.text() : "";
  // A Wi-Fi sign-in page or an error page is not a new version.
  return /\/assets\/index-[^"]+\.js/.test(page) && !page.includes(mine);
}
const every = 15 * 60_000;
/** Looks for a new version on opening, on coming back to the tab, and now and then while it stays open. */
export function useUpdateReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (ready) return;
    let last = -Infinity, gone = false;
    const look = () => {
      if (document.visibilityState !== "visible" || performance.now() - last < 60_000) return;
      last = performance.now();
      void newerVersion().then(found => { if (found && !gone) setReady(true); }).catch(() => {});
    };
    look();
    const timer = window.setInterval(look, every);
    document.addEventListener("visibilitychange", look);
    return () => { gone = true; window.clearInterval(timer); document.removeEventListener("visibilitychange", look); };
  }, [ready]);
  return ready;
}
