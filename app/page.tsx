import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import Workspace from "@/components/Workspace";

export default async function HomePage() {
  const session = await getSession();
  if (!session) redirect("/login");
  return <Workspace user={session} />;
}
