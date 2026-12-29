import { redirect } from "next/navigation";
import { currentMatchId } from "@/lib/server/seed";

export const dynamic = "force-dynamic";

export default async function Home() {
  const id = await currentMatchId();
  redirect(`/partita/${id}`);
}
