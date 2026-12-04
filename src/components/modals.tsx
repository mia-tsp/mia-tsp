"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight, Check, ChevronLeft, Copy, Eye, EyeOff, FolderKanban, Layers3, Link2,
  LockKeyhole, Mail, Plus, Search, Settings2, ShieldCheck, Sparkles, Trash2,
  UserPlus, X,
} from "lucide-react";
import {
  PALETTE, readRecentTaskLocations, rememberRecentTaskLocation, type Project,
  type RecentTaskLocations, type Status, type Task, type TaskSet, type Workspace,
} from "@/lib/types";

export type ModalState =
  | { kind: "task"; taskId?: string; defaultSetId?: string; defaultDate?: string; defaultStatus?: Status }
  | { kind: "quick-task" }
  | { kind: "set"; setId?: string; projectId?: string }
  | { kind: "project"; projectId?: string }
  | { kind: "members"; subject: { kind: "project" | "set"; id: string } }
  | { kind: "auth"; mode: "login" | "register" }
  | { kind: "settings" }
  | null;

type Perform = (action: string, payload: Record<string, unknown>, message?: string) => Promise<Record<string, unknown> | null>;

type Props = {
  modal: ModalState;
  data: Workspace;
  selectedSetId: string | null;
  theme: "dark" | "light";
  onTheme: (theme: "dark" | "light") => void;
  onClose: () => void;
  perform: Perform;
  onAuth: (mode: "login" | "register", values: { name: string; email: string; password: string }) => Promise<string | null>;
  onDeleteSet: (set: TaskSet) => Promise<void>;
  onDeleteProject: (project: Project) => Promise<void>;
  invitationNotice: boolean;
};

function DialogHeader({ eyebrow, title, subtitle, onClose }: { eyebrow: string; title: string; subtitle?: string; onClose: () => void }) {
  return <div className="dialog-header"><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div><button type="button" className="dialog-close icon-button" onClick={onClose} aria-label="Cerrar"><X size={19} /></button></div>;
}

