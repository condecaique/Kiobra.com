import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { publicProcedure, protectedProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import {
  createLead,
  getAllLeads,
  getLeadById,
  createProvider,
  getProviderByUserId,
  getAllProviders,
  createPayment,
  getPaymentById,
  getPendingPayments,
  getPaymentsByProvider,
  approvePayment,
  rejectPayment,
  hasLeadAccess,
  getProviderAccessibleLeads,
  grantLeadAccess,
  getTotalRevenue,
} from "./db";

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  leads: router({
    // Listar todos os leads públicos (sem contato)
    list: publicProcedure.query(async () => {
      const allLeads = await getAllLeads();
      return allLeads.map(lead => ({
        id: lead.id,
        serviceType: lead.serviceType,
        description: lead.description,
        city: lead.city,
        createdAt: lead.createdAt,
      }));
    }),

    // Obter detalhes do lead (com contato se o prestador pagou)
    getById: publicProcedure
      .input(z.object({ leadId: z.number() }))
      .query(async ({ input, ctx }) => {
        const lead = await getLeadById(input.leadId);
        if (!lead) throw new TRPCError({ code: "NOT_FOUND" });

        const response: any = {
          id: lead.id,
          serviceType: lead.serviceType,
          description: lead.description,
          city: lead.city,
          createdAt: lead.createdAt,
          clientName: lead.clientName,
        };

        // Se o usuário é um prestador logado, verificar se tem acesso
        if (ctx.user?.role === "user") {
          const provider = await getProviderByUserId(ctx.user.id);
          if (provider) {
            const hasAccessToLead = await hasLeadAccess(provider.id, input.leadId);
            if (hasAccessToLead) {
              response.clientEmail = lead.clientEmail;
              response.clientPhone = lead.clientPhone;
              response.hasAccess = true;
            } else {
              response.hasAccess = false;
            }
          }
        }

        return response;
      }),

    // Criar novo lead (cliente)
    create: publicProcedure
      .input(z.object({
        clientName: z.string(),
        clientEmail: z.string().email(),
        clientPhone: z.string(),
        serviceType: z.string(),
        description: z.string(),
        city: z.string(),
      }))
      .mutation(async ({ input }) => {
        return await createLead(input);
      }),
  }),

  providers: router({
    // Registrar novo prestador
    register: publicProcedure
      .input(z.object({
        name: z.string(),
        email: z.string().email(),
        phone: z.string(),
        specialty: z.string(),
        city: z.string(),
      }))
      .mutation(async ({ input, ctx }) => {
        if (!ctx.user) throw new TRPCError({ code: "UNAUTHORIZED" });
        const existing = await getProviderByUserId(ctx.user.id);
        if (existing) throw new TRPCError({ code: "BAD_REQUEST", message: "Provider already registered" });
        return await createProvider({
          userId: ctx.user.id,
          ...input,
        });
      }),

    // Obter dados do prestador logado
    me: protectedProcedure.query(async ({ ctx }) => {
      return await getProviderByUserId(ctx.user.id);
    }),
  }),

  payments: router({
    // Criar pagamento pendente
    create: protectedProcedure
      .input(z.object({
        leadId: z.number(),
        pixKey: z.string(),
        pixCode: z.string(),
      }))
      .mutation(async ({ input, ctx }) => {
        const provider = await getProviderByUserId(ctx.user.id);
        if (!provider) throw new TRPCError({ code: "NOT_FOUND", message: "Provider not found" });

        const lead = await getLeadById(input.leadId);
        if (!lead) throw new TRPCError({ code: "NOT_FOUND", message: "Lead not found" });

        // Verificar se já tem acesso
        const hasAccessToLead = await hasLeadAccess(provider.id, input.leadId);
        if (hasAccessToLead) throw new TRPCError({ code: "BAD_REQUEST", message: "Already have access to this lead" });

        return await createPayment({
          providerId: provider.id,
          leadId: input.leadId,
          amount: "20.00",
          pixKey: input.pixKey,
          pixCode: input.pixCode,
          status: "pending",
        });
      }),

    // Listar pagamentos do prestador (comprados + pendentes)
    myPayments: protectedProcedure.query(async ({ ctx }) => {
      const provider = await getProviderByUserId(ctx.user.id);
      if (!provider) throw new TRPCError({ code: "NOT_FOUND" });
      return await getPaymentsByProvider(provider.id);
    }),

    // Listar leads comprados pelo prestador
    myLeads: protectedProcedure.query(async ({ ctx }) => {
      const provider = await getProviderByUserId(ctx.user.id);
      if (!provider) throw new TRPCError({ code: "NOT_FOUND" });
      return await getProviderAccessibleLeads(provider.id);
    }),
  }),

  admin: router({
    // Listar pagamentos pendentes
    pendingPayments: protectedProcedure.query(async ({ ctx }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      return await getPendingPayments();
    }),

    // Aprovar pagamento
    approvePayment: protectedProcedure
      .input(z.object({ paymentId: z.number() }))
      .mutation(async ({ input, ctx }) => {
        if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        const payment = await getPaymentById(input.paymentId);
        if (!payment) throw new TRPCError({ code: "NOT_FOUND" });
        
        await approvePayment(input.paymentId);
        await grantLeadAccess({
          providerId: payment.providerId,
          leadId: payment.leadId,
          paymentId: input.paymentId,
        });
        return { success: true };
      }),

    // Rejeitar pagamento
    rejectPayment: protectedProcedure
      .input(z.object({ paymentId: z.number(), reason: z.string() }))
      .mutation(async ({ input, ctx }) => {
        if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        await rejectPayment(input.paymentId, input.reason);
        return { success: true };
      }),

    // Listar todos os leads
    allLeads: protectedProcedure.query(async ({ ctx }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      return await getAllLeads();
    }),

    // Listar todos os prestadores
    allProviders: protectedProcedure.query(async ({ ctx }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      return await getAllProviders();
    }),

    // Obter receita total
    totalRevenue: protectedProcedure.query(async ({ ctx }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      return await getTotalRevenue();
    }),
  }),
});

export type AppRouter = typeof appRouter;
