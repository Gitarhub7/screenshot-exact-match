/** Browser helpers to turn an upload into pixels, SVG text or a data URL. */
import type { ImagePixels, ScanInput } from "./types";

export async function readUpload(
  file: File,
): Promise<Pick<ScanInput, "svg" | "pixels" | "imageDataUrl">> {
  if (file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg")) {
    const svg = await file.text();
    return { svg };
  }
  const imageDataUrl = await readDataUrl(file);
  const pixels = await dataUrlToPixels(imageDataUrl);
  return { imageDataUrl, pixels };
}

function readDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Die Datei konnte nicht gelesen werden."));
    reader.readAsDataURL(file);
  });
}

export function dataUrlToPixels(dataUrl: string): Promise<ImagePixels> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth || image.width;
      canvas.height = image.naturalHeight || image.height;
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error("Das Bild konnte nicht ausgewertet werden."));
        return;
      }
      context.drawImage(image, 0, 0);
      const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
      resolve({ width: imageData.width, height: imageData.height, data: imageData.data });
    };
    image.onerror = () => reject(new Error("Das Bild konnte nicht geladen werden."));
    image.src = dataUrl;
  });
}
