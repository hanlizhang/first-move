import type { Metadata } from "next";
import FirstMoveApp from "../first-move-app";
import { authNotice, restoredEmail } from "@/lib/auth-flow";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "First Move | Web App",
  robots: { index: false, follow: false },
};

export default async function WebApp({ searchParams }: {
  searchParams: Promise<{ auth?: string | string[] }>;
}) {
  const supabase = await createClient();
  const { auth } = await searchParams;
  const initialEmail = await restoredEmail(supabase.auth).catch(() => null);
  return <FirstMoveApp initialEmail={initialEmail} notice={authNotice(auth, initialEmail)} />;
}
