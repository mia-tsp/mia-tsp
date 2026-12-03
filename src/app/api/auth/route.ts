import { db } from "@/db";
import { notifications, projects, taskSets, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { createSession, deleteSession, getCurrentUser, hashPassword, verifyPassword } from "@/lib/auth";
import { allowAuthAttempt } from "@/lib/redis";
import { acceptInvitations, ensureDemoData } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  return Response.json({ user: user ? { id: user.id, name: user.name, email: user.email } : null });
}

export async function POST(request: Request) {
  try {
    const body = await request.json() as Record<string, unknown>;
    const action = String(body.action ?? "");

    if (action === "demo") {
      const user = await ensureDemoData();
      await createSession(user.id);
      return Response.json({ ok: true, user: { id: user.id, name: user.name, email: user.email } });
    }
    if (action === "logout") {
      await deleteSession();
      return Response.json({ ok: true });
    }

    if (action !== "login" && action !== "register") {
      return Response.json({ error: "Acción no válida." }, { status: 400 });
    }

    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return Response.json({ error: "Introduce un correo válido." }, { status: 400 });
    }
    if (!(await allowAuthAttempt(`${ip}:${email}`))) {
      return Response.json({ error: "Demasiados intentos. Vuelve a intentarlo en unos minutos." }, { status: 429 });
    }

    if (action === "register") {
      const name = String(body.name ?? "").trim();
      if (name.length < 2 || name.length > 80) return Response.json({ error: "El nombre debe tener entre 2 y 80 caracteres." }, { status: 400 });
      if (password.length < 8) return Response.json({ error: "La contraseña debe tener al menos 8 caracteres." }, { status: 400 });
      const created = await db.insert(users).values({ name, email, passwordHash: await hashPassword(password) })
        .onConflictDoNothing().returning();
      const user = created[0];
      if (!user) return Response.json({ error: "Ya existe una cuenta con ese correo." }, { status: 409 });
      const [project] = await db.insert(projects).values({
        ownerId: user.id,
        name: "Mi espacio",
        description: "Tus conjuntos y tareas reunidos en un solo lugar.",
        color: "#16c784",
      }).returning();
      await db.insert(taskSets).values({ projectId: project.id, ownerId: user.id, name: "Mis tareas", color: "#16c784" });
      await db.insert(notifications).values({
        userId: user.id,
        title: "¡Bienvenido a Mia TSP!",
        message: "Tu espacio está listo. Crea tu primera tarea para empezar.",
      });
      await acceptInvitations(user);
      await createSession(user.id);
      return Response.json({ ok: true, user: { id: user.id, name: user.name, email: user.email } });
    }

    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      return Response.json({ error: "Correo o contraseña incorrectos." }, { status: 401 });
    }
    await acceptInvitations(user);
    await createSession(user.id);
    return Response.json({ ok: true, user: { id: user.id, name: user.name, email: user.email } });
  } catch (error) {
    console.error("Auth error", error);
    return Response.json({ error: "No se pudo completar la solicitud." }, { status: 500 });
  }
}
