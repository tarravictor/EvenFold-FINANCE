import Papa from "papaparse";
import { validDate } from "./planner-model";
// Exports put a ' before text that a spreadsheet could run as a formula. Take it off again, so a re-imported row matches the saved one.
const plain = (value: string) => value.replace(/^'(?=[=+\-@\t\r])/, "").trim();
self.onmessage = (event: MessageEvent<string>) => {
  try {
    const result = Papa.parse(event.data, { header: true, skipEmptyLines: true });
    const fields = ["date", "kind", "description", "category", "borrower", "amount", "settled"];
    // Files exported before loans had a repay by date do not have the last column.
    const expected = result.meta.fields?.includes("due_date") ? fields.length + 1 : fields.length;
    if (result.errors.length || result.meta.fields?.length !== expected || !fields.every(x => result.meta.fields?.includes(x))) throw new Error("Use the columns from an exported CSV: date, kind, description, category, borrower, amount, settled, and optionally due_date.");
    if (!result.data.length || result.data.length > 5000) throw new Error("Import 1 to 5,000 rows at a time.");
    const entries = result.data.map((row, i) => {
      const fail = () => { throw new Error(`Row ${i + 2}: check the date, type, amount, and required text fields.`); };
      if (!validDate.safeParse(row.date).success || !["expense", "loan"].includes(row.kind) || !/^\d+(\.\d{1,2})?$/.test(row.amount) || Number(row.amount) <= 0 || Number(row.amount) > 10000000 || !["0", "1"].includes(row.settled)) fail();
      if (![row.description, row.category].every(s => s?.trim() && s.length <= 100) || (row.kind === "loan" && (!row.borrower?.trim() || row.borrower.length > 100))) fail();
      if (row.due_date && (row.kind !== "loan" || !validDate.safeParse(row.due_date).success || row.due_date < row.date)) throw new Error(`Row ${i + 2}: due_date must be a date on or after the day the money was lent.`);
      return { id: crypto.randomUUID(), date: row.date, kind: row.kind, description: plain(row.description), category: plain(row.category), borrower: row.kind === "loan" ? plain(row.borrower) : null, amountCents: Math.round(Number(row.amount) * 100), settled: Number(row.settled), ...(row.due_date ? { dueDate: row.due_date } : {}) };
    });
    self.postMessage({ entries });
  } catch (error) { self.postMessage({ error: error instanceof Error ? error.message : "Invalid CSV." }); }
};
