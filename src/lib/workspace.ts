import { db } from "@/db";
import { notifications, projectMembers, projects, setMembers, subtasks, taskSets, tasks, users } from "@/db/schema";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { addDays, localISO, type Member, type Priority, type Project, type Role, type Status, type TaskSet, type Workspace } from "@/lib/types";

export const DEMO_EMAIL = "demo@miatsp.app";

type SeedTask = {
  title: string;
  description: string;
  status: Status;
  priority: Priority;
  offset: number;
  startOffset?: number;
};

const seedProjects: {
  name: string;
  description: string;
  color: string;
  sets: { name: string; color: string; items: SeedTask[] }[];
}[] = [
  {
    name: "Trabajo y proyectos",
    description: "Todo lo relacionado con tu trabajo y tus proyectos activos.",
    color: "#16c784",
    sets: [
      {
        name: "Trabajo", color: "#16c784", items: [
          { title: "Revisar informe mensual", description: "Revisar los resultados y dejar comentarios antes de enviarlo al equipo.", status: "todo", priority: "high", offset: 0 },
          { title: "Preparar presentación", description: "Crear las diapositivas para la reunión del equipo.", status: "progress", priority: "medium", offset: 1, startOffset: 0 },
          { title: "Comprar insumos", description: "Pedir materiales para la oficina.", status: "todo", priority: "medium", offset: 2 },
          { title: "Actualizar sistema", description: "Revisar los cambios de la última versión.", status: "done", priority: "low", offset: 3 },
          { title: "Enviar reporte al cliente", description: "Compartir avances y próximos pasos.", status: "todo", priority: "medium", offset: 4 },
          { title: "Reunión de planificación", description: "Alinear prioridades para esta semana.", status: "done", priority: "low", offset: -1 },
          { title: "Organizar documentación", description: "Ordenar archivos y notas del proyecto.", status: "done", priority: "low", offset: 5 },
          { title: "Definir objetivos del trimestre", description: "Establecer las metas principales del equipo.", status: "todo", priority: "high", offset: 7 },
        ],
      },
      {
        name: "Proyectos", color: "#44a9ed", items: [
          { title: "Diseñar página de inicio", description: "Definir estructura y componentes.", status: "progress", priority: "high", offset: 2, startOffset: -1 },
          { title: "Crear guía de estilos", description: "Documentar colores y tipografía.", status: "todo", priority: "medium", offset: 3 },
          { title: "Revisar comentarios", description: "Incorporar sugerencias del equipo.", status: "todo", priority: "medium", offset: 4 },
          { title: "Preparar prototipo", description: "Conectar los flujos principales.", status: "todo", priority: "high", offset: 5 },
          { title: "Planificar lanzamiento", description: "Definir hitos y fechas.", status: "todo", priority: "medium", offset: 8 },
          { title: "Organizar recursos", description: "Centralizar archivos compartidos.", status: "done", priority: "low", offset: -4 },
          { title: "Reunir referencias", description: "Guardar inspiración visual.", status: "done", priority: "low", offset: -3 },
          { title: "Definir alcance", description: "Acordar entregables.", status: "done", priority: "medium", offset: -2 },
          { title: "Crear repositorio", description: "Preparar la base del proyecto.", status: "done", priority: "low", offset: -1 },
          { title: "Compartir avances", description: "Enviar actualización al equipo.", status: "todo", priority: "medium", offset: 6 },
        ],
      },
    ],
  },
  {
    name: "Vida personal",
    description: "Tus asuntos personales, salud y tiempo libre.",
    color: "#d9c738",
    sets: [
      {
        name: "Personal", color: "#d9c738", items: [
          { title: "Hacer la compra semanal", description: "Preparar la lista de compras.", status: "todo", priority: "medium", offset: 1 },
          { title: "Reservar cita médica", description: "Llamar al centro de salud.", status: "todo", priority: "high", offset: 3 },
          { title: "Organizar fin de semana", description: "Planear algo para descansar.", status: "progress", priority: "low", offset: 5 },
          { title: "Pagar servicios", description: "Revisar facturas pendientes.", status: "done", priority: "medium", offset: -2 },
          { title: "Llamar a la familia", description: "Ponernos al día.", status: "done", priority: "low", offset: 2 },
        ],
      },
      {
        name: "Salud", color: "#ef9b54", items: [
          { title: "Caminar 30 minutos", description: "Salir a caminar por la tarde.", status: "todo", priority: "low", offset: 0 },
          { title: "Preparar menú saludable", description: "Organizar comidas para la semana.", status: "todo", priority: "medium", offset: 2 },
          { title: "Hacer ejercicio", description: "Seguir la rutina de entrenamiento.", status: "done", priority: "medium", offset: -1 },
          { title: "Descansar temprano", description: "Desconectar y dormir mejor.", status: "todo", priority: "low", offset: 1 },
        ],
      },
    ],
  },
  {
    name: "Estudio",
    description: "Clases, lecturas y entregas de tu formación.",
    color: "#9777f3",
    sets: [
      {
        name: "Estudio", color: "#9777f3", items: [
          { title: "Leer capítulo 4", description: "Tomar notas de los conceptos importantes.", status: "todo", priority: "medium", offset: 1 },
          { title: "Terminar ejercicios", description: "Resolver los problemas de práctica.", status: "progress", priority: "high", offset: 2 },
          { title: "Repasar apuntes", description: "Preparar la evaluación.", status: "todo", priority: "medium", offset: 4 },
          { title: "Entregar proyecto final", description: "Subir la entrega a la plataforma.", status: "todo", priority: "high", offset: 9 },
          { title: "Investigar bibliografía", description: "Buscar fuentes para el ensayo.", status: "done", priority: "low", offset: -3 },
          { title: "Ver clase grabada", description: "Revisar las notas de la semana.", status: "done", priority: "low", offset: -1 },
        ],
      },
    ],
  },
];

