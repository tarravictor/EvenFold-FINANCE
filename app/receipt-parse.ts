// Turns the raw text that OCR reads off a receipt into a suggested entry.
// Pure functions only, so the rules can be tested without a camera or OCR.

export type ReceiptGuess = {
  totalCents: number | null;
  /** How the total was found: a TOTAL/AMOUNT DUE line, cash minus change, or the largest amount. */
  totalSource: "labelled" | "cash-change" | "largest" | null;
  date: string | null; // YYYY-MM-DD
  store: string | null;
  category: string | null;
};

type Merchant = { name: string; category: string; match: RegExp };

// Store names common on Philippine receipts. The pattern tolerates OCR slips
// such as 0 for O, 1 or I for L, and missing spaces or punctuation.
const merchants: Merchant[] = [
  ["Puregold", "Groceries", /pure\s?g[o0]ld/],
  ["SM Supermarket", "Groceries", /sm\s?super\s?market/],
  ["SM Hypermarket", "Groceries", /sm\s?hyper\s?market/],
  ["Savemore", "Groceries", /save\s?m[o0]re/],
  ["Robinsons Supermarket", "Groceries", /r[o0]binsons?\s?(easymart|super\s?market)/],
  ["WalterMart", "Groceries", /walter\s?mart/],
  ["Landers", "Groceries", /landers/],
  ["S&R", "Groceries", /\bs\s?&\s?r\b|s\s?and\s?r\s?membership/],
  ["Metro Supermarket", "Groceries", /metro\s?super\s?market/],
  ["Shopwise", "Groceries", /sh[o0]pwise/],
  ["AllDay", "Groceries", /all\s?day\s?(super|mart)/],
  ["Alfamart", "Groceries", /alfa\s?mart/],
  ["Dali", "Groceries", /\bdali\b/],
  ["7-Eleven", "Food", /7\s?[-.]?\s?e[l1i]even|seven\s?e[l1i]even/],
  ["Ministop", "Food", /mini\s?st[o0]p/],
  ["FamilyMart", "Food", /family\s?mart/],
  ["Lawson", "Food", /laws[o0]n/],
  ["Jollibee", "Food", /j[o0][l1i]{2}ibee/],
  ["McDonald's", "Food", /mc\s?d[o0]nald/],
  ["Chowking", "Food", /ch[o0]wking/],
  ["Mang Inasal", "Food", /mang\s?inasal/],
  ["Greenwich", "Food", /greenwich/],
  ["KFC", "Food", /\bkfc\b/],
  ["Burger King", "Food", /burger\s?king/],
  ["Shakey's", "Food", /shakey/],
  ["Max's", "Food", /max'?s\s?(restaurant|of manila)/],
  ["Red Ribbon", "Food", /red\s?ribb[o0]n/],
  ["Goldilocks", "Food", /g[o0]ld[i1l]l[o0]cks/],
  ["Army Navy", "Food", /army\s?navy/],
  ["Starbucks", "Coffee", /starbucks/],
  ["The Coffee Bean", "Coffee", /coffee\s?bean/],
  ["Tim Hortons", "Coffee", /tim\s?h[o0]rt[o0]ns/],
  ["But First, Coffee", "Coffee", /but\s?first/],
  ["Bo's Coffee", "Coffee", /bo'?s\s?coffee/],
  ["Dunkin'", "Coffee", /dunkin/],
  ["Tim Ho Wan", "Food", /tim\s?ho\s?wan/],
  ["Shell", "Transport", /\bshell\b|pilipinas\s?shell/],
  ["Petron", "Transport", /petr[o0]n/],
  ["Caltex", "Transport", /caltex/],
  ["Seaoil", "Transport", /sea\s?[o0]il/],
  ["Phoenix", "Transport", /ph[o0]enix\s?petr[o0]leum/],
  ["Grab", "Transport", /\bgrab\b/],
  ["Meralco", "Bills", /meralc[o0]/],
  ["Maynilad", "Bills", /maynilad/],
  ["Manila Water", "Bills", /manila\s?water/],
  ["PLDT", "Bills", /\bpldt\b/],
  ["Globe", "Bills", /gl[o0]be\s?telec[o0]m/],
  ["Converge", "Bills", /c[o0]nverge\s?ict/],
  ["National Book Store", "School", /nati[o0]nal\s?b[o0]{2}k/],
  ["Fully Booked", "School", /fully\s?b[o0]{2}ked/],
  ["Mercury Drug", "Other", /mercury\s?drug/],
  ["Watsons", "Other", /wats[o0]ns/],
  ["Southstar Drug", "Other", /s[o0]uthstar/],
].map(([name, category, match]) => ({ name, category, match } as Merchant));

// When the store is unknown, words on the receipt can still hint at a category.
const keywordCategories: [RegExp, string][] = [
  [/unleaded|diesel|gas[o0]line|liters?\b|\bltrs?\b|fuel|toll|parking|fare/, "Transport"],
  [/\bkwh\b|kilowatt|billing period|account no|due date|cu\.?\s?m\b/, "Bills"],
  [/latte|americano|espress[o0]|frappe|cappuccin[o0]|macchiat[o0]/, "Coffee"],
  [/tuition|notebook|ballpen|bond paper|school/, "School"],
  [/\bdine\s?in\b|take\s?out|\bmeal\b|\brice\b|chicken|burger|fries|server|table\s?#?\d/, "Food"],
];

// Labels that are never the store name.
const notStore = /official receipt|sales invoice|invoice|receipt|vat\s?reg|\btin\b|\bmin\b|serial|permit|\bptu\b|\bacc\b|address|branch|tel\b|telephone|phone|cashier|operated by|owned by|welcome|thank|date|time|terminal|pos\b|trans|^[\d\W]+$/;

const totalLabels: [RegExp, number][] = [
  [/total\s?amount\s?due|amount\s?due|total\s?due|net\s?amount\s?due|total\s?payable|amount\s?payable/, 4],
  [/grand\s?total/, 3],
  [/\btotal\s?(sales|amount|php|p|₱)?\b/, 2],
];
const notTotal = /sub\s?-?\s?total|total\s?(qty|quantity|items?|item\s?count|savings|discount|vat|vatable|tax|pts|points)|vatable|vat\s?(exempt|amount|zero)|no\.?\s?of\s?items|change|cash\b|tendered|less\s?:?\s?(sc|pwd|disc)/;

/** Fix letters OCR commonly reads in place of digits, but only inside number-like runs. */
function fixDigits(text: string) {
  return text.replace(/[\dOoIlSB][\dOoIlSB,.]*[.,]\s?[\dOoIlSB]{2}\b/g, run =>
    /\d/.test(run) ? run.replace(/[Oo]/g, "0").replace(/[Il]/g, "1").replace(/S/g, "5").replace(/B/g, "8") : run);
}

/** All amounts with two decimals on a line, in pesos (cents). */
export function amountsIn(line: string): number[] {
  const found: number[] = [];
  const pattern = /(?<![\d.,])(\d{1,3}(?:[,\s]\d{3})+|\d{1,7})\s?[.,]\s?(\d{2})(?![\d])/g;
  for (const match of fixDigits(line).matchAll(pattern)) {
    const whole = Number(match[1].replace(/[,\s]/g, ""));
    const cents = whole * 100 + Number(match[2]);
    if (cents > 0 && cents <= 10_000_000_00) found.push(cents);
  }
  return found;
}

function findTotal(lines: string[]): Pick<ReceiptGuess, "totalCents" | "totalSource"> {
  let best: { cents: number; score: number; index: number } | null = null;
  lines.forEach((raw, index) => {
    const line = raw.toLowerCase();
    if (notTotal.test(line)) return;
    for (const [label, score] of totalLabels) {
      if (!label.test(line)) continue;
      // The amount is usually on the same line, sometimes on the next one.
      const amounts = amountsIn(raw).length ? amountsIn(raw) : amountsIn(lines[index + 1] || "");
      // OCR sometimes drops the decimals ("TOTAL 185."), so accept a whole number at the end of a total line.
      const whole = raw.match(/(?<![\d.,])(\d{1,3}(?:,\d{3})+|\d{1,7})\s?[.,]?\s*$/);
      const cents = amounts.at(-1) ?? (whole ? Number(whole[1].replace(/,/g, "")) * 100 : undefined);
      // A later line with the same strength wins: receipts often show a
      // pre-discount TOTAL first and the AMOUNT DUE after it.
      if (cents && (!best || score > best.score || (score === best.score && index > best.index))) best = { cents, score, index };
      break;
    }
  });
  if (best) return { totalCents: (best as { cents: number }).cents, totalSource: "labelled" };

  // CASH 500.00 / CHANGE 87.50 means the total was 412.50.
  const valueAfter = (label: RegExp) => {
    const index = lines.findIndex(line => label.test(line.toLowerCase()));
    if (index < 0) return null;
    return amountsIn(lines[index]).at(-1) ?? amountsIn(lines[index + 1] || "").at(0) ?? null;
  };
  const changeAt = lines.findIndex(line => /\bc?hange\b|sukli/.test(line.toLowerCase()));
  const change = valueAfter(/\bc?hange\b|sukli/);
  // The cash line is labelled CASH, or failing that it is the line just above CHANGE.
  const cash = valueAfter(/\bcash\b|tendered|amount\s?paid/) ?? (changeAt > 0 ? amountsIn(lines[changeAt - 1]).at(-1) ?? null : null);
  if (cash !== null && change !== null && cash > change) return { totalCents: cash - change, totalSource: "cash-change" };

  // Last resort: the largest amount that is not the cash handed over.
  const all = lines.flatMap((line, index) => /\bcash\b|tendered|c?hange\b/i.test(line) || index === changeAt - 1 ? [] : amountsIn(line));
  if (all.length) return { totalCents: Math.max(...all), totalSource: "largest" };
  return { totalCents: null, totalSource: null };
}

const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
function isoDate(year: number, month: number, day: number) {
  if (year < 100) year += 2000;
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 2000 || year > 2099) return null;
  const value = new Date(Date.UTC(year, month - 1, day));
  if (value.getUTCMonth() !== month - 1) return null;
  return value.toISOString().slice(0, 10);
}

/** Finds the purchase date. Philippine receipts write numeric dates month first (12/05/2026). */
export function findDate(text: string, today: string): string | null {
  const t = fixDigits(text).replace(/[Oo](?=\d)|(?<=\d)[Oo]/g, "0");
  const candidates: string[] = [];
  const push = (value: string | null) => { if (value) candidates.push(value); };
  for (const m of t.matchAll(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/g)) push(isoDate(+m[1], +m[2], +m[3]));
  for (const m of t.matchAll(/\b(\d{1,2})\s?[-/.]\s?(\d{1,2})\s?[-/.]\s?(\d{4}|\d{2})\b/g)) {
    // Month first; fall back to day first only when month first is impossible.
    push(isoDate(+m[3], +m[1], +m[2]) ?? isoDate(+m[3], +m[2], +m[1]));
  }
  const monthWord = "(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?";
  for (const m of t.toLowerCase().matchAll(new RegExp(`\\b${monthWord}\\s?(\\d{1,2}),?\\s?(\\d{4}|\\d{2})\\b`, "g"))) push(isoDate(+m[3], months.indexOf(m[1].slice(0, 3)) + 1, +m[2]));
  for (const m of t.toLowerCase().matchAll(new RegExp(`\\b(\\d{1,2})\\s?[- ]?${monthWord}\\s?[- ]?,?\\s?(\\d{4}|\\d{2})\\b`, "g"))) push(isoDate(+m[3], months.indexOf(m[2].slice(0, 3)) + 1, +m[1]));
  // Ignore dates that cannot be a recent purchase, such as permit or PTU dates years back.
  const latest = new Date(`${today}T12:00:00Z`); latest.setUTCDate(latest.getUTCDate() + 1);
  const earliest = new Date(`${today}T12:00:00Z`); earliest.setUTCFullYear(earliest.getUTCFullYear() - 1);
  const plausible = candidates.filter(value => { const d = new Date(`${value}T12:00:00Z`); return d <= latest && d >= earliest; });
  // The purchase date is usually the most recent date printed on the receipt.
  return plausible.sort().at(-1) ?? null;
}

function titleCase(value: string) {
  return value.toLowerCase().replace(/(^|[\s\-&.])[a-z]/g, letter => letter.toUpperCase()).replace(/\b(Sm|Ii|Iii|Inc|Corp)\b/g, word => word.toUpperCase());
}

function findStore(lines: string[], flat: string): Pick<ReceiptGuess, "store" | "category"> {
  const merchant = merchants.find(item => item.match.test(flat));
  if (merchant) return { store: merchant.name, category: merchant.category };
  // Otherwise use the first line near the top that reads like a name.
  const top = lines.slice(0, 6).map(line => line.replace(/[^A-Za-z0-9&'.\- ]/g, " ").replace(/\s+/g, " ").trim());
  const name = top.find(line => {
    const letters = line.replace(/[^A-Za-z]/g, "");
    return letters.length >= 3 && letters.length / line.replace(/\s/g, "").length > 0.7 && !notStore.test(line.toLowerCase());
  });
  const category = keywordCategories.find(([pattern]) => pattern.test(flat))?.[1] ?? null;
  return { store: name ? titleCase(name).slice(0, 60) : null, category };
}

export function parseReceipt(text: string, today: string): ReceiptGuess {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const flat = lines.join(" \n ").toLowerCase();
  return { ...findTotal(lines), date: findDate(text, today), ...findStore(lines, flat) };
}
