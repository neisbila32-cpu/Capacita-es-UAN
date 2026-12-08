"use client";

import {
  ArrowRight, ArrowUpRight, BookOpen, CalendarDays, Check, CircleHelp,
  ChevronDown, ClipboardCheck, Clock3, FileText, GraduationCap, LayoutGrid, ListChecks, Menu,
  Plus, Search, Settings2, TriangleAlert, X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  addDays, addMonths, formatDate, frequencies, schedule, statusInfo, todayInBrazil,
} from "@/lib/training";
import type { Data, Due, Session, Theme } from "@/lib/training";
import { AppearanceSettings, appearanceKey, appearances, isAppearance } from "./appearance";
import type { Appearance } from "./appearance";
import { TrainingCalendar } from "./training-calendar";
import { TrainingReports } from "./training-reports";
import { DeadlineBoard, TrainingCatalog, TrainingTimeline } from "./training-views";
import { UsageGuide } from "./usage-guide";

const navigation = [
  { id: "inicio", label: "Visão geral", icon: LayoutGrid },
  { id: "cronograma", label: "Cronograma", icon: CalendarDays },
  { id: "capacitacoes", label: "Capacitações", icon: BookOpen },
  { id: "historico", label: "Histórico", icon: ClipboardCheck },
  { id: "relatorios", label: "Relatórios", icon: FileText },
  { id: "como-usar", label: "Como usar", icon: CircleHelp },
  { id: "configuracoes", label: "Configurações", icon: Settings2 },
] as const;
type View = typeof navigation[number]["id"];

const sources = {
  reference: "Termo de referência",
  imported: "Planilha anterior",
  custom: "Cadastro manual",
};
type WorkspaceData = Data & { canEdit: boolean };
const blankData: WorkspaceData = { themes: [], sessions: [], canEdit: false };
const dateLabel = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric",
});

type SessionVersion = Pick<Session, "date" | "status">;
type Edit = { kind: "theme"; id: string; theme?: Theme } |
  { kind: "session"; session: Session; original?: SessionVersion };
type Action =
  | { action: "theme"; value: Theme; editing: boolean }
  | { action: "session"; value: Session; original?: SessionVersion }
  | { action: "deleteSession"; value: string }
  | { action: "deleteTheme"; value: string };

function normalize(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

function badge(status: keyof typeof statusInfo) {
  const { label, tone } = statusInfo[status];
  return <span className={`badge ${tone}`}><span />{label}</span>;
}

function programOrigin(theme: Theme) {
  return <span className={`origin ${theme.source}`}>{sources[theme.source]}</span>;
}

let accessCode = "";
async function request(action?: Action): Promise<WorkspaceData> {
  const url = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, "");
  if (!url) throw new Error("Configure VITE_SUPABASE_URL no GitHub antes de publicar.");
  const headers = { "Content-Type": "application/json", ...(accessCode ? { "X-UAN-Code": accessCode } : {}) };
  const response = await fetch(`${url}/functions/v1/capacitacoes`, action ? {
    method: "POST", headers, body: JSON.stringify(action),
  } : { headers, cache: "no-store" });
  if (response.status === 401) accessCode = "";
  const result = await response.json().catch(() => null) as (WorkspaceData & { error?: string }) | null;
  if (!response.ok || !result) {
    throw Object.assign(new Error(result?.error || "Não foi possível acessar os registros. Tente novamente."), {
      status: response.status,
    });
  }
  return result;
}

function viewFromHash(appearance: Appearance): View {
  return navigation.find(item => "#" + item.id === window.location.hash)?.id ?? appearances[appearance].start;
}

