import { eq, and, inArray } from "drizzle-orm";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, providers, InsertProvider, leads, InsertLead, payments, InsertPayment, providerLeadAccess, InsertProviderLeadAccess } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// Leads queries
export async function createLead(data: InsertLead) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(leads).values(data);
  return result;
}

export async function getAllLeads() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return await db.select().from(leads).orderBy(leads.createdAt);
}

export async function getLeadById(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.select().from(leads).where(eq(leads.id, id)).limit(1);
  return result[0];
}

// Providers queries
export async function createProvider(data: InsertProvider) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(providers).values(data);
  return result;
}

export async function getProviderByUserId(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.select().from(providers).where(eq(providers.userId, userId)).limit(1);
  return result[0];
}

export async function getAllProviders() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return await db.select().from(providers).orderBy(providers.createdAt);
}

// Payments queries
export async function createPayment(data: InsertPayment) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(payments).values(data);
  return result;
}

export async function getPaymentById(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.select().from(payments).where(eq(payments.id, id)).limit(1);
  return result[0];
}

export async function getPendingPayments() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return await db.select().from(payments).where(eq(payments.status, "pending")).orderBy(payments.createdAt);
}

export async function getPaymentsByProvider(providerId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return await db.select().from(payments).where(eq(payments.providerId, providerId)).orderBy(payments.createdAt);
}

export async function approvePayment(paymentId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(payments).set({
    status: "approved",
    approvedAt: new Date(),
  }).where(eq(payments.id, paymentId));
}

export async function rejectPayment(paymentId: number, reason: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(payments).set({
    status: "rejected",
    rejectedAt: new Date(),
    rejectionReason: reason,
  }).where(eq(payments.id, paymentId));
}

// Provider Lead Access queries
export async function grantLeadAccess(data: InsertProviderLeadAccess) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  return await db.insert(providerLeadAccess).values(data);
}

export async function hasLeadAccess(providerId: number, leadId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.select().from(providerLeadAccess)
    .where(and(eq(providerLeadAccess.providerId, providerId), eq(providerLeadAccess.leadId, leadId)))
    .limit(1);
  return result.length > 0;
}

export async function getProviderAccessibleLeads(providerId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const accessRecords = await db.select({ leadId: providerLeadAccess.leadId })
    .from(providerLeadAccess)
    .where(eq(providerLeadAccess.providerId, providerId));
  
  if (accessRecords.length === 0) return [];
  
  const leadIds = accessRecords.map(r => r.leadId);
  return await db.select().from(leads).where(inArray(leads.id, leadIds));
}

export async function getTotalRevenue() {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.select({
    total: sql`SUM(CAST(amount AS DECIMAL(10,2)))`,
  }).from(payments).where(eq(payments.status, "approved"));
  return result[0]?.total || 0;
}
