export type Role = "owner" | "editor" | "viewer";
export type Priority = "low" | "medium" | "high";
export type Status = "todo" | "progress" | "done";
export type View = "list" | "calendar" | "kanban" | "timeline" | "stats";

export type PublicUser = {
  id: string;
  name: string;
  email: string;
  isDemo: boolean;
};

export type Member = {
  id: string;
  email: string;
  name: string | null;
  role: "editor" | "viewer";
  status: "pending" | "accepted";
  inviteToken: string;
};

export type Project = {
  id: string;
  name: string;
  description: string;
  color: string;
  createdAt: string;
  ownerId: string;
  role: Role;
  setCount: number;
  taskCount: number;
  completedCount: number;
  members: Member[];
};

export type TaskSet = {
  id: string;
  projectId: string;
  name: string;
  description: string;
  color: string;
  createdAt: string;
  ownerId: string;
  role: Role;
  taskCount: number;
  completedCount: number;
  members: Member[];
};

export type Subtask = {
  id: string;
  taskId: string;
  title: string;
  completed: boolean;
  position: number;
};

export type Task = {
  id: string;
  setId: string;
  title: string;
  description: string;
  status: Status;
  priority: Priority;
  dueDate: string | null;
  startDate: string | null;
  position: number;
  subtasks: Subtask[];
  createdAt: string;
};

export type Notice = {
  id: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
};

export type Workspace = {
  user: PublicUser;
  projects: Project[];
  sets: TaskSet[];
  tasks: Task[];
  notifications: Notice[];
};

export type RecentTaskLocations = {
  projectIds: string[];
  setIds: string[];
};

const recentTaskLocationsKey = (userId: string) => `mia-tsp-quick-task-recent-${userId}`;
const emptyRecentTaskLocations = (): RecentTaskLocations => ({ projectIds: [], setIds: [] });

export function readRecentTaskLocations(userId: string): RecentTaskLocations {
  if (typeof window === "undefined") return emptyRecentTaskLocations();
  let saved: string | null;
  try {
    saved = window.localStorage.getItem(recentTaskLocationsKey(userId));
  } catch (error) {
    console.error("No se pudieron leer los accesos rápidos recientes.", error);
    return emptyRecentTaskLocations();
  }
  if (!saved) return emptyRecentTaskLocations();
  try {
    const parsed: unknown = JSON.parse(saved);
    if (!parsed || typeof parsed !== "object") return emptyRecentTaskLocations();
    const locations = parsed as Record<string, unknown>;
    return {
      projectIds: Array.isArray(locations.projectIds) ? locations.projectIds.filter((id): id is string => typeof id === "string") : [],
      setIds: Array.isArray(locations.setIds) ? locations.setIds.filter((id): id is string => typeof id === "string") : [],
    };
  } catch {
    console.error("No se pudieron interpretar los accesos rápidos recientes.");
    return emptyRecentTaskLocations();
  }
}

export function rememberRecentTaskLocation(userId: string, kind: "project" | "set", id: string): RecentTaskLocations {
  const current = readRecentTaskLocations(userId);
  const key = kind === "project" ? "projectIds" : "setIds";
  const updated = { ...current, [key]: [id, ...current[key].filter((previous) => previous !== id)].slice(0, 20) };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(recentTaskLocationsKey(userId), JSON.stringify(updated));
    } catch (error) {
      console.error("No se pudieron guardar los accesos rápidos recientes.", error);
    }
  }
  return updated;
}

export const PALETTE = ["#16c784", "#d9c738", "#9777f3", "#44a9ed", "#ef9b54", "#e9798e"];

export function localISO(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDays(date: Date, days: number) {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

export function formatDate(date: string | null, options?: Intl.DateTimeFormatOptions) {
  if (!date) return "Sin fecha";
  return new Intl.DateTimeFormat("es-ES", options ?? { day: "numeric", month: "short" }).format(new Date(`${date}T12:00:00`));
}

export function getInitials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("");
}
