import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const themes = sqliteTable("themes", {
  owner: text().notNull(),
  id: text().notNull(),
  name: text().notNull(),
  audience: text().notNull(),
  program: text().notNull(),
  frequency: integer(),
  source: text().notNull(),
}, (table) => [primaryKey({ columns: [table.owner, table.id] })]);

export const sessions = sqliteTable("sessions", {
  owner: text().notNull(),
  id: text().notNull(),
  themeId: text().notNull(),
  status: text().notNull(),
  date: text().notNull(),
  expected: text().notNull(),
  subject: text().notNull(),
  content: text().notNull(),
  instructor: text().notNull(),
  audience: text().notNull(),
  participants: integer(),
  hours: text().notNull(),
  certificate: text().notNull(),
}, (table) => [
  primaryKey({ columns: [table.owner, table.id] }),
  index("sessions_theme").on(table.owner, table.themeId),
]);
