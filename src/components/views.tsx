"use client";

import { useState, type CSSProperties, type DragEvent } from "react";
import {
  ArrowRight, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight,
  CircleCheck, ClipboardList, Clock3, MoreHorizontal, Plus, SlidersHorizontal,
} from "lucide-react";
import { addDays, formatDate, localISO, type Status, type Task, type TaskSet } from "@/lib/types";

type CommonProps = {
  tasks: Task[];
  sets: TaskSet[];
  canEditTask: (task: Task) => boolean;
  onOpenTask: (task: Task) => void;
  onStatus: (task: Task, status: Status) => void;
  onNewTask: () => void;
};

const priorityLabels = { high: "Alta", medium: "Media", low: "Baja" };

export function TaskRow({ task, set, canEdit, onOpen, onStatus, showSet = false, compact = false }: {
  task: Task;
  set?: TaskSet;
  canEdit: boolean;
  onOpen: () => void;
  onStatus: () => void;
  showSet?: boolean;
  compact?: boolean;
}) {
  const today = localISO(new Date());
  const tomorrow = localISO(addDays(new Date(), 1));
  const dueLabel = task.dueDate === today ? "Hoy" : task.dueDate === tomorrow ? "Mañana" : formatDate(task.dueDate);
  const subDone = task.subtasks.filter((sub) => sub.completed).length;
  return (
    <div className={`task-row ${task.status === "done" ? "is-done" : ""} ${compact ? "is-compact" : ""}`}>
      <button
        type="button"
        className={`task-check ${task.status === "done" ? "is-checked" : ""}`}
        disabled={!canEdit}
        onClick={onStatus}
        aria-label={task.status === "done" ? `Marcar ${task.title} como pendiente` : `Completar ${task.title}`}
        title={canEdit ? "Cambiar estado" : "Solo lectura"}
      >{task.status === "done" && <Check size={14} strokeWidth={3} />}</button>
      <div className="task-row-content">
        <button type="button" className="task-title-button" onClick={onOpen}>{task.title}</button>
        {!compact && <div className="task-row-detail">
          {showSet && set && <span className="task-set-label"><span style={{ backgroundColor: set.color }} />{set.name}</span>}
          {task.description && <span className="task-description-preview">{task.description}</span>}
          {task.subtasks.length > 0 && <span className="subtask-counter">{subDone}/{task.subtasks.length} subtareas</span>}
        </div>}
      </div>
      <span className={`priority-pill priority-${task.priority}`}>{priorityLabels[task.priority]}</span>
      <span className={`task-due ${task.dueDate === today && task.status !== "done" ? "due-today" : ""} ${task.dueDate && task.dueDate < today && task.status !== "done" ? "due-overdue" : ""}`}>
        <CalendarDays size={14} strokeWidth={1.8} />{dueLabel}
      </span>
      <button type="button" className="row-more icon-button" onClick={onOpen} aria-label={`Ver detalles de ${task.title}`}><MoreHorizontal size={18} /></button>
    </div>
  );
}

export function EmptyState({ title, description, onNewTask, canEdit = true, icon = "list" }: {
  title: string; description: string; onNewTask?: () => void; canEdit?: boolean; icon?: "list" | "check" | "calendar";
}) {
  return <div className="empty-state">
    <div className="empty-icon">{icon === "check" ? <CircleCheck size={31} strokeWidth={1.5} /> : icon === "calendar" ? <CalendarDays size={30} strokeWidth={1.5} /> : <ClipboardList size={31} strokeWidth={1.5} />}</div>
    <h3>{title}</h3>
    <p>{description}</p>
    {onNewTask && canEdit && <button type="button" className="empty-action" onClick={onNewTask}><Plus size={16} /> Nueva tarea</button>}
  </div>;
}