function TaskDialog({ task, data, initialSetId, initialDate, initialStatus, quickContext, onClose, perform }: {
  task?: Task; data: Workspace; initialSetId?: string; initialDate?: string; initialStatus?: Status; quickContext?: { projectName: string; setName: string; color: string }; onClose: () => void; perform: Perform;
}) {
  const editableSets = data.sets.filter((set) => set.role !== "viewer");
  const canEdit = !task || editableSets.some((set) => set.id === task.setId);
  const selectableSets = canEdit ? editableSets : data.sets;
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [setId, setSetId] = useState(task?.setId ?? initialSetId ?? editableSets[0]?.id ?? "");
  const [status, setStatus] = useState<Status>(task?.status ?? initialStatus ?? "todo");
  const [priority, setPriority] = useState(task?.priority ?? "medium");
  const [dueDate, setDueDate] = useState(task?.dueDate ?? initialDate ?? "");
  const [startDate, setStartDate] = useState(task?.startDate ?? "");
  const [subInput, setSubInput] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!canEdit || saving) return;
    setSaving(true);
    const result = await perform(task ? "task.update" : "task.create", {
      ...(task ? { taskId: task.id } : {}), setId, title, description, status, priority,
      dueDate: dueDate || null, startDate: startDate || null,
    }, task ? "Tarea actualizada" : "Tarea creada");
    setSaving(false);
    if (result) onClose();
  }

  async function deleteTask() {
    if (!task || !window.confirm(`¿Eliminar «${task.title}»? Esta acción no se puede deshacer.`)) return;
    const result = await perform("task.delete", { taskId: task.id }, "Tarea eliminada");
    if (result) onClose();
  }

  async function addSubtask() {
    if (!task || !subInput.trim()) return;
    const result = await perform("subtask.create", { taskId: task.id, title: subInput.trim() });
    if (result) setSubInput("");
  }

  const grouped = data.projects.map((project) => ({ project, sets: selectableSets.filter((set) => set.projectId === project.id) })).filter(({ sets }) => sets.length > 0);

  return <>
    {!quickContext && <DialogHeader eyebrow={task ? "DETALLES DE LA TAREA" : "ORGANIZA TUS IDEAS"} title={task ? "Editar tarea" : "Nueva tarea"} subtitle={canEdit ? "Dale forma a lo que quieres hacer." : "Tienes acceso de solo lectura a esta tarea."} onClose={onClose} />}
    <form onSubmit={save} className="dialog-body task-form">
      <label className="field-label">Nombre de la tarea<input autoFocus={!task} type="text" placeholder="¿Qué necesitas hacer?" maxLength={180} value={title} onChange={(event) => setTitle(event.target.value)} required disabled={!canEdit} /></label>
      <label className="field-label">Descripción <span className="field-optional">Opcional</span><textarea placeholder="Añade más detalles para no olvidar nada..." rows={3} maxLength={5000} value={description} onChange={(event) => setDescription(event.target.value)} disabled={!canEdit} /></label>
      {quickContext && <div className="quick-task-context"><span className="quick-context-project"><FolderKanban size={15} />{quickContext.projectName}</span><span className="quick-context-separator">/</span><span className="quick-context-set"><i style={{ backgroundColor: quickContext.color }} />{quickContext.setName}</span></div>}
      <div className="form-two-col">{!quickContext && <label className="field-label">Conjunto<select value={setId} onChange={(event) => setSetId(event.target.value)} disabled={!canEdit}>{grouped.map(({ project, sets }) => <optgroup key={project.id} label={project.name}>{sets.map((set) => <option key={set.id} value={set.id}>{set.name}</option>)}</optgroup>)}</select></label>}<label className="field-label">Prioridad<select value={priority} onChange={(event) => setPriority(event.target.value as typeof priority)} disabled={!canEdit}><option value="low">Baja</option><option value="medium">Media</option><option value="high">Alta</option></select></label></div>
      <div className="form-two-col"><label className="field-label">Fecha de inicio<input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} disabled={!canEdit} /></label><label className="field-label">Fecha límite<input type="date" value={dueDate} min={startDate || undefined} onChange={(event) => setDueDate(event.target.value)} disabled={!canEdit} /></label></div>
      <div className="field-label status-field">Estado<div className="status-options">{([["todo", "Por hacer"], ["progress", "En progreso"], ["done", "Completada"]] as const).map(([value, label]) => <button key={value} type="button" className={status === value ? "selected" : ""} onClick={() => setStatus(value)} disabled={!canEdit}><span className={`status-dot status-${value}`} />{label}</button>)}</div></div>
      {task && <div className="subtasks-section"><div className="subtasks-heading"><h3>Subtareas</h3><span>{task.subtasks.filter((sub) => sub.completed).length}/{task.subtasks.length}</span></div>{task.subtasks.map((sub) => <div className="subtask-line" key={sub.id}><button type="button" className={`task-check ${sub.completed ? "is-checked" : ""}`} disabled={!canEdit} onClick={() => perform("subtask.update", { subtaskId: sub.id, completed: !sub.completed })} aria-label={`Cambiar estado de ${sub.title}`}>{sub.completed && <Check size={13} strokeWidth={3} />}</button><span className={sub.completed ? "subtask-done" : ""}>{sub.title}</span>{canEdit && <button type="button" className="icon-button subtle" onClick={() => perform("subtask.delete", { subtaskId: sub.id })} aria-label={`Eliminar ${sub.title}`}><X size={15} /></button>}</div>)}{canEdit && <div className="subtask-add"><input type="text" placeholder="Añadir subtarea..." value={subInput} onChange={(event) => setSubInput(event.target.value)} maxLength={180} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void addSubtask(); } }} /><button type="button" onClick={() => void addSubtask()} aria-label="Añadir subtarea"><Plus size={17} /></button></div>}</div>}
      <div className="dialog-actions">{task && canEdit && <button type="button" className="danger-link" onClick={deleteTask}><Trash2 size={16} /> Eliminar</button>}<div className="dialog-actions-right"><button type="button" className="secondary-button" onClick={onClose}>{canEdit ? "Cancelar" : "Cerrar"}</button>{canEdit && <button type="submit" className="primary-button" disabled={saving || !setId}>{saving ? "Guardando..." : task ? "Guardar cambios" : "Crear tarea"}<ArrowRight size={16} /></button>}</div></div>
    </form>
  </>;
}

