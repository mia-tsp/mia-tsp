import {
  boolean,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const memberRole = pgEnum("mia_member_role", ["editor", "viewer"]);
export const memberStatus = pgEnum("mia_member_status", ["pending", "accepted"]);
export const taskStatus = pgEnum("mia_task_status", ["todo", "progress", "done"]);
export const taskPriority = pgEnum("mia_task_priority", ["low", "medium", "high"]);

export const users = pgTable("mia_users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable("mia_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("mia_sessions_user_idx").on(table.userId)]);

export const projects = pgTable("mia_projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  color: varchar("color", { length: 16 }).notNull().default("#16c784"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("mia_projects_owner_idx").on(table.ownerId)]);

export const projectMembers = pgTable("mia_project_members", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  invitedEmail: text("invited_email").notNull(),
  role: memberRole("role").notNull().default("viewer"),
  status: memberStatus("status").notNull().default("pending"),
  inviteToken: uuid("invite_token").notNull().defaultRandom().unique(),
  invitedBy: uuid("invited_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("mia_project_members_project_email_idx").on(table.projectId, table.invitedEmail),
  index("mia_project_members_user_idx").on(table.userId),
]);

export const taskSets = pgTable("mia_task_sets", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  ownerId: uuid("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  color: varchar("color", { length: 16 }).notNull().default("#17c988"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("mia_task_sets_owner_idx").on(table.ownerId),
  index("mia_task_sets_project_idx").on(table.projectId),
]);

export const setMembers = pgTable("mia_set_members", {
  id: uuid("id").primaryKey().defaultRandom(),
  setId: uuid("set_id").notNull().references(() => taskSets.id, { onDelete: "cascade" }),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  invitedEmail: text("invited_email").notNull(),
  role: memberRole("role").notNull().default("viewer"),
  status: memberStatus("status").notNull().default("pending"),
  inviteToken: uuid("invite_token").notNull().defaultRandom().unique(),
  invitedBy: uuid("invited_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("mia_set_members_set_email_idx").on(table.setId, table.invitedEmail),
  index("mia_set_members_user_idx").on(table.userId),
]);

export const tasks = pgTable("mia_tasks", {
  id: uuid("id").primaryKey().defaultRandom(),
  setId: uuid("set_id").notNull().references(() => taskSets.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  status: taskStatus("status").notNull().default("todo"),
  priority: taskPriority("priority").notNull().default("medium"),
  dueDate: date("due_date", { mode: "string" }),
  startDate: date("start_date", { mode: "string" }),
  position: integer("position").notNull().default(0),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("mia_tasks_set_idx").on(table.setId), index("mia_tasks_due_idx").on(table.dueDate)]);

export const subtasks = pgTable("mia_subtasks", {
  id: uuid("id").primaryKey().defaultRandom(),
  taskId: uuid("task_id").notNull().references(() => tasks.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  completed: boolean("completed").notNull().default(false),
  position: integer("position").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("mia_subtasks_task_idx").on(table.taskId)]);

export const notifications = pgTable("mia_notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  message: text("message").notNull(),
  read: boolean("read").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index("mia_notifications_user_idx").on(table.userId)]);
