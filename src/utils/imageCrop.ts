import type { BoundingBox } from "../types/wardrobe";

export async function fileToOptimizedDataUrl(
  file: File,
  maxDimension = 1280,
  quality = 0.88
): Promise<{ dataUrl: string; mimeType: string }> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.readAsDataURL(file);
  });

  const img = await loadImage(rawUrl);
  const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return { dataUrl: rawUrl, mimeType: file.type || "image/jpeg" };
  }

  ctx.drawImage(img, 0, 0, width, height);
  const mimeType = file.type === "image/png" ? "image/png" : "image/jpeg";
  const dataUrl = canvas.toDataURL(mimeType, quality);
  return { dataUrl, mimeType };
}

export async function cropBoundingBox(
  sourceDataUrl: string,
  box?: BoundingBox
): Promise<string> {
  if (!box || box.width <= 0 || box.height <= 0) {
    return sourceDataUrl;
  }

  try {
    const img = await loadImage(sourceDataUrl);
    // Add 6% breathing room around the detected item
    const padX = Math.max(4, box.width * 0.08);
    const padY = Math.max(4, box.height * 0.08);

    const xPct = Math.max(0, box.x - padX);
    const yPct = Math.max(0, box.y - padY);
    const wPct = Math.min(100 - xPct, box.width + padX * 2);
    const hPct = Math.min(100 - yPct, box.height + padY * 2);

    // If the box basically covers the entire photo, keep original
    if (wPct > 86 && hPct > 86) {
      return sourceDataUrl;
    }

    const sx = Math.round((xPct / 100) * img.width);
    const sy = Math.round((yPct / 100) * img.height);
    const sw = Math.max(40, Math.round((wPct / 100) * img.width));
    const sh = Math.max(40, Math.round((hPct / 100) * img.height));

    const maxOut = 720;
    const scale = Math.min(1, maxOut / Math.max(sw, sh));
    const outW = Math.round(sw * scale);
    const outH = Math.round(sh * scale);

    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return sourceDataUrl;

    ctx.fillStyle = "#FAF9F6";
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

    return canvas.toDataURL("image/jpeg", 0.88);
  } catch {
    return sourceDataUrl;
  }
}

export async function imageUrlToBase64(
  url: string
): Promise<{ base64: string; mimeType: string }> {
  if (url.startsWith("data:")) {
    const [header, data] = url.split(",");
    const mimeMatch = header.match(/data:([^;]+);/);
    return { base64: data || "", mimeType: mimeMatch?.[1] || "image/jpeg" };
  }

  const res = await fetch(url);
  const blob = await res.blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Failed to read image"));
    reader.readAsDataURL(blob);
  });
  const [header, data] = dataUrl.split(",");
  const mimeMatch = header.match(/data:([^;]+);/);
  return { base64: data || "", mimeType: mimeMatch?.[1] || blob.type || "image/jpeg" };
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}
