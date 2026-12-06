import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb } from "pdf-lib";
import type { PDFFont } from "pdf-lib";
import { formatDate, frequencies } from "./training";
import type { ReportEntry, ReportQuery } from "./training-report";

const pageSize: [number, number] = [595.28, 841.89];
const margin = 46;
const accent = rgb(.086, .345, .267);
const ink = rgb(.09, .15, .13);
const muted = rgb(.31, .37, .35);
const rule = rgb(.83, .88, .85);
const lineHeight = 15;
const width = pageSize[0] - margin * 2;

function printable(value: string, characters: Set<number>) {
  return Array.from(value.normalize("NFC").replace(/[\u00a0\s]+/g, " "), char =>
    characters.has(char.codePointAt(0)!) ? char : "?",
  ).join("").trim();
}

function wrap(value: string, font: PDFFont, characters: Set<number>, size: number, maxWidth: number) {
  return value.split(/\r?\n/).flatMap(paragraph => {
    const lines: string[] = [];
    let line = "";
    for (const word of printable(paragraph, characters).split(" ")) {
      const candidate = line ? line + " " + word : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        line = candidate;
        continue;
      }
      if (line) lines.push(line);
      line = "";
      for (const char of word) {
        if (font.widthOfTextAtSize(line + char, size) > maxWidth) {
          lines.push(line);
          line = "";
        }
        line += char;
      }
    }
    lines.push(line);
    return lines;
  });
}

export async function createTrainingReport(
  entries: ReportEntry[], query: ReportQuery, issuedOn: string, fonts: { regular: ArrayBuffer; bold: ArrayBuffer },
) {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const [regular, bold] = await Promise.all([
    pdf.embedFont(fonts.regular, { subset: true }),
    pdf.embedFont(fonts.bold, { subset: true }),
  ]);
  const characters = new Set(regular.getCharacterSet());
  const title = query.kind === "single" ? "Relatório de treinamento" : "Relatório de capacitações";
  const summary = query.kind === "single"
    ? `Realizado em ${formatDate(entries[0]?.session.date ?? "")}`
    : `Período de ${formatDate(query.start)} a ${formatDate(query.end)}`;
  pdf.setTitle(title);
  pdf.setAuthor("Capacitações UAN");
  pdf.setSubject(summary);
  pdf.setLanguage("pt-BR");

  let page = pdf.addPage(pageSize);
  let y = pageSize[1] - margin;
  function text(value: string, x: number, size: number, font = regular, color = ink) {
    if (value) page.drawText(value, { x, y, size, font, color });
  }
  function divider() {
    page.drawLine({ start: { x: margin, y }, end: { x: pageSize[0] - margin, y }, color: rule, thickness: .75 });
  }
  function newPage() {
    page = pdf.addPage(pageSize);
    y = pageSize[1] - margin;
    text("Capacitações UAN", margin, 10, bold, accent);
    y -= 17;
    divider();
    y -= 22;
  }
  function ensure(space: number) {
    if (y - space < margin + 14) newPage();
  }
  function paragraph(label: string, value: string) {
    ensure(32);
    text(label, margin, 10, bold, muted);
    y -= 16;
    for (const line of wrap(value || "Não informado", regular, characters, 11, width)) {
      ensure(lineHeight);
      text(line, margin, 11);
      y -= lineHeight;
    }
    y -= 6;
  }

  page.drawRectangle({ x: margin, y: y - 2, width: 28, height: 3, color: accent });
  y -= 18;
  text("Capacitações UAN", margin, 11, bold, accent);
  y -= 30;
  text(title, margin, 26, bold);
  y -= 22;
  text(summary, margin, 12, regular, muted);
  y -= 18;
  text(`${entries.length} ${entries.length === 1 ? "realização" : "realizações"}   |   Emitido em ${formatDate(issuedOn)}`, margin, 10, regular, muted);
  y -= 17;

  for (const { session, theme } of entries) {
    const heading = wrap(theme?.name || "Capacitação", bold, characters, 16, width);
    ensure(heading.length * 19 + 115);
    divider();
    y -= 25;
    for (const line of heading) {
      text(line, margin, 16, bold);
      y -= 19;
    }
    text(`${formatDate(session.date)}   |   Realizado`, margin, 10, bold, accent);
    y -= 23;

    const fields = [
      ["Assunto", session.subject],
      ["Instrutor", session.instructor],
      ["Público-alvo", session.audience],
      ["Nº de participantes", session.participants?.toString() ?? ""],
      ["Carga horária", session.hours],
      ["Certificado", session.certificate],
    ];
    if (theme?.frequency) fields.push(["Frequência cadastrada", frequencies[theme.frequency]]);
    if (session.expected && session.expected !== session.date) fields.push(["Data prevista", formatDate(session.expected)]);

    for (const [label, value] of fields) {
      const lines = wrap(value || "Não informado", regular, characters, 10.5, width - 124);
      ensure(lines.length * lineHeight);
      text(label, margin, 10, bold, muted);
      for (const line of lines) {
        text(line, margin + 124, 10.5);
        y -= lineHeight;
      }
    }
    y -= 12;
    paragraph("Conteúdo abordado", session.content);
    if (theme?.program && theme.program.trim() !== session.content.trim()) {
      paragraph("Conteúdo programático cadastrado", theme.program);
    }
    y -= 9;
  }

  const pages = pdf.getPages();
  for (const [index, sheet] of pages.entries()) {
    const footer = `Página ${index + 1} de ${pages.length}`;
    sheet.drawText(footer, {
      x: pageSize[0] - margin - regular.widthOfTextAtSize(footer, 9), y: 27, size: 9, font: regular, color: muted,
    });
  }
  return pdf.save();
}