function QuickTaskDialog({ data, onClose, perform }: { data: Workspace; onClose: () => void; perform: Perform }) {
  const [step, setStep] = useState<"project" | "set" | "task">("project");
  const [projectId, setProjectId] = useState("");
  const [setId, setSetId] = useState("");
  const [projectSearch, setProjectSearch] = useState("");
  const [setSearch, setSetSearch] = useState("");
  const [recentLocations, setRecentLocations] = useState<RecentTaskLocations>(() => readRecentTaskLocations(data.user.id));
  const editableSets = data.sets.filter((item) => item.role !== "viewer");
  const editableProjects = data.projects.filter((project) => editableSets.some((item) => item.projectId === project.id));
  const latestCreatedProject = editableProjects.reduce<Project | undefined>((latest, project) => !latest || project.createdAt > latest.createdAt ? project : latest, undefined);
  const recentProjects = recentLocations.projectIds.map((id) => editableProjects.find((project) => project.id === id)).filter((project): project is Project => Boolean(project)).slice(0, 2);
  const projectShortcuts = recentProjects.map((project) => ({ project, recent: true, latest: project.id === latestCreatedProject?.id }));
  if (latestCreatedProject && !projectShortcuts.some(({ project }) => project.id === latestCreatedProject.id)) {
    projectShortcuts.push({ project: latestCreatedProject, recent: false, latest: true });
  }
  const shortcutProjectIds = new Set(projectShortcuts.map(({ project }) => project.id));
  const availableProjects = editableProjects
    .filter((project) => `${project.name} ${project.description}`.toLocaleLowerCase("es").includes(projectSearch.trim().toLocaleLowerCase("es")));
  const selectedProject = data.projects.find((item) => item.id === projectId);
  const projectSets = editableSets.filter((item) => item.projectId === projectId);
  const latestCreatedSet = projectSets.reduce<TaskSet | undefined>((latest, set) => !latest || set.createdAt > latest.createdAt ? set : latest, undefined);
  const recentSets = recentLocations.setIds.map((id) => projectSets.find((set) => set.id === id)).filter((set): set is TaskSet => Boolean(set)).slice(0, 2);
  const setShortcuts = recentSets.map((set) => ({ set, recent: true, latest: set.id === latestCreatedSet?.id }));
  if (latestCreatedSet && !setShortcuts.some(({ set }) => set.id === latestCreatedSet.id)) {
    setShortcuts.push({ set: latestCreatedSet, recent: false, latest: true });
  }
  const shortcutSetIds = new Set(setShortcuts.map(({ set }) => set.id));
  const availableSets = projectSets.filter((set) => `${set.name} ${set.description}`.toLocaleLowerCase("es").includes(setSearch.trim().toLocaleLowerCase("es")));
  const searchProjects = availableProjects.filter((project) => !shortcutProjectIds.has(project.id));
  const searchSets = availableSets.filter((set) => !shortcutSetIds.has(set.id));
  const selectedSet = projectSets.find((item) => item.id === setId);
  const stepIndex = step === "project" ? 0 : step === "set" ? 1 : 2;
  const titles = ["Elige un proyecto", "Elige un conjunto", "Crea tu tarea"];
  const subtitles = ["¿Dónde quieres organizar esta tarea?", "Busca el conjunto de tareas adecuado.", "Un último paso y queda lista."];

  return <>
    <div className="quick-header">
      <div className="quick-header-top">
        {step !== "project" && <button type="button" className="quick-header-back" onClick={() => setStep(step === "task" ? "set" : "project")} aria-label={step === "task" ? "Volver a conjuntos" : "Volver a proyectos"}><ChevronLeft size={18} /></button>}
        <div className="quick-heading-icon"><Sparkles size={19} /></div>
        <div className="quick-heading-copy"><span className="eyebrow">TAREA RÁPIDA · PASO {stepIndex + 1} DE 3</span><h2>{titles[stepIndex]}</h2><p>{step === "task" && selectedProject && selectedSet ? `${selectedProject.name} · ${selectedSet.name}` : subtitles[stepIndex]}</p></div>
        <button type="button" className="dialog-close icon-button" onClick={onClose} aria-label="Cerrar"><X size={19} /></button>
      </div>
      <div className="quick-progress" aria-label={`Paso ${stepIndex + 1} de 3`}>{["Proyecto", "Conjunto", "Tarea"].map((label, index) => <div key={label} className={`quick-progress-step ${index <= stepIndex ? "active" : ""} ${index < stepIndex ? "complete" : ""}`}><span>{index < stepIndex ? <Check size={12} /> : index + 1}</span><small>{label}</small></div>)}</div>
    </div>
    {step === "project" && <div className="quick-picker">
      <label className="quick-search"><Search size={17} /><input autoFocus type="search" value={projectSearch} onChange={(event) => setProjectSearch(event.target.value)} placeholder="Buscar proyecto..." aria-label="Buscar proyecto" /></label>
      {projectShortcuts.length > 0 && <div className="quick-shortcuts"><span className="quick-section-label">ACCESOS RÁPIDOS</span><div className="quick-shortcut-list">
        {projectShortcuts.map(({ project, recent, latest }) => {
          const count = editableSets.filter((item) => item.projectId === project.id).length;
          return <button type="button" className="quick-choice" key={`shortcut-${project.id}`} onClick={() => { setRecentLocations(rememberRecentTaskLocation(data.user.id, "project", project.id)); setProjectId(project.id); setSetId(""); setSetSearch(""); setStep("set"); }}>
            <span className="quick-choice-icon" style={{ backgroundColor: `${project.color}20`, color: project.color }}><FolderKanban size={19} /></span>
            <span className="quick-choice-copy"><strong>{project.name}</strong><small>{count} {count === 1 ? "conjunto editable" : "conjuntos editables"}</small><span className="quick-choice-tags">{recent && <i className="recent">Usado recientemente</i>}{latest && <i className="latest">Último creado</i>}</span></span><ArrowRight size={17} />
          </button>;
        })}
      </div></div>}
      <div className="quick-choice-list">
        {searchProjects.map((project) => {
          const count = editableSets.filter((item) => item.projectId === project.id).length;
          return <button type="button" className="quick-choice" key={project.id} onClick={() => { setRecentLocations(rememberRecentTaskLocation(data.user.id, "project", project.id)); setProjectId(project.id); setSetId(""); setSetSearch(""); setStep("set"); }}>
            <span className="quick-choice-icon" style={{ backgroundColor: `${project.color}20`, color: project.color }}><FolderKanban size={19} /></span>
            <span className="quick-choice-copy"><strong>{project.name}</strong><small>{count} {count === 1 ? "conjunto editable" : "conjuntos editables"}</small></span><ArrowRight size={17} />
          </button>;
        })}
        {searchProjects.length === 0 && projectShortcuts.length === 0 && <div className="quick-empty">{data.projects.length ? "No encontramos proyectos que coincidan con tu búsqueda." : "Aún no tienes proyectos con conjuntos editables."}</div>}
      </div>
    </div>}
    {step === "set" && selectedProject && <div className="quick-picker">
      <label className="quick-search"><Search size={17} /><input autoFocus type="search" value={setSearch} onChange={(event) => setSetSearch(event.target.value)} placeholder={`Buscar en ${selectedProject.name}...`} aria-label="Buscar conjunto de tareas" /></label>
      {setShortcuts.length > 0 && <div className="quick-shortcuts"><span className="quick-section-label">ACCESOS RÁPIDOS</span><div className="quick-shortcut-list">
        {setShortcuts.map(({ set, recent, latest }) => {
          return <button type="button" className="quick-choice" key={`shortcut-${set.id}`} onClick={() => { setRecentLocations(rememberRecentTaskLocation(data.user.id, "set", set.id)); setSetId(set.id); setStep("task"); }}>
            <span className="quick-choice-icon" style={{ backgroundColor: `${set.color}20`, color: set.color }}><Layers3 size={19} /></span>
            <span className="quick-choice-copy"><strong>{set.name}</strong><small>{set.taskCount} {set.taskCount === 1 ? "tarea" : "tareas"}</small><span className="quick-choice-tags">{recent && <i className="recent">Usado recientemente</i>}{latest && <i className="latest">Último creado</i>}</span></span><ArrowRight size={17} />
          </button>;
        })}
      </div></div>}
      <div className="quick-choice-list">
        {searchSets.map((set) => <button type="button" className="quick-choice" key={set.id} onClick={() => { setRecentLocations(rememberRecentTaskLocation(data.user.id, "set", set.id)); setSetId(set.id); setStep("task"); }}>
          <span className="quick-choice-icon" style={{ backgroundColor: `${set.color}20`, color: set.color }}><Layers3 size={19} /></span>
          <span className="quick-choice-copy"><strong>{set.name}</strong><small>{set.taskCount} {set.taskCount === 1 ? "tarea" : "tareas"} · {set.description || "Conjunto de tareas"}</small></span><ArrowRight size={17} />
        </button>)}
        {searchSets.length === 0 && setShortcuts.length === 0 && <div className="quick-empty">{projectSets.length ? "No encontramos conjuntos que coincidan con tu búsqueda." : "Este proyecto aún no tiene conjuntos editables."}</div>}
      </div>
      <div className="quick-picker-footer"><button type="button" className="quick-back-button" onClick={() => setStep("project")}><ChevronLeft size={16} /> Cambiar proyecto</button></div>
    </div>}
    {step === "task" && selectedProject && selectedSet && <TaskDialog
      key={selectedSet.id}
      data={data}
      initialSetId={selectedSet.id}
      quickContext={{ projectName: selectedProject.name, setName: selectedSet.name, color: selectedSet.color }}
      onClose={onClose}
      perform={perform}
    />}
  </>;
}

