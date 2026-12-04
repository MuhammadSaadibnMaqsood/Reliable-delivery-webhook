"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BookOpen,
  ChevronRight,
  FolderKanban,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Radio,
  Send,
  Tags,
  Webhook,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { api } from "@/lib/api";
import type { HealthReport } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { PageLoader } from "@/components/ui/loading";

interface DashboardShellProps {
  children: ReactNode;
  projectId?: string;
  projectName?: string;
}

export function DashboardShell({
  children,
  projectId,
  projectName,
}: DashboardShellProps) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [health, setHealth] = useState<HealthReport | null>(null);
  const [healthOffline, setHealthOffline] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  useEffect(() => {
    api
      .health()
      .then((res) => {
        setHealth(res);
        setHealthOffline(false);
      })
      .catch(() => setHealthOffline(true));
  }, []);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <PageLoader />
      </div>
    );
  }

  const projectNav = projectId
    ? [
        {
          label: "Overview & Settings",
          href: `/dashboard/projects/${projectId}`,
          icon: LayoutDashboard,
          active: pathname === `/dashboard/projects/${projectId}`,
        },
        {
          label: "Endpoints",
          href: `/dashboard/projects/${projectId}/endpoints`,
          icon: Radio,
          active: pathname.startsWith(
            `/dashboard/projects/${projectId}/endpoints`
          ),
        },
        {
          label: "Event Types",
          href: `/dashboard/projects/${projectId}/event-types`,
          icon: Tags,
          active: pathname.startsWith(
            `/dashboard/projects/${projectId}/event-types`
          ),
        },
        {
          label: "API Keys",
          href: `/dashboard/projects/${projectId}/api-keys`,
          icon: KeyRound,
          active: pathname.startsWith(
            `/dashboard/projects/${projectId}/api-keys`
          ),
        },
        {
          label: "Events & Retries",
          href: `/dashboard/projects/${projectId}/events`,
          icon: Send,
          active: pathname.startsWith(
            `/dashboard/projects/${projectId}/events`
          ),
        },
      ]
    : [];

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      {/* Brand */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
            <Webhook className="w-4 h-4" />
          </div>
          <span className="font-semibold text-slate-900 tracking-tight">
            HookRelay
          </span>
        </Link>
        <button
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden p-1 rounded-md text-slate-400 hover:text-slate-600"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-6 overflow-y-auto">
        <div>
          <div className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Workspace
          </div>
          <Link
            href="/dashboard"
            onClick={() => setSidebarOpen(false)}
            className={cn(
              "flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
              pathname === "/dashboard"
                ? "bg-indigo-50 text-indigo-700"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            )}
          >
            <FolderKanban className="w-4 h-4" />
            Projects
          </Link>
          <Link
            href="/docs"
            onClick={() => setSidebarOpen(false)}
            className={cn(
              "mt-1 flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
              pathname.startsWith("/docs")
                ? "bg-indigo-50 text-indigo-700"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            )}
          >
            <BookOpen className="w-4 h-4" />
            Documentation
          </Link>
        </div>

        {projectId && (
          <div>
            <div className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">
              {projectName || "Project"}
            </div>
            <div className="space-y-1">
              {projectNav.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                      item.active
                        ? "bg-indigo-50 text-indigo-700"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    )}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      {/* Status + User Footer */}
      <div className="p-3 border-t border-slate-200 space-y-3">
        <div className="px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5 text-slate-600 font-medium">
            <Activity className="w-3.5 h-3.5 text-slate-400" />
            Backend
          </span>
          {health ? (
            <Badge variant={health.status === "ok" ? "success" : "warning"} dot>
              {health.status === "ok" ? "Healthy" : "Degraded"}
            </Badge>
          ) : healthOffline ? (
            <Badge variant="error" dot>
              Offline
            </Badge>
          ) : (
            <Badge variant="default">Checking</Badge>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 px-2">
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-900 truncate">
              {user.name}
            </p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>
          <button
            onClick={logout}
            title="Sign out"
            className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] h-full z-10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Breadcrumb Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-500 hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-1.5 text-sm text-slate-500 min-w-0">
              <Link
                href="/dashboard"
                className="hover:text-slate-900 font-medium"
              >
                Projects
              </Link>
              {projectId && (
                <>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                  <Link
                    href={`/dashboard/projects/${projectId}`}
                    className="text-slate-900 font-medium truncate"
                  >
                    {projectName || projectId}
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="hidden sm:inline font-mono bg-slate-100 px-2 py-1 rounded text-slate-600">
              {user.role}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
