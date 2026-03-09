import { 
  int, 
  mysqlEnum, 
  mysqlTable, 
  text, 
  timestamp, 
  varchar,
  decimal,
  boolean
} from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Prestadores de serviço (profissionais que compram leads)
 */
export const providers = mysqlTable("providers", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  name: varchar("name", { length: 255 }).notNull(),
  email: varchar("email", { length: 320 }).notNull(),
  phone: varchar("phone", { length: 20 }).notNull(),
  specialty: varchar("specialty", { length: 255 }).notNull(), // ex: "Pedreiro", "Eletricista"
  city: varchar("city", { length: 255 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Provider = typeof providers.$inferSelect;
export type InsertProvider = typeof providers.$inferInsert;

/**
 * Leads (serviços solicitados por clientes)
 */
export const leads = mysqlTable("leads", {
  id: int("id").autoincrement().primaryKey(),
  clientName: varchar("clientName", { length: 255 }).notNull(),
  clientEmail: varchar("clientEmail", { length: 320 }).notNull(),
  clientPhone: varchar("clientPhone", { length: 20 }).notNull(),
  serviceType: varchar("serviceType", { length: 255 }).notNull(), // ex: "Pedreiro", "Eletricista"
  description: text("description").notNull(),
  city: varchar("city", { length: 255 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Lead = typeof leads.$inferSelect;
export type InsertLead = typeof leads.$inferInsert;

/**
 * Pagamentos de leads (relação entre prestador e lead)
 * Um pagamento = um prestador comprou acesso a um lead específico
 */
export const payments = mysqlTable("payments", {
  id: int("id").autoincrement().primaryKey(),
  providerId: int("providerId").notNull(),
  leadId: int("leadId").notNull(),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(), // R$ 20.00
  status: mysqlEnum("status", ["pending", "approved", "rejected"]).default("pending").notNull(),
  pixKey: varchar("pixKey", { length: 320 }).notNull(), // jcoffices1@gmail.com
  pixCode: text("pixCode"), // Código PIX para QR Code
  approvedAt: timestamp("approvedAt"),
  rejectedAt: timestamp("rejectedAt"),
  rejectionReason: text("rejectionReason"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Payment = typeof payments.$inferSelect;
export type InsertPayment = typeof payments.$inferInsert;

/**
 * Acesso confirmado: prestador tem acesso ao contato deste lead
 * Criado quando um pagamento é aprovado
 */
export const providerLeadAccess = mysqlTable("providerLeadAccess", {
  id: int("id").autoincrement().primaryKey(),
  providerId: int("providerId").notNull(),
  leadId: int("leadId").notNull(),
  paymentId: int("paymentId").notNull(),
  accessGrantedAt: timestamp("accessGrantedAt").defaultNow().notNull(),
});

export type ProviderLeadAccess = typeof providerLeadAccess.$inferSelect;
export type InsertProviderLeadAccess = typeof providerLeadAccess.$inferInsert;
