import assert from "node:assert/strict";
import test from "node:test";
import { operation } from "../lib/training-input.ts";

const session = {
  id: "sessao-1", themeId: "tema-1", date: "2026-11-28", status: "completed",
  expected: "", subject: "Higiene", content: "", instructor: "", audience: "",
  participants: null, hours: "", certificate: "",
};

function parseSession(change = {}, original) {
  return operation.safeParse({ action: "session", value: { ...session, ...change }, original });
}

test("registro mínimo aceita campos opcionais em branco", () => {
  assert.equal(parseSession().success, true);
});

test("registro completo aceita participantes, carga horária e certificado", () => {
  const result = parseSession({ participants: 23, hours: "1h30", certificate: "Pendente", instructor: "Ana" });
  assert.equal(result.success, true);
  assert.equal(result.data.value.participants, 23);
});

test("zero participantes é válido", () => {
  assert.equal(parseSession({ participants: 0 }).success, true);
});

test("texto é aparado e caracteres do português são preservados", () => {
  const result = parseSession({ subject: "   Nutrição e refeições  " });
  assert.equal(result.data.value.subject, "Nutrição e refeições");
});

for (const [name, change] of Object.entries({
  "data vazia": { date: "" },
  "dia inexistente": { date: "2026-02-30" },
  "dia bissexto inválido": { date: "2027-02-29" },
  "data fora do limite inferior": { date: "1899-12-31" },
  "data fora do limite superior": { date: "2200-01-01" },
  "data de referência inválida": { expected: "2026-13-01" },
  "negativo": { participants: -1 },
  "fracionário": { participants: 2.5 },
  "acima do limite": { participants: 100001 },
  "numérico em texto": { participants: "15" },
  "certificado desconhecido": { certificate: "Emitido" },
  "situação desconhecida": { status: "rascunho" },
  "tema sem identificação": { themeId: "" },
  "assunto longo demais": { subject: "a".repeat(251) },
  "conteúdo longo demais": { content: "a".repeat(6001) },
})) {
  test(`rejeita registro com ${name}`, () => assert.equal(parseSession(change).success, false));
}

test("dia bissexto válido é aceito", () => {
  assert.equal(parseSession({ date: "2028-02-29" }).success, true);
});

test("edição valida a data e a situação originais", () => {
  assert.equal(parseSession({}, { date: "2026-11-27", status: "scheduled" }).success, true);
  assert.equal(parseSession({}, { date: "2026-11-31", status: "scheduled" }).success, false);
});

test("cadastro aceita as três frequências e a opção indefinida", () => {
  for (const frequency of [null, 2, 4, 6]) {
    assert.equal(operation.safeParse({ action: "theme", value: {
      id: "tema-1", name: "Lactário", audience: "", program: "", frequency,
    } }).success, true);
  }
});

test("cadastro exige nome e rejeita frequência fora da lista", () => {
  const theme = { id: "tema-1", name: "Nome", audience: "", program: "", frequency: 2 };
  for (const override of [{ name: "   " }, { frequency: 3 }]) {
    assert.equal(operation.safeParse({ action: "theme", value: { ...theme, ...override } }).success, false);
  }
});

test("exclusão exige um identificador de registro válido", () => {
  assert.equal(operation.safeParse({ action: "deleteSession", value: "sessao-1" }).success, true);
  assert.equal(operation.safeParse({ action: "deleteSession", value: "" }).success, false);
});
