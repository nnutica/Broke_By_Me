import { describe, expect, it } from "vitest";
import { centerCrop, clampCrop, cropSide } from "./avatar-image";

const wide = { width: 1000, height: 400 };
describe("ครอปรูปโปรไฟล์", () => {
  it("เริ่มตรงกลาง เห็นด้านสั้นเต็มกรอบ", () => {
    expect(centerCrop(wide)).toEqual({ x: 500, y: 200, zoom: 1 });
    expect(cropSide(wide, 1)).toBe(400);
  });
  it("ลากหรือย่อขยายจนเลยขอบรูปไม่ได้", () => {
    expect(clampCrop(wide, { x: -50, y: 999, zoom: 1 })).toEqual({ x: 200, y: 200, zoom: 1 });
    expect(clampCrop(wide, { x: 999, y: 0, zoom: 2 })).toEqual({ x: 900, y: 100, zoom: 2 });
    expect(clampCrop(wide, { x: 900, y: 100, zoom: 0.2 })).toEqual({ x: 800, y: 200, zoom: 1 });
    expect(clampCrop(wide, { x: 500, y: 200, zoom: 99 }).zoom).toBe(4);
  });
});
