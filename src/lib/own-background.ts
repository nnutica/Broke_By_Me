import { tintFor } from "@/domain/tint";

/** รูปพื้นหลังของผู้ใช้ อยู่ใน IndexedDB ของเบราว์เซอร์นี้เท่านั้น ไม่ส่งขึ้น server */
const KEY = "background";
export const BACKGROUND_EVENT = "bbm:background";

function store(mode: IDBTransactionMode): Promise<IDBObjectStore> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("broke-by-me", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("files");
    open.onsuccess = () => resolve(open.result.transaction("files", mode).objectStore("files"));
    open.onerror = () => reject(open.error);
  });
}
const wait = <T,>(r: IDBRequest<T>) => new Promise<T>((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });

export const loadBackground = async (): Promise<Blob | null> => ((await wait((await store("readonly")).get(KEY))) as Blob | undefined) ?? null;
export async function clearBackground() {
  await wait((await store("readwrite")).delete(KEY));
  window.dispatchEvent(new Event(BACKGROUND_EVENT));
}

/** ย่อเป็น WebP ด้านยาว 1920px ซึ่งตัดพิกัด GPS ทิ้งไปด้วย แล้วคืนความเข้มกระจกที่เหมาะกับรูป */
export async function saveBackground(file: File): Promise<number> {
  const image = await createImageBitmap(file);
  const k = Math.min(1, 1920 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * k));
  canvas.height = Math.max(1, Math.round(image.height * k));
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);

  const small = document.createElement("canvas");
  small.width = small.height = 24;
  const ctx = small.getContext("2d")!;
  ctx.drawImage(canvas, 0, 0, 24, 24);
  const { data } = ctx.getImageData(0, 0, 24, 24);
  let light = 0;
  for (let i = 0; i < data.length; i += 4) light += (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114) / 255;

  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("แปลงรูปไม่ได้"))), "image/webp", 0.82));
  await wait((await store("readwrite")).put(blob, KEY));
  window.dispatchEvent(new Event(BACKGROUND_EVENT));
  return tintFor(light / 576);
}
