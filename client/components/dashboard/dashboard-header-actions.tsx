"use client";

import Link from "next/link";
import { useProjects } from "@/components/dashboard/project-context";

export function DashboardHeaderActions() {
  const { projects } = useProjects();

  if (projects.length === 0) {
    return (
      <div className="flex shrink-0 items-center gap-2">
        <Link
          href="/dashboard/projects/new"
          className="btn btn-primary shrink-0"
        >
          Create project
        </Link>
      </div>
    );
  }

  return (
    <div className="flex shrink-0 items-center gap-2">
      <Link
        href="/dashboard/posts"
        className="btn btn-secondary hidden sm:inline-flex"
      >
        View posts
      </Link>
      <Link
        href="/dashboard/posts/new"
        className="btn btn-primary"
      >
        New post
      </Link>
    </div>
  );
}