export async function ensureDemoData() {
  const inserted = await db.insert(users).values({
    name: "Alex Martínez",
    email: DEMO_EMAIL,
  }).onConflictDoNothing().returning();

  const user = inserted[0] ?? (await db.select().from(users).where(eq(users.email, DEMO_EMAIL)).limit(1))[0];
  if (!user) throw new Error("No se pudo crear el espacio de demostración");

  if (inserted.length > 0) {
    const today = new Date();
    for (const seedProject of seedProjects) {
      const [project] = await db.insert(projects).values({
        ownerId: user.id,
        name: seedProject.name,
        description: seedProject.description,
        color: seedProject.color,
      }).returning();
      for (const seed of seedProject.sets) {
        const [set] = await db.insert(taskSets).values({
          projectId: project.id,
          ownerId: user.id,
          name: seed.name,
          color: seed.color,
        }).returning();
        const rows = await db.insert(tasks).values(seed.items.map((item, index) => ({
          setId: set.id,
          title: item.title,
          description: item.description,
          status: item.status,
          priority: item.priority,
          dueDate: localISO(addDays(today, item.offset)),
          startDate: item.startOffset === undefined ? null : localISO(addDays(today, item.startOffset)),
          position: index,
          createdBy: user.id,
        }))).returning();
        if (seed.name === "Trabajo") {
          await db.insert(subtasks).values([
            { taskId: rows[0].id, title: "Revisar cifras principales", completed: true, position: 0 },
            { taskId: rows[0].id, title: "Enviar comentarios al equipo", completed: false, position: 1 },
            { taskId: rows[1].id, title: "Preparar contenido", completed: true, position: 0 },
            { taskId: rows[1].id, title: "Revisar diseño de diapositivas", completed: false, position: 1 },
          ]);
        }
      }
    }
    await db.insert(notifications).values({
      userId: user.id,
      title: "¡Bienvenido a Mia TSP!",
      message: "Tu espacio está listo. Organiza tus tareas por proyectos y explora las vistas.",
    });
  }
  return user;
}

export async function acceptInvitations(user: { id: string; email: string }) {
  const email = user.email.toLowerCase();
  const pendingSets = await db.select().from(setMembers).where(and(eq(setMembers.invitedEmail, email), eq(setMembers.status, "pending")));
  const pendingProjects = await db.select().from(projectMembers).where(and(eq(projectMembers.invitedEmail, email), eq(projectMembers.status, "pending")));
  if (pendingSets.length === 0 && pendingProjects.length === 0) return;

  if (pendingSets.length > 0) {
    await db.update(setMembers).set({ userId: user.id, status: "accepted" }).where(and(eq(setMembers.invitedEmail, email), eq(setMembers.status, "pending")));
  }
  if (pendingProjects.length > 0) {
    await db.update(projectMembers).set({ userId: user.id, status: "accepted" }).where(and(eq(projectMembers.invitedEmail, email), eq(projectMembers.status, "pending")));
  }
  await db.insert(notifications).values({
    userId: user.id,
    title: "Tienes acceso a nuevos espacios",
    message: `Se añadieron ${pendingProjects.length} ${pendingProjects.length === 1 ? "proyecto" : "proyectos"} y ${pendingSets.length} ${pendingSets.length === 1 ? "conjunto" : "conjuntos"} compartidos contigo.`,
  });
}

