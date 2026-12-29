export interface ImageSize { width: number; height: number }
/** จุดกลางของส่วนที่เลือกเป็นพิกเซลของรูปจริง zoom 1 = เห็นด้านสั้นเต็มกรอบ */
export interface Crop { x: number; y: number; zoom: number }

export const MAX_ZOOM = 4;
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** ความกว้างของส่วนที่เลือก เป็นพิกเซลของรูปจริง */
export const cropSide = (image: ImageSize, zoom: number) => Math.min(image.width, image.height) / zoom;

/** กันไม่ให้กรอบเลยขอบรูป */
export function clampCrop(image: ImageSize, c: Crop): Crop {
  const zoom = clamp(c.zoom, 1, MAX_ZOOM);
  const half = cropSide(image, zoom) / 2;
  return { zoom, x: clamp(c.x, half, image.width - half), y: clamp(c.y, half, image.height - half) };
}
export const centerCrop = (image: ImageSize): Crop => ({ x: image.width / 2, y: image.height / 2, zoom: 1 });

/** ใช้ทั้งตอนแสดงให้เลือกและตอนบันทึก ที่เห็นกับที่ได้จึงตรงกัน */
export function drawCrop(canvas: HTMLCanvasElement, image: ImageBitmap, c: Crop) {
  const side = cropSide(image, c.zoom);
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, c.x - side / 2, c.y - side / 2, side, side, 0, 0, canvas.width, canvas.height);
}

/** ย่อเหลือ 256px ในเบราว์เซอร์ก่อนส่ง พิกัด GPS ในรูปหายไปด้วย */
export function cropAvatar(image: ImageBitmap, c: Crop): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  drawCrop(canvas, image, c);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("แปลงรูปไม่ได้"))), "image/webp", 0.85));
}