function ProjectDialog({ project, onClose, perform, onDeleteProject }: { project?: Project; onClose: () => void; perform: Perform; onDeleteProject: (project: Project) => Promise<void> }) {
  const [name, setName] = useState(project?.name ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [color, setColor] = useState(project?.color ?? PALETTE[0]);
  const [saving, setSaving] = useState(false);
  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    const result = await perform(project ? "project.update" : "project.create", { ...(project ? { projectId: project.id } : {}), name, description, color }, project ? "Proyecto actualizado" : "Proyecto creado");
    setSaving(false);
    if (result) onClose();
  }
  return <><DialogHeader eyebrow="PROYECTOS" title={project ? "Editar proyecto" : "Nuevo proyecto"} subtitle="Un proyecto agrupa varios conjuntos de tareas y comparte sus permisos con todos ellos." onClose={onClose} /><form className="dialog-body" onSubmit={save}><label className="field-label">Nombre del proyecto<input autoFocus type="text" placeholder="Por ejemplo: Lanzamiento 2026" value={name} onChange={(event) => setName(event.target.value)} maxLength={80} required /></label><label className="field-label">Descripción <span className="field-optional">Opcional</span><textarea rows={2} maxLength={280} placeholder="¿Qué vas a organizar aquí?" value={description} onChange={(event) => setDescription(event.target.value)} /></label><div className="field-label">Elige un color<div className="color-options">{PALETTE.map((option) => <button key={option} type="button" style={{ backgroundColor: option }} className={color === option ? "selected" : ""} onClick={() => setColor(option)} aria-label={`Elegir color ${option}`}>{color === option && <Check size={17} strokeWidth={3} />}</button>)}</div></div>{project && <div className="project-summary"><FolderKanban size={17} /><span>{project.setCount} {project.setCount === 1 ? "conjunto" : "conjuntos"} · {project.taskCount} {project.taskCount === 1 ? "tarea" : "tareas"}</span></div>}<div className="dialog-actions">{project && <button type="button" className="danger-link" onClick={() => onDeleteProject(project)}><Trash2 size={16} /> Eliminar proyecto</button>}<div className="dialog-actions-right"><button type="button" className="secondary-button" onClick={onClose}>Cancelar</button><button type="submit" className="primary-button" disabled={saving}>{saving ? "Guardando..." : project ? "Guardar cambios" : "Crear proyecto"}<ArrowRight size={16} /></button></div></div></form></>;
}

