"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  AlignLeft, ArrowLeft, BarChart3, Bell, CalendarDays, Check, CheckCheck,
  ChevronDown, ChevronRight, CircleHelp, Clock3, Columns3, FolderKanban, List,
  Download, LockKeyhole, LogOut, Menu, Moon, MoreHorizontal, PanelLeft, Plus, Search, Settings, Share2,
  Sparkles, Sun, Trash2, UserRound, Users, X,
} from "lucide-react";
import ModalHost, { type ModalState } from "@/components/modals";
import PwaPinGate from "@/components/pwa-pin-gate";
import { CalendarView, EmptyState, KanbanView, ListView, StatsView, TimelineView } from "@/components/views";
import {
  addDays, formatDate, getInitials, localISO, rememberRecentTaskLocation,
  type Project, type Status, type Task, type TaskSet, type View, type Workspace,
} from "@/lib/types";
import { PWA_PIN_DISMISSED_KEY, readPwaPin } from "@/lib/pwa-pin";
import logo from "../../img/logo/Logo brillante Mia TSP con órbita violeta.png";

const views = [
  { id: "list", label: "Lista", icon: List, description: "Todo en orden" },
  { id: "calendar", label: "Calendario", icon: CalendarDays, description: "Día a día" },
  { id: "kanban", label: "Kanban", icon: Columns3, description: "Visualiza el progreso" },
  { id: "timeline", label: "Cronograma", icon: AlignLeft, description: "Mira hacia adelante" },
  { id: "stats", label: "Estadísticas", icon: BarChart3, description: "Tus avances" },
] as const;

const viewSubtitles: Record<View, string> = {
  list: "Un lugar para todo lo que importa.",
  calendar: "Cada día, un poco más organizado.",
  kanban: "Ve cómo avanzan tus ideas.",
  timeline: "Una perspectiva clara de lo que viene.",
  stats: "Celebra cada paso que has dado.",
};

type Toast = { id: number; message: string; kind: "success" | "error" };

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

