/** Prepares a payment screenshot on the device: shrinks it and re-saves it as a JPEG, which also drops hidden details such as location. */
const maxBytes = 380_000; // The server accepts up to 400,000.

export async function prepareProof(file: Blob): Promise<string> {
  if (file.size > 25 * 1024 * 1024) throw new Error("That image is larger than 25 MB. Choose a smaller one.");
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => { throw new Error("That file could not be opened. Choose a JPG, PNG or WebP image."); });
  try {
    for (const [side, quality] of [[1600, .82], [1400, .7], [1200, .6], [900, .5]]) {
      const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("This browser cannot prepare the screenshot.");
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.imageSmoothingQuality = "high";
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", quality));
      if (blob?.type === "image/jpeg" && blob.size <= maxBytes) return await toDataUrl(blob);
    }
  } finally { bitmap.close(); }
  throw new Error("That screenshot is too large. Crop it and try again.");
}

const toDataUrl = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(new Error("That screenshot could not be read."));
  reader.readAsDataURL(blob);
});
