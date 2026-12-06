import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import type { ReactNode } from "react";
import { addDays, addMonths, formatDate, statusInfo } from "@/lib/training";
import type { Due } from "@/lib/training";

const monthLabel = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
const weekdays = [
  ["Seg", "Segunda-feira"], ["Ter", "Terça-feira"], ["Qua", "Quarta-feira"],
  ["Qui", "Quinta-feira"], ["Sex", "Sexta-feira"], ["Sáb", "Sábado"], ["Dom", "Domingo"],
];

export function TrainingCalendar({ rows, today, onDetails, onOverdue, renderStatus, renderActions }: {
  rows: Due[];
  today: string;
  onDetails: (due: Due) => void;
  onOverdue: () => void;
  renderStatus: (due: Due) => ReactNode;
  renderActions: (due: Due) => ReactNode;
}) {
  const [month, setMonth] = useState(() => today.slice(0, 7) + "-01");
  const [day, setDay] = useState("");
  const following = addMonths(month, 1);
  const offset = (new Date(month + "T00:00:00Z").getUTCDay() + 6) % 7;
  const dayCount = Number(addDays(following, -1).slice(-2));
  const monthRows = rows.filter(row => row.date >= month && row.date < following);
  const days = new Map<string, Due[]>();
  for (const due of monthRows) {
    const items = days.get(due.date) ?? [];
    items.push(due);
    days.set(due.date, items);
  }
  const visible = day ? days.get(day) ?? [] : monthRows;
  const cellCount = Math.ceil((offset + dayCount) / 7) * 7;

  function showMonth(value: string) {
    setMonth(value);
    setDay("");
  }

  return <div className="calendar-layout">
    <section className="calendar-panel" aria-labelledby="calendar-month">
      <div className="calendar-heading">
        <h2 id="calendar-month" aria-live="polite">{monthLabel.format(new Date(month + "T00:00:00Z"))}</h2>
        <div className="calendar-controls">
          <button className="button small" onClick={() => showMonth(today.slice(0, 7) + "-01")}>Hoje</button>
          <button className="button small calendar-arrow" aria-label="Mês anterior" onClick={() => showMonth(addMonths(month, -1))}>
            <ChevronLeft size={17} />
          </button>
          <button className="button small calendar-arrow" aria-label="Próximo mês" onClick={() => showMonth(following)}>
            <ChevronRight size={17} />
          </button>
        </div>
      </div>
      <div className="calendar-grid">
        {weekdays.map(([short, name]) => <abbr key={short} title={name}>{short}</abbr>)}
        {Array.from({ length: cellCount }, (_, index) => {
          const date = addDays(month, index - offset);
          if (date < month || date >= following) return <span key={date} className="calendar-cell outside" aria-hidden="true" />;
          const items = days.get(date) ?? [];
          return <button key={date} className="calendar-cell"
            aria-label={`${formatDate(date)} · ${items.length} ${items.length === 1 ? "capacitação" : "capacitações"}`}
            aria-current={date === today ? "date" : undefined} aria-pressed={date === day}
            onClick={() => setDay(current => current === date ? "" : date)}>
            <span className="calendar-date">{Number(date.slice(-2))}</span>
            {items.length > 0 && <span className="calendar-events" aria-hidden="true">
              {items.slice(0, 2).map(due => <span key={due.session?.id ?? due.theme.id}
                className={`calendar-event ${statusInfo[due.status].tone}`}>{due.session?.subject || due.theme.name}</span>)}
              {items.length > 2 && <small>+{items.length - 2}</small>}
            </span>}
            {items.length > 0 && <span className="calendar-count" aria-hidden="true">{items.length}</span>}
          </button>;
        })}
      </div>
    </section>
    <section className="month-agenda" aria-labelledby="month-agenda-title">
      <div className="month-agenda-header">
        <h2 id="month-agenda-title">{day ? `Programação de ${formatDate(day)}` : "Programação do mês"}</h2>
        {day && <button className="button small" onClick={() => setDay("")}>Ver mês inteiro</button>}
      </div>
      {visible.length ? <ul className="month-events">
        {visible.map(due => <li key={due.session?.id ?? due.theme.id + due.date}>
          <div className="month-event-info">
            <time dateTime={due.date}>{formatDate(due.date).slice(0, 5)}</time>
            <div>
              <button className="cell-title" onClick={() => onDetails(due)}>{due.theme.name}</button>
              {due.session?.subject && <p>{due.session.subject}</p>}
              {renderStatus(due)}
            </div>
          </div>
          {renderActions(due)}
        </li>)}
      </ul> : <p className="month-empty"><CalendarDays size={17} />
        {day ? "Nenhuma capacitação neste dia." : "Nenhuma capacitação neste mês com os filtros atuais."}</p>}
      <button className="button small" onClick={onOverdue}>Ver prazos vencidos</button>
    </section>
  </div>;
}
