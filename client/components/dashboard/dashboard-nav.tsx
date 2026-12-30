"use client";

import type { Route } from "next";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, FileText, Key, BookOpen, CreditCard, FolderPlus, Settings } from "lucide-react";

type NavItem = { href: string; label: string; icon: LucideIcon };
type NavSection = { label: string; items: NavItem[] };

const navSections: NavSection[] = [
  {
    label: "Content",
    items: [
      { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
      { href: "/dashboard/posts", label: "Posts", icon: FileText }
    ]
  },
  {
    label: "Developer",
    items: [
      { href: "/dashboard/api-keys", label: "API keys", icon: Key },
      { href: "/dashboard/docs", label: "Docs", icon: BookOpen }
    ]
  },
  {
    label: "Account",
    items: [
      { href: "/dashboard/projects/new", label: "New project", icon: FolderPlus },
      { href: "/dashboard/billing", label: "Billing", icon: CreditCard },
      { href: "/dashboard/settings", label: "Settings", icon: Settings }
    ]
  }
];

function isActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === href;
  return pathname.startsWith(href);
}

export function DashboardNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <nav aria-label="Dashboard" className="flex-1 space-y-5 px-3 py-4">
      {navSections.map((section) => (
        <div key={section.label}>
          <p className="mb-1 px-3 text-xs font-medium text-slate">{section.label}</p>
          <div className="space-y-0.5">
            {section.items.map((item) => {
              const active = isActive(pathname, item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href as Route}
                  aria-current={active ? "page" : undefined}
                  onClick={onNavigate}
                  className={[
                    "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                    active ? "bg-brand-soft text-brand-dark" : "text-slate hover:bg-paper hover:text-ink"
                  ].join(" ")}
                >
                  <Icon size={16} strokeWidth={1.75} className="shrink-0" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}
