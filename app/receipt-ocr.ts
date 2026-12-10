// Reads text from a receipt photo on the device with Tesseract.js.
// The OCR engine, its WebAssembly core and the English language data are
// served from this site (copied in at build time), so no image or text leaves
// the phone. A cloud reader can be added later behind the same readReceipt().

import { parseReceipt, type ReceiptGuess } from "./receipt-parse";

export type ScanProgress = { stage: "preparing" | "loading" | "reading"; progress: number };
export type ScanResult = ReceiptGuess & { text: string; confidence: number };

const MAX_SIDE = 2000, MIN_SIDE = 1100;

/** Downscales very large photos, upscales tiny ones, and turns the image into high-contrast greyscale. */
async function prepare(file: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const long = Math.max(bitmap.width, bitmap.height);
  const scale = long > MAX_SIDE ? MAX_SIDE / long : long < MIN_SIDE ? MIN_SIDE / long : 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("This browser cannot prepare the photo.");
  context.imageSmoothingQuality = "high";
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  const data = image.data;
  // Greyscale, then stretch contrast between the 2nd and 98th percentile so
  // faded thermal print and shadows read better.
  const histogram = new Uint32Array(256);
  for (let i = 0; i < data.length; i += 4) {
    const grey = Math.round(data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
    data[i] = grey; histogram[grey]++;
  }
  const pixels = data.length / 4;
  let low = 0, high = 255, seen = 0;
  for (let v = 0; v < 256; v++) { seen += histogram[v]; if (seen > pixels * 0.02) { low = v; break; } }
  seen = 0;
  for (let v = 255; v >= 0; v--) { seen += histogram[v]; if (seen > pixels * 0.02) { high = v; break; } }
  const range = Math.max(1, high - low);
  for (let i = 0; i < data.length; i += 4) {
    const value = Math.max(0, Math.min(255, ((data[i] - low) * 255) / range));
    data[i] = data[i + 1] = data[i + 2] = value;
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

export async function readReceipt(file: Blob, today: string, onProgress: (progress: ScanProgress) => void): Promise<ScanResult> {
  onProgress({ stage: "preparing", progress: 0 });
  const canvas = await prepare(file);
  onProgress({ stage: "loading", progress: 0 });
  const { createWorker, PSM } = await import("tesseract.js");
  const base = `${import.meta.env.BASE_URL}ocr/`;
  const worker = await createWorker("eng", 1, {
    workerPath: `${base}worker.min.js`,
    corePath: `${base}core/`,
    langPath: `${base}lang`,
    workerBlobURL: false,
    gzip: true,
    logger: message => {
      if (message.status === "recognizing text") onProgress({ stage: "reading", progress: message.progress });
      else if (/load|initializ/.test(message.status)) onProgress({ stage: "loading", progress: message.progress });
    },
  });
  try {
    // One uniform block keeps each label on the same line as its amount. Tested
    // against AUTO, SINGLE_COLUMN and SPARSE_TEXT on sample receipts: those split
    // the right-hand price column off and lose most totals.
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, preserve_interword_spaces: "1" });
    const { data } = await worker.recognize(canvas);
    return { ...parseReceipt(data.text, today), text: data.text, confidence: data.confidence };
  } finally {
    await worker.terminate();
  }
}
