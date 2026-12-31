"use client";

import { useProjects } from "@/components/dashboard/project-context";

export function ProjectSwitcher() {
  const { projects, activeProjectId, loading, setActiveProjectId } = useProjects();

  if (!loading && projects.length === 0) {
    return (
      <span className="text-sm font-medium text-slate">No project yet</span>
    );
  }

  return (
    <label className="block min-w-0">
      <span className="sr-only">Switch project</span>
      <select
        className="input input-sm max-w-52 truncate font-semibold"
        value={activeProjectId}
        disabled={loading}
        onChange={(event) => setActiveProjectId(event.target.value)}
      >
        {projects.map((project) => (
          <option key={project.id} value={project.id}>
            {project.pausedAt ? `${project.name} (paused)` : project.name}
          </option>
        ))}
      </select>
    </label>
  );
}
