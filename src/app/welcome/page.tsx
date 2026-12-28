import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Background } from "@/components/background";
import { Glass, ToastProvider } from "@/components/glass";
import { getProfile } from "@/server/cycles";
import { requireUserId } from "@/server/session";
import { WelcomeForm } from "./welcome-form";

export const metadata: Metadata = { title: "เริ่มใช้" };

export default async function WelcomePage() {
  if (await getProfile(await requireUserId())) redirect("/");
  return (
    <div className="solo">
      <Background />
      <Glass><ToastProvider><WelcomeForm /></ToastProvider></Glass>
    </div>
  );
}
