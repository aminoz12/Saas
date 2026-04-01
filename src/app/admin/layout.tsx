import { AdminBreadcrumb } from "@/components/admin/AdminBreadcrumb";
import { AdminGate } from "@/components/auth/AdminGate";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminGate>
      <div className="flex min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50">
        <AdminSidebar />
        <main className="flex min-h-screen flex-1 flex-col">
          <div className="border-b border-zinc-200 bg-white/95 px-4 py-4 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95 lg:px-8">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-2">
                <AdminBreadcrumb />
                <div>
                  <h1 className="text-lg font-semibold tracking-tight">Pilotage administratif</h1>
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">
                    Utilisateurs, commandes, stock, finance et supervision temps réel.
                  </p>
                </div>
              </div>
              <ThemeToggle />
            </div>
          </div>
          <div className="flex-1 px-4 py-6 lg:px-8">{children}</div>
        </main>
      </div>
    </AdminGate>
  );
}