export function ListView({ tasks, sets, canEditTask, onOpenTask, onStatus, onNewTask, filter, onFilter, showAll, onShowAll, search, canCreate, aggregate = false }: CommonProps & {
  filter: "all" | "open" | "done";
  onFilter: (value: "all" | "open" | "done") => void;
  showAll: boolean;
  onShowAll: (value: boolean) => void;
  search: string;
  canCreate: boolean;
  aggregate?: boolean;
}) {
  const [sort, setSort] = useState<"default" | "date" | "priority">("default");
  const done = tasks.filter((task) => task.status === "done").length;
  const percent = tasks.length ? Math.round(done / tasks.length * 100) : 0;
  const filtered = tasks.filter((task) => filter === "all" || (filter === "done" ? task.status === "done" : task.status !== "done"));
  const sorted = [...filtered].sort((a, b) => {
    if (sort === "date") return (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999");
    if (sort === "priority") return ({ high: 0, medium: 1, low: 2 }[a.priority] - { high: 0, medium: 1, low: 2 }[b.priority]);
    return a.position - b.position || a.createdAt.localeCompare(b.createdAt);
  });
  const displayed = showAll ? sorted : sorted.slice(0, 6);

  return <div className="view-content list-view">
    {!search && <div className="progress-overview">
      <div className="progress-overview-top"><span className="eyebrow">{aggregate ? "PROGRESO GENERAL" : "PROGRESO DEL CONJUNTO"}</span><strong>{percent}%</strong></div>
      <div className="progress-track"><span style={{ width: `${percent}%` }} /></div>
      <p><span>{done} de {tasks.length} tareas completadas</span><span>{tasks.length - done} por hacer</span></p>
    </div>}

    <div className="list-toolbar">
      <div className="section-heading"><h2>{search ? "Resultados de búsqueda" : "Tus tareas"}</h2><span className="section-count">{filtered.length}</span></div>
      <div className="sort-control"><SlidersHorizontal size={15} /><select aria-label="Ordenar tareas" value={sort} onChange={(event) => setSort(event.target.value as typeof sort)}><option value="default">Orden original</option><option value="date">Fecha próxima</option><option value="priority">Prioridad</option></select><ChevronDown size={13} /></div>
    </div>
    <div className="filter-tabs" role="tablist" aria-label="Filtrar tareas">
      {([
        ["all", "Todas", tasks.length],
        ["open", "Pendientes", tasks.length - done],
        ["done", "Completadas", done],
      ] as const).map(([value, label, count]) => <button key={value} type="button" role="tab" aria-selected={filter === value} className={filter === value ? "active" : ""} onClick={() => { onFilter(value); onShowAll(false); }}>{label}<span>{count}</span></button>)}
    </div>
    {displayed.length > 0 ? <div className="task-list">{displayed.map((task) => <TaskRow key={task.id} task={task} set={sets.find((set) => set.id === task.setId)} canEdit={canEditTask(task)} onOpen={() => onOpenTask(task)} onStatus={() => onStatus(task, task.status === "done" ? "todo" : "done")} showSet={aggregate} />)}</div> : <EmptyState title={filter === "done" ? "Aún no hay tareas completadas" : search ? "No encontramos resultados" : "Todo listo por aquí"} description={search ? "Prueba con otra palabra o busca en otro conjunto." : filter === "done" ? "Las tareas que completes aparecerán aquí." : "Crea una tarea y empieza a organizar tus ideas."} onNewTask={!search && filter !== "done" ? onNewTask : undefined} canEdit={canCreate} icon={filter === "done" ? "check" : "list"} />}
    {sorted.length > 6 && <button type="button" className="show-more" onClick={() => onShowAll(!showAll)}>{showAll ? "Mostrar menos" : `Mostrar todas las ${sorted.length} tareas`}<ChevronDown size={15} className={showAll ? "rotate" : ""} /></button>}
    {filtered.length > 0 && <div className="list-footnote"><CircleCheck size={15} /> Los pequeños avances también cuentan.</div>}
  </div>;
}

const monthNames = Array.from({ length: 12 }, (_, month) => new Intl.DateTimeFormat("es-ES", { month: "long" }).format(new Date(2026, month, 1)));
const weekdays = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

export function CalendarView({ tasks, sets, canEditTask, onOpenTask, onStatus, onNewTask, cursor, selectedDay, onCursor, onDay, canCreate }: CommonProps & {
  cursor: Date;
  selectedDay: string | null;
  onCursor: (date: Date) => void;
  onDay: (date: string) => void;
  canCreate: boolean;
}) {
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const total = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
  const today = localISO(new Date());
  const days = Array.from({ length: total }, (_, index) => {
    const date = new Date(year, month, index - firstWeekday + 1);
    const key = localISO(date);
    return { key, date, entries: tasks.filter((task) => task.dueDate === key) };
  });
  const selectedTasks = selectedDay ? tasks.filter((task) => task.dueDate === selectedDay) : [];

  return <div className="view-content calendar-view">
    <div className="calendar-toolbar">
      <div className="calendar-nav"><button type="button" className="nav-arrow" aria-label="Mes anterior" onClick={() => onCursor(new Date(year, month - 1, 1))}><ChevronLeft size={18} /></button><button type="button" className="nav-arrow" aria-label="Mes siguiente" onClick={() => onCursor(new Date(year, month + 1, 1))}><ChevronRight size={18} /></button></div>
      <div className="calendar-selectors"><select aria-label="Seleccionar mes" value={month} onChange={(event) => onCursor(new Date(year, Number(event.target.value), 1))}>{monthNames.map((name, index) => <option key={name} value={index}>{name[0].toUpperCase() + name.slice(1)}</option>)}</select><select aria-label="Seleccionar año" value={year} onChange={(event) => onCursor(new Date(Number(event.target.value), month, 1))}>{Array.from({ length: 41 }, (_, index) => year - 20 + index).map((yearOption) => <option key={yearOption} value={yearOption}>{yearOption}</option>)}</select></div>
      <button type="button" className="today-button" onClick={() => { const now = new Date(); onCursor(new Date(now.getFullYear(), now.getMonth(), 1)); onDay(localISO(now)); }}>Hoy</button>
    </div>
    <div className="calendar-grid" role="grid" aria-label={`${monthNames[month]} ${year}`}>
      {weekdays.map((day) => <div key={day} className="calendar-weekday" role="columnheader">{day}</div>)}
      {days.map(({ key, date, entries }) => <button key={key} type="button" role="gridcell" aria-selected={key === selectedDay} aria-label={`${formatDate(key, { weekday: "long", day: "numeric", month: "long" })}, ${entries.length} tareas`} className={`calendar-cell ${date.getMonth() !== month ? "other-month" : ""} ${key === selectedDay ? "selected" : ""}`} onClick={() => onDay(key)}>
        <span className={`day-number ${key === today ? "today" : ""}`}>{date.getDate()}</span>
        <span className="calendar-cell-tasks">{entries.slice(0, 2).map((task) => <span key={task.id} className={`calendar-task-pill ${task.status === "done" ? "done" : ""}`} style={{ "--task-color": sets.find((set) => set.id === task.setId)?.color ?? "#16c784" } as CSSProperties}>{task.title}</span>)}{entries.length > 2 && <span className="calendar-more">+{entries.length - 2} más</span>}</span>
      </button>)}
    </div>
    {selectedDay ? <div className="calendar-day-details"><div className="day-detail-heading"><div><span className="eyebrow">AGENDA DEL DÍA</span><h3>{formatDate(selectedDay, { weekday: "long", day: "numeric", month: "long" })}</h3></div><span>{selectedTasks.length} {selectedTasks.length === 1 ? "tarea" : "tareas"}</span></div>{selectedTasks.length ? <div className="task-list">{selectedTasks.map((task) => <TaskRow key={task.id} task={task} set={sets.find((set) => set.id === task.setId)} canEdit={canEditTask(task)} onOpen={() => onOpenTask(task)} onStatus={() => onStatus(task, task.status === "done" ? "todo" : "done")} showSet compact />)}</div> : <div className="calendar-no-tasks">No hay tareas para este día. {canCreate && <button type="button" onClick={onNewTask}>Añadir una tarea <ArrowRight size={14} /></button>}</div>}</div> : <div className="calendar-hint"><CalendarDays size={17} /> Selecciona un día para ver sus tareas en la agenda.</div>}
  </div>;
}

const columns: { status: Status; title: string; subtitle: string }[] = [
  { status: "todo", title: "Por hacer", subtitle: "Lo siguiente en tu lista" },
  { status: "progress", title: "En progreso", subtitle: "En lo que estás trabajando" },
  { status: "done", title: "Completadas", subtitle: "Cada avance cuenta" },
];

export function KanbanView({ tasks, sets, canEditTask, onOpenTask, onStatus, onNewTask, canCreate }: CommonProps & { canCreate: boolean }) {
  const [over, setOver] = useState<Status | null>(null);
  function handleDrop(event: DragEvent<HTMLElement>, status: Status) {
    event.preventDefault();
    setOver(null);
    const task = tasks.find((entry) => entry.id === event.dataTransfer.getData("text/plain"));
    if (task && canEditTask(task) && task.status !== status) onStatus(task, status);
  }
  return <div className="view-content kanban-view">
    <div className="kanban-intro"><span>Arrastra las tareas entre columnas para cambiar su estado.</span><span>{tasks.length} tareas en total</span></div>
    <div className="kanban-board">{columns.map((column) => {
      const entries = tasks.filter((task) => task.status === column.status);
      return <section key={column.status} className={`kanban-column ${over === column.status ? "drag-over" : ""}`} onDragOver={(event) => { event.preventDefault(); setOver(column.status); }} onDragLeave={() => setOver(null)} onDrop={(event) => handleDrop(event, column.status)}>
        <div className="kanban-column-heading"><div className="kanban-column-title"><span className={`status-dot status-${column.status}`} /><h3>{column.title}</h3><span className="kanban-count">{entries.length}</span></div><p>{column.subtitle}</p></div>
        <div className="kanban-cards">{entries.map((task) => <button key={task.id} type="button" className="kanban-card" draggable={canEditTask(task)} onDragStart={(event) => event.dataTransfer.setData("text/plain", task.id)} onClick={() => onOpenTask(task)}>
          <div className="kanban-card-top"><span className={`priority-pill priority-${task.priority}`}>{priorityLabels[task.priority]}</span><MoreHorizontal size={17} /></div>
          <strong>{task.title}</strong>
          {task.description && <p>{task.description}</p>}
          <div className="kanban-card-footer"><span><CalendarDays size={13} /> {formatDate(task.dueDate)}</span>{task.subtasks.length > 0 && <span><CircleCheck size={13} /> {task.subtasks.filter((sub) => sub.completed).length}/{task.subtasks.length}</span>}</div>
        </button>)}
        {entries.length === 0 && <div className="kanban-empty">Sin tareas por ahora</div>}
        {canCreate && column.status === "todo" && <button type="button" className="kanban-add" onClick={onNewTask}><Plus size={16} /> Añadir tarea</button>}</div>
      </section>;
    })}</div>
    <div className="kanban-mobile-hint">Desliza horizontalmente para ver todas las columnas <ArrowRight size={14} /></div>
  </div>;
}

export function TimelineView({ tasks, sets, onOpenTask, onNewTask, start, onStart, canCreate }: CommonProps & {
  start: Date;
  onStart: (date: Date) => void;
  canCreate: boolean;
}) {
  const days = Array.from({ length: 7 }, (_, index) => addDays(start, index));
  const startKey = localISO(days[0]);
  const endKey = localISO(days[6]);
  const visible = tasks.filter((task) => task.dueDate && task.dueDate >= startKey && (task.startDate ?? task.dueDate) <= endKey);
  const today = localISO(new Date());
  return <div className="view-content timeline-view">
    <div className="timeline-toolbar"><div><span className="eyebrow">PANORAMA SEMANAL</span><h2>{formatDate(startKey, { day: "numeric", month: "long" })} — {formatDate(endKey, { day: "numeric", month: "long", year: "numeric" })}</h2></div><div className="timeline-nav"><button type="button" className="nav-arrow" aria-label="Semana anterior" onClick={() => onStart(addDays(start, -7))}><ChevronLeft size={18} /></button><button type="button" className="nav-arrow" aria-label="Semana siguiente" onClick={() => onStart(addDays(start, 7))}><ChevronRight size={18} /></button><button type="button" className="today-button" onClick={() => { const now = new Date(); const weekday = (now.getDay() + 6) % 7; onStart(addDays(now, -weekday)); }}>Esta semana</button></div></div>
    <div className="timeline-scroll"><div className="timeline-table">
      <div className="timeline-header"><span className="timeline-label-header">TAREA</span><div className="timeline-days">{days.map((day) => <div key={localISO(day)} className={localISO(day) === today ? "timeline-today" : ""}><span>{new Intl.DateTimeFormat("es-ES", { weekday: "short" }).format(day)}</span><strong>{day.getDate()}</strong></div>)}</div></div>
      {visible.map((task) => {
        const from = task.startDate ?? task.dueDate!;
        const startIndex = Math.round((new Date(`${from}T12:00:00`).getTime() - new Date(`${startKey}T12:00:00`).getTime()) / 86400000);
        const endIndex = Math.round((new Date(`${task.dueDate}T12:00:00`).getTime() - new Date(`${startKey}T12:00:00`).getTime()) / 86400000);
        const left = Math.max(0, startIndex);
        const width = Math.min(6, endIndex) - left + 1;
        const color = sets.find((set) => set.id === task.setId)?.color ?? "#16c784";
        return <div className="timeline-row" key={task.id}><button type="button" className="timeline-task-name" onClick={() => onOpenTask(task)}><span className={`timeline-status ${task.status === "done" ? "done" : ""}`} /> <span>{task.title}</span></button><div className="timeline-track"><div className="timeline-lines">{days.map((day) => <span key={localISO(day)} />)}</div><button type="button" className={`timeline-bar ${task.status === "done" ? "completed" : ""}`} style={{ left: `${left / 7 * 100}%`, width: `calc(${width / 7 * 100}% - 6px)`, "--bar-color": color } as CSSProperties} onClick={() => onOpenTask(task)} title={`${task.title} · ${formatDate(task.dueDate)}`}>{width > 1 && <span>{task.title}</span>}</button></div></div>;
      })}
    </div></div>
    {visible.length === 0 && <EmptyState title="Una semana sin tareas programadas" description="Navega entre semanas o asigna una fecha a tus tareas para verlas aquí." onNewTask={onNewTask} canEdit={canCreate} icon="calendar" />}
    <div className="timeline-legend"><span><i className="legend-line" /> Duración de la tarea</span><span><i className="legend-today" /> Hoy</span></div>
  </div>;
}

export function StatsView({ tasks, sets, onNewTask, onOpenTask, canCreate }: CommonProps & { canCreate: boolean }) {
  const total = tasks.length;
  const done = tasks.filter((task) => task.status === "done").length;
  const progress = tasks.filter((task) => task.status === "progress").length;
  const todo = tasks.filter((task) => task.status === "todo").length;
  const percent = total ? Math.round(done / total * 100) : 0;
  const priorities = (["high", "medium", "low"] as const).map((priority) => ({
    priority, count: tasks.filter((task) => task.priority === priority).length,
    label: priority === "high" ? "Alta" : priority === "medium" ? "Media" : "Baja",
  }));
  const upcoming = tasks.filter((task) => task.dueDate && task.status !== "done").sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? "")).slice(0, 4);
  return <div className="view-content stats-view">
    <div className="stats-summary"><div><span>TAREAS TOTALES</span><strong>{total.toString().padStart(2, "0")}</strong><small>En este conjunto</small></div><div><span>COMPLETADAS</span><strong>{done.toString().padStart(2, "0")}</strong><small>Bien hecho, sigue así</small></div><div><span>EN PROGRESO</span><strong>{progress.toString().padStart(2, "0")}</strong><small>En marcha ahora</small></div></div>
    {total === 0 ? <EmptyState title="Las estadísticas empiezan contigo" description="Crea algunas tareas para descubrir cómo va tu progreso." onNewTask={onNewTask} canEdit={canCreate} /> : <>
      <div className="stats-panels"><section className="stats-panel"><div className="stats-panel-heading"><h3>Estado de las tareas</h3><span>Vista general</span></div><div className="donut-layout"><div className="donut-chart" style={{ background: `conic-gradient(#19c889 0 ${percent}%, #5a87ed ${percent}% ${percent + progress / total * 100}%, var(--chart-rest) ${percent + progress / total * 100}% 100%)` }}><div><strong>{percent}%</strong><span>completado</span></div></div><div className="chart-legend"><div><i className="legend-green" /><span>Completadas</span><strong>{done}</strong></div><div><i className="legend-blue" /><span>En progreso</span><strong>{progress}</strong></div><div><i className="legend-gray" /><span>Por hacer</span><strong>{todo}</strong></div></div></div></section>
      <section className="stats-panel"><div className="stats-panel-heading"><h3>Por prioridad</h3><span>Distribución</span></div><div className="priority-bars">{priorities.map(({ priority, count, label }) => <div className="priority-bar-row" key={priority}><div><span>{label}</span><strong>{count}</strong></div><div className="priority-bar-track"><span className={`bar-${priority}`} style={{ width: `${total ? count / total * 100 : 0}%` }} /></div></div>)}</div><div className="stats-tip"><Clock3 size={16} /> Enfócate primero en lo que más importa.</div></section></div>
      <section className="stats-upcoming"><div className="stats-panel-heading"><h3>Próximas tareas</h3><span>Lo que viene</span></div>{upcoming.length ? upcoming.map((task) => <button type="button" className="upcoming-row" key={task.id} onClick={() => onOpenTask(task)}><span className="upcoming-dot" style={{ backgroundColor: sets.find((set) => set.id === task.setId)?.color ?? "#16c784" }} /><span>{task.title}</span><time>{formatDate(task.dueDate)}</time></button>) : <p className="stats-empty-note">¡Estás al día! No quedan tareas pendientes con fecha.</p>}</section>
    </>}
  </div>;
}
