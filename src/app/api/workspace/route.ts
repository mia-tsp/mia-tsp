import { db } from "@/db";
import { notifications, projectMembers, projects, setMembers, subtasks, taskSets, tasks, users } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { broadcastWorkspaceChange } from "@/lib/events";
import { announceSetChange } from "@/lib/redis";
import { getProjectAccess, getSetAccess, getWorkspace } from "@/lib/workspace";
import { acceptInvitations } from "@/lib/workspace";

export const dynamic = "force-dynamic";

class ApiError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

function id(value: unknown) {
  const result = String(value ?? "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(result)) throw new ApiError("Identificador no válido.");
  return result;
}

function text(value: unknown, max: number, label: string) {
  const result = String(value ?? "").trim();
  if (!result || result.length > max) throw new ApiError(`${label} debe tener entre 1 y ${max} caracteres.`);
  return result;
}

function optionalText(value: unknown, max: number) {
  return String(value ?? "").trim().slice(0, max);
}

function dateValue(value: unknown) {
  if (!value) return null;
  const result = String(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(result) || Number.isNaN(new Date(`${result}T12:00:00`).getTime())) {
    throw new ApiError("La fecha no es válida.");
  }
  return result;
}

function colorValue(value: unknown) {
  const result = String(value ?? "#16c784");
  if (!/^#[0-9a-fA-F]{6}$/.test(result)) throw new ApiError("Color no válido.");
  return result;
}

function roleValue(value: unknown): "editor" | "viewer" {
  if (value !== "editor" && value !== "viewer") throw new ApiError("Permiso no válido.");
  return value;
}

function priorityValue(value: unknown): "low" | "medium" | "high" {
  if (value !== "low" && value !== "medium" && value !== "high") throw new ApiError("Prioridad no válida.");
  return value;
}

function statusValue(value: unknown): "todo" | "progress" | "done" {
  if (value !== "todo" && value !== "progress" && value !== "done") throw new ApiError("Estado no válido.");
  return value;
}

function emailValue(value: unknown, ownEmail: string) {
  const email = String(value ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new ApiError("Introduce un correo válido.");
  if (email === ownEmail) throw new ApiError("Ya tienes acceso a este espacio.");
  return email;
}

type Required = "read" | "edit" | "owner";

async function requireProject(userId: string, projectId: string, required: Required) {
  const access = await getProjectAccess(userId, projectId);
  if (!access || (required === "owner" && access.role !== "owner") || (required === "edit" && access.role === "viewer")) {
    throw new ApiError("No tienes permiso para realizar esta acción en este proyecto.", 403);
  }
  return access;
}

async function requireSet(userId: string, setId: string, required: Required) {
  const access = await getSetAccess(userId, setId);
  if (!access || (required === "owner" && access.role !== "owner") || (required === "edit" && access.role === "viewer")) {
    throw new ApiError("No tienes permiso para realizar esta acción en este conjunto.", 403);
  }
  return access;
}

// Renaming or removing a set is allowed for its creator or for the project owner.
async function requireSetManagement(userId: string, setId: string) {
  const access = await requireSet(userId, setId, "read");
  if (access.role === "owner") return access;
  const project = await getProjectAccess(userId, access.set.projectId);
  if (project?.role !== "owner") throw new ApiError("Solo el propietario del proyecto o del conjunto puede hacer esto.", 403);
  return access;
}

async function requireTask(userId: string, taskId: string) {
  const [task] = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
  if (!task) throw new ApiError("No se encontró la tarea.", 404);
  await requireSet(userId, task.setId, "edit");
  return task;
}

async function touchProject(projectId: string) {
  await db.update(projects).set({ updatedAt: new Date() }).where(eq(projects.id, projectId));
  await announceSetChange(`project:${projectId}`);
}

async function touchSet(setId: string) {
  const [set] = await db.select().from(taskSets).where(eq(taskSets.id, setId)).limit(1);
  if (!set) return;
  await db.update(taskSets).set({ updatedAt: new Date() }).where(eq(taskSets.id, setId));
  await touchProject(set.projectId);
}

async function inviteMember(kind: "project" | "set", scopeId: string, body: Record<string, unknown>, user: typeof users.$inferSelect, scopeName: string) {
  const email = emailValue(body.email, user.email);
  const role = roleValue(body.role);
  const table = kind === "project" ? projectMembers : setMembers;
  const scopeColumn = kind === "project" ? projectMembers.projectId : setMembers.setId;
  const [targetUser] = await db.select().from(users).where(eq(users.email, email)).limit(1);

  const [existing] = await db.select().from(table).where(and(eq(scopeColumn, scopeId), eq(table.invitedEmail, email))).limit(1);
  const payload = { role, userId: targetUser?.id ?? null, status: targetUser ? "accepted" : "pending" } as const;
  const membership = existing
    ? (await db.update(table).set(payload).where(eq(table.id, existing.id)).returning())[0]
    : (await db.insert(table).values({
      [kind === "project" ? "projectId" : "setId"]: scopeId,
      invitedEmail: email,
      role,
      userId: targetUser?.id ?? null,
      status: targetUser ? "accepted" : "pending",
      invitedBy: user.id,
    } as never).returning())[0];

  if (targetUser && !existing) {
    await db.insert(notifications).values({
      userId: targetUser.id,
      title: `Te invitaron a ${scopeName}`,
      message: `${user.name} compartió contigo ${kind === "project" ? "el proyecto" : "el conjunto"} «${scopeName}» con permiso de ${role === "editor" ? "edición" : "lectura"}${kind === "project" ? " sobre todos sus conjuntos y tareas" : ""}.`,
    });
  }
  return membership;
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return Response.json({ error: "Inicia sesión para continuar." }, { status: 401 });
    await acceptInvitations(user);
    return Response.json(await getWorkspace(user), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Workspace GET error", error);
    return Response.json({ error: "No se pudo cargar el espacio de trabajo." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) throw new ApiError("Inicia sesión para continuar.", 401);
    const body = await request.json() as Record<string, unknown>;
    const action = String(body.action ?? "");
    let result: Record<string, unknown> = {};

    if (action === "project.create") {
      const [created] = await db.insert(projects).values({
        ownerId: user.id,
        name: text(body.name, 80, "El nombre"),
        description: optionalText(body.description, 280),
        color: colorValue(body.color),
      }).returning();
      result = { id: created.id };
    } else if (action === "project.update") {
      const projectId = id(body.projectId);
      await requireProject(user.id, projectId, "owner");
      await db.update(projects).set({
        name: text(body.name, 80, "El nombre"),
        description: optionalText(body.description, 280),
        color: colorValue(body.color),
        updatedAt: new Date(),
      }).where(eq(projects.id, projectId));
      await touchProject(projectId);
    } else if (action === "project.delete") {
      const projectId = id(body.projectId);
      await requireProject(user.id, projectId, "owner");
      await db.delete(projects).where(eq(projects.id, projectId));
    } else if (action === "project.member.invite") {
      const projectId = id(body.projectId);
      const { project } = await requireProject(user.id, projectId, "owner");
      const membership = await inviteMember("project", projectId, body, user, project.name);
      await touchProject(projectId);
      result = { inviteToken: membership.inviteToken, status: membership.status };
    } else if (action === "project.member.update" || action === "project.member.remove") {
      const memberId = id(body.memberId);
      const [membership] = await db.select().from(projectMembers).where(eq(projectMembers.id, memberId)).limit(1);
      if (!membership) throw new ApiError("No se encontró la invitación.", 404);
      await requireProject(user.id, membership.projectId, "owner");
      if (action === "project.member.remove") {
        await db.delete(projectMembers).where(eq(projectMembers.id, memberId));
      } else {
        await db.update(projectMembers).set({ role: roleValue(body.role) }).where(eq(projectMembers.id, memberId));
      }
      await touchProject(membership.projectId);
    } else if (action === "set.create") {
      const projectId = id(body.projectId);
      await requireProject(user.id, projectId, "edit");
      const [created] = await db.insert(taskSets).values({
        projectId,
        ownerId: user.id,
        name: text(body.name, 80, "El nombre"),
        description: optionalText(body.description, 280),
        color: colorValue(body.color),
      }).returning();
      await touchProject(projectId);
      result = { id: created.id };
    } else if (action === "set.update") {
      const setId = id(body.setId);
      await requireSetManagement(user.id, setId);
      await db.update(taskSets).set({
        name: text(body.name, 80, "El nombre"),
        description: optionalText(body.description, 280),
        color: colorValue(body.color),
        updatedAt: new Date(),
      }).where(eq(taskSets.id, setId));
      await touchSet(setId);
    } else if (action === "set.delete") {
      const setId = id(body.setId);
      const { set } = await requireSetManagement(user.id, setId);
      await db.delete(taskSets).where(eq(taskSets.id, setId));
      await touchProject(set.projectId);
    } else if (action === "set.member.invite") {
      const setId = id(body.setId);
      const { set } = await requireSet(user.id, setId, "owner");
      const membership = await inviteMember("set", setId, body, user, set.name);
      await touchSet(setId);
      result = { inviteToken: membership.inviteToken, status: membership.status };
    } else if (action === "set.member.update" || action === "set.member.remove") {
      const memberId = id(body.memberId);
      const [membership] = await db.select().from(setMembers).where(eq(setMembers.id, memberId)).limit(1);
      if (!membership) throw new ApiError("No se encontró la invitación.", 404);
      await requireSet(user.id, membership.setId, "owner");
      if (action === "set.member.remove") {
        await db.delete(setMembers).where(eq(setMembers.id, memberId));
      } else {
        await db.update(setMembers).set({ role: roleValue(body.role) }).where(eq(setMembers.id, memberId));
      }
      await touchSet(membership.setId);
    } else if (action === "task.create") {
      const setId = id(body.setId);
      await requireSet(user.id, setId, "edit");
      const dueDate = dateValue(body.dueDate);
      const startDate = dateValue(body.startDate);
      if (dueDate && startDate && startDate > dueDate) throw new ApiError("La fecha de inicio no puede ser posterior a la fecha límite.");
      const [created] = await db.insert(tasks).values({
        setId,
        title: text(body.title, 180, "El título"),
        description: optionalText(body.description, 5000),
        status: statusValue(body.status ?? "todo"),
        priority: priorityValue(body.priority ?? "medium"),
        dueDate,
        startDate,
        position: -1,
        createdBy: user.id,
      }).returning();
      await touchSet(setId);
      result = { id: created.id };
    } else if (action === "task.update") {
      const taskId = id(body.taskId);
      const task = await requireTask(user.id, taskId);
      const targetSetId = body.setId ? id(body.setId) : task.setId;
      if (targetSetId !== task.setId) await requireSet(user.id, targetSetId, "edit");
      const dueDate = dateValue(body.dueDate);
      const startDate = dateValue(body.startDate);
      if (dueDate && startDate && startDate > dueDate) throw new ApiError("La fecha de inicio no puede ser posterior a la fecha límite.");
      await db.update(tasks).set({
        setId: targetSetId,
        title: text(body.title, 180, "El título"),
        description: optionalText(body.description, 5000),
        status: statusValue(body.status ?? task.status),
        priority: priorityValue(body.priority ?? task.priority),
        dueDate,
        startDate,
        updatedAt: new Date(),
      }).where(eq(tasks.id, taskId));
      await touchSet(task.setId);
      if (targetSetId !== task.setId) await touchSet(targetSetId);
    } else if (action === "task.status") {
      const taskId = id(body.taskId);
      const task = await requireTask(user.id, taskId);
      await db.update(tasks).set({ status: statusValue(body.status), updatedAt: new Date() }).where(eq(tasks.id, taskId));
      await touchSet(task.setId);
    } else if (action === "task.delete") {
      const taskId = id(body.taskId);
      const task = await requireTask(user.id, taskId);
      await db.delete(tasks).where(eq(tasks.id, taskId));
      await touchSet(task.setId);
    } else if (action === "subtask.create") {
      const task = await requireTask(user.id, id(body.taskId));
      const [created] = await db.insert(subtasks).values({ taskId: task.id, title: text(body.title, 180, "El título") }).returning();
      await touchSet(task.setId);
      result = { id: created.id };
    } else if (action === "subtask.update" || action === "subtask.delete") {
      const subtaskId = id(body.subtaskId);
      const [subtask] = await db.select().from(subtasks).where(eq(subtasks.id, subtaskId)).limit(1);
      if (!subtask) throw new ApiError("No se encontró la subtarea.", 404);
      const task = await requireTask(user.id, subtask.taskId);
      if (action === "subtask.delete") {
        await db.delete(subtasks).where(eq(subtasks.id, subtaskId));
      } else {
        await db.update(subtasks).set({
          ...(body.title !== undefined ? { title: text(body.title, 180, "El título") } : {}),
          ...(body.completed !== undefined ? { completed: Boolean(body.completed) } : {}),
        }).where(eq(subtasks.id, subtaskId));
      }
      await touchSet(task.setId);
    } else if (action === "notification.read") {
      await db.update(notifications).set({ read: true }).where(and(eq(notifications.id, id(body.notificationId)), eq(notifications.userId, user.id)));
    } else if (action === "notification.readAll") {
      await db.update(notifications).set({ read: true }).where(eq(notifications.userId, user.id));
    } else {
      throw new ApiError("Acción no válida.");
    }

    broadcastWorkspaceChange();
    return Response.json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof ApiError) return Response.json({ error: error.message }, { status: error.status });
    console.error("Workspace POST error", error);
    return Response.json({ error: "No se pudo guardar el cambio. Inténtalo de nuevo." }, { status: 500 });
  }
}
