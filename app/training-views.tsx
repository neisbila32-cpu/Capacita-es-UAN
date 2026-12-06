import { CalendarDays, CalendarRange, Clock3, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { addDays, formatDate, frequencies } from "@/lib/training";
import type { Due, Session, Theme } from "@/lib/training";

const monthFormat = new Intl.DateTimeFormat("pt-BR", {
  month: "long", year: "numeric", timeZone: "UTC",
});

export function DeadlineBoard({ rows, today, onDetails, onSchedule, renderStatus, renderActions }: {
  rows: Due[];
  today: string;
  onDetails: (themeId: string) => void;
  onSchedule: () => void;
  renderStatus: (due: Due) => ReactNode;
  renderActions: (due: Due) => ReactNode;
}) {
  const cutoff = addDays(today, 30);
  const lanes = [
    { id: "overdue", title: "Em atraso", icon: TriangleAlert, rows: rows.filter(due => due.date < today) },
    { id: "soon", title: "Próximos 30 dias", icon: Clock3, rows: rows.filter(due => due.date >= today && due.date <= cutoff) },
    { id: "later", title: "Mais adiante", icon: CalendarRange, rows: rows.filter(due => due.date > cutoff) },
  ];
  return <section className="deadline-board" aria-labelledby="deadline-board-title">
    <div className="board-heading">
      <div><h2 id="deadline-board-title">Prazos por urgência</h2>
        <p>Primeiro prazo em aberto de cada tema.</p></div>
      <button className="button" onClick={onSchedule}>Ver cronograma completo</button>
    </div>
    {rows.length === 0 && <p className="board-empty-note">Registre uma realização ou agende a primeira data para iniciar a previsão.</p>}
    <div className="board-lanes">
      {lanes.map(({ id, title, icon: Icon, rows }) => <section className={`board-lane ${id}`} aria-labelledby={`lane-${id}`} key={id}>
        <header className="lane-heading">
          <Icon size={19} aria-hidden="true" />
          <h3 id={`lane-${id}`}>{title}</h3>
          <span aria-label={`${rows.length} prazos`}>{rows.length}</span>
        </header>
        {rows.length ? <ul className="lane-items">{rows.map(due => <li className="panel deadline-card" key={due.theme.id}>
          <div className="deadline-card-meta">
            <time dateTime={due.date}><CalendarDays size={15} aria-hidden="true" />{formatDate(due.date)}</time>
            {renderStatus(due)}
          </div>
          <h4><button className="cell-title" onClick={() => onDetails(due.theme.id)}>{due.theme.name}</button></h4>
          {(due.session?.subject || due.session?.audience || due.theme.audience) &&
            <p>{due.session?.subject || due.session?.audience || due.theme.audience}</p>}
          {renderActions(due)}
        </li>)}</ul> : <p className="lane-empty">Nenhum prazo nesta coluna.</p>}
      </section>)}
    </div>
  </section>;
}

export function TrainingCatalog({ themes, deadlines, onDetails, renderOrigin, renderStatus }: {
  themes: Theme[];
  deadlines: ReadonlyMap<string, Due>;
  onDetails: (themeId: string) => void;
  renderOrigin: (theme: Theme) => ReactNode;
  renderStatus: (theme: Theme) => ReactNode;
}) {
  const ordered = [...themes].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  return <ul className="training-catalog" aria-label="Temas de capacitação">
    {ordered.map(theme => {
      const due = deadlines.get(theme.id);
      return <li className="panel catalog-card" key={theme.id}>
        <div className="catalog-card-meta">{renderOrigin(theme)}{renderStatus(theme)}</div>
        <h2><button className="cell-title" onClick={() => onDetails(theme.id)}>{theme.name}</button></h2>
        <p>{theme.audience || "Público a definir"}</p>
        <dl>
          <div><dt>Frequência</dt><dd>{theme.frequency ? frequencies[theme.frequency] : "A definir"}</dd></div>
          <div><dt>Próxima data</dt><dd>{due ? <time dateTime={due.date}>{formatDate(due.date)}</time> : "A definir"}</dd></div>
        </dl>
        <button className="button" aria-label={`Detalhes de ${theme.name}`} onClick={() => onDetails(theme.id)}>Detalhes</button>
      </li>;
    })}
  </ul>;
}

export function TrainingTimeline({ sessions, themes, onDetails, renderStatus, renderActions }: {
  sessions: Session[];
  themes: ReadonlyMap<string, Theme>;
  onDetails: (themeId: string) => void;
  renderStatus: (session: Session) => ReactNode;
  renderActions: (session: Session) => ReactNode;
}) {
  const months = new Map<string, Session[]>();
  for (const session of sessions) {
    const month = session.date.slice(0, 7);
    const group = months.get(month);
    if (group) group.push(session);
    else months.set(month, [session]);
  }

  return <div className="training-timeline" aria-label="Linha do tempo dos treinamentos">
    {[...months].map(([month, group]) => <section className="timeline-month" key={month} aria-labelledby={`month-${month}`}>
      <h2 id={`month-${month}`}>{monthFormat.format(new Date(month + "-01T12:00:00Z"))}</h2>
      <ol className="timeline-items">
        {group.map(session => <li className="timeline-event" key={session.id}>
          <time dateTime={session.date}>{formatDate(session.date)}</time>
          <article className="panel timeline-card">
            <header><h3><button className="cell-title" onClick={() => onDetails(session.themeId)}>
              {themes.get(session.themeId)?.name || "Treinamento"}</button></h3>{renderStatus(session)}</header>
            {session.subject && <p>{session.subject}</p>}
            {session.instructor && <p>Instrutor: {session.instructor}</p>}
            {session.expected && session.expected !== session.date && <p>Previsto para {formatDate(session.expected)}</p>}
            {renderActions(session)}
          </article>
        </li>)}
      </ol>
    </section>)}
  </div>;
}
