export type Project = {
  id: string;
  workspaceId?: string;
  name: string;
  slug?: string;
  description: string | null;
  environment: string;
  /** Set while the plan covers fewer projects than the workspace has. */
  pausedAt?: string | null;
  isOwner?: boolean;
  apiBase?: string;
  createdAt?: string;
  updatedAt?: string;
};
