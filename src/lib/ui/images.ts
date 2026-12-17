/**
 * Tarayıcıda: fotoğraf veya PDF'i, AI'ya gönderilecek küçük JPEG data URL'lerine çevirir.
 * Dosya sunucuya yüklenmez, saklanmaz; yalnız okuma isteğinde gider.
 */
const MAX_SIDE = 1600;
const QUALITY = 0.82;

function canvasToJpeg(canvas: HTMLCanvasElement): string {
  return canvas.toDataURL("image/jpeg", QUALITY);
}

function scaleCanvas(src: CanvasImageSource, w: number, h: number, maxSide = MAX_SIDE): HTMLCanvasElement {
  const k = Math.min(1, maxSide / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

async function imageFileToJpeg(file: File, maxSide = MAX_SIDE): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("Fotoğraf açılamadı. JPG veya PNG deneyin."));
      i.src = url;
    });
    return canvasToJpeg(scaleCanvas(img, img.naturalWidth, img.naturalHeight, maxSide));
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function pdfToJpegs(file: File, maxPages: number): Promise<string[]> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const out: string[] = [];
  for (let n = 1; n <= Math.min(doc.numPages, maxPages); n++) {
    const page = await doc.getPage(n);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(2.5, MAX_SIDE / Math.max(base.width, base.height)) });
    const c = document.createElement("canvas");
    c.width = Math.round(viewport.width);
    c.height = Math.round(viewport.height);
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    out.push(canvasToJpeg(c));
  }
  return out;
}

/** Bir veya birkaç dosya → en fazla maxPages JPEG. */
export async function filesToImages(files: FileList | File[], maxPages = 3): Promise<string[]> {
  const out: string[] = [];
  for (const f of Array.from(files)) {
    if (out.length >= maxPages) break;
    if (f.size > 25 * 1024 * 1024) throw new Error("Dosya 25 MB'tan büyük olamaz.");
    if (f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf")) out.push(...(await pdfToJpegs(f, maxPages - out.length)));
    else out.push(await imageFileToJpeg(f));
  }
  if (!out.length) throw new Error("Dosya seçilmedi.");
  return out.slice(0, maxPages);
}
