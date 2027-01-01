import { useSyncExternalStore } from "react";

// The picture each person sets in Account settings. Loaded for you and the people in your groups, and kept in memory
// only, so nothing about other people stays on the device. Needs supabase/migrations/20261231000000_profile_photos.sql;
// until that is applied `ready` stays false, the Account section stays hidden and everyone shows as an initial.

export type Photos = Record<string, string>;
type Row = { user_id: string; updated_at: string };
type State = { ready: boolean; photos: Photos };
const empty: State = { ready: false, photos: {} };
const never = { people: "", at: -Infinity };
let state = empty, versions: Record<string, string> = {}, epoch = 0, checked = never;
const listeners = new Set<() => void>();
const set = (next: State) => { state = next; listeners.forEach(listener => listener()); };
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const useStore = () => useSyncExternalStore(subscribe, () => state, () => empty);
export const usePhotos = () => useStore().photos;
export const usePhotosReady = () => useStore().ready;

async function request(path: string, body?: unknown) {
  const c = window.EVENFOLD_CONFIG;
  if (!navigator.onLine) throw new Error("Reconnect to change your photo.");
  if (!c || !window.EVENFOLD_TOKEN) throw new Error("Sign in again to change your photo.");
  const response = await fetch(`${c.url}/rest/v1/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { apikey: c.key, Authorization: `Bearer ${window.EVENFOLD_TOKEN}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error((result as { message?: string } | null)?.message || "Could not reach the server. Try again.");
  return result;
}

/** Checks which photos changed and downloads only those. With `owner`, looks at that account alone. Never throws: a photo is a nicety. */
export async function refreshPhotos(owner?: string): Promise<boolean> {
  const started = epoch;
  try {
    const rows = await request(`profile_photos?select=user_id,updated_at${owner ? `&user_id=eq.${owner}` : ""}`) as Row[];
    if (started !== epoch) return false;
    const changed = rows.filter(row => versions[row.user_id] !== row.updated_at).map(row => row.user_id);
    const there = new Set(rows.map(row => row.user_id));
    const kept = Object.fromEntries(Object.entries(state.photos).filter(([id]) => there.has(id) || (owner && id !== owner)));
    if (!state.ready || Object.keys(kept).length !== Object.keys(state.photos).length) set({ ready: true, photos: kept });
    for (let i = 0; i < changed.length; i += 25) {
      const images = await request("rpc/profile_photo_images", { p_users: changed.slice(i, i + 25) }) as (Row & { image: string })[];
      if (started !== epoch) return false;
      for (const row of images) versions[row.user_id] = row.updated_at;
      set({ ready: true, photos: { ...state.photos, ...Object.fromEntries(images.map(row => [row.user_id, `data:image/jpeg;base64,${row.image}`])) } });
    }
    return true;
  } catch { return false; /* Not set up yet, or offline: people keep their initials. */ }
}
/** Photos rarely change, so look again only when the people in your groups changed, or after five minutes. */
export async function refreshGroupPhotos(people: string) {
  if (checked.people === people && performance.now() - checked.at < 300_000) return;
  checked = { people, at: performance.now() };
  if (!await refreshPhotos()) checked = never;
}

/** Saves your photo (a JPEG data URL), or removes it with null. */
export async function savePhoto(owner: string, dataUrl: string | null) {
  const saved = await request("rpc/set_profile_photo", { p_image: dataUrl && dataUrl.slice(dataUrl.indexOf(",") + 1) }) as string | null;
  const { [owner]: _old, ...others } = state.photos;
  if (dataUrl && saved) versions[owner] = saved; else delete versions[owner];
  set({ ready: true, photos: dataUrl ? { ...others, [owner]: dataUrl } : others });
}

/** On sign-out, so the next account on this device starts clean. */
export function forgetPhotos() { epoch++; versions = {}; checked = never; set(empty); }

export type Crop = { zoom: number; x: number; y: number };
/** How the picture sits in the square: `x` and `y` run from 0 to 1 across whatever does not fit. */
export function cropBox(width: number, height: number, { zoom, x, y }: Crop) {
  const side = Math.min(width, height) / zoom;
  return { side, left: (width - side) * x, top: (height - side) * y };
}
const outSide = 256, maxBytes = 56_000; // The server accepts up to 60,000.

export async function openPhoto(file: Blob) {
  if (file.size > 25 * 1024 * 1024) throw new Error("That photo is larger than 25 MB. Choose a smaller one.");
  return createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => { throw new Error("That file could not be opened. Choose a JPG, PNG or WebP photo."); });
}
export function drawCrop(canvas: HTMLCanvasElement, picture: ImageBitmap, crop: Crop) {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot prepare the photo.");
  const { side, left, top } = cropBox(picture.width, picture.height, crop);
  context.fillStyle = "#fff"; context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(picture, left, top, side, side, 0, 0, canvas.width, canvas.height);
}
/** Redrawn small as a new JPEG on the device, which also drops hidden details such as where it was taken. */
export async function exportCrop(picture: ImageBitmap, crop: Crop) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = outSide;
  drawCrop(canvas, picture, crop);
  for (const quality of [.86, .75, .6, .45]) {
    const url = canvas.toDataURL("image/jpeg", quality);
    if (url.startsWith("data:image/jpeg") && (url.length - 23) * .75 <= maxBytes) return url;
  }
  throw new Error("That photo could not be made small enough. Try another one.");
}
