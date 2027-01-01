import { PHOTO_QUALITY, photoTargetSize } from "@/lib/upload-rules";

const FAILED = "This photo could not be prepared. Please choose another photo.";

async function decode(file: Blob): Promise<{ source: CanvasImageSource; width: number; height: number; done: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, done: () => bitmap.close() };
    } catch { /* Some phones cannot decode this way; the image element below is tried next. */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error(FAILED)); image.src = url; });
    return { source: image, width: image.naturalWidth, height: image.naturalHeight, done: () => undefined };
  } finally { URL.revokeObjectURL(url); }
}

/** Resizes a picked photo to at most 1920px wide and re-saves it as JPEG at quality 0.8. */
export async function compressPhoto(file: Blob): Promise<Blob> {
  const picture = await decode(file);
  try {
    const size = photoTargetSize(picture.width, picture.height);
    if (!size.width || !size.height) throw new Error(FAILED);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error(FAILED);
    // JPEG has no transparency, so see-through areas become white rather than black.
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, size.width, size.height);
    ctx.drawImage(picture.source, 0, 0, size.width, size.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", PHOTO_QUALITY));
    canvas.width = 0; canvas.height = 0;
    if (!blob || blob.size === 0) throw new Error(FAILED);
    return blob;
  } finally { picture.done(); }
}
