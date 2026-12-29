// Turns an uploaded photo into a square, cartoon-ish "sticker" avatar (posterized + saturated).
async function loadImage(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    return await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Immagine non leggibile"));
      img.src = url;
    });
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
}

export async function processPhoto(file: File): Promise<string> {
  const img = await loadImage(file);
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas non supportato");
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  const sx = (img.naturalWidth - side) / 2;
  const sy = (img.naturalHeight - side) * 0.3; // bias towards the top (faces)
  ctx.filter = "blur(0.8px) saturate(1.5) contrast(1.15)";
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
  ctx.filter = "none";
  const data = ctx.getImageData(0, 0, size, size);
  const d = data.data;
  const L = 7;
  const q = (v: number) => Math.round((v / 255) * (L - 1)) * (255 / (L - 1));
  for (let i = 0; i < d.length; i += 4) {
    d[i] = q(d[i]);
    d[i + 1] = q(d[i + 1]);
    d[i + 2] = q(d[i + 2]);
  }
  ctx.putImageData(data, 0, 0);
  return canvas.toDataURL("image/jpeg", 0.82);
}
