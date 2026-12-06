import { z } from "zod";

const id = z.string().regex(/^[a-zA-Z0-9-]{1,80}$/);
const date = z.string().date().refine(value => value >= "1900-01-01" && value <= "2199-12-31");
const shortText = z.string().trim().max(250);
const longText = z.string().trim().max(6000);
const themeSchema = z.object({
  id, name: shortText.min(1), audience: shortText, program: longText,
  frequency: z.union([z.literal(2), z.literal(4), z.literal(6), z.null()]),
});
const sessionSchema = z.object({
  id, themeId: id, status: z.enum(["scheduled", "completed", "missed"]),
  date, expected: z.union([z.literal(""), date]),
  subject: shortText, content: longText, instructor: shortText, audience: shortText,
  participants: z.number().int().min(0).max(100000).nullable(),
  hours: z.string().trim().max(40),
  certificate: z.enum(["", "Sim", "Não", "Pendente"]),
});
export const operation = z.discriminatedUnion("action", [
  z.object({ action: z.literal("theme"), value: themeSchema, editing: z.boolean().optional() }),
  z.object({
    action: z.literal("session"), value: sessionSchema,
    original: z.object({ date, status: sessionSchema.shape.status }).optional(),
  }),
  z.object({ action: z.literal("deleteSession"), value: id }),
  z.object({ action: z.literal("deleteTheme"), value: id }),
]);
