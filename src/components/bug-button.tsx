"use client";

import { notify } from "./glass";
import { Button } from "./ui/button";

/** ยังไม่ส่งไปไหน รอ Admin Panel */
export const BugButton = () => <Button className="mt-5 w-full" onClick={() => notify("ก็บอกแล้วไงว่าไม่แก้")}>แจ้งเลย กูไม่แก้</Button>;
