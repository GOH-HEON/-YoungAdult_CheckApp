import { AdminShell } from "@/components/layout/admin-shell";
import { canAccessPersonalNotes, canWrite, requireSession } from "@/lib/auth/session";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { appUser } = await requireSession();

  return (
    <AdminShell
      userDisplayName={appUser?.name ?? appUser?.login_id ?? "사용자"}
      userLoginId={appUser?.login_id ?? ""}
      canWrite={canWrite(appUser)}
      canAccessPersonalNotes={canAccessPersonalNotes(appUser)}
    >
      {children}
    </AdminShell>
  );
}
