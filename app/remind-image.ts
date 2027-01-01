import { money } from "./finance-utils";
import { crispCanvas, drawLogo, fontsReady, round, short, text, FONT } from "./split-image";

export type Reminder = { name: string; from: string; title: string; amountCents: number; lent: string; due: string; gcash: string; email: string; today: string };

const INK = "#111111", MUTED = "#5f6672", GREEN = "#037a4b", LINE = "#e5e7eb";

/** A payment reminder notice as a PNG, in the app's own look. Drawn on this device; nothing is uploaded. */
export async function makeReminderImage(r: Reminder): Promise<Blob> {
  await fontsReady();
  const rows = [["For", r.title], ["Date", r.lent], ...(r.due ? [["Due date", r.due]] : []), ...(r.from ? [["Pay to", r.from]] : [])];
  const pay = [...(r.gcash ? [["GCash number", r.gcash]] : []), ...(r.email ? [[r.gcash ? "Or email me" : "Email", r.email]] : [])];
  const width = 1080, left = 104, right = width - 104, payHeight = pay.length ? 76 + pay.length * 92 : 0;
  const height = 646 + rows.length * 74 + payHeight + 160;
  const { canvas, ctx } = crispCanvas(width, height);
  const fit = (value: string, x: number, y: number, size: number, weight: number, color: string, max: number) => {
    let scaled = size;
    ctx.font = `${weight} ${scaled}px ${FONT}`;
    while (scaled > size * .6 && ctx.measureText(value).width > max) ctx.font = `${weight} ${--scaled}px ${FONT}`;
    text(ctx, short(ctx, value, max), x, y, scaled, weight, color);
  };
  ctx.fillStyle = "#f4f5f7"; ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#ffffff"; round(ctx, 48, 48, width - 96, height - 96, 40); ctx.fill();
  drawLogo(ctx, left, 100, 64);
  text(ctx, "EvenFold", left + 82, 130, 27, 700, INK); text(ctx, "FINANCE", left + 82, 158, 19, 400, MUTED);
  text(ctx, "Payment reminder", left, 258, 54, 800, INK);
  fit(`Hi ${r.name}, this is a reminder of your due.`, left, 312, 29, 400, MUTED, right - left);
  ctx.fillStyle = "#ebf5f0"; round(ctx, left, 358, right - left, 176, 26); ctx.fill();
  text(ctx, "Amount due", left + 36, 412, 25, 400, GREEN);
  fit(money(r.amountCents), left + 36, 492, 66, 800, INK, right - left - 72);
  let y = 594;
  for (const [label, value] of rows) {
    text(ctx, label, left, y, 27, 400, MUTED);
    ctx.textAlign = "right"; fit(value, right, y, 28, 700, INK, 600); ctx.textAlign = "left";
    ctx.fillStyle = LINE; ctx.fillRect(left, y + 27, right - left, 2);
    y += 74;
  }
  if (pay.length) {
    y += 6;
    text(ctx, r.gcash ? "Please send it to" : "Please contact me at", left, y + 18, 27, 700, INK);
    y += 44;
    for (const [label, value] of pay) {
      ctx.fillStyle = "#f4f5f7"; round(ctx, left, y, right - left, 78, 18); ctx.fill();
      text(ctx, label, left + 28, y + 49, 26, 400, MUTED);
      ctx.textAlign = "right"; fit(value, right - 28, y + 50, 32, 800, INK, 540); ctx.textAlign = "left";
      y += 92;
    }
  }
  fit(r.from ? `Thank you! ${r.from}` : "Thank you!", left, height - 136, 29, 700, INK, right - left);
  text(ctx, `Personal reminder made with EvenFold Finance on ${r.today}`, left, height - 92, 21, 400, MUTED);
  return await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("The image could not be created.")), "image/png"));
}