function SetDialog({ set, initialProjectId, data, onClose, perform, onDeleteSet }: { set?: TaskSet; initialProjectId?: string; data: Workspace; onClose: () => void; perform: Perform; onDeleteSet: (set: TaskSet) => Promise<void> }) {
  const editableProjects = data.projects.filter((project) => project.role !== "viewer");
  const currentProject = set ? data.projects.find((project) => project.id === set.projectId) : undefined;
  const [projectId, setProjectId] = useState(currentProject?.id ?? initialProjectId ?? editableProjects[0]?.id ?? "");
  const [name, setName] = useState(set?.name ?? "");
  const [description, setDescription] = useState(set?.description ?? "");
  const [color, setColor] = useState(set?.color ?? PALETTE[0]);
  const [saving, setSaving] = useState(false);
  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    const result = await perform(set ? "set.update" : "set.create", {
      ...(set ? { setId: set.id } : { projectId }), name, description, color,
    }, set ? "Conjunto actualizado" : "Conjunto creado");
    setSaving(false);
    if (result) onClose();
  }
  return <><DialogHeader eyebrow="CONJUNTOS DE TAREAS" title={set ? "Editar conjunto" : "Nuevo conjunto"} subtitle={set ? `Pertenece al proyecto «${currentProject?.name ?? ""}».` : "Los permisos del proyecto se aplican a este conjunto y a todas sus tareas."} onClose={onClose} /><form className="dialog-body" onSubmit={save}>{!set && editableProjects.length > 1 && <label className="field-label">Proyecto<select value={projectId} onChange={(event) => setProjectId(event.target.value)}>{editableProjects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</select></label>}<label className="field-label">Nombre del conjunto<input autoFocus type="text" placeholder="Por ejemplo: Trabajo, Personal..." value={name} onChange={(event) => setName(event.target.value)} maxLength={80} required /></label><label className="field-label">Descripción <span className="field-optional">Opcional</span><textarea rows={2} maxLength={280} placeholder="¿Qué tareas reúne este conjunto?" value={description} onChange={(event) => setDescription(event.target.value)} /></label><div className="field-label">Elige un color<div className="color-options">{PALETTE.map((option) => <button key={option} type="button" style={{ backgroundColor: option }} className={color === option ? "selected" : ""} onClick={() => setColor(option)} aria-label={`Elegir color ${option}`}>{color === option && <Check size={17} strokeWidth={3} />}</button>)}</div></div><div className="dialog-actions">{set && <button type="button" className="danger-link" onClick={() => onDeleteSet(set)}><Trash2 size={16} /> Eliminar conjunto</button>}<div className="dialog-actions-right"><button type="button" className="secondary-button" onClick={onClose}>Cancelar</button><button type="submit" className="primary-button" disabled={saving || (!set && !projectId)}>{saving ? "Guardando..." : set ? "Guardar cambios" : "Crear conjunto"}<ArrowRight size={16} /></button></div></div></form></>;
}