export default function Dashboard({ initialData, isAndroidApp, pinSetupDone }: { initialData: Workspace; isAndroidApp: boolean; pinSetupDone: boolean }) {
  const router = useRouter();
  const [data, setData] = useState<Workspace>(initialData);
  const [selectedSetId, setSelectedSetId] = useState<string | null>(null);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(initialData.projects[0]?.id ?? null);
  const [expandedProjects, setExpandedProjects] = useState<string[]>(initialData.projects[0] ? [initialData.projects[0].id] : []);
  const [view, setView] = useState<View>("list");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "open" | "done">("all");
  const [showAll, setShowAll] = useState(false);
  const [modal, setModal] = useState<ModalState>(null);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [agendaMode, setAgendaMode] = useState(false);
  const [cursor, setCursor] = useState(() => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), 1); });
  const [timelineStart, setTimelineStart] = useState(() => { const now = new Date(); return addDays(now, -(now.getDay() + 6) % 7); });
  const [leftOpen, setLeftOpen] = useState(false);
  const [rightOpen, setRightOpen] = useState(false);
  const [noticesOpen, setNoticesOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [inviteNotice, setInviteNotice] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [appInstalled, setAppInstalled] = useState(false);
  const [showPinSetupPrompt, setShowPinSetupPrompt] = useState(false);
  const [isPwaApp, setIsPwaApp] = useState(false);
  const [pwaPinConfigured, setPwaPinConfigured] = useState(false);
  const [pwaPinMode, setPwaPinMode] = useState<"unlock" | "setup" | "change" | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const showToast = useCallback((message: string, kind: "success" | "error" = "success") => {
    const id = Date.now();
    setToast({ id, message, kind });
    window.setTimeout(() => setToast((current) => current?.id === id ? null : current), 3500);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/workspace", { cache: "no-store" });
      if (!response.ok) return;
      const next = await response.json() as Workspace;
      setData(next);
      setSelectedSetId((previous) => (previous && next.sets.some((set) => set.id === previous) ? previous : null));
      setSelectedProjectId((previous) => {
        if (previous && next.projects.some((project) => project.id === previous)) return previous;
        return next.projects[0]?.id ?? null;
      });
    } catch { /* Keep the last available snapshot if connectivity is interrupted. */ }
  }, []);

  useEffect(() => {
    const saved = window.localStorage.getItem("mia-tsp-theme");
    if (saved === "light" || saved === "dark") {
      const frame = window.requestAnimationFrame(() => setTheme(saved));
      return () => window.cancelAnimationFrame(frame);
    }
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; window.localStorage.setItem("mia-tsp-theme", theme); }, [theme]);

  useEffect(() => {
    if (!isAndroidApp || data.user.isDemo) return;
    if (pinSetupDone) {
      window.localStorage.setItem("mia-tsp-android-pin-enabled", "1");
      window.localStorage.removeItem("mia-tsp-android-pin-dismissed");
      const url = new URL(window.location.href);
      url.searchParams.delete("pinSetupDone");
      window.history.replaceState({}, "", url);
      const frame = window.requestAnimationFrame(() => {
        setShowPinSetupPrompt(false);
        showToast("Código PIN configurado para esta app.");
      });
      return () => window.cancelAnimationFrame(frame);
    }
    if (window.localStorage.getItem("mia-tsp-android-pin-enabled") !== "1"
      && window.localStorage.getItem("mia-tsp-android-pin-dismissed") !== "1") {
      const frame = window.requestAnimationFrame(() => setShowPinSetupPrompt(true));
      return () => window.cancelAnimationFrame(frame);
    }
  }, [data.user.isDemo, isAndroidApp, pinSetupDone, showToast]);

  useEffect(() => {
    if (isAndroidApp || data.user.isDemo) return;
    const installedStandalone = window.matchMedia("(display-mode: standalone)").matches
      || Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    if (!installedStandalone) return;

    const frame = window.requestAnimationFrame(() => {
      setIsPwaApp(true);
      try {
        const savedPin = readPwaPin();
        if (savedPin) {
          setPwaPinConfigured(true);
          setPwaPinMode("unlock");
        } else if (window.localStorage.getItem(PWA_PIN_DISMISSED_KEY) !== "1") {
          setShowPinSetupPrompt(true);
        }
      } catch (error) {
        console.error("No se pudo cargar el PIN de esta PWA.", error);
        setPwaPinMode("unlock");
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [data.user.isDemo, isAndroidApp]);

  useEffect(() => {
    if (!isPwaApp || !pwaPinConfigured) return;
    function lockWhenHidden() {
      if (document.visibilityState === "hidden") setPwaPinMode("unlock");
    }
    document.addEventListener("visibilitychange", lockWhenHidden);
    return () => document.removeEventListener("visibilitychange", lockWhenHidden);
  }, [isPwaApp, pwaPinConfigured]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setAppInstalled(window.matchMedia("(display-mode: standalone)").matches);
    });
    function onBeforeInstallPrompt(event: Event) {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    }
    function onAppInstalled() {
      setAppInstalled(true);
      setInstallPrompt(null);
    }
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  useEffect(() => {
    const channel = new BroadcastChannel("mia-tsp-workspace");
    channelRef.current = channel;
    channel.onmessage = () => { void refresh(); };
    const events = new EventSource("/api/events");
    events.addEventListener("workspace", () => { void refresh(); });
    const interval = window.setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, 7000);
    return () => { events.close(); channel.close(); channelRef.current = null; window.clearInterval(interval); };
  }, [refresh]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") { event.preventDefault(); searchRef.current?.focus(); }
      if (event.key === "Escape") { setNoticesOpen(false); setAccountOpen(false); setMenuOpen(false); setLeftOpen(false); setRightOpen(false); }
    }
    window.addEventListener("keydown", onKeyDown);
    const hasInvite = new URLSearchParams(window.location.search).has("invitar");
    const timer = hasInvite ? window.setTimeout(() => { setInviteNotice(true); setModal({ kind: "auth", mode: "login" }); }, 0) : null;
    return () => { window.removeEventListener("keydown", onKeyDown); if (timer !== null) window.clearTimeout(timer); };
  }, []);

  async function perform(action: string, payload: Record<string, unknown>, message?: string) {
    try {
      const response = await fetch("/api/workspace", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...payload }) });
      const result = await response.json() as Record<string, unknown>;
      if (!response.ok) { showToast(String(result.error ?? "No se pudo guardar el cambio."), "error"); return null; }
      await refresh();
      channelRef.current?.postMessage("changed");
      if (message) showToast(message);
      return result;
    } catch { showToast("No hay conexión. Inténtalo de nuevo.", "error"); return null; }
  }

  async function auth(mode: "login" | "register", values: { name: string; email: string; password: string }) {
    try {
      const response = await fetch("/api/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: mode, ...values }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) return result.error ?? "No se pudo acceder a la cuenta.";
      const next = await fetch("/api/workspace", { cache: "no-store" }).then((entry) => entry.json() as Promise<Workspace>);
      setData(next);
      setSelectedSetId(null);
      setSelectedProjectId(next.projects[0]?.id ?? null);
      setExpandedProjects(next.projects[0] ? [next.projects[0].id] : []);
      setView("list");
      setSearch("");
      setAgendaMode(false);
      channelRef.current?.postMessage("changed");
      if (inviteNotice) { window.history.replaceState({}, "", window.location.pathname); setInviteNotice(false); }
      showToast(mode === "register" ? "¡Tu espacio está listo!" : "Bienvenido de nuevo");
      return null;
    } catch { return "No hay conexión. Inténtalo de nuevo."; }
  }

  async function logout() {
    setAccountOpen(false);
    try {
      const response = await fetch("/api/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "logout" }) });
      if (!response.ok) {
        showToast("No se pudo cerrar la sesión. Inténtalo de nuevo.", "error");
        return;
      }
      router.refresh();
    } catch {
      showToast("No hay conexión. Inténtalo de nuevo.", "error");
    }
  }

  async function installApp() {
    setAccountOpen(false);
    if (!installPrompt) {
      showToast("En Android, abre esta página en Chrome, toca ⋮ y elige «Instalar aplicación» o «Añadir a pantalla de inicio».");
      return;
    }
    try {
      await installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      setInstallPrompt(null);
      if (outcome === "accepted") showToast("La instalación de Mia TSP está en curso.");
    } catch {
      setInstallPrompt(null);
      showToast("No se pudo abrir la instalación. Inténtalo desde el menú ⋮ de Chrome.", "error");
    }
  }

  const selectedSet = data.sets.find((set) => set.id === selectedSetId) ?? null;
  const selectedProject: Project | null = data.projects.find((project) => project.id === (selectedSet?.projectId ?? selectedProjectId)) ?? null;
  const projectSets = selectedProject ? data.sets.filter((set) => set.projectId === selectedProject.id) : [];
  const contextTasks = selectedSet
    ? data.tasks.filter((task) => task.setId === selectedSet.id)
    : selectedProject
      ? data.tasks.filter((task) => projectSets.some((set) => set.id === task.setId))
      : [];
  const normalizedSearch = search.trim().toLocaleLowerCase("es");
  const visibleTasks = normalizedSearch
    ? data.tasks.filter((task) => `${task.title} ${task.description} ${data.sets.find((set) => set.id === task.setId)?.name ?? ""}`.toLocaleLowerCase("es").includes(normalizedSearch))
    : contextTasks;
  const editableSets = selectedSet
    ? (selectedSet.role === "viewer" ? [] : [selectedSet])
    : projectSets.filter((set) => set.role !== "viewer");
  const canCreate = editableSets.length > 0;
  const canManageSet = Boolean(selectedSet) && (selectedSet?.role === "owner" || selectedProject?.role === "owner");
  const orphanSets = data.sets.filter((set) => !data.projects.some((project) => project.id === set.projectId));
  const today = localISO(new Date());
  const unreadCount = data.notifications.filter((notice) => !notice.read).length;
  const todayCount = data.tasks.filter((task) => task.dueDate === today && task.status !== "done").length;
  const weekCount = data.tasks.filter((task) => task.dueDate && task.dueDate >= today && task.dueDate <= localISO(addDays(new Date(), 7)) && task.status !== "done").length;
  const agendaEntries = data.tasks.filter((task) => task.dueDate && (selectedDay ? task.dueDate === selectedDay : task.dueDate.startsWith(`${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`))).sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));

  function changeView(next: View) {
    setView(next); setRightOpen(false); setMenuOpen(false);
    if (next !== "calendar") { setAgendaMode(false); setSelectedDay(null); }
  }

  function selectProject(projectId: string) {
    rememberRecentTaskLocation(data.user.id, "project", projectId);
    setSelectedSetId(null);
    setSelectedProjectId(projectId);
    setExpandedProjects((current) => current.includes(projectId) ? current : [...current, projectId]);
    setFilter("all"); setShowAll(false); setLeftOpen(false);
  }

  function selectSet(set: TaskSet) {
    rememberRecentTaskLocation(data.user.id, "project", set.projectId);
    rememberRecentTaskLocation(data.user.id, "set", set.id);
    setSelectedSetId(set.id);
    setSelectedProjectId(set.projectId);
    setExpandedProjects((current) => current.includes(set.projectId) ? current : [...current, set.projectId]);
    setFilter("all"); setShowAll(false); setLeftOpen(false);
  }

  function toggleProject(projectId: string) {
    setExpandedProjects((current) => current.includes(projectId) ? current.filter((entry) => entry !== projectId) : [...current, projectId]);
  }

  function openNewTask(defaultStatus?: Status) {
    const target = selectedSet && selectedSet.role !== "viewer" ? selectedSet : editableSets[0];
    if (!target) { showToast("Necesitas un conjunto editable para crear tareas.", "error"); return; }
    rememberRecentTaskLocation(data.user.id, "project", target.projectId);
    rememberRecentTaskLocation(data.user.id, "set", target.id);
    setModal({ kind: "task", defaultSetId: target.id, defaultDate: view === "calendar" ? selectedDay ?? undefined : undefined, defaultStatus });
  }

  function openNewSet(projectId?: string) {
    const target = projectId ?? selectedProject?.id;
    if (!target || (selectedProject && target === selectedProject.id && selectedProject.role === "viewer")) {
      showToast("No tienes permiso de edición en este proyecto.", "error");
      return;
    }
    setModal({ kind: "set", projectId: target });
    setLeftOpen(false);
  }

  function canEditTask(task: Task) { return data.sets.find((set) => set.id === task.setId)?.role !== "viewer"; }
  function updateStatus(task: Task, status: Status) { void perform("task.status", { taskId: task.id, status }, status === "done" ? "¡Tarea completada!" : "Estado actualizado"); }

  function chooseDay(date: string) {
    setSelectedDay(date); setAgendaMode(true);
    const parsed = new Date(`${date}T12:00:00`);
    if (parsed.getMonth() !== cursor.getMonth() || parsed.getFullYear() !== cursor.getFullYear()) setCursor(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
    if (window.matchMedia("(max-width: 680px)").matches) setLeftOpen(true);
  }

  function changeCursor(date: Date) { setCursor(date); if (agendaMode) setSelectedDay(null); }

  async function deleteSet(set: TaskSet) {
    if (!window.confirm(`¿Eliminar «${set.name}» y todas sus tareas? Esta acción no se puede deshacer.`)) return;
    const result = await perform("set.delete", { setId: set.id }, "Conjunto eliminado");
    if (result) setModal(null);
  }

  async function deleteProject(project: Project) {
    setMenuOpen(false);
    if (!window.confirm(`¿Eliminar el proyecto «${project.name}» con todos sus conjuntos y tareas? Esta acción no se puede deshacer.`)) return;
    const result = await perform("project.delete", { projectId: project.id }, "Proyecto eliminado");
    if (result) setModal(null);
  }

  const sharedProps = {
    tasks: visibleTasks,
    sets: data.sets,
    canEditTask,
    onOpenTask: (task: Task) => setModal({ kind: "task", taskId: task.id }),
    onStatus: updateStatus,
    onNewTask: () => openNewTask(),
  };
  const ViewIcon = views.find((item) => item.id === view)?.icon ?? List;
  const aggregateMode = Boolean(normalizedSearch) || (!selectedSet && Boolean(selectedProject));
  const headingTitle = normalizedSearch ? "Resultados" : selectedSet?.name ?? selectedProject?.name ?? "Mi espacio";
  const pendingCount = contextTasks.filter((task) => task.status !== "done").length;

  return <>
    <div className="app-shell">
      <header className="topbar">
        <button type="button" className="brand" onClick={() => { changeView("list"); setSearch(""); }} aria-label="Ir al inicio de Mia TSP"><Image className="brand-logo" src={logo} alt="" priority /></button>
        <div className="global-search"><Search size={18} /><input ref={searchRef} type="search" value={search} onChange={(event) => { setSearch(event.target.value); setShowAll(false); }} placeholder="Buscar tareas..." aria-label="Buscar tareas" />{search ? <button type="button" className="clear-search" onClick={() => setSearch("")} aria-label="Borrar búsqueda"><X size={16} /></button> : <span className="search-shortcut">⌘ K</span>}</div>
        <div className="header-actions"><span className="header-date"><CalendarDays size={16} /> {new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long" }).format(new Date())}</span><button type="button" className="quick-task-trigger" aria-label="Crear tarea rápida" title="Tarea rápida" onClick={() => { setNoticesOpen(false); setAccountOpen(false); setModal({ kind: "quick-task" }); }}><Sparkles size={16} /><span>Tarea rápida</span></button><span className="header-separator" /><button type="button" className="header-icon" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label={theme === "dark" ? "Activar modo claro" : "Activar modo oscuro"} title="Cambiar tema">{theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}</button>
          <div className="popover-anchor"><button type="button" className={`header-icon ${noticesOpen ? "pressed" : ""}`} onClick={() => { setNoticesOpen(!noticesOpen); setAccountOpen(false); }} aria-label="Notificaciones"><Bell size={19} />{unreadCount > 0 && <span className="notification-dot" />}</button>{noticesOpen && <div className="popover notification-popover"><div className="popover-heading"><strong>Notificaciones</strong>{unreadCount > 0 && <button type="button" onClick={() => { void perform("notification.readAll", {}); setNoticesOpen(false); }}><CheckCheck size={15} /> Marcar leídas</button>}</div>{data.notifications.length ? <div className="notice-list">{data.notifications.slice(0, 8).map((notice) => <button key={notice.id} type="button" className={`notice-item ${notice.read ? "" : "unread"}`} onClick={() => { if (!notice.read) void perform("notification.read", { notificationId: notice.id }); setNoticesOpen(false); }}><span className="notice-icon"><Bell size={15} /></span><span><strong>{notice.title}</strong><small>{notice.message}</small><time>{new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short" }).format(new Date(notice.createdAt))}</time></span></button>)}</div> : <div className="popover-empty">No hay notificaciones por ahora.</div>}</div>}</div>
          <div className="popover-anchor"><button type="button" className="avatar-button" onClick={() => { setAccountOpen(!accountOpen); setNoticesOpen(false); }} aria-label="Abrir cuenta" title={data.user.name}>{getInitials(data.user.name)}</button>{accountOpen && <div className="popover account-popover"><div className="account-identity"><span className="account-avatar">{getInitials(data.user.name)}</span><div><strong>{data.user.name}</strong><small>{data.user.email}</small></div></div>{data.user.isDemo && <div className="demo-notice">Estás explorando una demo compartida. Crea una cuenta para tener tu espacio privado.</div>}<button type="button" onClick={() => { setAccountOpen(false); setModal({ kind: "auth", mode: data.user.isDemo ? "register" : "login" }); }}><UserRound size={17} /> {data.user.isDemo ? "Crear mi cuenta" : "Cambiar de cuenta"}</button>{isAndroidApp && !data.user.isDemo && <a href="miatsp://setup-pin"><LockKeyhole size={17} /> Configurar PIN de la app</a>}{isPwaApp && !data.user.isDemo && <button type="button" onClick={() => { setAccountOpen(false); setPwaPinMode(pwaPinConfigured ? "change" : "setup"); }}><LockKeyhole size={17} /> {pwaPinConfigured ? "Cambiar PIN de la app" : "Configurar PIN de la app"}</button>}<a className="account-apk-download" href="/mia-tsp.apk" download="Mia-TSP.apk"><Download size={17} /> Descargar APK Android</a><button type="button" onClick={() => void installApp()} disabled={appInstalled}><Download size={17} /> {appInstalled ? "App instalada" : "Instalar app en Android"}</button><button type="button" onClick={() => { setAccountOpen(false); setModal({ kind: "settings" }); }}><Settings size={17} /> Configuración</button>{!data.user.isDemo && <button type="button" onClick={() => void logout()}><LogOut size={17} /> Cerrar sesión</button>}</div>}</div>
        </div>
      </header>

      <div className="app-body">
        {(leftOpen || rightOpen) && <button type="button" className="drawer-scrim" onClick={() => { setLeftOpen(false); setRightOpen(false); }} aria-label="Cerrar panel" />}
        <aside className={`left-panel ${leftOpen ? "drawer-open" : ""}`}>
          <div className="sidebar-topline"><span className="sidebar-overline">TU ESPACIO</span><button type="button" className="drawer-close icon-button" onClick={() => setLeftOpen(false)} aria-label="Cerrar proyectos"><X size={19} /></button></div>
          {view === "calendar" && agendaMode ? <div className="agenda-sidebar"><button type="button" className="back-to-sets" onClick={() => { setAgendaMode(false); setSelectedDay(null); }}><ArrowLeft size={16} /> Mis proyectos</button><div className="agenda-title-block"><span className="eyebrow">{selectedDay ? "AGENDA DEL DÍA" : "AGENDA DEL MES"}</span><h2>{selectedDay ? formatDate(selectedDay, { weekday: "long", day: "numeric", month: "long" }) : new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric" }).format(cursor)}</h2><p>{agendaEntries.length} {agendaEntries.length === 1 ? "tarea programada" : "tareas programadas"}</p></div><div className="agenda-list">{agendaEntries.length ? agendaEntries.map((task) => { const set = data.sets.find((item) => item.id === task.setId); const project = data.projects.find((item) => item.id === set?.projectId); return <button type="button" className="agenda-item" key={task.id} onClick={() => { if (set) selectSet(set); setModal({ kind: "task", taskId: task.id }); setLeftOpen(false); }}><span className={`agenda-check ${task.status === "done" ? "done" : ""}`}>{task.status === "done" && <Check size={12} />}</span><span><strong>{task.title}</strong><small><i style={{ background: project?.color ?? set?.color }} />{project ? `${project.name} · ` : ""}{set?.name} {!selectedDay && task.dueDate && `· ${formatDate(task.dueDate)}`}</small></span></button>; }) : <div className="agenda-empty"><CalendarDays size={22} /><p>Nada programado {selectedDay ? "para este día" : "para este mes"}.</p><span>Un poco de espacio libre también viene bien.</span></div>}</div></div> : <>
            <div className="sidebar-heading"><h2>Mis proyectos</h2><button type="button" className="sidebar-add" onClick={() => { setModal({ kind: "project" }); setLeftOpen(false); }} aria-label="Crear proyecto" title="Nuevo proyecto"><Plus size={18} /></button></div>
            <div className="sets-scroll">
              <div className="sets-group">
                {data.projects.map((project) => {
                  const sets = data.sets.filter((set) => set.projectId === project.id);
                  const expanded = expandedProjects.includes(project.id);
                  const isCurrent = selectedProject?.id === project.id;
                  return <div key={project.id} className={`project-block ${isCurrent ? "current" : ""}`}>
                    <div className={`project-row ${isCurrent && !selectedSet ? "active" : ""}`}>
                      <button type="button" className="project-toggle" aria-expanded={expanded} aria-label={expanded ? `Contraer ${project.name}` : `Expandir ${project.name}`} onClick={() => toggleProject(project.id)}><ChevronRight size={15} className={expanded ? "rotate" : ""} /></button>
                      <button type="button" className="project-main" onClick={() => selectProject(project.id)} title={project.description || project.name}>
                        <span className="project-icon" style={{ color: project.color } as CSSProperties}><FolderKanban size={17} /></span>
                        <span className="set-name">{project.name}</span>
                        <span className="set-count">{sets.length}</span>
                      </button>
                    </div>
                    {expanded && <div className="project-sets">
                      {sets.map((set) => <button key={set.id} type="button" className={`set-item nested ${selectedSetId === set.id ? "active" : ""}`} onClick={() => selectSet(set)} title={set.name}>
                        <span className="set-dot" style={{ backgroundColor: set.color }} />
                        <span className="set-name">{set.name}</span>
                        <span className="set-count">{set.taskCount}</span>
                      </button>)}
                      {sets.length === 0 && <span className="no-sets">Sin conjuntos todavía.</span>}
                      {project.role !== "viewer" && <button type="button" className="nested-add" onClick={() => openNewSet(project.id)}><Plus size={15} /> Nuevo conjunto</button>}
                    </div>}
                  </div>;
                })}
                {data.projects.length === 0 && <p className="no-sets">Aún no tienes proyectos. Crea uno para empezar.</p>}
              </div>
              {orphanSets.length > 0 && <div className="sets-group shared-group"><span className="group-label">COMPARTIDOS CONMIGO <span>{orphanSets.length}</span></span>{orphanSets.map((set) => <button key={set.id} type="button" className={`set-item ${selectedSetId === set.id ? "active" : ""}`} onClick={() => { setSelectedSetId(set.id); setSelectedProjectId(null); setLeftOpen(false); }} title={set.name}><span className="set-dot" style={{ backgroundColor: set.color }} /><span className="set-name">{set.name}</span><span className="set-count">{set.taskCount}</span></button>)}</div>}
              <button type="button" className="create-set-link" onClick={() => { setModal({ kind: "project" }); setLeftOpen(false); }}><Plus size={17} /> Crear proyecto</button>
            </div>
          </>}
          <div className="sidebar-bottom"><div className="sidebar-bottom-icon"><CircleHelp size={17} /></div><span><strong>Un día a la vez.</strong><small>Organiza lo importante, a tu ritmo.</small></span></div>
        </aside>

        <main className="main-panel">
          <div className="mobile-panel-controls"><button type="button" onClick={() => setLeftOpen(true)}><PanelLeft size={17} /> Proyectos</button><span>{headingTitle}</span><button type="button" onClick={() => setRightOpen(true)}><Menu size={18} /> Vistas</button></div>
          <div className="main-heading"><div className="heading-content">
            <div className="breadcrumbs"><span>PROYECTOS</span><ChevronRight size={13} />{selectedProject && <><span>{selectedProject.name.toUpperCase()}</span>{selectedSet && <ChevronRight size={13} />}</>}{selectedSet && <span>{selectedSet.name.toUpperCase()}</span>}{normalizedSearch && <><ChevronRight size={13} /><span>BÚSQUEDA</span></>}</div>
            <div className="title-line"><span className="heading-icon" style={{ "--heading-color": selectedProject?.color ?? "#16c784" } as CSSProperties}>{selectedSet ? <FolderKanban size={23} strokeWidth={1.7} /> : view === "list" ? <FolderKanban size={25} strokeWidth={1.7} /> : <ViewIcon size={25} strokeWidth={2} />}</span><div><h1>{view === "list" || normalizedSearch ? headingTitle : views.find((item) => item.id === view)?.label}</h1>{selectedSet?.description && <p className="set-description">{selectedSet.description}</p>}<p>{normalizedSearch ? `${visibleTasks.length} ${visibleTasks.length === 1 ? "resultado" : "resultados"} en todos tus proyectos` : view !== "list" ? viewSubtitles[view] : selectedSet ? `${contextTasks.length} ${contextTasks.length === 1 ? "tarea" : "tareas"} · ${pendingCount} pendientes · ${selectedProject?.name}` : selectedProject ? `${projectSets.length} ${projectSets.length === 1 ? "conjunto" : "conjuntos"} · ${contextTasks.length} ${contextTasks.length === 1 ? "tarea" : "tareas"} · ${pendingCount} pendientes` : "Organiza tus tareas por proyectos"}{selectedProject?.role === "viewer" && <span className="viewer-badge">Solo lectura</span>}</p></div></div>
          </div><div className="heading-actions"><button type="button" className="primary-button new-task-button" onClick={() => openNewTask()} disabled={!canCreate}><Plus size={18} strokeWidth={2.2} /><span>Nueva tarea</span></button><div className="popover-anchor"><button type="button" className="heading-more icon-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Opciones"><MoreHorizontal size={21} /></button>{menuOpen && <div className="popover set-menu">
            {selectedProject?.role === "owner" && <><div className="set-menu-title">{selectedProject.name}</div><button type="button" onClick={() => { setMenuOpen(false); setModal({ kind: "project", projectId: selectedProject.id }); }}><Settings size={16} /> Editar proyecto</button><button type="button" onClick={() => { setMenuOpen(false); setModal({ kind: "members", subject: { kind: "project", id: selectedProject.id } }); }}><Users size={16} /> Compartir proyecto</button><button type="button" className="menu-danger" onClick={() => void deleteProject(selectedProject)}><Trash2 size={16} /> Eliminar proyecto</button></>}
            {selectedSet && (canManageSet || selectedSet.role === "owner") && <><div className="set-menu-title">{selectedSet.name}</div>{canManageSet && <button type="button" onClick={() => { setMenuOpen(false); setModal({ kind: "set", setId: selectedSet.id }); }}><Settings size={16} /> Editar conjunto</button>}{selectedSet.role === "owner" && <button type="button" onClick={() => { setMenuOpen(false); setModal({ kind: "members", subject: { kind: "set", id: selectedSet.id } }); }}><Share2 size={16} /> Compartir conjunto</button>}{canManageSet && <button type="button" className="menu-danger" onClick={() => { setMenuOpen(false); void deleteSet(selectedSet); }}><Trash2 size={16} /> Eliminar conjunto</button>}</>}
            {selectedProject && selectedProject.role !== "owner" && !selectedSet && <div className="set-menu-info"><Users size={16} /> Acceso de {selectedProject.role === "editor" ? "edición" : "lectura"} a todos sus conjuntos</div>}
          </div>}</div></div></div>
          {data.projects.length === 0 ? <EmptyState title="Tu espacio empieza aquí" description="Crea un proyecto para agrupar tus conjuntos de tareas y empezar a organizarte." canEdit={false} /> : <>
            {view === "list" && <ListView {...sharedProps} filter={filter} onFilter={setFilter} showAll={showAll} onShowAll={setShowAll} search={search} canCreate={canCreate} aggregate={aggregateMode} />}
            {view === "calendar" && <CalendarView {...sharedProps} cursor={cursor} selectedDay={selectedDay} onCursor={changeCursor} onDay={chooseDay} canCreate={canCreate} />}
            {view === "kanban" && <KanbanView {...sharedProps} onNewTask={() => openNewTask("todo")} canCreate={canCreate} />}
            {view === "timeline" && <TimelineView {...sharedProps} start={timelineStart} onStart={setTimelineStart} canCreate={canCreate} />}
            {view === "stats" && <StatsView {...sharedProps} canCreate={canCreate} />}
          </>}
        </main>

        <aside className={`right-panel ${rightOpen ? "drawer-open" : ""}`}><div className="right-top"><div className="right-panel-heading"><h2>Vistas</h2><button type="button" className="drawer-close icon-button" onClick={() => setRightOpen(false)} aria-label="Cerrar vistas"><X size={19} /></button></div><p>Cambia tu perspectiva.</p></div><nav className="view-nav" aria-label="Presentaciones">{views.map(({ id, label, icon: Icon, description }) => <button type="button" key={id} className={`view-item ${view === id ? "active" : ""}`} onClick={() => changeView(id)} title={description}><Icon size={19} strokeWidth={2} /><span>{label}</span>{view === id && <span className="view-active-mark" />}</button>)}</nav><div className="right-divider" /><div className="right-insight"><span className="eyebrow">EN FOCO</span><div className="insight-number">{todayCount.toString().padStart(2, "0")}<span>tareas para hoy</span></div><div className="insight-line"><Clock3 size={15} /><span>Próximos 7 días</span><strong>{weekCount}</strong></div></div><div className="right-bottom"><button type="button" className="settings-link" onClick={() => { setModal({ kind: "settings" }); setRightOpen(false); }}><Settings size={19} /> Configuración</button><div className="sync-note"><span className="sync-pulse" /> Sincronización activa</div></div></aside>
      </div>
      <div className="mobile-bottom-nav"><button type="button" className={leftOpen ? "active" : ""} onClick={() => setLeftOpen(true)}><FolderKanban size={19} /><span>Proyectos</span></button><button type="button" className={view === "list" ? "active" : ""} onClick={() => changeView("list")}><List size={19} /><span>Lista</span></button><button type="button" className={view === "calendar" ? "active" : ""} onClick={() => changeView("calendar")}><CalendarDays size={19} /><span>Calendario</span></button><button type="button" className={rightOpen || (view !== "list" && view !== "calendar") ? "active" : ""} onClick={() => setRightOpen(true)}><MoreHorizontal size={20} /><span>Más vistas</span></button></div>
    </div>
    {showPinSetupPrompt && <div className="pin-setup-backdrop"><section className="pin-setup-dialog" role="dialog" aria-modal="true" aria-labelledby="pin-setup-title"><div className="pin-setup-icon"><LockKeyhole size={24} /></div><span className="eyebrow">PROTECCIÓN PARA TU APP</span><h2 id="pin-setup-title">Desbloquea Mia TSP con un PIN</h2><p>Configura un código de 4 dígitos para proteger esta app. Tu sesión seguirá abierta; el PIN no se solicita en una pestaña normal del navegador.</p>{isAndroidApp ? <a className="primary-button" href="miatsp://setup-pin">Configurar código PIN</a> : <button type="button" className="primary-button" onClick={() => { setShowPinSetupPrompt(false); setPwaPinMode("setup"); }}>Configurar código PIN</button>}<button type="button" className="pin-setup-later" onClick={() => { window.localStorage.setItem(isAndroidApp ? "mia-tsp-android-pin-dismissed" : PWA_PIN_DISMISSED_KEY, "1"); setShowPinSetupPrompt(false); }}>Ahora no</button></section></div>}
    {isPwaApp && pwaPinMode && <PwaPinGate key={pwaPinMode} mode={pwaPinMode} onSuccess={() => { if (pwaPinMode !== "unlock") { setPwaPinConfigured(true); showToast("PIN configurado para esta app."); } setPwaPinMode(null); setShowPinSetupPrompt(false); }} onCancel={pwaPinMode === "unlock" ? undefined : () => { setPwaPinMode(null); if (!pwaPinConfigured) setShowPinSetupPrompt(true); }} />}
    <ModalHost modal={modal} data={data} selectedSetId={selectedSetId} theme={theme} onTheme={setTheme} onClose={() => setModal(null)} perform={perform} onAuth={auth} onDeleteSet={deleteSet} onDeleteProject={deleteProject} invitationNotice={inviteNotice} />
    {toast && <div role="status" className={`toast ${toast.kind}`}><span>{toast.kind === "success" ? <Check size={17} /> : <X size={17} />}</span>{toast.message}<button type="button" onClick={() => setToast(null)} aria-label="Cerrar aviso"><X size={15} /></button></div>}
  </>;
}
