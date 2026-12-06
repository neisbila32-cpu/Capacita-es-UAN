export type Theme = {
  id: string;
  name: string;
  audience: string;
  program: string;
  frequency: number | null;
  source: "reference" | "imported" | "custom";
};

export type Session = {
  id: string;
  themeId: string;
  status: "scheduled" | "completed" | "missed";
  date: string;
  expected: string;
  subject: string;
  content: string;
  instructor: string;
  audience: string;
  participants: number | null;
  hours: string;
  certificate: string;
};

export type Data = { themes: Theme[]; sessions: Session[] };
export type Due = {
  theme: Theme;
  date: string;
  status: "overdue" | "soon" | "scheduled" | "projected";
  session?: Session;
  estimate?: boolean;
};

export const frequencies: Record<number, string> = { 2: "Bimestral", 4: "Quadrimestral", 6: "Semestral" };

export const statusInfo = {
  overdue: { label: "Atrasado", tone: "red" },
  soon: { label: "Vence em breve", tone: "amber" },
  scheduled: { label: "Agendado", tone: "teal" },
  projected: { label: "Previsto", tone: "blue" },
  completed: { label: "Realizado", tone: "teal" },
  missed: { label: "Não realizado", tone: "red" },
  none: { label: "Sem data-base", tone: "gray" },
  frequency: { label: "Definir frequência", tone: "amber" },
};

const localDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
});

export function todayInBrazil() {
  return localDate.format(new Date());
}

export function addMonths(iso: string, offset: number) {
  const [year, month, day] = iso.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month + offset, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + offset, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

export function addDays(iso: string, offset: number) {
  const date = new Date(iso + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function formatDate(iso: string) {
  return iso ? iso.split("-").reverse().join("/") : "—";
}

export function schedule(data: Data, today: string, months = 12): Due[] {
  const horizon = addMonths(today, months);
  const soon = addDays(today, 30);
  const rows: Due[] = [];
  const occurrences = new Map<string, Session[]>();
  for (const session of data.sessions) {
    const group = occurrences.get(session.themeId) ?? [];
    group.push(session);
    occurrences.set(session.themeId, group);
  }

  for (const theme of data.themes) {
    const sessions = occurrences.get(theme.id) ?? [];
    const pending = sessions.filter((session) => session.status === "scheduled").sort((a, b) => a.date.localeCompare(b.date));
    const completed = sessions.filter((session) => session.status === "completed" && session.date <= today)
      .sort((a, b) => b.date.localeCompare(a.date))[0];
    const missed = sessions.filter((session) => session.status === "missed");
    const first = [
      ...pending.slice(0, 1).map(session => session.date),
      ...missed.map(session => session.expected || session.date),
    ].sort()[0];
    const base = completed?.date ?? first;
    const dueAlreadyRecorded = new Set(sessions.filter((session) => session.status !== "completed" && session.expected)
      .map((session) => session.expected));
    const recordedDates = new Set([
      ...pending.map(session => session.date),
      ...missed.map(session => session.expected || session.date),
    ]);
    for (const session of pending) {
      rows.push({ theme, date: session.date, status: session.date < today ? "overdue" : "scheduled", session });
    }
    if (!base || !theme.frequency) continue;

    let oldestOverdue = false;
    for (let index = 1; ; index++) {
      const date = addMonths(base, index * theme.frequency);
      if (date > horizon) break;
      if (dueAlreadyRecorded.has(date) || recordedDates.has(date)) continue;
      if (date < today) {
        if (oldestOverdue) continue;
        oldestOverdue = true;
      }
      rows.push({
        theme, date, status: date < today ? "overdue" : date <= soon ? "soon" : "projected",
        estimate: Boolean(!completed || index > 1),
      });
    }
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date) || a.theme.name.localeCompare(b.theme.name, "pt-BR"));
}
