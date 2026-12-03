import Dashboard from "@/components/dashboard";
import AuthPage from "@/components/auth-page";
import { getCurrentUser } from "@/lib/auth";
import { DEMO_EMAIL, getWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function HomePage({ searchParams }: { searchParams: Promise<{ invitar?: string | string[] }> }) {
  const currentUser = await getCurrentUser();
  if (!currentUser || currentUser.email === DEMO_EMAIL) {
    const query = await searchParams;
    return <AuthPage invitationNotice={Boolean(query.invitar)} />;
  }

  const workspace = await getWorkspace(currentUser);
  return <Dashboard initialData={workspace} />;
}
