"use client";

import { useState } from "react";
import { notify } from "./glass";
import { Button } from "./ui/button";

/** ยังไม่ส่งไปไหน รอ Admin Panel */
export function BugButton() {
  const [told, setTold] = useState(false);
  return <Button className="mt-5 w-full" aria-live="polite" onClick={() => (told ? notify("ก็บอกแล้วไงว่าไม่แก้") : setTold(true))}>{told ? "แจ้งเลย กูไม่แก้" : "Issue Feedback"}</Button>;
}
