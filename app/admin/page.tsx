import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import AdminDashboard from "@/components/AdminDashboard";

export default async function AdminPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "admin") {
    return (
      <div className="mx-auto mt-16 max-w-md rounded-xl border border-red-200 bg-red-50 p-8 text-center">
        <h1 className="text-xl font-semibold text-red-700">Access denied</h1>
        <p className="mt-2 text-sm text-red-600">
          The admin dashboard requires the <strong>admin</strong> role. You are signed in as{" "}
          {session.email} ({session.role}). Role-based access control is enforced server-side.
        </p>
      </div>
    );
  }
  return <AdminDashboard user={session} />;
}
