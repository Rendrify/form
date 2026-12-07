"use client";

import { decimal } from "./dates";

/**
 * Decode, downscale and re-encode a picked image entirely on the device.
 * Re-encoding through a canvas also drops EXIF metadata (location, device),
 * which is what we want for private photos.
 */
export async function resizeImage(
  file: Blob,
  maxDim: number,
  quality = 0.85,
): Promise<{ data: string; width: number; height: number }> {
  let source: ImageBitmap | HTMLImageElement;
  try {
    source = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    source = await new Promise<HTMLImageElement>((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("Bilden kunde inte läsas."));
      };
      img.src = url;
    });
  }
  const sw = source.width;
  const sh = source.height;
  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const width = Math.max(1, Math.round(sw * scale));
  const height = Math.max(1, Math.round(sh * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Bilden kunde inte behandlas.");
  ctx.drawImage(source, 0, 0, width, height);
  if ("close" in source) source.close();
  return { data: canvas.toDataURL("image/jpeg", quality), width, height };
}

/** Save a generated file. On iOS the share sheet is the reliable route out of a home-screen app. */
export async function saveFile(name: string, content: string, mime: string): Promise<void> {
  const blob = new Blob([content], { type: mime });
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  if (isIOS && typeof navigator.canShare === "function") {
    const file = new File([blob], name, { type: mime });
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 ** 3) return `${decimal(n / 1024 ** 2)} MB`;
  return `${decimal(n / 1024 ** 3, 2)} GB`;
}
