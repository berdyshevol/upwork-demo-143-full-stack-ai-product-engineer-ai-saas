import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import Review from "@/components/Review";

export default async function ReviewPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  return <Review user={session} />;
}
