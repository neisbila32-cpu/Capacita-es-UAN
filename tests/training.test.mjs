import assert from "node:assert/strict";
import test from "node:test";
import { addDays, addMonths, formatDate, schedule } from "../lib/training.ts";

const today = "2026-11-28";
const theme = { id: "higiene", name: "Higiene", frequency: 2 };
const occurrence = (status, date, extra = {}) => ({
  id: date, themeId: theme.id, status, date, expected: "", ...extra,
});
const calculate = (sessions, months = 12, overrides = {}) =>
  schedule({ themes: [{ ...theme, ...overrides }], sessions }, today, months);

test("fim de mês e ano bissexto", () => {
  assert.equal(addMonths("2026-12-31", 2), "2027-02-28");
  assert.equal(addMonths("2027-12-31", 2), "2028-02-29");
  assert.equal(addMonths("2026-07-31", 2), "2026-09-30");
});

test("virada de ano e formato de exibição", () => {
  assert.equal(addMonths("2026-11-28", 2), "2027-01-28");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(formatDate("2026-11-28"), "28/11/2026");
  assert.equal(formatDate(""), "—");
});

test("tema sem registro ou sem frequência não ganha data automaticamente", () => {
  assert.deepEqual(calculate([]), []);
  assert.deepEqual(calculate([occurrence("completed", today)], 12, { frequency: null }), []);
});

test("agendamento explícito aparece sem frequência e além do horizonte de projeção", () => {
  const [row] = calculate([occurrence("scheduled", "2028-11-28")], 3, { frequency: null });
  assert.equal(row.date, "2028-11-28");
  assert.equal(row.status, "scheduled");
});

test("primeiro agendamento inicia as projeções de 2, 4 ou 6 meses", () => {
  for (const frequency of [2, 4, 6]) {
    const [planned, projected] = calculate([occurrence("scheduled", "2026-12-03")], 12, { frequency });
    assert.equal(planned.status, "scheduled");
    assert.equal(projected.date, addMonths(planned.date, frequency));
    assert.equal(projected.estimate, true);
  }
});

test("múltiplas realizações fora de ordem usam a mais recente", () => {
  const [next] = calculate([occurrence("completed", today), occurrence("completed", "2026-07-02")]);
  assert.equal(next.date, "2027-01-28");
  assert.equal(next.estimate, false);
});

test("registro de realização no futuro não entra como data-base", () => {
  const [next] = calculate([occurrence("completed", "2026-11-29"), occurrence("completed", "2026-10-01")]);
  assert.equal(next.date, "2026-12-01");
  assert.equal(next.status, "soon");
});

test("projeção no dia de hoje está próxima de vencer e agendamento de ontem está atrasado", () => {
  const [late, now] = calculate([occurrence("scheduled", "2026-11-27"), occurrence("completed", "2026-09-28")]);
  assert.equal(late.status, "overdue");
  assert.equal(now.date, today);
  assert.equal(now.status, "soon");
});

test("recorrência mostra o atraso mais antigo e também as previsões futuras", () => {
  const rows = calculate([occurrence("completed", "2026-01-31")], 3);
  assert.deepEqual(rows.map(row => row.date), ["2026-03-31", "2026-11-30", "2027-01-31"]);
});

test("uma falta fecha a linha prevista e preserva a base da última realização", () => {
  const rows = calculate([
    occurrence("completed", "2026-08-31"),
    occurrence("missed", "2026-11-02", { expected: "2026-10-31" }),
  ], 3);
  assert.deepEqual(rows.map(row => row.date), ["2026-12-31", "2027-02-28"]);
});

test("uma falta em reposição resolve só a previsão à qual estava vinculada", () => {
  const rows = calculate([
    occurrence("completed", "2026-07-28"),
    occurrence("missed", today, { expected: "2026-09-28" }),
  ], 3);
  assert.deepEqual(rows.map(row => row.date), [today, "2027-01-28"]);
});

test("quando ainda não houve realização, um segundo agendamento não apaga a base do primeiro", () => {
  const rows = calculate([
    occurrence("missed", "2026-10-15", { expected: "2026-10-01" }),
    occurrence("scheduled", "2027-01-05"),
  ], 4);
  assert.deepEqual(rows.map(row => row.date), ["2026-12-01", "2027-01-05", "2027-02-01"]);
});

test("remarcação substitui a previsão que lhe deu origem", () => {
  const rows = calculate([
    occurrence("completed", "2026-10-02"),
    occurrence("scheduled", "2026-12-12", { expected: "2026-12-02" }),
  ], 3);
  assert.deepEqual(rows.map(row => [row.date, row.status]), [["2026-12-12", "scheduled"], ["2027-02-02", "projected"]]);
});

test("excluir a realização mais recente volta à anterior como base", () => {
  const older = occurrence("completed", "2026-10-08");
  const newer = occurrence("completed", "2026-11-12");
  assert.equal(calculate([older, newer])[0].date, "2027-01-12");
  assert.equal(calculate([older])[0].date, "2026-12-08");
});

test("agendamentos no mesmo dia mantêm ocorrências distintas", () => {
  const rows = calculate([
    occurrence("scheduled", "2026-12-01", { id: "manhã" }),
    occurrence("scheduled", "2026-12-01", { id: "tarde" }),
  ], 3);
  assert.deepEqual(rows.map(row => row.session?.id), ["manhã", "tarde", undefined]);
});

test("registros de outro tema não alteram a previsão", () => {
  assert.deepEqual(calculate([occurrence("completed", today, { themeId: "outra" })]), []);
});
