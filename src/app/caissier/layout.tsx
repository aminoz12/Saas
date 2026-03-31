import { CaissierGate } from "@/components/auth/CaissierGate";
import { CaissierSidebar } from "@/components/layout/CaissierSidebar";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

export default function CaissierLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <CaissierGate>
      <div className="flex min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50">
        <CaissierSidebar />
        <main className="flex min-h-screen flex-1 flex-col lg:ml-0">
          <div className="border-b border-zinc-200 bg-white px-4 py-4 dark:border-zinc-800 dark:bg-zinc-950 lg:px-8">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="text-lg font-semibold tracking-tight">
                  Gestion pièces auto
                </h1>
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  Module caissier — flux rapides, formulaires modulaires.
                </p>
              </div>
              <ThemeToggle />
            </div>
          </div>
          <div className="flex-1 px-4 py-6 lg:px-8">{children}</div>
        </main>
      </div>
    </CaissierGate>
  );
}