function strongestRole(...candidates: (Role | undefined | null)[]): Role | null {
  const roles = candidates.filter((role): role is Role => Boolean(role));
  if (roles.length === 0) return null;
  if (roles.includes("owner")) return "owner";
  if (roles.includes("editor")) return "editor";
  return "viewer";
}

export async function getProjectAccess(userId: string, projectId: string): Promise<{ role: Role; project: typeof projects.$inferSelect } | null> {
  const [project] = await db.select().from(projects).where(eq(projects.id, projectId)).limit(1);
  if (!project) return null;
  if (project.ownerId === userId) return { role: "owner", project };
  const [membership] = await db.select().from(projectMembers).where(and(
    eq(projectMembers.projectId, projectId),
    eq(projectMembers.userId, userId),
    eq(projectMembers.status, "accepted"),
  )).limit(1);
  return membership ? { role: membership.role, project } : null;
}

// Access to a set combines the project invitation (applies to every set and task inside)
// with an optional invitation limited to this single set.
export async function getSetAccess(userId: string, setId: string): Promise<{ role: Role; set: typeof taskSets.$inferSelect } | null> {
  const [set] = await db.select().from(taskSets).where(eq(taskSets.id, setId)).limit(1);
  if (!set) return null;
  if (set.ownerId === userId) return { role: "owner", set };
  const projectAccess = await getProjectAccess(userId, set.projectId);
  const [membership] = await db.select().from(setMembers).where(and(
    eq(setMembers.setId, setId),
    eq(setMembers.userId, userId),
    eq(setMembers.status, "accepted"),
  )).limit(1);
  const role = strongestRole(projectAccess?.role, membership?.role);
  return role ? { role, set } : null;
}

function toMember(membership: typeof setMembers.$inferSelect | typeof projectMembers.$inferSelect, name: string | null): Member {
  return {
    id: membership.id,
    email: membership.invitedEmail,
    name,
    role: membership.role,
    status: membership.status,
    inviteToken: membership.inviteToken,
  };
}

