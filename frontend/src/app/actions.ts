"use server";

import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import os from "os";

export async function getLocalIp() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]!) {
      if (net.family === 'IPv4' && !net.internal) {
        return net.address;
      }
    }
  }
  return 'localhost';
}
import { revalidatePath, unstable_noStore as noStore } from "next/cache";

export type ActionResponse<T = any> = { success: true; data: T } | { success: false; error: string };

export async function getDefaultTenantId(): Promise<string | null> {
  try {
    const tenant = await prisma.tenant.findFirst({ where: { status: 'ACTIVE' }, orderBy: { createdAt: 'asc' } });
    return tenant?.id || null;
  } catch (e) {
    return null;
  }
}

export async function createLead(data: { email: string, name?: string, phone?: string, storeName?: string }): Promise<ActionResponse<any>> {
  try {
    const lead = await prisma.lead.upsert({
      where: { email: data.email },
      update: {
        name: data.name || undefined,
        phone: data.phone || undefined,
        storeName: data.storeName || undefined,
      },
      create: {
        email: data.email,
        name: data.name,
        phone: data.phone,
        storeName: data.storeName
      }
    });
    return { success: true, data: lead };
  } catch (e: any) {
    if (e.code === 'P2002') return { success: false, error: 'E-mail já cadastrado.' };
    return { success: false, error: 'Erro ao cadastrar lead.' };
  }
}

export async function getLeads(): Promise<ActionResponse<any[]>> {
  try {
    noStore();
    const leads = await prisma.lead.findMany({ orderBy: { createdAt: 'desc' } });
    return { success: true, data: leads };
  } catch (e) {
    return { success: false, error: 'Erro ao buscar leads.' };
  }
}

