"use client";

import { Download, FileText, Printer, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { formatDate } from "@/lib/training";
import type { Data } from "@/lib/training";
import { reportEntries, shareReportPdf } from "@/lib/training-report";
import type { ReportQuery } from "@/lib/training-report";

type ReadyReport = { pdf: Blob; filename: string; url: string; count: number };

async function loadFont(weight: "regular" | "bold") {
  const response = await fetch(`${import.meta.env.BASE_URL}fonts/noto-sans-${weight}.ttf`);
  if (!response.ok) throw new Error("Fonte do relatório indisponível.");
  return response.arrayBuffer();
}

export function TrainingReports({ data, today, initialSession }: {
  data: Data;
  today: string;
  initialSession: string;
}) {
  const results = reportEntries(data, { kind: "period", start: "1900-01-01", end: today }).reverse();
  const [kind, setKind] = useState<ReportQuery["kind"]>(initialSession ? "single" : "period");
  const [sessionId, setSessionId] = useState(initialSession);
  const [start, setStart] = useState(() => (results[0]?.session.date ?? today).slice(0, 7) + "-01");
  const [end, setEnd] = useState(today);
  const [result, setResult] = useState<ReadyReport | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [sharing, setSharing] = useState(false);
  const [shareFallback, setShareFallback] = useState("");
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  useEffect(() => () => {
    if (result) URL.revokeObjectURL(result.url);
  }, [result]);

  function resetResult() {
    setResult(null);
    setError("");
    setShareFallback("");
  }

  async function generate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (creating) return;
    resetResult();
    const fields = new FormData(event.currentTarget);
    const from = String(fields.get("reportStart") ?? "");
    const to = String(fields.get("reportEnd") ?? "");
    if (kind === "period" && from > to) {
      setError("A data inicial deve ser igual ou anterior à data final.");
      return;
    }
    const query: ReportQuery = kind === "single"
      ? { kind, sessionId: String(fields.get("reportSession") ?? "") }
      : { kind, start: from, end: to };
    const entries = reportEntries(data, query);
    if (!entries.length) {
      setError(kind === "single" ? "Selecione um treinamento realizado." : "Nenhum treinamento realizado no período informado.");
      return;
    }
    setCreating(true);
    try {
      const [{ createTrainingReport }, regular, bold] = await Promise.all([
        import("@/lib/training-report-pdf"), loadFont("regular"), loadFont("bold"),
      ]);
      const bytes = await createTrainingReport(entries, query, today, { regular, bold });
      if (!mounted.current) return;
      const suffix = kind === "single"
        ? `treinamento-${entries[0].session.date}-${entries[0].session.id.slice(0, 8)}`
        : `periodo-${from}-a-${to}`;
      const pdf = new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
      const filename = `capacitacoes-uan-${suffix}.pdf`;
      setResult({ pdf, filename, url: URL.createObjectURL(pdf), count: entries.length });
    } catch {
      if (mounted.current) setError("Não foi possível gerar o PDF. Tente novamente.");
    } finally {
      if (mounted.current) setCreating(false);
    }
  }

  async function share() {
    if (!result || sharing) return;
    setSharing(true);
    setShareFallback("");
    const outcome = await shareReportPdf(result.pdf, result.filename, navigator);
    if (!mounted.current) return;
    setSharing(false);
    if (outcome === "unavailable") setShareFallback(result.url);
  }

  if (!results.length) return <section className="panel report-empty">
    <FileText size={25} />
    <h2>Nenhum treinamento realizado</h2>
    <p>Registre uma realização para gerar o primeiro relatório.</p>
  </section>;

  return <div className="report-layout">
    <section className="panel report-panel" aria-labelledby="report-selection-title">
      <div className="report-panel-heading">
        <h2 id="report-selection-title">Selecionar treinamentos</h2>
        <p>Escolha quais realizações serão incluídas no PDF.</p>
      </div>
      <form onSubmit={generate}>
        <fieldset className="report-options" disabled={creating}>
          <legend>Tipo de relatório</legend>
          <div className="report-modes">
            <label><input type="radio" name="report-kind" checked={kind === "single"} onChange={() => { setKind("single"); resetResult(); }} />Treinamento específico</label>
            <label><input type="radio" name="report-kind" checked={kind === "period"} onChange={() => { setKind("period"); resetResult(); }} />Intervalo de datas</label>
          </div>
          {kind === "single" ? <label className="field"><span>Treinamento realizado</span>
            <select name="reportSession" required value={sessionId} onChange={event => { setSessionId(event.target.value); resetResult(); }}>
              <option value="">Selecione pela data e pelo tema</option>
              {results.map(({ session, theme }) => <option key={session.id} value={session.id}>
                {`${formatDate(session.date)} — ${theme?.name ?? "Capacitação"}${session.subject ? " — " + session.subject : ""}`}
              </option>)}
            </select>
          </label> : <div className="form-grid">
            <label className="field"><span>Data inicial</span>
              <input name="reportStart" type="date" required defaultValue={start} min="1900-01-01" max="2199-12-31"
                onInput={event => { setStart(event.currentTarget.value); resetResult(); }} />
            </label>
            <label className="field"><span>Data final</span>
              <input name="reportEnd" type="date" required defaultValue={end} min="1900-01-01" max="2199-12-31"
                onInput={event => { setEnd(event.currentTarget.value); resetResult(); }} />
            </label>
          </div>}
        </fieldset>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="button primary" disabled={creating}><FileText size={16} />{creating ? "Gerando PDF…" : "Gerar PDF"}</button>
      </form>
    </section>
    <section className="panel report-panel report-output" aria-labelledby="report-output-title">
      <div className="report-file-icon"><FileText size={23} /></div>
      <div aria-live="polite">
        <h2 id="report-output-title">{result ? "PDF pronto" : "Arquivo do relatório"}</h2>
        <p>{result ? `${result.count} ${result.count === 1 ? "realização incluída" : "realizações incluídas"}`
          : "Gere o PDF para baixar, imprimir ou compartilhar."}</p>
      </div>
      {result && <>
        <div className="report-file-actions">
          <a className="button primary" href={result.url} download={result.filename}><Download size={16} />Baixar PDF</a>
          <a className="button" href={result.url} target="_blank" rel="noopener noreferrer"><Printer size={16} />Abrir para imprimir</a>
          <button className="button" type="button" onClick={share} disabled={sharing}>
            <Share2 size={16} />{sharing ? "Compartilhando…" : "Compartilhar PDF"}
          </button>
        </div>
        {shareFallback === result.url && <p className="report-share-note" role="status">
          O compartilhamento direto está indisponível.
          {" "}<a href={result.url} download={result.filename}>Baixe o PDF</a> e anexe-o no aplicativo que deseja usar.
        </p>}
      </>}
    </section>
  </div>;
}
