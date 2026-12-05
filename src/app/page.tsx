import Dashboard from "@/components/dashboard";
import AuthPage from "@/components/auth-page";
import { getCurrentUser } from "@/lib/auth";
import { DEMO_EMAIL, getWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function HomePage({ searchParams }: { searchParams: Promise<{ invitar?: string | string[]; androidApp?: string | string[]; pinSetupDone?: string | string[] }> }) {
  const currentUser = await getCurrentUser();
  const query = await searchParams;
  const isAndroidApp = query.androidApp === "1";
  const pinSetupDone = query.pinSetupDone === "1";
  if (!currentUser || currentUser.email === DEMO_EMAIL) {
    return <AuthPage invitationNotice={Boolean(query.invitar)} androidApp={isAndroidApp} pinSetupDone={pinSetupDone} />;
  }

  const workspace = await getWorkspace(currentUser);
  return <Dashboard initialData={workspace} isAndroidApp={isAndroidApp} pinSetupDone={pinSetupDone} />;
}