function MembersDialog({ subject, data, onClose, perform }: { subject: { kind: "project" | "set"; id: string }; data: Workspace; onClose: () => void; perform: Perform }) {
  const project = subject.kind === "project" ? data.projects.find((item) => item.id === subject.id) : undefined;
  const set = subject.kind === "set" ? data.sets.find((item) => item.id === subject.id) : undefined;
  const scope = project ?? set;
  const scopeName = scope?.name ?? "";
  const members = scope?.members ?? [];
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"editor" | "viewer">("editor");
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const scopeKey = subject.kind === "project" ? "projectId" : "setId";
  const actionPrefix = subject.kind === "project" ? "project.member" : "set.member";

  async function invite(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    const result = await perform(`${actionPrefix}.invite`, { [scopeKey]: subject.id, email, role }, "Invitación creada");
    setSaving(false);
    if (result) setEmail("");
  }

  async function copy(token: string) {
    const link = `${window.location.origin}/?invitar=${token}`;
    try { await navigator.clipboard.writeText(link); setCopied(token); window.setTimeout(() => setCopied(null), 2500); }
    catch { window.prompt("Copia el enlace de invitación:", link); }
  }

  if (!scope) return null;

  return <><DialogHeader eyebrow="COLABORACIÓN" title={subject.kind === "project" ? "Compartir proyecto" : "Compartir conjunto"} subtitle={subject.kind === "project" ? `Al invitar a «${scopeName}», el permiso se aplica a todos sus conjuntos y tareas.` : `Invita a otras personas a «${scopeName}». Los permisos son exclusivos de este conjunto.`} onClose={onClose} /><div className="dialog-body"><form onSubmit={invite}><label className="field-label">Invitar por correo electrónico<div className="invite-input-row"><div className="input-with-icon"><Mail size={17} /><input type="email" placeholder="persona@ejemplo.com" value={email} onChange={(event) => setEmail(event.target.value)} required /></div><select aria-label="Permiso de la invitación" value={role} onChange={(event) => setRole(event.target.value as typeof role)}><option value="editor">Puede editar</option><option value="viewer">Solo ver</option></select></div></label><button type="submit" className="primary-button invite-submit" disabled={saving}><UserPlus size={16} />{saving ? "Creando..." : "Crear invitación"}</button><p className="invite-note">Si la persona aún no tiene cuenta, obtendrá acceso al registrarse o entrar con ese mismo correo. También puedes copiar el enlace de invitación.</p></form><div className="members-divider" /><div className="members-heading"><h3>Personas con acceso</h3><span>{members.length + 1}</span></div><div className="member-row"><div className="member-avatar owner-avatar">{data.user.name.slice(0, 1).toUpperCase()}</div><div className="member-info"><strong>{data.user.name} (tú)</strong><span>{data.user.email}</span></div><span className="member-owner-label"><ShieldCheck size={14} /> Propietario</span></div>{members.map((member) => <div className="member-row" key={member.id}><div className="member-avatar">{(member.name ?? member.email).slice(0, 1).toUpperCase()}</div><div className="member-info"><strong>{member.name ?? member.email}</strong><span>{member.status === "pending" ? "Invitación pendiente" : member.email}</span></div><div className="member-controls"><select aria-label={`Permiso para ${member.email}`} value={member.role} onChange={(event) => perform(`${actionPrefix}.update`, { memberId: member.id, role: event.target.value }, "Permiso actualizado")}><option value="editor">Editar</option><option value="viewer">Ver</option></select>{member.status === "pending" && <button type="button" className="icon-button" title="Copiar enlace" aria-label="Copiar enlace de invitación" onClick={() => copy(member.inviteToken)}>{copied === member.inviteToken ? <Check size={16} /> : <Copy size={16} />}</button>}<button type="button" className="icon-button remove-member" title="Quitar acceso" aria-label={`Quitar acceso a ${member.email}`} onClick={() => { if (window.confirm(`¿Quitar a ${member.email} de este ${subject.kind === "project" ? "proyecto" : "conjunto"}?`)) void perform(`${actionPrefix}.remove`, { memberId: member.id }, "Acceso eliminado"); }}><X size={16} /></button></div></div>)}<div className="permission-explainer"><LockKeyhole size={17} /><span>{subject.kind === "project" ? "Un permiso de proyecto vale para todos sus conjuntos y tareas. Quien recibe solo un conjunto no ve el resto del proyecto." : "Los permisos se gestionan por conjunto: alguien puede editar un conjunto y solo ver otro."}</span></div></div></>;
}