export async function getWorkspace(user: typeof users.$inferSelect): Promise<Workspace> {
  const ownedProjects = await db.select().from(projects).where(eq(projects.ownerId, user.id)).orderBy(asc(projects.createdAt));
  const sharedProjects = await db.select({ project: projects, role: projectMembers.role }).from(projectMembers)
    .innerJoin(projects, eq(projectMembers.projectId, projects.id))
    .where(and(eq(projectMembers.userId, user.id), eq(projectMembers.status, "accepted")));

  const projectRoles = new Map<string, { project: typeof projects.$inferSelect; role: Role }>();
  for (const project of ownedProjects) projectRoles.set(project.id, { project, role: "owner" });
  for (const { project, role } of sharedProjects) {
    if (!projectRoles.has(project.id)) projectRoles.set(project.id, { project, role: role as Role });
  }
  const projectIds = [...projectRoles.keys()];

  const ownedSets = await db.select().from(taskSets).where(eq(taskSets.ownerId, user.id));
  const projectSets = projectIds.length
    ? await db.select().from(taskSets).where(inArray(taskSets.projectId, projectIds))
    : [];
  const memberSets = await db.select({ set: taskSets, role: setMembers.role }).from(setMembers)
    .innerJoin(taskSets, eq(setMembers.setId, taskSets.id))
    .where(and(eq(setMembers.userId, user.id), eq(setMembers.status, "accepted")));
  const contextProjectIds = [...new Set([...ownedSets, ...projectSets, ...memberSets.map(({ set }) => set)]
    .map((set) => set.projectId).filter((id) => !projectRoles.has(id)))];
  const contextProjects = contextProjectIds.length
    ? await db.select().from(projects).where(inArray(projects.id, contextProjectIds))
    : [];

  const setEntries = new Map<string, { set: typeof taskSets.$inferSelect; role: Role }>();
  for (const set of [...ownedSets, ...projectSets]) {
    if (!setEntries.has(set.id)) setEntries.set(set.id, { set, role: set.ownerId === user.id ? "owner" : projectRoles.get(set.projectId)?.role ?? "viewer" });
  }
  for (const { set, role } of memberSets) {
    if (!setEntries.has(set.id)) setEntries.set(set.id, { set, role: role as Role });
  }
  const visibleSets = [...setEntries.values()];
  const setIds = visibleSets.map(({ set }) => set.id);

  const taskRows = setIds.length
    ? await db.select().from(tasks).where(inArray(tasks.setId, setIds)).orderBy(asc(tasks.position), asc(tasks.createdAt))
    : [];
  const subRows = taskRows.length
    ? await db.select().from(subtasks).where(inArray(subtasks.taskId, taskRows.map((task) => task.id))).orderBy(asc(subtasks.position))
    : [];

  const memberRows = setIds.length
    ? await db.select({ membership: setMembers, name: users.name }).from(setMembers)
      .leftJoin(users, eq(setMembers.userId, users.id)).where(inArray(setMembers.setId, setIds))
    : [];
  const projectMemberRows = projectIds.length
    ? await db.select({ membership: projectMembers, name: users.name }).from(projectMembers)
      .leftJoin(users, eq(projectMembers.userId, users.id)).where(inArray(projectMembers.projectId, projectIds))
    : [];
  const notices = await db.select().from(notifications).where(eq(notifications.userId, user.id)).orderBy(desc(notifications.createdAt)).limit(20);

  const sets: TaskSet[] = visibleSets.map(({ set, role }) => {
    const setTasks = taskRows.filter((task) => task.setId === set.id);
    return {
      id: set.id,
      projectId: set.projectId,
      name: set.name,
      description: set.description,
      color: set.color,
      createdAt: set.createdAt.toISOString(),
      ownerId: set.ownerId,
      role,
      taskCount: setTasks.length,
      completedCount: setTasks.filter((task) => task.status === "done").length,
      members: role === "owner"
        ? memberRows.filter(({ membership }) => membership.setId === set.id).map(({ membership, name }) => toMember(membership, name))
        : [],
    };
  });

  const mappedProjects: Project[] = [...projectRoles.values()].map(({ project, role }) => {
    const projectSetsHere = sets.filter((set) => set.projectId === project.id);
    return {
      id: project.id,
      name: project.name,
      description: project.description,
      color: project.color,
      createdAt: project.createdAt.toISOString(),
      ownerId: project.ownerId,
      role,
      setCount: projectSetsHere.length,
      taskCount: projectSetsHere.reduce((total, set) => total + set.taskCount, 0),
      completedCount: projectSetsHere.reduce((total, set) => total + set.completedCount, 0),
      members: role === "owner"
        ? projectMemberRows.filter(({ membership }) => membership.projectId === project.id).map(({ membership, name }) => toMember(membership, name))
        : [],
    };
  });
  for (const project of contextProjects) {
    const projectSetsHere = sets.filter((set) => set.projectId === project.id);
    mappedProjects.push({
      id: project.id,
      name: project.name,
      description: project.description,
      color: project.color,
      createdAt: project.createdAt.toISOString(),
      ownerId: project.ownerId,
      role: "viewer",
      setCount: projectSetsHere.length,
      taskCount: projectSetsHere.reduce((total, set) => total + set.taskCount, 0),
      completedCount: projectSetsHere.reduce((total, set) => total + set.completedCount, 0),
      members: [],
    });
  }

  return {
    user: { id: user.id, name: user.name, email: user.email, isDemo: user.email === DEMO_EMAIL },
    projects: mappedProjects,
    sets,
    tasks: taskRows.map((task) => ({
      id: task.id,
      setId: task.setId,
      title: task.title,
      description: task.description,
      status: task.status,
      priority: task.priority,
      dueDate: task.dueDate,
      startDate: task.startDate,
      position: task.position,
      createdAt: task.createdAt.toISOString(),
      subtasks: subRows.filter((sub) => sub.taskId === task.id).map((sub) => ({
        id: sub.id, taskId: sub.taskId, title: sub.title, completed: sub.completed, position: sub.position,
      })),
    })),
    notifications: notices.map((notice) => ({
      id: notice.id, title: notice.title, message: notice.message, read: notice.read, createdAt: notice.createdAt.toISOString(),
    })),
  };
}
