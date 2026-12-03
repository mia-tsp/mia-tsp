import Dashboard from "@/components/dashboard";
import { getCurrentUser } from "@/lib/auth";
import { ensureDemoData, getWorkspace } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const currentUser = await getCurrentUser();
  const user = currentUser ?? await ensureDemoData();
  const workspace = await getWorkspace(user);

  return <Dashboard initialData={workspace} initiallyAuthenticated={Boolean(currentUser)} />;
}