function AuthDialog({ initialMode, invitationNotice, onClose, onAuth }: { initialMode: "login" | "register"; invitationNotice: boolean; onClose: () => void; onAuth: Props["onAuth"] }) {
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true); setError("");
    const problem = await onAuth(mode, { name, email, password });
    setSaving(false);
    if (problem) setError(problem);
    else onClose();
  }
  return <><DialogHeader eyebrow="TU ESPACIO PERSONAL" title={mode === "register" ? "Crea tu cuenta" : "Bienvenido de nuevo"} subtitle={mode === "register" ? "Guarda tus tareas en tu propio espacio y comparte proyectos." : "Continúa donde lo dejaste."} onClose={onClose} /><div className="dialog-body auth-dialog"><div className="auth-tabs"><button type="button" className={mode === "login" ? "active" : ""} onClick={() => { setMode("login"); setError(""); }}>Iniciar sesión</button><button type="button" className={mode === "register" ? "active" : ""} onClick={() => { setMode("register"); setError(""); }}>Crear cuenta</button></div>{invitationNotice && <div className="invite-auth-note"><Link2 size={17} /> Entra con el correo al que te invitaron para aceptar el proyecto automáticamente.</div>}<form onSubmit={submit}>{mode === "register" && <label className="field-label">Tu nombre<input type="text" placeholder="¿Cómo te llamas?" value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={80} required /></label>}<label className="field-label">Correo electrónico<input type="email" placeholder="tu@correo.com" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label><label className="field-label">Contraseña<div className="password-field"><input type={showPassword ? "text" : "password"} placeholder={mode === "register" ? "Mínimo 8 caracteres" : "Tu contraseña"} autoComplete={mode === "register" ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} minLength={mode === "register" ? 8 : undefined} required /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></label>{error && <p className="form-error">{error}</p>}<button type="submit" className="primary-button auth-submit" disabled={saving}>{saving ? "Un momento..." : mode === "register" ? "Crear mi cuenta" : "Entrar a mi espacio"}<ArrowRight size={17} /></button></form><p className="auth-footer-note">Tu sesión se mantiene mientras no cierres el navegador o borres los datos del sitio.</p></div></>;
}