export default function Dashboard() {
  const [view, setView] = useState<View>("inicio");
  const [appearance, setAppearance] = useState<Appearance>("compacto");
  const appearanceRef = useRef<Appearance>("compacto");
  const [agendaList, setAgendaList] = useState(false);
  const [reportSession, setReportSession] = useState("");
  const [data, setData] = useState<WorkspaceData>(blankData);
  const [today, setToday] = useState(todayInBrazil);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<{ message: string; needsSignIn: boolean } | null>(null);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [period, setPeriod] = useState("12");
  const [edit, setEdit] = useState<Edit | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmThemeDeletion, setConfirmThemeDeletion] = useState(false);
  const main = useRef<HTMLElement>(null);
  const saveInProgress = useRef(false);

  function load() {
    setLoading(true);
    setLoadError(null);
    request().then(setData).catch(error => {
      setLoadError({ message: error.message, needsSignIn: error.status === 401 });
    }).finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    try {
      const saved = window.localStorage.getItem(appearanceKey);
      if (isAppearance(saved)) {
        appearanceRef.current = saved;
        setAppearance(saved);
      }
    } catch {
      // The default remains usable when browser storage is unavailable.
    }
    const onNavigation = () => {
      setView(viewFromHash(appearanceRef.current));
      setQuery("");
      setFilter("");
      setPeriod("12");
      setAgendaList(false);
      setReportSession("");
      setMobileMenu(false);
    };
    onNavigation();
    window.addEventListener("hashchange", onNavigation);
    const clock = window.setInterval(() => setToday(todayInBrazil()), 60000);
    return () => {
      window.removeEventListener("hashchange", onNavigation);
      window.clearInterval(clock);
    };
  }, []);

  useEffect(() => {
    document.documentElement.dataset.appearance = appearance;
  }, [appearance]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function navigate(target: View, nextFilter = "") {
    if (window.location.hash !== "#" + target) window.history.pushState(null, "", "#" + target);
    setView(target);
    setFilter(nextFilter);
    setQuery("");
    setPeriod("12");
    setAgendaList(target === "cronograma" && Boolean(nextFilter));
    setReportSession("");
    setMobileMenu(false);
    window.scrollTo({ top: 0, behavior: "instant" });
    main.current?.focus({ preventScroll: true });
  }

  function chooseAppearance(value: Appearance) {
    appearanceRef.current = value;
    setAppearance(value);
    try {
      window.localStorage.setItem(appearanceKey, value);
      setToast(`${appearances[value].name} aplicado.`);
    } catch {
      setToast("Aparência aplicada nesta sessão. O navegador bloqueou o salvamento da preferência.");
    }
  }

  function changeEdit(value: Edit) {
    setFormError("");
    setConfirmDelete(false);
    setEdit(value);
  }

  function openSession(theme?: Theme, due?: Due, status: Session["status"] = "completed") {
    const inferredStatus = due && due.date > today && status === "completed" ? "scheduled" : status;
    const session: Session = due?.session ? {
      ...due.session,
      status: inferredStatus,
      date: due.session.date,
      expected: due.session.expected || due.session.date,
    } : {
      id: crypto.randomUUID(),
      themeId: theme?.id ?? "",
      status: inferredStatus,
      date: inferredStatus === "completed" || (inferredStatus === "scheduled" && due && due.date < today)
        ? today : due?.date ?? today,
      expected: due?.date ?? "",
      subject: "",
      content: "",
      instructor: "",
      audience: theme?.audience ?? "",
      participants: null,
      hours: "",
      certificate: "",
    };
    changeEdit({ kind: "session", session, original: due?.session });
  }

  async function save(action: Action) {
    if (!data.canEdit || saveInProgress.current) return;
    saveInProgress.current = true;
    setSaving(true);
    setFormError("");
    try {
      setData(await request(action));
      setEdit(null);
      setConfirmDelete(false);
      if (action.action === "deleteTheme") {
        setConfirmThemeDeletion(false);
        setDetail(null);
        setToast("Tema excluído.");
      } else {
        setToast(action.action === "deleteSession" ? "Registro excluído." :
          action.action === "theme" ? "Capacitação salva." :
          action.value.status === "missed" ? "Marcado como não realizado." :
          action.value.status === "scheduled" ? "Treinamento agendado." : "Realização registrada.");
      }
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Não foi possível salvar.");
    } finally {
      saveInProgress.current = false;
      setSaving(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!edit || saving) return;
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? "").trim();
    if (edit.kind === "theme") {
      const name = value("name");
      if (!name) { setFormError("Informe o tema da capacitação."); return; }
      save({ action: "theme", editing: Boolean(edit.theme), value: {
        id: edit.id, source: edit.theme?.source ?? "custom",
        name, audience: value("audience"), program: value("program"),
        frequency: Number(value("frequency")) || null,
      } });
      return;
    }
    const completed = edit.session.status === "completed";
    save({ action: "session", original: edit.original && { date: edit.original.date, status: edit.original.status }, value: {
      ...edit.session, date: value("date"), themeId: value("themeId") || edit.session.themeId,
      subject: value("subject"), content: value("content"), instructor: value("instructor"),
      audience: value("audience"), participants: completed && value("participants") ? Number(value("participants")) : null,
      hours: completed ? value("hours") : "", certificate: completed ? value("certificate") : "",
    } });
  }

  const agenda = useMemo(() => schedule(data, today), [data, today]);
  const nextByTheme = new Map<string, Due>();
  for (const due of agenda) if (!nextByTheme.has(due.theme.id)) nextByTheme.set(due.theme.id, due);
  const nextItems = [...nextByTheme.values()];
  const overdue = nextItems.filter(due => due.date < today).length;
  const nextMonth = new Set(agenda.filter(due => due.date >= today && due.date <= addDays(today, 30)).map(due => due.theme.id)).size;
  const history = data.sessions.filter(session => session.status !== "scheduled")
    .sort((a, b) => b.date.localeCompare(a.date));
  const selectedTheme = data.themes.find(theme => theme.id === detail);
  const themeHistory = history.filter(session => session.themeId === detail);
  const themeScheduledCount = data.sessions.filter(session => session.themeId === detail && session.status === "scheduled").length;
  const themeById = new Map(data.themes.map(theme => [theme.id, theme]));
  const currentNav = navigation.find(item => item.id === view)!;
  const words = normalize(query.trim());
  const matches = (...fields: (string | undefined)[]) => !words || normalize(fields.filter(Boolean).join(" ")).includes(words);
  const filteredAgenda = agenda.filter(due => {
    const inPeriod = period === "all" || due.date <= addMonths(today, Number(period));
    const matchingStatus = !filter || (filter === "soon"
      ? due.date >= today && due.date <= addDays(today, 30)
      : due.status === filter || (filter === "projected" && due.status === "soon"));
    return inPeriod && matchingStatus && matches(due.theme.name, due.theme.audience, due.theme.program, due.session?.subject, due.session?.audience, due.session?.instructor);
  });
  function statusOfTheme(theme: Theme) {
    return nextByTheme.get(theme.id)?.status ?? (theme.frequency ? "none" : "frequency");
  }
  const filteredThemes = data.themes.filter(theme => matches(theme.name, theme.audience, theme.program)
    && (!filter || (filter === "frequency" ? !theme.frequency : theme.source === filter)));
  const showCalendar = view === "cronograma" && appearance === "agenda" && !agendaList;
  const showBoard = view === "inicio" && appearance === "azul";
  const showCatalog = view === "capacitacoes" && appearance === "terracota";
  const showTimeline = view === "historico" && appearance === "grafite";
  const start = appearances[appearance].start;
  const filteredHistory = history.filter(session => {
    const theme = themeById.get(session.themeId);
    return (!filter || session.status === filter) && matches(theme?.name, session.subject, session.instructor, session.content);
  });
  const actualCount = history.filter(session => session.status === "completed").length;

  function planTheme(theme: Theme) {
    const due = nextByTheme.get(theme.id);
    openSession(theme, due, "scheduled");
  }

  function editScheduled(due: Due) {
    if (due.session) savedSession({
      ...due.session, expected: due.session.expected || due.session.date,
    });
  }

  function savedSession(session: Session) {
    setDetail(null);
    changeEdit({ kind: "session", session, original: session });
  }

  function openReport(session: Session) {
    setDetail(null);
    navigate("relatorios");
    setReportSession(session.id);
  }

  function dueActions(due: Due, full: boolean) {
    if (!data.canEdit) return null;
    return <div className="row-actions">
          {full && due.date <= today && <label className="check-inline" title="Marcar como não realizado"><input
            aria-label={`Marcar ${due.theme.name} em ${formatDate(due.date)} como não realizado`}
            type="checkbox" checked={false} onChange={() => openSession(due.theme, due, "missed")} />Não realizado</label>}
          {due.session && (full || due.date > today) && <button className="button small" onClick={() => editScheduled(due)}>Editar agenda</button>}
          {(!due.session || due.date <= today) && <button className="button small" onClick={() => openSession(due.theme, due,
            due.date > today ? "scheduled" : "completed")}>{due.date > today ? "Agendar" : "Registrar"}</button>}
        </div>;
  }

  function dueTable(rows: Due[], full = false) {
    return <div className="table-wrap"><table className="data-table">
      <thead><tr><th>Capacitação</th><th>Frequência</th><th>{full ? "Data no cronograma" : "Próxima data"}</th><th>Situação</th><th className="align-right">Ações</th></tr></thead>
      <tbody>{rows.map(due => <tr key={due.session?.id ?? due.theme.id + due.date}>
        <td><button className="cell-title" onClick={() => setDetail(due.theme.id)}>{due.theme.name}</button>
          {due.session?.subject && <small className="session-subject">{due.session.subject}</small>}
          <small>{due.session?.audience || due.theme.audience || "Público a definir"}</small></td>
        <td className="muted"><span className="nowrap">{due.theme.frequency ? frequencies[due.theme.frequency] : "A definir"}</span></td>
        <td><span className="date-cell">{formatDate(due.date)}</span>
          {full && due.session && due.session.expected && due.session.expected !== due.date
            ? <small>Previsão anterior {formatDate(due.session.expected)}</small>
            : full && !due.session && due.estimate ? <small>Projeção</small> : null}</td>
        <td>{badge(due.status)}</td>
        <td>{dueActions(due, full)}</td>
      </tr>)}</tbody></table></div>;
  }

  function historyActions(session: Session) {
    return <div className="row-actions">
      <button className="button small" onClick={() => savedSession(session)}>Ver registro</button>
      {session.status === "completed" && <button className="button small" onClick={() => openReport(session)}>
        <FileText size={14} />Relatório
      </button>}
    </div>;
  }

  function historyList(rows: Session[], compact = false) {
    if (!rows.length) return <Empty icon={<ClipboardCheck size={24} />} title="Nenhum registro encontrado"
      description="As realizações e faltas registradas aparecem aqui." />;
    return <div className="table-wrap"><table className="data-table"><thead><tr>
      <th>{compact ? "Assunto" : "Capacitação"}</th><th>Data</th>{!compact && <th>Instrutor</th>}
      <th>Situação</th><th className="align-right">Ações</th>
    </tr></thead><tbody>{rows.map(session => <tr key={session.id}>
      <td>{compact ? <span className="cell-title">{session.subject || "Treinamento"}</span>
        : <button className="cell-title" onClick={() => setDetail(session.themeId)}>{themeById.get(session.themeId)?.name}</button>}
        {!compact && session.subject && <small>{session.subject}</small>}</td>
      <td><span className="date-cell">{formatDate(session.date)}</span>
        {session.expected && session.expected !== session.date && <small>Previsto para {formatDate(session.expected)}</small>}</td>
      {!compact && <td className="muted">{session.instructor || "—"}</td>}
      <td>{badge(session.status)}</td>
      <td>{historyActions(session)}</td>
    </tr>)}</tbody></table></div>;
  }

  return <div className="shell">
    <aside className={`sidebar ${mobileMenu ? "expanded" : ""}`}>
      <a className="brand" href={`#${start}`} onClick={event => { event.preventDefault(); navigate(start); }}>
        <span className="brand-icon"><GraduationCap size={23} strokeWidth={1.8} /></span>
        <span><b>Capacitações UAN</b><small>Fiscalização de treinamentos</small></span>
      </a>
      <nav aria-label="Navegação principal" className="nav">
        {navigation.map(({ id, label, icon: Icon }) => <a key={id} href={`#${id}`}
          className={id === view ? "active" : ""} aria-current={id === view ? "page" : undefined}
          onClick={event => { event.preventDefault(); navigate(id); }}>
          <Icon size={19} strokeWidth={1.8} /><span>{label}</span>
        </a>)}
      </nav>
      <div className="sidebar-foot"><div className="workspace-icon"><ListChecks size={18} /></div>
        <div><strong>Equipe da UAN</strong><small>Controle de capacitações</small></div>
      </div>
    </aside>
    <div className="main-shell">
      <header className="topbar">
        <div className="crumb"><button className="icon-button mobile-toggle" aria-label="Abrir navegação"
          aria-expanded={mobileMenu} onClick={() => setMobileMenu(!mobileMenu)}>{mobileMenu ? <X size={21} /> : <Menu size={21} />}</button>
          <currentNav.icon size={18} /><span>{currentNav.label}</span>
        </div>
        <div className="today"><CalendarDays size={17} /><time dateTime={today}>{dateLabel.format(new Date(today + "T12:00:00Z"))}</time></div>
      </header>
      <main ref={main} tabIndex={-1} className="main">
        <div className="heading">
          <div>
            <h1>{showBoard ? "Quadro de prazos" : showTimeline ? "Linha do tempo"
              : showCatalog ? "Catálogo de capacitações" : view === "inicio" ? "Prazos e capacitações" : currentNav.label}</h1>
            <p>{showBoard ? "Veja o que precisa de atenção agora e o que já está previsto."
              : showCatalog ? "Encontre os temas por nome ou público-alvo e confira a frequência de cada um."
              : showTimeline ? "Consulte as realizações e faltas em ordem de data, agrupadas por mês."
              : view === "inicio" ? "Acompanhe os treinamentos da equipe, os próximos prazos e o que já foi realizado."
              : view === "cronograma" ? "Consulte as datas previstas e confirme a realização de cada treinamento."
              : view === "capacitacoes" ? "Consulte e atualize o tema, o público e a frequência de cada capacitação."
              : view === "relatorios" ? "Gere PDFs das capacitações já realizadas."
              : view === "como-usar" ? "Aprenda a registrar treinamentos, acompanhar prazos e gerar relatórios."
              : view === "configuracoes" ? "Personalize a forma de visualizar as capacitações."
              : "Consulte as realizações e faltas registradas em cada data."}</p>
          </div>
          <div className="heading-actions">
            {(view === "inicio" || view === start) && <a className="button head-button" href="#como-usar"
              onClick={event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                navigate("como-usar");
              }}><CircleHelp size={18} aria-hidden="true" />Como usar</a>}
            {data.canEdit && view !== "configuracoes" && view !== "relatorios" && view !== "como-usar" &&
              <button className="button primary head-button" disabled={loading || Boolean(loadError) ||
                (view !== "capacitacoes" && !data.themes.length)} onClick={() => {
                  if (view === "capacitacoes") changeEdit({ kind: "theme", id: crypto.randomUUID() });
                  else openSession(undefined, undefined, view === "cronograma" ? "scheduled" : "completed");
                }}><Plus size={19} />{view === "capacitacoes" ? "Nova capacitação"
                  : view === "cronograma" ? "Agendar treinamento" : "Registrar treinamento"}</button>}
          </div>
        </div>
        {view === "configuracoes" ? <AppearanceSettings value={appearance} onChange={chooseAppearance}
          onOpen={() => navigate(start)} />
          : view === "como-usar" ? <UsageGuide onNavigate={navigate} />
          : loading ? <div className="panel" role="status"><Empty icon={<Clock3 size={24} />} title="Carregando capacitações" /></div>
          : loadError ? <div className="panel"><Empty icon={<TriangleAlert size={24} />}
            title={loadError.needsSignIn ? "Código de acesso da unidade" : "Registros indisponíveis"}
            description={loadError.message}
            action={loadError.needsSignIn
              ? <button className="button primary" onClick={() => { const code = window.prompt("Informe o código compartilhado da unidade."); if (code) { accessCode = code; load(); } }}>Informar código</button>
              : <button className="button" onClick={load}>Tentar novamente</button>} /></div>
          : view === "relatorios" ? <TrainingReports key={reportSession} data={data} today={today} initialSession={reportSession} />
          : showBoard ? <DeadlineBoard rows={nextItems} today={today} onDetails={setDetail} onSchedule={() => navigate("cronograma")}
            renderStatus={due => badge(due.status)} renderActions={due => dueActions(due, false)} />
          : view === "inicio" ? <>
            <section className="metrics" aria-label="Resumo das capacitações">
              {[
                { label: "Capacitações", value: data.themes.length, context: "Temas cadastrados", icon: BookOpen, tone: "teal", target: "capacitacoes", filter: "" },
                { label: "Próximos 30 dias", value: nextMonth, context: "Temas com data no período", icon: CalendarDays, tone: "blue", target: "cronograma", filter: "soon" },
                { label: "Em atraso", value: overdue, context: "Temas com prazo vencido", icon: TriangleAlert, tone: "amber", target: "cronograma", filter: "overdue" },
                { label: "Realizados", value: actualCount, context: "Registros no histórico", icon: Check, tone: "green", target: "historico", filter: "completed" },
              ].map(({ label, value, context, icon: Icon, tone, target, filter }) => <button className="metric" key={label}
                onClick={() => navigate(target as View, filter)}>
                <span className={`metric-icon ${tone}`}><Icon size={20} strokeWidth={1.8} /></span>
                <ArrowUpRight size={17} className="metric-arrow" />
                <span className="metric-value">{value}</span><strong>{label}</strong><small>{context}</small>
              </button>)}
            </section>
            <section className="panel overview-list">
              <div className="panel-header"><div><h2>Próximas capacitações</h2><p>Primeiro prazo em aberto de cada tema, em ordem de data.</p></div>
                <button className="button inline-link" onClick={() => navigate("cronograma")}>Ver cronograma <ArrowRight size={17} /></button></div>
              {nextItems.length ? dueTable(nextItems.slice(0, 6)) :
                <Empty icon={<CalendarDays size={24} />} title="Nenhuma data no cronograma"
                  description="Registre uma realização ou agende a primeira data para iniciar a previsão." />}
            </section>
          </> : <>
            {view === "cronograma" && <div className="notice"><Clock3 size={19} /><p>
              O cronograma usa a última realização como base. Até a primeira realização, usa a data mais antiga registrada na agenda ou como falta.</p></div>}
            <section className={showCalendar || showCatalog || showTimeline ? "view-with-layout" : "panel"}>
              <div className="filters">
                <label className="search"><Search size={18} /><input type="search" placeholder={view === "historico" ? "Buscar registro…" : "Buscar capacitação…"}
                  aria-label="Buscar" value={query} onChange={event => setQuery(event.target.value)} /></label>
                <label className="filter-select"><span className="sr-only">Filtrar resultados</span>
                  <select value={filter} onChange={event => setFilter(event.target.value)}>
                    {view === "cronograma" ? <><option value="">Todas as situações</option><option value="overdue">Em atraso</option>
                      <option value="soon">Próximos 30 dias</option><option value="scheduled">Agendados</option><option value="projected">Previsões</option></>
                      : view === "capacitacoes" ? <><option value="">Todas as origens</option>
                        <option value="reference">Termo de referência</option><option value="imported">Planilha anterior</option>
                        <option value="custom">Cadastro manual</option><option value="frequency">Definir frequência</option></>
                      : <><option value="">Todas as situações</option><option value="completed">Realizados</option><option value="missed">Não realizados</option></>}
                  </select><ChevronDown size={15} />
                </label>
                {view === "cronograma" && <label className="filter-select"><span className="sr-only">Horizonte do cronograma</span>
                  <select value={period} onChange={event => setPeriod(event.target.value)}><option value="12">Até 12 meses</option>
                    <option value="6">Até 6 meses</option><option value="3">Até 3 meses</option><option value="all">Todas as datas</option>
                  </select><ChevronDown size={15} />
                </label>}
                {view === "cronograma" && appearance === "agenda" && <div className="agenda-mode" role="group" aria-label="Visualização do cronograma">
                  <button className="button small" type="button" aria-pressed={!agendaList} onClick={() => setAgendaList(false)}>Calendário</button>
                  <button className="button small" type="button" aria-pressed={agendaList} onClick={() => setAgendaList(true)}>Lista</button>
                </div>}
              </div>
              {showCalendar ? <TrainingCalendar rows={filteredAgenda} today={today} onDetails={due => setDetail(due.theme.id)}
                onOverdue={() => navigate("cronograma", "overdue")} renderStatus={due => badge(due.status)}
                renderActions={due => dueActions(due, true)} />
                : view === "cronograma" ? filteredAgenda.length ? dueTable(filteredAgenda, true) :
                <Empty icon={<CalendarDays size={24} />} title="Nenhuma data encontrada" description="Confira os filtros ou agende a primeira data para uma capacitação." />
                : view === "historico" ? showTimeline && filteredHistory.length
                  ? <TrainingTimeline sessions={filteredHistory} themes={themeById} onDetails={setDetail}
                    renderStatus={session => badge(session.status)} renderActions={historyActions} />
                  : historyList(filteredHistory)
                : showCatalog && filteredThemes.length ? <TrainingCatalog themes={filteredThemes} deadlines={nextByTheme}
                  onDetails={setDetail} renderOrigin={programOrigin} renderStatus={theme => badge(statusOfTheme(theme))} />
                : filteredThemes.length ? <div className="table-wrap"><table className="data-table">
                  <thead><tr><th>Capacitação</th><th>Frequência</th><th>Próxima data</th><th>Situação</th><th className="align-right">Ações</th></tr></thead>
                  <tbody>{filteredThemes.map(theme => {
                    const due = nextByTheme.get(theme.id);
                    return <tr key={theme.id}><td>
                      <button className="cell-title" onClick={() => setDetail(theme.id)}>{theme.name}</button>
                      <small>{theme.audience || "Público a definir"}</small>{programOrigin(theme)}
                    </td><td className="muted">{theme.frequency ? frequencies[theme.frequency] : "A definir"}</td>
                      <td className="date-cell">{formatDate(due?.date ?? "")}</td>
                      <td>{badge(statusOfTheme(theme))}</td>
                      <td className="align-right"><button className="button small" onClick={() => setDetail(theme.id)}>Detalhes</button></td>
                    </tr>;
                  })}</tbody>
                </table></div>
                : <Empty icon={<BookOpen size={24} />} title="Nenhuma capacitação encontrada" description="Experimente outro termo de busca ou ajuste o filtro." />}
            </section>
          </>}
      </main>
    </div>
    {selectedTheme && !edit && !confirmThemeDeletion && <Modal title="Detalhes da capacitação" onClose={() => setDetail(null)}>
      <div className="detail-content">
        {programOrigin(selectedTheme)}
        <h3>{selectedTheme.name}</h3>
        <dl className="detail-grid">
          <div><dt>Frequência</dt><dd>{selectedTheme.frequency ? frequencies[selectedTheme.frequency] : "A definir"}</dd></div>
          <div><dt>Público-alvo</dt><dd>{selectedTheme.audience || "A definir"}</dd></div>
          <div><dt>Próxima data</dt><dd>{formatDate(nextByTheme.get(selectedTheme.id)?.date ?? "")}</dd></div>
          <div><dt>Situação da próxima capacitação</dt><dd>{badge(statusOfTheme(selectedTheme))}</dd></div>
        </dl>
        {selectedTheme.program && <><h4>Conteúdo programático</h4><p className="program">{selectedTheme.program}</p></>}
        {data.canEdit && <div className="detail-actions"><button className="button" onClick={() => changeEdit({ kind: "theme", id: selectedTheme.id, theme: selectedTheme })}>Editar tema</button>
          <button className="button" onClick={() => planTheme(selectedTheme)}><CalendarDays size={16} />Agendar</button>
          <button className="button primary" onClick={() => openSession(selectedTheme)}>Registrar realização</button></div>}
        <h4>Histórico</h4>
        {historyList(themeHistory, true)}
      </div>
      {data.canEdit && <div className="form-footer">
        <button className="danger-link" type="button" onClick={() => {
          setFormError("");
          setConfirmThemeDeletion(true);
        }}>Excluir tema</button>
      </div>}
    </Modal>}
    {selectedTheme && confirmThemeDeletion && <Modal title="Excluir tema" onClose={() => {
      if (!saving) setConfirmThemeDeletion(false);
    }}>
      <div className="detail-content">
        <h3>{selectedTheme.name}</h3>
        <p className="form-note">O tema e todos os seus registros vinculados serão excluídos permanentemente.</p>
        <dl className="detail-grid">
          <div><dt>Registros no histórico</dt><dd>{themeHistory.length}</dd></div>
          <div><dt>Agendamentos</dt><dd>{themeScheduledCount}</dd></div>
        </dl>
        {formError && <p className="form-error" role="alert">{formError}</p>}
      </div>
      <div className="form-footer">
        <button type="button" className="button" autoFocus disabled={saving} onClick={() => setConfirmThemeDeletion(false)}>Cancelar</button>
        <button type="button" className="button danger" disabled={saving}
          onClick={() => save({ action: "deleteTheme", value: selectedTheme.id })}>
          {saving ? "Excluindo…" : "Confirmar exclusão do tema"}
        </button>
      </div>
    </Modal>}
    {edit && <Modal title={edit.kind === "theme" ? edit.theme ? "Editar capacitação" : "Nova capacitação"
      : edit.original ? "Registro do treinamento" : "Treinamento"} onClose={() => { if (!saving) setEdit(null); }}>
      <form onSubmit={submit}>
        <fieldset className="form-body edit-fields" disabled={!data.canEdit}>
          {edit.kind === "theme" ? <>
            <Field label="Tema da capacitação"><input autoFocus name="name" maxLength={250} required defaultValue={edit.theme?.name} /></Field>
            <div className="form-grid">
              <Field label="Frequência do treinamento"><select name="frequency" defaultValue={edit.theme?.frequency ?? ""}>
                <option value="">Definir depois</option>
                {Object.entries(frequencies).map(([n, name]) => <option key={n} value={n}>{name}</option>)}
              </select></Field>
              <Field label="Público-alvo"><input name="audience" maxLength={250} defaultValue={edit.theme?.audience} /></Field>
            </div>
            <Field label="Conteúdo programático do treinamento"><textarea name="program" rows={4} maxLength={6000} defaultValue={edit.theme?.program} /></Field>
          </> : <>
            <Field label="Capacitação"><select name="themeId" required value={edit.session.themeId} disabled={Boolean(edit.session.expected) || Boolean(edit.original)}
              onChange={event => {
                const theme = themeById.get(event.target.value);
                setEdit({ ...edit, session: { ...edit.session, themeId: event.target.value, audience: theme?.audience ?? "" } });
              }}>
              <option value="">Selecione um tema</option>
              {Object.entries(sources).map(([source, label]) => <optgroup label={label} key={source}>
                {data.themes.filter(theme => theme.source === source).map(theme => <option key={theme.id} value={theme.id}>{theme.name}</option>)}
              </optgroup>)}
            </select></Field>
            <div className="form-grid">
              <Field label="Situação">
                <select name="status" value={edit.session.status}
                  onChange={event => {
                    const status = event.target.value as Session["status"];
                    const date = status !== "scheduled" && edit.session.date > today ? today : edit.session.date;
                    setEdit({ ...edit, session: { ...edit.session, status, date } });
                  }}>
                  <option value="completed">Realizado</option><option value="scheduled">Agendado</option><option value="missed">Não realizado</option>
                </select></Field>
              <Field label={edit.session.status === "scheduled" ? "Data agendada" : edit.session.status === "missed" ? "Data da não realização" : "Data do treinamento"}>
                <input type="date" name="date" value={edit.session.date} required min="1900-01-01"
                  max={edit.session.status === "scheduled" ? "2199-12-31" : today}
                  onChange={event => setEdit({ ...edit, session: { ...edit.session, date: event.target.value } })} />
              </Field>
            </div>
            {edit.session.expected && <p className="form-note">Data de referência {formatDate(edit.session.expected)}</p>}
            <label className="check-label"><input type="checkbox" checked={edit.session.status === "missed"}
              onChange={event => {
                const date = edit.session.date > today ? today : edit.session.date;
                setEdit({ ...edit, session: { ...edit.session, status: event.target.checked ? "missed" : "completed", date } });
              }} />Não realizado</label>
            {edit.session.status === "missed" && <p className="form-note">O registro de falta entra no histórico. A última realização continua como base das projeções.</p>}
            <Field label="Assunto"><input name="subject" maxLength={250} defaultValue={edit.session.subject} /></Field>
            <Field label={edit.session.status === "scheduled" ? "Conteúdo previsto" : "Conteúdo abordado"}><textarea name="content" rows={3}
              maxLength={6000} defaultValue={edit.session.content} /></Field>
            <div className="form-grid">
              <Field label="Instrutor"><input name="instructor" maxLength={250} defaultValue={edit.session.instructor} /></Field>
              <Field label="Público-alvo"><input key={edit.session.themeId} name="audience" maxLength={250} defaultValue={edit.session.audience} /></Field>
            </div>
            <fieldset className="form-grid three occurrence-fields" hidden={edit.session.status !== "completed"} disabled={edit.session.status !== "completed"} aria-label="Detalhes da realização">
              <Field label="Nº de participantes"><input name="participants" type="number" min={0} max={100000} step={1}
                defaultValue={edit.session.participants ?? ""} /></Field>
              <Field label="Carga horária"><input name="hours" maxLength={40} placeholder="Ex. 1h30" defaultValue={edit.session.hours} /></Field>
              <Field label="Certificado"><select name="certificate" defaultValue={edit.session.certificate}>
                <option value="">A informar</option><option>Sim</option><option>Não</option><option>Pendente</option>
              </select></Field>
            </fieldset>
          </>}
          {formError && <p className="form-error" role="alert">{formError}</p>}
          {confirmDelete && <p className="form-error" role="status">Excluir este registro do histórico ou do cronograma?</p>}
        </fieldset>
        <div className="form-footer">
          {data.canEdit && edit.kind === "session" && edit.original && !confirmDelete && <button className="danger-link" type="button"
            disabled={saving} onClick={() => setConfirmDelete(true)}>Excluir registro</button>}
          <button type="button" className="button" disabled={saving} onClick={() => confirmDelete ? setConfirmDelete(false) : setEdit(null)}>{data.canEdit ? "Cancelar" : "Fechar"}</button>
          {data.canEdit && (confirmDelete && edit.kind === "session" ? <button type="button" className="button danger" disabled={saving}
            onClick={() => save({ action: "deleteSession", value: edit.session.id })}>Confirmar exclusão</button>
            : <button className="button primary" disabled={saving}>{saving ? "Salvando…" : "Salvar"}</button>)}
        </div>
      </form>
    </Modal>}
    {toast && <div className="toast" role="status"><Check size={18} />{toast}</div>}
  </div>;
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return <dialog ref={dialog} className="dialog" aria-labelledby="dialog-title" onCancel={event => { event.preventDefault(); onClose(); }}>
    <div className="dialog-header"><h2 id="dialog-title">{title}</h2>
      <button className="icon-button" type="button" aria-label="Fechar" onClick={onClose}><X size={21} /></button>
    </div>{children}
  </dialog>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

function Empty({ icon, title, description, action }: { icon: ReactNode; title: string; description?: string; action?: ReactNode }) {
  return <div className="empty"><div>{icon}</div><h3>{title}</h3>{description && <p>{description}</p>}{action}</div>;
}
