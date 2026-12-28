"use client";

import { joinWithLink } from "@/app/actions";
import { ActionForm, Field } from "@/components/glass";
import { PASSWORD_MIN } from "@/lib/labels";

export const JoinForm = ({ token }: { token: string }) => (
  <ActionForm action={joinWithLink} extra={{ token }} submit="ตั้งรหัสผ่านและเข้าใช้งาน">
    <Field label={`รหัสผ่าน (อย่างน้อย ${PASSWORD_MIN} ตัว)`} name="password" type="password" autoComplete="new-password" />
  </ActionForm>
);
