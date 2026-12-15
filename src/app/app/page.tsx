import type { Metadata } from "next";
import FirstMoveApp from "../first-move-app";
import { restoredEmail } from "@/lib/auth-flow";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "First Move | Web App",
  robots: { index: false, follow: false },
};

export default async function WebApp() {
  const supabase = await createClient();
  const initialEmail = await restoredEmail(supabase.auth);
  return <FirstMoveApp initialEmail={initialEmail} />;
}
