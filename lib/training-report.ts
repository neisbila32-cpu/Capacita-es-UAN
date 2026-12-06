import type { Data, Session, Theme } from "./training";

export type ReportQuery =
  | { kind: "single"; sessionId: string }
  | { kind: "period"; start: string; end: string };

export type ReportEntry = { session: Session; theme: Theme | undefined };

export function reportEntries(data: Data, query: ReportQuery): ReportEntry[] {
  const themes = new Map(data.themes.map(theme => [theme.id, theme]));
  return data.sessions
    .filter(session => session.status === "completed" && (query.kind === "single"
      ? session.id === query.sessionId
      : !!query.start && !!query.end && session.date >= query.start && session.date <= query.end))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    .map(session => ({ session, theme: themes.get(session.themeId) }));
}

export async function shareReportPdf(
  pdf: Blob, filename: string, browser: Partial<Pick<Navigator, "share" | "canShare">>,
): Promise<"shared" | "cancelled" | "unavailable"> {
  if (typeof browser.share !== "function") return "unavailable";

  try {
    const files = [new File([pdf], filename, { type: pdf.type })];
    if (browser.canShare && !browser.canShare({ files })) return "unavailable";

    await browser.share({ files, title: "Relatório de capacitações da UAN" });
    return "shared";
  } catch (error) {
    return error instanceof DOMException && error.name === "AbortError" ? "cancelled" : "unavailable";
  }
}
