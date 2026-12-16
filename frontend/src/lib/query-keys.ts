// Central TanStack Query keys shared across providers, pages, and realtime invalidation hooks.
export const PROJECTS_QUERY_KEY = ["projects", "catalog"] as const;
export const WORKSPACE_QUERY_KEY = ["workspace", "current"] as const;
export const NOTIFICATIONS_QUERY_KEY = ["notifications", "me"] as const;
