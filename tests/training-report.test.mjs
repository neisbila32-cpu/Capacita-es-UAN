import assert from "node:assert/strict";
import test from "node:test";
import { reportEntries, shareReportPdf } from "../lib/training-report.ts";

const theme = { id: "higiene", name: "Higiene" };
const data = {
  themes: [theme],
  sessions: [
    { id: "aula-2", themeId: "higiene", status: "completed", date: "2026-11-20" },
    { id: "aula-1", themeId: "higiene", status: "completed", date: "2026-11-01" },
    { id: "falta", themeId: "higiene", status: "missed", date: "2026-11-18" },
    { id: "agenda", themeId: "higiene", status: "scheduled", date: "2026-11-25" },
    { id: "anterior", themeId: "higiene", status: "completed", date: "2026-10-30" },
  ],
};

test("relatório individual seleciona a ocorrência exata e inclui o tema", () => {
  const result = reportEntries(data, { kind: "single", sessionId: "aula-2" });
  assert.equal(result.length, 1);
  assert.equal(result[0].session.date, "2026-11-20");
  assert.equal(result[0].theme, theme);
});

test("relatório individual rejeita falta, agendamento e id inexistente", () => {
  for (const sessionId of ["falta", "agenda", "inexistente"]) {
    assert.deepEqual(reportEntries(data, { kind: "single", sessionId }), []);
  }
});

test("relatório por período inclui datas inicial e final e ordena as duas ocorrências do mesmo tema", () => {
  const result = reportEntries(data, { kind: "period", start: "2026-11-01", end: "2026-11-20" });
  assert.deepEqual(result.map(row => row.session.id), ["aula-1", "aula-2"]);
});

test("relatório de um dia inclui apenas as realizações daquele dia", () => {
  const result = reportEntries(data, { kind: "period", start: "2026-11-20", end: "2026-11-20" });
  assert.deepEqual(result.map(row => row.session.id), ["aula-2"]);
});

test("sem realizações, datas em branco ou intervalo invertido produzem lista vazia", () => {
  for (const [start, end] of [["2026-11-25", "2026-11-25"], ["", ""], ["2026-11-20", "2026-11-01"]]) {
    assert.deepEqual(reportEntries(data, { kind: "period", start, end }), []);
  }
});

const pdf = new Blob(["%PDF-1.7"], { type: "application/pdf" });
const filename = "capacitacoes-uan-treinamento-2026-11-20-aula-2.pdf";

test("compartilhamento nativo recebe o mesmo PDF que está disponível para baixar", async () => {
  const browser = {
    canShare({ files }) {
      return files[0] instanceof File && files[0].type === "application/pdf";
    },
    async share(payload) {
      assert.equal(this, browser);
      assert.equal(payload.files.length, 1);
      assert.equal(payload.files[0].name, filename);
      assert.deepEqual(await payload.files[0].arrayBuffer(), await pdf.arrayBuffer());
    },
  };
  assert.equal(await shareReportPdf(pdf, filename, browser), "shared");
});

test("compartilhamento recorre ao download se o navegador bloquear ou rejeitar o arquivo", async () => {
  let shareCalled = false;
  assert.equal(await shareReportPdf(pdf, filename, {}), "unavailable");
  assert.equal(await shareReportPdf(pdf, filename, {
    canShare: () => false,
    share: async () => { shareCalled = true; },
  }), "unavailable");
  assert.equal(shareCalled, false);
  assert.equal(await shareReportPdf(pdf, filename, {
    share: async () => { throw new DOMException("Bloqueado", "NotAllowedError"); },
  }), "unavailable");
});

test("dispensar o menu nativo de compartilhamento preserva o relatório", async () => {
  assert.equal(await shareReportPdf(pdf, filename, {
    share: async () => { throw new DOMException("Cancelado", "AbortError"); },
  }), "cancelled");
});
