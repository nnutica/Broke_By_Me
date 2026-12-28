/** ความเข้มกระจก (%) ที่ทำให้ตัวหนังสือขาวยังอ่านออก luminance 0 = ดำ 1 = ขาว */
export const tintFor = (luminance: number) => Math.round(Math.min(86, 30 + luminance * 70));