function SettingsDialog({ theme, onTheme, onClose }: { theme: Props["theme"]; onTheme: Props["onTheme"]; onClose: () => void }) {
  return <><DialogHeader eyebrow="PREFERENCIAS" title="Configuración" subtitle="Haz que tu espacio se sienta como tuyo." onClose={onClose} /><div className="dialog-body settings-dialog"><div className="settings-line"><div className="settings-icon"><Settings2 size={19} /></div><div><strong>Apariencia</strong><span>Elige el tema que prefieras</span></div></div><div className="theme-choice"><button type="button" className={theme === "dark" ? "selected" : ""} onClick={() => onTheme("dark")}><span className="theme-preview dark-preview" /> Oscuro {theme === "dark" && <Check size={16} />}</button><button type="button" className={theme === "light" ? "selected" : ""} onClick={() => onTheme("light")}><span className="theme-preview light-preview" /> Claro {theme === "light" && <Check size={16} />}</button></div><div className="settings-info"><ShieldCheck size={17} /> Tus proyectos, conjuntos, tareas y permisos se sincronizan automáticamente entre vistas.</div><button type="button" className="secondary-button settings-close" onClick={onClose}>Listo</button></div></>;
}

export default function ModalHost({ modal, data, selectedSetId, theme, onTheme, onClose, perform, onAuth, onDeleteSet, onDeleteProject, invitationNotice }: Props) {
  useEffect(() => {
    if (!modal) return;
    function handleKey(event: KeyboardEvent) { if (event.key === "Escape") onClose(); }
    window.addEventListener("keydown", handleKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", handleKey); document.body.style.overflow = previous; };
  }, [modal, onClose]);
  if (!modal) return null;

  const project = modal.kind === "project" ? data.projects.find((item) => item.id === modal.projectId) : undefined;
  const set = modal.kind === "set" ? data.sets.find((item) => item.id === modal.setId) : undefined;
  const task = modal.kind === "task" ? data.tasks.find((item) => item.id === modal.taskId) : undefined;

  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><div className={`modal-dialog ${modal.kind === "members" ? "members-dialog" : ""} ${modal.kind === "quick-task" ? "quick-task-dialog" : ""}`} role="dialog" aria-modal="true" aria-label={modal.kind === "quick-task" ? "Crear tarea rápida" : "Editar espacio de trabajo"}>
    {modal.kind === "task" && <TaskDialog key={modal.taskId ?? "new"} task={task} data={data} initialSetId={modal.defaultSetId ?? selectedSetId ?? undefined} initialDate={modal.defaultDate} initialStatus={modal.defaultStatus} onClose={onClose} perform={perform} />}
    {modal.kind === "quick-task" && <QuickTaskDialog data={data} onClose={onClose} perform={perform} />}
    {modal.kind === "set" && <SetDialog key={modal.setId ?? `new-${modal.projectId ?? ""}`} set={set} initialProjectId={modal.projectId} data={data} onClose={onClose} perform={perform} onDeleteSet={onDeleteSet} />}
    {modal.kind === "project" && <ProjectDialog key={modal.projectId ?? "new"} project={project} onClose={onClose} perform={perform} onDeleteProject={onDeleteProject} />}
    {modal.kind === "members" && <MembersDialog subject={modal.subject} data={data} onClose={onClose} perform={perform} />}
    {modal.kind === "auth" && <AuthDialog key={modal.mode} initialMode={modal.mode} invitationNotice={invitationNotice} onClose={onClose} onAuth={onAuth} />}
    {modal.kind === "settings" && <SettingsDialog theme={theme} onTheme={onTheme} onClose={onClose} />}
  </div></div>;
}
