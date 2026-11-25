
"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  FileText,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  Plus,
  Settings,
  Sparkles,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

const navigation = [
  {
    label: "Dashboard",
    icon: LayoutDashboard,
    href: "/",
    available: true,
  },
  {
    label: "My Resumes",
    icon: FileText,
    href: "/resumes",
    available: false,
  },
  {
    label: "Tailoring Sessions",
    icon: Sparkles,
    href: "/sessions",
    available: false,
  },
  {
    label: "Settings",
    icon: Settings,
    href: "/settings",
    available: false,
  },
];

type AppShellProps = {
  children: ReactNode;
};

export default function AppShell({
  children,
}: AppShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#262522]">
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation overlay"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-40 bg-black/35 md:hidden"
        />
      )}

      <aside
        aria-label="Application navigation"
        className={[
          "fixed inset-y-0 left-0 z-50 flex flex-col",
          "border-r border-[#E5E2DB] bg-[#F0EEE8]",
          "transition-[width,transform] duration-200",
          "w-64",
          mobileOpen
            ? "translate-x-0"
            : "-translate-x-full",
          "md:translate-x-0",
          collapsed ? "md:w-20" : "md:w-64",
        ].join(" ")}
      >
        <div className="flex h-20 items-center justify-between px-5">
          {collapsed ? (
            <Link
              href="/"
              aria-label="TailorTeX home"
              className="hidden text-xl font-bold md:block"
            >
              T
            </Link>
          ) : (
            <Link
              href="/"
              className="tailortex-display text-2xl font-bold"
            >
              TailorTeX
            </Link>
          )}

          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="Close navigation"
            onClick={() => setMobileOpen(false)}
          >
            <X className="size-5" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="hidden md:inline-flex"
            aria-label={
              collapsed ? "Expand sidebar" : "Collapse sidebar"
            }
            aria-expanded={!collapsed}
            onClick={() => setCollapsed((value) => !value)}
          >
            {collapsed ? (
              <ChevronRight className="size-4" />
            ) : (
              <PanelLeftClose className="size-4" />
            )}
          </Button>
        </div>

        <Separator className="bg-[#E5E2DB]" />

        <nav
          aria-label="Main navigation"
          className="flex-1 space-y-2 p-3"
        >
          {navigation.map((item) => {
            const Icon = item.icon;

            const content = (
              <>
                <Icon className="size-5 shrink-0" />
                <span
                  className={collapsed ? "md:hidden" : ""}
                >
                  {item.label}
                </span>
                {!item.available && (
                  <span
                    className={[
                      "ml-auto text-[10px] uppercase tracking-wide",
                      collapsed ? "md:hidden" : "",
                    ].join(" ")}
                  >
                    Soon
                  </span>
                )}
              </>
            );

            const classes = [
              "flex h-11 items-center gap-3 rounded-lg px-3",
              "text-sm font-medium transition-colors",
              collapsed ? "md:justify-center" : "",
              item.available
                ? "bg-white text-[#262522] shadow-sm"
                : "cursor-not-allowed text-[#77746E] opacity-70",
            ].join(" ");

            return item.available ? (
              <Link
                key={item.label}
                href={item.href}
                aria-current="page"
                title={item.label}
                onClick={() => setMobileOpen(false)}
                className={classes}
              >
                {content}
              </Link>
            ) : (
              <div
                key={item.label}
                title={`${item.label} — coming soon`}
                aria-disabled="true"
                className={classes}
              >
                {content}
              </div>
            );
          })}
        </nav>

        <div className="p-3">
          <Separator className="mb-4 bg-[#E5E2DB]" />
          <div
            className={[
              "rounded-xl bg-white p-3",
              collapsed ? "md:p-2" : "",
            ].join(" ")}
          >
            <div className="flex items-center gap-3">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#E5E2DB] text-sm font-semibold">
                T
              </div>
              <div className={collapsed ? "md:hidden" : ""}>
                <p className="text-sm font-semibold">
                  Personal Workspace
                </p>
                <p className="text-xs text-[#77746E]">
                  Development preview
                </p>
              </div>
            </div>
          </div>
        </div>
      </aside>

      <div
        className={[
          "min-h-screen transition-[margin] duration-200",
          collapsed ? "md:ml-20" : "md:ml-64",
        ].join(" ")}
      >
        <header className="flex h-20 items-center justify-between border-b border-[#E5E2DB] bg-[#F7F6F2] px-5 md:px-10">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="size-5" />
            </Button>

            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-[#77746E]">
                Workspace
              </p>
              <p className="text-sm font-semibold">
                Dashboard
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            className="gap-2 border-[#DAD6CE] bg-white"
            disabled
            title="Available in a later sprint"
          >
            <Plus className="size-4" />
            <span className="hidden sm:inline">
              New Tailoring
            </span>
          </Button>
        </header>

        <main
          id="main-content"
          className="mx-auto w-full max-w-7xl px-5 py-8 md:px-10 md:py-12"
        >
          {children}
        </main>

        <footer className="px-5 pb-8 text-xs text-[#77746E] md:px-10">
          <div className="flex items-center gap-2">
            <ChevronLeft className="size-3" />
            TailorTeX · Personal MVP
          </div>
        </footer>
      </div>
    </div>
  );
}