export async function getTenantIdBySlug(slug: string): Promise<string | null> {
  try {
    const tenant = await prisma.tenant.findUnique({ where: { slug } });
    if (!tenant || tenant.status !== 'ACTIVE' || !tenant.customerLinkEnabled) return null;
    return tenant.id;
  } catch (e) {
    return null;
  }
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// CATEGORIES & PRODUCTS
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export async function getCategories(tenantId: string): Promise<ActionResponse<any[]>> {
  try {
    const data = await prisma.category.findMany({ 
      where: { tenantId },
      orderBy: { order: 'asc' },
      include: { products: true }
    });
    return { success: true, data };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function upsertCategory(tenantId: string, data: any): Promise<ActionResponse<any>> {
  try {
    let category;
    if (data.id) {
      const { id, ...rest } = data;
      // We use updateMany to ensure tenant isolation since id is the primary key
      await prisma.category.updateMany({ where: { id, tenantId }, data: rest });
      category = { id, ...rest, tenantId };
    } else {
      category = await prisma.category.create({ data: { ...data, tenantId } });
    }
    revalidatePath("/");
    return { success: true, data: category };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function deleteCategory(tenantId: string, id: string): Promise<ActionResponse<boolean>> {
  try {
    await prisma.category.deleteMany({ where: { id, tenantId } });
    revalidatePath("/");
    return { success: true, data: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function reorderCategories(tenantId: string, orderedIds: string[]): Promise<ActionResponse<boolean>> {
  try {
    // A simple way to bulk update order is to run individual updates in a transaction
    const transactions = orderedIds.map((id, index) => 
      prisma.category.updateMany({
        where: { id, tenantId },
        data: { order: index }
      })
    );
    await prisma.$transaction(transactions);
    revalidatePath("/");
    return { success: true, data: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}
export async function getProducts(tenantId: string): Promise<ActionResponse<any[]>> {
  try {
    const data = await prisma.product.findMany({ where: { tenantId } });
    return { success: true, data };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function upsertProduct(tenantId: string, data: any): Promise<ActionResponse<any>> {
  try {
    let product;
    if (data.id) {
      const { id, ...rest } = data;
      product = await prisma.product.update({ where: { id }, data: { ...rest, tenantId } });
    } else {
      product = await prisma.product.create({ data: { ...data, tenantId } });
    }
    revalidatePath("/");
    return { success: true, data: product };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function deleteProduct(tenantId: string, id: string): Promise<ActionResponse<boolean>> {
  try {
    await prisma.product.deleteMany({ where: { id, tenantId } });
    revalidatePath("/");
    return { success: true, data: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// ORDERS
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export async function getOrders(tenantId: string): Promise<ActionResponse<any>> {
  noStore();
  try {
    const data = await prisma.order.findMany({
      where: { tenantId },
      include: { items: true, courier: true },
      orderBy: { createdAt: 'desc' }
    });
    return { success: true, data };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function createOrder(tenantId: string, data: any): Promise<ActionResponse<any>> {
  try {
    const { items, ...orderData } = data;
    // Get max order number for this tenant
    const maxOrder = await prisma.order.findFirst({
      where: { tenantId },
      orderBy: { orderNumber: 'desc' },
      select: { orderNumber: true }
    });
    const nextOrderNumber = (maxOrder?.orderNumber ?? 4999) + 1;

    const order = await prisma.order.create({
      data: {
        ...orderData,
        orderNumber: nextOrderNumber,
        tenantId,
        items: { create: items }
      },
      include: { items: true }
    });
    
    let mpPixData = null;
    if (orderData.paymentGateway === 'MERCADOPAGO' && orderData.paymentMethod === 'PIX') {
      const settings = await prisma.settings.findUnique({ where: { tenantId } });
      if (settings?.mpAccessToken) {
        const { createPixPayment } = await import('@/lib/mercadopago');
        const pixRes = await createPixPayment(settings.mpAccessToken, {
          transactionAmount: order.total,
          description: `Pedido #${order.orderNumber}`,
          email: 'comprador@gestorjet.com.br',
          externalReference: order.id
        });
        
        if (pixRes.success) {
          await prisma.order.update({
            where: { id: order.id },
            data: {
              mpPaymentId: String(pixRes.id),
              qrCode: pixRes.qrCode,
              qrCodeBase64: pixRes.qrCodeBase64,
              ticketUrl: pixRes.ticketUrl
            }
          });
          mpPixData = pixRes;
          order.qrCodeBase64 = pixRes.qrCodeBase64 || null;
          order.qrCode = pixRes.qrCode || null;
        }
      }
    }

    if (order.status === 'COMPLETED') {
      const { createFinancialMovement } = await import('@/app/financeActions');
      await createFinancialMovement({
        tenantId,
        description: `Pedido #${order.orderNumber} (${order.origin})`,
        type: 'INCOME',
        amount: order.total,
        category: 'Receita de Vendas',
        paymentMethod: order.paymentMethod || 'Dinheiro',
        originId: order.id,
        originType: 'ORDER',
        status: 'PAID'
      });
    }

    if (orderData.phone || orderData.customerName) {
      const phoneId = orderData.phone || orderData.customerName;
      const name = orderData.customerName || 'Cliente';
      const address = orderData.address || '';
      
      const existingCustomer = await prisma.customer.findUnique({
        where: { tenantId_phone: { tenantId, phone: phoneId } }
      });
      
      if (existingCustomer) {
        let addrs: string[] = [];
        try { addrs = JSON.parse(existingCustomer.addresses || "[]"); } catch (e) {}
        if (address && !addrs.includes(address)) {
          addrs.push(address);
        }
        await prisma.customer.update({
          where: { id: existingCustomer.id },
          data: {
            name: name !== 'Cliente' ? name : existingCustomer.name,
            totalOrders: existingCustomer.totalOrders + 1,
            totalSpent: existingCustomer.totalSpent + order.total,
            addresses: JSON.stringify(addrs)
          }
        });
      } else {
        await prisma.customer.create({
          data: {
            tenantId,
            phone: phoneId,
            name,
            totalOrders: 1,
            totalSpent: order.total,
            addresses: address ? JSON.stringify([address]) : "[]"
          }
        });
      }
    }

    revalidatePath("/");
    return { success: true, data: order };
  } catch (e: any) {
    console.error("Erro ao criar pedido:", e);
    return { success: false, error: e.message };
  }
}

export async function updateOrderDetails(tenantId: string, id: string, data: any): Promise<ActionResponse<any>> {
  try {
    const { items, ...orderData } = data;
    
    // Deleta itens antigos
    await prisma.orderItem.deleteMany({
      where: { orderId: id }
    });

    // Atualiza pedido e recria itens
    const order = await prisma.order.update({
      where: { id, tenantId },
      data: {
        ...orderData,
        items: { create: items }
      },
      include: { items: true }
    });
    
    revalidatePath("/");
    return { success: true, data: order };
  } catch (e: any) {
    console.error("Erro ao atualizar pedido:", e);
    return { success: false, error: e.message };
  }
}

export async function updateOrderStatus(tenantId: string, id: string, status: string): Promise<ActionResponse<any>> {
  try {
    // Verify ownership BEFORE updating (fix TOCTOU vulnerability)
    const existing = await prisma.order.findFirst({ where: { id, tenantId }, include: { tenant: true } });
    if (!existing) return { success: false, error: "Pedido nÃ£o encontrado ou acesso negado" };
    const order = await prisma.order.update({
      where: { id },
      data: { status }
    });

    if (status === 'COMPLETED' && existing.status !== 'COMPLETED') {
      const { ensureFinancialMovement } = await import('@/app/financeActions');
      await ensureFinancialMovement(order);
    }

    // Auditoria CRM: Se o pedido foi cancelado e nÃ£o estava cancelado antes, deduzir dos totais do cliente
    if (status === 'CANCELLED' && existing.status !== 'CANCELLED' && existing.phone) {
      const phoneDigits = existing.phone.replace(/\D/g, '');
      const existingCustomer = await prisma.customer.findFirst({
        where: { tenantId, OR: [{ phone: existing.phone }, { phone: phoneDigits }] }
      });
      
      if (existingCustomer) {
        await prisma.customer.update({
          where: { id: existingCustomer.id },
          data: {
            totalOrders: Math.max(0, existingCustomer.totalOrders - 1),
            totalSpent: Math.max(0, existingCustomer.totalSpent - existing.total)
          }
        });
      }
    }

    // Gatilho do WhatsApp
    if (existing.tenant.whatsappStatus === 'CONNECTED' && order.phone) {
      try {
        // Envio via WhatsApp Integration Service (Evolution API)
        const { notificationService } = await import('@/lib/whatsapp');
        notificationService.sendOrderStatusUpdate(
          tenantId,
          order.phone,
          order.customerName || 'Cliente',
          String(order.orderNumber),
          status
        ).catch(e => console.error("WhatsApp Notification Error:", e));
      } catch(e) {
        // Ignora erro do whatsapp para nÃ£o quebrar o fluxo do pedido
        console.error("Erro interno no gatilho do whatsapp:", e);
      }
    }

    revalidatePath("/");
    return { success: true, data: order };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// SETTINGS
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export async function getSettings(tenantId: string): Promise<ActionResponse<any>> {
  noStore(); // Previne cache agressivo do Next.js App Router
  try {
    const settings = await prisma.settings.findUnique({ where: { tenantId } });
    if (!settings) return { success: true, data: null };
    
    let parsedTables = [];
    if (settings.tables) {
      try {
        parsedTables = JSON.parse(settings.tables);
      } catch (e) {
        parsedTables = [];
      }
    }

    const neighborhoods = await prisma.neighborhood.findMany({ where: { tenantId } });
    const schedule = await prisma.dailySchedule.findMany({ where: { tenantId } });
    const distanceRules = await prisma.distanceRule.findMany({ where: { tenantId } });
    const polygonRules = await prisma.polygonRule.findMany({ where: { tenantId } });
    const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { whatsappStatus: true, whatsappNumber: true, whatsappQrCode: true } });
    
    return { success: true, data: { ...settings, tables: parsedTables, neighborhoods, schedule, distanceRules, polygonRules, whatsapp: tenant } };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function updateSettingsData(tenantId: string, data: any): Promise<ActionResponse<boolean>> {
  try {
    const { neighborhoods, schedule, tables, distanceRules, polygonRules } = data;
    
    const tablesString = tables ? JSON.stringify(tables) : "[]";
    
    const settingsData = {
      storeName: data.storeName ?? "",
      storeLogo: data.storeLogo ?? null,
      storeBanner: data.storeBanner ?? null,
      storeAddress: data.storeAddress ?? "",
      storePhone: data.storePhone ?? "",
      pixKey: data.pixKey ?? "",
      bankName: data.bankName ?? "",
      bankAgency: data.bankAgency ?? "",
      bankAccount: data.bankAccount ?? "",
      defaultDeliveryFee: data.defaultDeliveryFee ?? 0,
      autoAcceptOrders: data.autoAcceptOrders ?? false,
      printAutomatically: data.printAutomatically ?? false,
      activePrinter: data.activePrinter ?? "",
      manualOverride: data.manualOverride ?? false,
      manualStatus: data.manualStatus ?? "OPEN",
      tables: tablesString,
      storeLat: data.storeLat ?? null,
      storeLng: data.storeLng ?? null,
      cnpj: data.cnpj ?? null,
      courierNotice: data.courierNotice ?? null,
      printCopies: data.printCopies ?? 1,
      printLogo: data.printLogo ?? false,
      storeCep: data.storeCep ?? null,
      storeNeighborhood: data.storeNeighborhood ?? null,
      storeCityState: data.storeCityState ?? null,
      bannerBgColor: data.bannerBgColor ?? null,
      timezone: data.timezone ?? "America/Manaus",
      minDeliveryTime: data.minDeliveryTime ?? 40,
      maxDeliveryTime: data.maxDeliveryTime ?? 60,
      activeOrderTypeDelivery: data.activeOrderTypeDelivery ?? true,
      activeOrderTypeTakeaway: data.activeOrderTypeTakeaway ?? true,
      activeOrderTypeLocal: data.activeOrderTypeLocal ?? true,
      halfHalfPricing: data.halfHalfPricing ?? "HIGHEST",
      acceptedPaymentCredit: data.acceptedPaymentCredit ?? true,
      acceptedPaymentDebit: data.acceptedPaymentDebit ?? true,
      acceptedPaymentCash: data.acceptedPaymentCash ?? true,
      acceptedPaymentPixMachine: data.acceptedPaymentPixMachine ?? true,
      acceptedPaymentPixOnline: data.acceptedPaymentPixOnline ?? false
    };
    
    await prisma.settings.upsert({
      where: { tenantId },
      update: settingsData,
      create: { ...settingsData, tenantId }
    });
    await prisma.neighborhood.deleteMany({ where: { tenantId } });
    if (neighborhoods?.length > 0) {
      await prisma.neighborhood.createMany({
        data: neighborhoods.map((n: any) => ({ name: n.name, fee: n.fee, tenantId }))
      });
    }
    await prisma.dailySchedule.deleteMany({ where: { tenantId } });
    if (schedule?.length > 0) {
      await prisma.dailySchedule.createMany({
        data: schedule.map((s: any) => ({ ...s, id: undefined, tenantId }))
      });
    }
    await prisma.distanceRule.deleteMany({ where: { tenantId } });
    if (distanceRules?.length > 0) {
      await prisma.distanceRule.createMany({
        data: distanceRules.map((d: any) => ({ maxDistanceKm: d.maxDistanceKm, fee: d.fee, tenantId }))
      });
    }
    await prisma.polygonRule.deleteMany({ where: { tenantId } });
    if (polygonRules?.length > 0) {
      await prisma.polygonRule.createMany({
        data: polygonRules.map((p: any) => ({ name: p.name, type: p.type, fee: p.fee, coordinates: p.coordinates, tenantId }))
      });
    }
    revalidatePath("/");
    return { success: true, data: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// USERS / AUTH
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
import { getUserPermissions, Permission } from "@/lib/rbac";

export async function verifyLogin(email: string, password: string): Promise<ActionResponse<any>> {
  try {
    // Busca TODOS os tenants com esse email
    const tenants = await prisma.tenant.findMany({ where: { email } });
    
    // Busca TODOS os users com esse email
    const users = await prisma.user.findMany({ 
      where: { email },
      include: { tenant: true }
    });

    const validAccounts = [];

    // Processa Tenants
    for (const tenant of tenants) {
      if (tenant.password === password && tenant.status !== 'SUSPENDED' && tenant.status !== 'INACTIVE') {
        let user = await prisma.user.findFirst({ where: { tenantId: tenant.id, role: 'MANAGER' } });
        if (!user) {
          user = await prisma.user.create({
            data: { email: tenant.email, password: tenant.password, name: tenant.ownerName, role: 'MANAGER', tenantId: tenant.id, hasSystemAccess: true }
          });
        }
        const permissions = await getUserPermissions(user.id);
        validAccounts.push({
          id: user.id,
          name: user.name,
          role: 'MANAGER',
          tenantId: tenant.id,
          tenantName: tenant.name,
          permissions
        });
      }
    }

    // Processa Users (Empregados)
    for (const user of users) {
      if (user.password === password) {
        if (user.role === 'SUPER_ADMIN' || user.hasSystemAccess || ['MANAGER', 'WAITER', 'CASHIER', 'KITCHEN'].includes(user.role)) {
          // Evita duplicação se o usuário também é dono
          if (!validAccounts.find(acc => acc.tenantId === user.tenantId && acc.id === user.id)) {
             const permissions = await getUserPermissions(user.id);
             validAccounts.push({
               id: user.id,
               name: user.name,
               role: user.role,
               tenantId: user.tenantId,
               tenantName: user.tenant?.name || 'Sistema',
               permissions
             });
          }
        }
      }
    }

    if (validAccounts.length === 0) {
      return { success: false, error: "Credenciais inválidas ou acesso não permitido." };
    }

    if (validAccounts.length === 1) {
      // Atualiza último login do tenant se for o manager
      const account = validAccounts[0];
      if (account.role === 'MANAGER' || account.role === 'SUPER_ADMIN') {
         await prisma.tenant.updateMany({ where: { id: account.tenantId }, data: { lastLoginAt: new Date() } });
      }
      return { success: true, data: { account } };
    }

    // Se tiver mais de 1, retorna lista para o seletor
    return { success: true, data: { needsSelection: true, accounts: validAccounts } };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function updateUserCredentials(
  tenantId: string,
  currentEmail: string,
  currentPassword: string,
  newEmail: string,
  newPassword?: string
): Promise<ActionResponse<boolean>> {
  try {
    const user = await prisma.user.findFirst({ where: { email: currentEmail, tenantId } });
    if (!user) return { success: false, error: "UsuÃ¡rio nÃ£o encontrado" };
    if (user.password !== currentPassword) return { success: false, error: "A senha atual informada estÃ¡ incorreta" };
    const dataToUpdate: any = { email: newEmail };
    if (newPassword?.trim()) dataToUpdate.password = newPassword;
    await prisma.user.update({ where: { id: user.id }, data: dataToUpdate });
    return { success: true, data: true };
  } catch (e: any) {
    if (e.code === 'P2002') return { success: false, error: "Este e-mail jÃ¡ estÃ¡ sendo utilizado." };
    return { success: false, error: e.message };
  }
}

export async function verifyUserPassword(tenantId: string, email: string, passwordToVerify: string): Promise<ActionResponse<boolean>> {
  try {
    const user = await prisma.user.findFirst({ where: { email, tenantId } });
    if (!user) return { success: false, error: "UsuÃ¡rio nÃ£o encontrado" };
    if (user.password !== passwordToVerify) return { success: false, error: "Senha incorreta" };
    return { success: true, data: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// SUPER ADMIN
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export async function verifySuperAdminLogin(email: string, password: string): Promise<ActionResponse<{ id: string; name: string }>> {
  try {
    const admin = await prisma.superAdmin.findUnique({ where: { email } });
    if (!admin) return { success: false, error: "Credenciais invÃ¡lidas" };
    if (admin.password !== password) return { success: false, error: "Credenciais invÃ¡lidas" };
    return { success: true, data: { id: admin.id, name: admin.name } };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function getTenants(): Promise<ActionResponse<any[]>> {
  noStore();
  try {
    const tenants = await prisma.tenant.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { orders: true, products: true } }
      }
    });
    return { success: true, data: tenants };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function createTenant(data: {
  name: string;
  ownerName: string;
  email: string;
  password: string;
  phone?: string;
}): Promise<ActionResponse<any>> {
  try {
    const tenant = await prisma.tenant.create({ data: { ...data, status: 'ACTIVE' } });
    // Create default settings for the new tenant
    await prisma.settings.create({
      data: {
        tenantId: tenant.id,
        storeName: data.name,
        storeAddress: '',
        storePhone: data.phone || '',
        pixKey: '',
        bankName: '',
        bankAgency: '',
        bankAccount: '',
        defaultDeliveryFee: 0,
      }
    });
    // Create default schedule
    for (let day = 0; day < 7; day++) {
      await prisma.dailySchedule.create({
        data: { tenantId: tenant.id, dayOfWeek: day, isOpen: true, openTime: '08:00', closeTime: '22:00' }
      });
    }
    return { success: true, data: tenant };
  } catch (e: any) {
    if (e.code === 'P2002') return { success: false, error: 'Este e-mail jÃ¡ estÃ¡ em uso.' };
    return { success: false, error: e.message };
  }
}

export async function updateTenant(id: string, data: Partial<{
  name: string; ownerName: string; email: string; password: string; phone: string; status: string; plan: string;
}>): Promise<ActionResponse<any>> {
  try {
    const tenant = await prisma.tenant.update({ where: { id }, data });
    return { success: true, data: tenant };
  } catch (e: any) {
    if (e.code === 'P2002') return { success: false, error: 'Este e-mail jÃ¡ estÃ¡ em uso.' };
    return { success: false, error: e.message };
  }
}

export async function deleteTenant(id: string): Promise<ActionResponse<boolean>> {
  try {
    await prisma.tenant.delete({ where: { id } });
    return { success: true, data: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function getTenantConfig(tenantId: string): Promise<ActionResponse<any>> {
  try {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { slug: true, customerLinkEnabled: true }
    });
    return { success: true, data: tenant };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function updateTenantConfig(tenantId: string, slug: string, customerLinkEnabled: boolean): Promise<ActionResponse<boolean>> {
  try {
    // Basic slug validation
    const cleanSlug = slug.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    if (!cleanSlug) return { success: false, error: 'Link invÃ¡lido.' };

    const existing = await prisma.tenant.findUnique({ where: { slug: cleanSlug } });
    if (existing && existing.id !== tenantId) {
      return { success: false, error: 'Este link jÃ¡ estÃ¡ em uso por outro restaurante.' };
    }

    await prisma.tenant.update({
      where: { id: tenantId },
      data: { slug: cleanSlug, customerLinkEnabled }
    });
    return { success: true, data: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function getPlatformStats(): Promise<ActionResponse<any>> {
  noStore();
  try {
    const [totalTenants, activeTenants, suspendedTenants, inactiveTenants, totalOrders, totalRevenue] = await Promise.all([
      prisma.tenant.count(),
      prisma.tenant.count({ where: { status: 'ACTIVE' } }),
      prisma.tenant.count({ where: { status: 'SUSPENDED' } }),
      prisma.tenant.count({ where: { status: 'INACTIVE' } }),
      prisma.order.count(),
      prisma.order.aggregate({ _sum: { total: true } }),
    ]);
    const recentTenants = await prisma.tenant.findMany({
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: { id: true, name: true, email: true, status: true, createdAt: true, lastLoginAt: true }
    });
    return {
      success: true,
      data: {
        totalTenants, activeTenants, suspendedTenants, inactiveTenants,
        totalOrders,
        totalRevenue: totalRevenue._sum.total ?? 0,
        recentTenants
      }
    };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function deleteAllOrders(tenantId: string): Promise<ActionResponse<boolean>> {
  try {
    // Apaga os itens primeiro (Cascade jÃ¡ deve fazer isso se configurado, mas garantimos)
    await prisma.orderItem.deleteMany({
      where: { order: { tenantId } }
    });
    // Apaga os pedidos
    await prisma.order.deleteMany({
      where: { tenantId }
    });
    return { success: true, data: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

// â”€â”€â”€ SYSTEM ALERTS & ANALYTICS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function getSystemAlerts(): Promise<ActionResponse<any>> {
  noStore();
  try {
    const alerts = await prisma.systemAlert.findMany({
      where: { active: true },
      orderBy: { createdAt: 'desc' }
    });
    return { success: true, data: alerts };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function createSystemAlert(data: { title: string, message: string, type: string, expiresAt?: Date | null }): Promise<ActionResponse<any>> {
  try {
    const alert = await prisma.systemAlert.create({
      data: {
        title: data.title,
        message: data.message,
        type: data.type,
        expiresAt: data.expiresAt || null,
        active: true
      }
    });
    return { success: true, data: alert };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function deleteSystemAlert(id: string): Promise<ActionResponse<boolean>> {
  try {
    await prisma.systemAlert.delete({ where: { id } });
    return { success: true, data: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function updateSystemAlert(id: string, data: { title: string, message: string, type: string }): Promise<ActionResponse<any>> {
  try {
    const alert = await prisma.systemAlert.update({
      where: { id },
      data: {
        title: data.title,
        message: data.message,
        type: data.type
      }
    });
    return { success: true, data: alert };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function getAdvancedAnalytics(): Promise<ActionResponse<any>> {
  noStore();
  try {
    const activeCount = await prisma.tenant.count({ where: { status: 'ACTIVE' } });
    const inactiveCount = await prisma.tenant.count({ where: { status: { in: ['INACTIVE', 'SUSPENDED'] } } });

    const gmvQuery = await prisma.order.aggregate({ _sum: { total: true } });
    const gmv = gmvQuery._sum.total || 0;

    const tenantsWithOrders = await prisma.tenant.findMany({
      select: {
        id: true,
        name: true,
        orders: { select: { total: true } }
      }
    });

    const topStores = tenantsWithOrders
      .map(t => ({
        id: t.id,
        name: t.name,
        gmv: t.orders.reduce((sum, o) => sum + o.total, 0),
        ordersCount: t.orders.length
      }))
      .sort((a, b) => b.gmv - a.gmv)
      .slice(0, 10);

    return {
      success: true,
      data: {
        churn: { active: activeCount, inactive: inactiveCount },
        gmv,
        topStores
      }
    };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// STOCK â€” Itens de Estoque
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export async function getStockItems(tenantId: string): Promise<ActionResponse<any[]>> {
  noStore();
  try {
    const data = await (prisma as any).stockItem.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' },
    });
    return { success: true, data };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function upsertStockItem(tenantId: string, data: any): Promise<ActionResponse<any>> {
  try {
    let item;
    if (data.id) {
      const { id, ...rest } = data;
      item = await (prisma as any).stockItem.update({
        where: { id },
        data: { ...rest, tenantId },
      });
    } else {
      item = await (prisma as any).stockItem.create({
        data: { ...data, tenantId },
      });
    }
    revalidatePath('/');
    return { success: true, data: item };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function deleteStockItem(tenantId: string, id: string): Promise<ActionResponse<boolean>> {
  try {
    await (prisma as any).stockMovement.deleteMany({ where: { stockItemId: id, tenantId } });
    await (prisma as any).stockItem.deleteMany({ where: { id, tenantId } });
    revalidatePath('/');
    return { success: true, data: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// STOCK â€” MovimentaÃ§Ãµes
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export async function getStockMovements(tenantId: string, stockItemId?: string): Promise<ActionResponse<any[]>> {
  noStore();
  try {
    const where: any = { tenantId };
    if (stockItemId) where.stockItemId = stockItemId;
    const data = await (prisma as any).stockMovement.findMany({
      where,
      include: { stockItem: { select: { name: true, unit: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return { success: true, data };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function createStockMovement(tenantId: string, data: {
  stockItemId: string;
  type: 'ENTRADA' | 'SAIDA' | 'AJUSTE';
  qty: number;
  reason?: string;
  createdBy?: string;
}): Promise<ActionResponse<any>> {
  try {
    const item = await (prisma as any).stockItem.findFirst({
      where: { id: data.stockItemId, tenantId },
    });
    if (!item) return { success: false, error: 'Item nÃ£o encontrado' };

    const qtyBefore = item.currentQty;
    let qtyAfter: number;
    if (data.type === 'ENTRADA') {
      qtyAfter = qtyBefore + data.qty;
    } else if (data.type === 'SAIDA') {
      qtyAfter = Math.max(0, qtyBefore - data.qty);
    } else {
      // AJUSTE: qty Ã© o novo saldo absoluto
      qtyAfter = data.qty;
    }

    const [movement] = await (prisma as any).$transaction([
      (prisma as any).stockMovement.create({
        data: {
          tenantId,
          stockItemId: data.stockItemId,
          type: data.type,
          qty: data.qty,
          qtyBefore,
          qtyAfter,
          reason: data.reason || '',
          createdBy: data.createdBy || '',
        },
      }),
      (prisma as any).stockItem.update({
        where: { id: data.stockItemId },
        data: { currentQty: qtyAfter },
      }),
    ]);

    revalidatePath('/');
    return { success: true, data: movement };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

// â”€â”€â”€ COURIER ACTIONS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export async function getCouriers(tenantId: string): Promise<ActionResponse> {
  try {
    const data = await prisma.courier.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { orders: true } } }
    });
    return { success: true, data };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(password).digest('hex');
}

export async function saveCourier(data: { 
  tenantId: string; 
  name: string; 
  phone: string; 
  vehicle: string; 
  licensePlate?: string; 
  photoUrl?: string; 
  id?: string;
  login?: string;
  password?: string;
}): Promise<ActionResponse> {
  try {
    let courier;
    const updateData: any = { 
      name: data.name, 
      phone: data.phone, 
      vehicle: data.vehicle, 
      licensePlate: data.licensePlate, 
      photoUrl: data.photoUrl,
      login: data.login ? data.login.trim() : null
    };

    if (data.password) {
      updateData.password = hashPassword(data.password);
    }

    if (data.id) {
      courier = await prisma.courier.update({
        where: { id: data.id },
        data: updateData
      });
    } else {
      courier = await prisma.courier.create({
        data: { 
          tenantId: data.tenantId, 
          name: data.name, 
          phone: data.phone, 
          vehicle: data.vehicle, 
          licensePlate: data.licensePlate, 
          photoUrl: data.photoUrl,
          login: data.login ? data.login.trim() : null,
          password: data.password ? hashPassword(data.password) : null
        }
      });
    }
    revalidatePath('/');
    return { success: true, data: courier };
  } catch (e: any) {
    // Treat unique constraint failure gracefully
    if (e.code === 'P2002') {
      return { success: false, error: "Este usuÃ¡rio de login jÃ¡ estÃ¡ em uso por outro entregador." };
    }
    return { success: false, error: e.message };
  }
}

export async function loginCourier(login: string, password?: string, slug?: string): Promise<ActionResponse<string>> {
  try {
    console.log(`[loginCourier] Tentativa de login para usuário: "${login}" no restaurante "${slug}"`);
    if (!login || !password || !slug) {
      return { success: false, error: "Usuário, senha e link do restaurante são obrigatórios." };
    }

    const tenant = await prisma.tenant.findUnique({ where: { slug } });
    if (!tenant) return { success: false, error: "Restaurante não encontrado." };

    const hashedPassword = hashPassword(password);
    
    // Buscar entregadores ativos do banco e comparar de forma insensível
    const activeCouriers = await prisma.courier.findMany({
      where: { active: true, tenantId: tenant.id }
    });

    const existingUser = activeCouriers.find(
      c => c.login && c.login.trim().toLowerCase() === login.trim().toLowerCase()
    );

    if (!existingUser) {
      console.warn(`[loginCourier] Nenhum entregador ativo encontrado com o login: "${login}"`);
      return { success: false, error: "Credenciais invÃ¡lidas ou entregador inativo." };
    }

    console.log(`[loginCourier] Entregador encontrado: "${existingUser.name}" (ID: ${existingUser.id})`);

    if (existingUser.password !== hashedPassword) {
      console.warn(`[loginCourier] Senha incorreta para o entregador "${existingUser.name}".`);
      return { success: false, error: "UsuÃ¡rio ou senha invÃ¡lidos." };
    }

    console.log(`[loginCourier] Login bem-sucedido para "${existingUser.name}". Token retornado.`);
    return { success: true, data: existingUser.token };
  } catch (e: any) {
    console.error(`[loginCourier] Erro durante o login:`, e);
    return { success: false, error: e.message };
  }
}

export async function deleteCourier(id: string): Promise<ActionResponse> {
  try {
    await prisma.courier.delete({ where: { id } });
    revalidatePath('/');
    return { success: true, data: null };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function updateCourierStatus(id: string, active: boolean): Promise<ActionResponse> {
  try {
    const courier = await prisma.courier.update({
      where: { id },
      data: { active, status: active ? 'AVAILABLE' : 'OFFLINE' }
    });
    revalidatePath('/');
    return { success: true, data: courier };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function getCourierByToken(token: string): Promise<ActionResponse> {
  try {
    const courier = await prisma.courier.findUnique({ where: { token } });
    if (!courier) return { success: false, error: 'Entregador nÃ£o encontrado' };
    
    // Buscar pedido ativo deste entregador (status diferente de COMPLETED ou CANCELLED)
    const activeOrder = await prisma.order.findFirst({
      where: {
        courierId: courier.id,
        status: {
          notIn: ['COMPLETED', 'CANCELLED']
        }
      },
      include: {
        items: true
      }
    });

    return { 
      success: true, 
      data: {
        ...courier,
        activeOrder: activeOrder ? {
          id: activeOrder.id,
          orderNumber: activeOrder.orderNumber,
          customer: activeOrder.customerName || "Cliente",
          phone: activeOrder.phone || "",
          address: activeOrder.address || "Sem endereÃ§o",
          notes: activeOrder.notes || "",
          total: activeOrder.total,
          status: activeOrder.status
        } : null
      } 
    };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function assignOrderCourier(tenantId: string, orderId: string, courierId: string | null): Promise<ActionResponse<any>> {
  try {
    const existing = await prisma.order.findFirst({ where: { id: orderId, tenantId } });
    if (!existing) return { success: false, error: "Pedido nÃ£o encontrado ou acesso negado" };

    const order = await prisma.order.update({
      where: { id: orderId },
      data: { courierId },
      include: { items: true, courier: true }
    });

    revalidatePath("/");
    return { success: true, data: order };
  } catch (e: any) {
    console.error("Erro ao atribuir entregador:", e);
    return { success: false, error: e.message };
  }
}

export async function refuseOrderCourier(tenantId: string, orderId: string): Promise<ActionResponse<any>> {
  try {
    const existing = await prisma.order.findFirst({ where: { id: orderId, tenantId } });
    if (!existing) return { success: false, error: "Pedido nÃ£o encontrado ou acesso negado" };

    const order = await prisma.order.update({
      where: { id: orderId },
      data: { courierId: null },
      include: { items: true, courier: true }
    });

    revalidatePath("/");
    return { success: true, data: order };
  } catch (e: any) {
    console.error("Erro ao recusar pedido:", e);
    return { success: false, error: e.message };
  }
}

export async function updateCourierDeliveryStatus(courierId: string, status: string): Promise<ActionResponse<any>> {
  try {
    const courier = await prisma.courier.update({
      where: { id: courierId },
      data: { status }
    });
    revalidatePath('/');
    return { success: true, data: courier };
  } catch (e: any) {
    console.error("Erro ao atualizar status do entregador:", e);
    return { success: false, error: e.message };
  }
}
export async function updateCourierLocation(courierId: string, lat: number, lng: number): Promise<ActionResponse<any>> {
  try {
    const current = await prisma.courier.findUnique({ where: { id: courierId }, select: { status: true } });
    
    const updateData: any = { lat, lng, lastUpdate: new Date() };
    if (current && current.status === 'OFFLINE') {
      updateData.status = 'AVAILABLE';
    }

    const courier = await prisma.courier.update({
      where: { id: courierId },
      data: updateData
    });
    return { success: true, data: courier };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function updateCourierPhoto(courierId: string, photoBase64: string): Promise<ActionResponse<any>> {
  try {
    const courier = await prisma.courier.update({
      where: { id: courierId },
      data: { photoUrl: photoBase64 }
    });
    revalidatePath('/');
    return { success: true, data: courier };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

// â”€â”€â”€ COUPONS ACTIONS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export async function getCoupons(tenantId: string): Promise<ActionResponse> {
  try {
    const data = await prisma.coupon.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' }
    });
    return { success: true, data };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function createCoupon(tenantId: string, data: any): Promise<ActionResponse> {
  try {
    const existing = await prisma.coupon.findFirst({
      where: { tenantId, code: data.code.toUpperCase() }
    });
    if (existing) {
      return { success: false, error: "JÃ¡ existe um cupom com este cÃ³digo." };
    }
    const coupon = await prisma.coupon.create({
      data: {
        tenantId,
        code: data.code.toUpperCase(),
        type: data.type,
        discount: data.discount,
        minOrderValue: data.minOrderValue || null,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
        usageLimit: data.usageLimit || null,
        active: data.active !== undefined ? data.active : true
      }
    });
    revalidatePath('/');
    return { success: true, data: coupon };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function toggleCouponActive(tenantId: string, id: string, active: boolean): Promise<ActionResponse> {
  try {
    const coupon = await prisma.coupon.update({
      where: { id, tenantId },
      data: { active }
    });
    revalidatePath('/');
    return { success: true, data: coupon };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function deleteCoupon(tenantId: string, id: string): Promise<ActionResponse> {
  try {
    await prisma.coupon.delete({
      where: { id, tenantId }
    });
    revalidatePath('/');
    return { success: true, data: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function validateCoupon(tenantId: string, code: string, orderSubtotal: number): Promise<ActionResponse> {
  try {
    const coupon = await prisma.coupon.findFirst({
      where: { tenantId, code: code.toUpperCase() }
    });

    if (!coupon) return { success: false, error: "Cupom invÃ¡lido ou inexistente." };
    if (!coupon.active) return { success: false, error: "Este cupom estÃ¡ inativo." };
    
    if (coupon.expiresAt && new Date() > coupon.expiresAt) {
      return { success: false, error: "Este cupom jÃ¡ expirou." };
    }

    if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
      return { success: false, error: "Este cupom atingiu o limite de usos." };
    }

    if (coupon.minOrderValue && orderSubtotal < coupon.minOrderValue) {
      return { success: false, error: `Valor mÃ­nimo do pedido para este cupom Ã© R$ ${coupon.minOrderValue.toFixed(2)}.` };
    }

    // Calcula o valor real de desconto que serÃ¡ aplicado (se porcentagem, Ã© x% do subtotal)
    let discountValue = coupon.discount;
    if (coupon.type === 'PERCENTAGE') {
      discountValue = (orderSubtotal * coupon.discount) / 100;
    }
    
    // O desconto nÃ£o pode ser maior que o subtotal
    if (discountValue > orderSubtotal) {
      discountValue = orderSubtotal;
    }

    return { 
      success: true, 
      data: {
        id: coupon.id,
        code: coupon.code,
        discountValue,
        description: coupon.type === 'PERCENTAGE' ? `${coupon.discount}% off` : `R$ ${coupon.discount.toFixed(2)} off`
      } 
    };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

// â”€â”€â”€ CRM (Customers) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function getCustomerNotes(tenantId: string) {
  try {
    const customers = await prisma.customer.findMany({
      where: { tenantId }
    });
    return { success: true, data: customers };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function saveCustomerNoteById(tenantId: string, customerId: string, notes: string) {
  try {
    const customer = await prisma.customer.update({
      where: {
        id: customerId,
        tenantId
      },
      data: {
        notes
      }
    });
    return { success: true, data: customer };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function saveCustomerNote(tenantId: string, phone: string, name: string, notes: string) {
  try {
    const customer = await prisma.customer.upsert({
      where: {
        tenantId_phone: {
          tenantId,
          phone
        }
      },
      update: {
        name,
        notes
      },
      create: {
        tenantId,
        phone,
        name,
        notes
      }
    });
    return { success: true, data: customer };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function getCustomers(tenantId: string): Promise<ActionResponse<any[]>> {
  try {
    const customers = await prisma.customer.findMany({
      where: { tenantId },
      orderBy: { updatedAt: 'desc' }
    });
    return { success: true, data: customers };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function deleteCustomer(tenantId: string, customerId: string): Promise<ActionResponse<boolean>> {
  try {
    const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) return { success: false, error: "Tenant nÃ£o encontrado" };

    await prisma.customer.delete({
      where: { id: customerId }
    });
    return { success: true, data: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function deleteAllCustomers(tenantId: string): Promise<ActionResponse<boolean>> {
  try {
    const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) return { success: false, error: "Tenant nÃ£o encontrado" };

    await prisma.customer.deleteMany({
      where: { tenantId }
    });
    return { success: true, data: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function syncCustomersFromOrders(tenantId: string): Promise<ActionResponse<number>> {
  try {
    const orders = await prisma.order.findMany({ where: { tenantId } });
    let count = 0;
    
    await prisma.customer.deleteMany({ where: { tenantId } });

    const map = new Map<string, any>();

    for (const o of orders) {
      const phoneId = o.phone || o.customerName;
      if (!phoneId) continue;

      if (!map.has(phoneId)) {
        map.set(phoneId, {
          phone: phoneId,
          name: o.customerName || 'Cliente',
          totalOrders: 0,
          totalSpent: 0,
          addresses: new Set<string>()
        });
      }

      const c = map.get(phoneId);
      c.totalOrders += 1;
      c.totalSpent += o.total;
      if (o.address) c.addresses.add(o.address);
      if (o.customerName && c.name === 'Cliente') c.name = o.customerName;
    }

    for (const [phone, data] of map.entries()) {
      await prisma.customer.create({
        data: {
          tenantId,
          phone,
          name: data.name,
          totalOrders: data.totalOrders,
          totalSpent: data.totalSpent,
          addresses: JSON.stringify(Array.from(data.addresses))
        }
      });
      count++;
    }

    return { success: true, data: count };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}
 

// --- CAMPAIGNS ---


// --- CAMPAIGNS ---

export async function getCampaigns(tenantId: string) {
  try {
    const campaigns = await prisma.campaign.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { recipients: true }
        }
      }
    });
    return { success: true, campaigns };
  } catch (error) {
    console.error("Erro ao buscar campanhas:", error);
    return { success: false, error: "Falha ao buscar campanhas" };
  }
}

export async function getCampaign(id: string, tenantId: string) {
  try {
    const campaign = await prisma.campaign.findFirst({
      where: { id, tenantId },
      include: {
        recipients: true
      }
    });
    if (!campaign) return { success: false, error: "Campanha nÃ£o encontrada" };
    return { success: true, campaign };
  } catch (error) {
    console.error("Erro ao buscar campanha:", error);
    return { success: false, error: "Falha ao buscar campanha" };
  }
}

export async function createCampaign(tenantId: string, data: {
  name: string;
  description?: string;
  messageTemplate: string;
  imageUrl?: string;
  linkUrl?: string;
  intervalSeconds: number;
  scheduledFor?: Date;
  targetFilter: 'ALL' | 'ACTIVE' | 'INACTIVE' | 'MANUAL' | 'EXTERNAL';
  manualPhones?: string[];
  externalRecipients?: { name?: string; phone: string }[];
}) {
  try {
    // 1. Resolve recipients based on filter
    let finalRecipients: any[] = [];
    
    if (data.targetFilter === 'EXTERNAL' && data.externalRecipients) {
      // Find matching customers to get their names if missing
      const phones = data.externalRecipients.map(r => r.phone);
      const existingCustomers = await prisma.customer.findMany({
        where: { tenantId, phone: { in: phones } }
      });
      const customerMap = new Map(existingCustomers.map(c => [c.phone, c]));

      const uniquePhones = new Set();
      for (const rec of data.externalRecipients) {
        if (!uniquePhones.has(rec.phone)) {
          uniquePhones.add(rec.phone);
          const customer = customerMap.get(rec.phone);
          finalRecipients.push({
            phone: rec.phone,
            name: rec.name || (customer ? customer.name : null),
            customerId: customer ? customer.id : null
          });
        }
      }
    } else {
      let targetCustomers: any[] = [];
      if (data.targetFilter === 'ALL') {
        targetCustomers = await prisma.customer.findMany({ where: { tenantId, phone: { not: '' } } });
      } else if (data.targetFilter === 'ACTIVE') {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        targetCustomers = await prisma.customer.findMany({ 
          where: { tenantId, phone: { not: '' }, updatedAt: { gte: thirtyDaysAgo } } 
        });
      } else if (data.targetFilter === 'INACTIVE') {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        targetCustomers = await prisma.customer.findMany({ 
          where: { tenantId, phone: { not: '' }, updatedAt: { lt: thirtyDaysAgo } } 
        });
      } else if (data.targetFilter === 'MANUAL' && data.manualPhones) {
        targetCustomers = await prisma.customer.findMany({
          where: { tenantId, phone: { in: data.manualPhones } }
        });
      }

      // Remove duplicates
      const uniquePhones = new Map();
      targetCustomers.forEach(c => {
        if (c.phone) uniquePhones.set(c.phone, { phone: c.phone, name: c.name, customerId: c.id });
      });
      finalRecipients = Array.from(uniquePhones.values());
    }

    if (finalRecipients.length === 0) {
      return { success: false, error: "Nenhum cliente vÃ¡lido para este envio" };
    }

    const campaign = await prisma.campaign.create({
      data: {
        tenantId,
        name: data.name,
        description: data.description,
        messageTemplate: data.messageTemplate,
        imageUrl: data.imageUrl,
        linkUrl: data.linkUrl,
        intervalSeconds: data.intervalSeconds,
        scheduledFor: data.scheduledFor,
        status: data.scheduledFor ? 'PENDING' : 'RUNNING',
        totalRecipients: finalRecipients.length,
        recipients: {
          create: finalRecipients.map(c => ({
            customerId: c.customerId || null,
            phone: c.phone,
            name: c.name
          }))
        }
      }
    });

    return { success: true, campaign };
  } catch (error) {
    console.error("Erro ao criar campanha:", error);
    return { success: false, error: "Falha ao criar campanha" };
  }
}

export async function updateCampaignStatus(id: string, tenantId: string, status: 'RUNNING' | 'PAUSED' | 'CANCELLED') {
  try {
    const campaign = await prisma.campaign.updateMany({
      where: { id, tenantId },
      data: { status }
    });
    return { success: true };
  } catch (error) {
    console.error("Erro ao atualizar campanha:", error);
    return { success: false, error: "Falha ao atualizar campanha" };
  }
}

export async function getCampaignDetails(id: string, tenantId: string) {
  try {
    const campaign = await prisma.campaign.findFirst({
      where: { id, tenantId },
      include: {
        recipients: {
          orderBy: { phone: 'asc' }
        }
      }
    });
    if (!campaign) return { success: false, error: "Campanha nÃ£o encontrada" };
    return { success: true, campaign };
  } catch (error) {
    console.error("Erro ao buscar detalhes da campanha:", error);
    return { success: false, error: "Falha ao buscar campanha" };
  }
}

export async function deleteCampaign(id: string, tenantId: string) {
  try {
    await prisma.campaign.deleteMany({
      where: { id, tenantId }
    });
    return { success: true };
  } catch (error) {
    console.error("Erro ao excluir campanha:", error);
    return { success: false, error: "Falha ao excluir campanha" };
  }
}

export async function retryCampaignFailures(id: string, tenantId: string) {
  try {
    const campaign = await prisma.campaign.findFirst({ where: { id, tenantId } });
    if (!campaign) return { success: false, error: "Campanha nÃ£o encontrada" };

    // Set failed recipients back to PENDING
    const result = await prisma.campaignRecipient.updateMany({
      where: { campaignId: id, status: 'FAILED' },
      data: { status: 'PENDING', error: null }
    });

    // Update campaign counters and status
    await prisma.campaign.update({
      where: { id },
      data: { 
        failedCount: { decrement: result.count },
        status: 'RUNNING' 
      }
    });

    return { success: true, count: result.count };
  } catch (error) {
    console.error("Erro ao reenviar falhas da campanha:", error);
    return { success: false, error: "Falha ao reenviar mensagens" };
  }
}

// â”€â”€â”€ NEW COURIER DASHBOARD ACTIONS â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function getCourierDashboardStats(courierId: string, tenantId: string, dateStr?: string) {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const weekStart = new Date(today);
    weekStart.setDate(today.getDate() - today.getDay());

    let filterStart = today;
    let filterEnd = new Date(today);
    filterEnd.setHours(23, 59, 59, 999);

    if (dateStr) {
      filterStart = new Date(dateStr + 'T00:00:00');
      filterEnd = new Date(dateStr + 'T23:59:59');
    }

    const [todayCount, weekCount, filteredCount] = await Promise.all([
      prisma.order.count({
        where: { courierId, tenantId, status: 'DELIVERED', createdAt: { gte: today } }
      }),
      prisma.order.count({
        where: { courierId, tenantId, status: 'DELIVERED', createdAt: { gte: weekStart } }
      }),
      prisma.order.count({
        where: { courierId, tenantId, status: 'DELIVERED', createdAt: { gte: filterStart, lte: filterEnd } }
      })
    ]);

    return { success: true, todayCount, weekCount, filteredCount };
  } catch (error) {
    console.error("Erro stats:", error);
    return { success: false, todayCount: 0, weekCount: 0, filteredCount: 0 };
  }
}

export async function getAvailableOrders(tenantId: string, courierId: string) {
  try {
    const orders = await prisma.order.findMany({
      where: {
        tenantId,
        OR: [
          { status: 'READY', courierId: null },
          { status: 'READY', courierId: courierId },
          { status: 'OUT_FOR_DELIVERY', courierId: courierId }
        ]
      },
      include: { items: true },
      orderBy: { createdAt: 'desc' }
    });
    
    return { success: true, data: orders };
  } catch (error) {
    console.error("Erro available orders:", error);
    return { success: false, error: "Falha ao buscar pedidos" };
  }
}

export async function getCourierEarnings(tenantId: string, courierId: string, daysToFetch: number = 30) {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const pastDate = new Date(today);
    pastDate.setDate(today.getDate() - daysToFetch);

    const orders = await prisma.order.findMany({
      where: {
        tenantId,
        courierId,
        status: 'COMPLETED',
        createdAt: { gte: pastDate }
      },
      select: {
        id: true,
        orderNumber: true,
        customerName: true,
        address: true,
        createdAt: true,
        deliveryFee: true
      },
      orderBy: { createdAt: 'desc' }
    });

    let todayBalance = 0;
    const historyMap: Record<string, { date: string, total: number, orderCount: number, orders: any[] }> = {};
    const todayOrders: any[] = [];

    orders.forEach((order: any) => {
      const orderDate = new Date(order.createdAt);
      const isToday = orderDate >= today;
      
      const orderData = {
        id: order.id,
        orderNumber: order.orderNumber,
        customerName: order.customerName,
        neighborhood: order.neighborhood,
        time: orderDate.toISOString(),
        fee: order.deliveryFee || 0
      };

      if (isToday) {
        todayBalance += (order.deliveryFee || 0);
        todayOrders.push(orderData);
      } else {
        const dateKey = orderDate.toISOString().split('T')[0];
        if (!historyMap[dateKey]) {
          historyMap[dateKey] = { date: dateKey, total: 0, orderCount: 0, orders: [] };
        }
        historyMap[dateKey].total += (order.deliveryFee || 0);
        historyMap[dateKey].orderCount += 1;
        historyMap[dateKey].orders.push(orderData);
      }
    });

    const history = Object.values(historyMap).sort((a, b) => b.date.localeCompare(a.date));

    return { success: true, data: { todayBalance, todayOrders, history } };
  } catch (error) {
    console.error("Erro getCourierEarnings:", error);
    return { success: false, error: "Falha ao buscar ganhos" };
  }
}

export async function setCourierActivityStatus(tenantId: string, courierId: string, status: string): Promise<ActionResponse<any>> {
  try {
    const courier = await prisma.courier.updateMany({
      where: { id: courierId, tenantId },
      data: { status }
    });
    return { success: true, data: courier };
  } catch (error) {
    console.error("Erro setCourierActivityStatus:", error);
    return { success: false, error: "Falha ao atualizar status do entregador" };
  }
}
