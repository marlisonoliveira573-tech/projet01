"use server";

import { prisma } from "@/lib/prisma";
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

export async function getTenantIdBySlug(slug: string): Promise<string | null> {
  try {
    const tenant = await prisma.tenant.findUnique({ where: { slug } });
    if (!tenant || tenant.status !== 'ACTIVE' || !tenant.customerLinkEnabled) return null;
    return tenant.id;
  } catch (e) {
    return null;
  }
}

// ─────────────────────────────────────────────────────────
// PRODUCTS
// ─────────────────────────────────────────────────────────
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

// ─────────────────────────────────────────────────────────
// ORDERS
// ─────────────────────────────────────────────────────────
export async function getOrders(tenantId: string): Promise<ActionResponse<any>> {
  noStore();
  try {
    const data = await prisma.order.findMany({
      where: { tenantId },
      include: { items: true },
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
    if (!existing) return { success: false, error: "Pedido não encontrado ou acesso negado" };
    const order = await prisma.order.update({
      where: { id },
      data: { status }
    });

    // Gatilho do WhatsApp
    if (existing.tenant.whatsappStatus === 'CONNECTED' && order.phone) {
      try {
        let text = "";
        const name = order.customerName ? order.customerName.split(' ')[0] : 'Cliente';
        
        switch(status) {
          case 'PENDING':
          case 'ACCEPTED':
            text = `Olá ${name}! 👋\n\nRecebemos o seu pedido *#${order.orderNumber}* com sucesso! Estamos confirmando os detalhes e logo iniciaremos o preparo. Agradecemos a preferência! 🍽️`;
            break;
          case 'PREPARING':
            text = `Opa ${name}! Seu pedido *#${order.orderNumber}* já está na nossa cozinha sendo preparado com muito carinho. 👨‍🍳🔥\n\nLogo logo ele estará pronto!`;
            break;
          case 'READY':
          case 'OUT_FOR_DELIVERY':
            if (order.origin === 'DELIVERY_APP' || order.origin === 'DELIVERY_UNIT') {
              text = `Boas notícias, ${name}! 🛵💨\n\nSeu pedido *#${order.orderNumber}* acabou de sair para entrega. Fique de olho, nosso motoboy já está a caminho!`;
            } else {
              text = `Boas notícias, ${name}! 📦✨\n\nSeu pedido *#${order.orderNumber}* já está pronto e embalado aguardando a sua retirada na nossa unidade.`;
            }
            break;
          case 'COMPLETED':
          case 'DELIVERED':
            text = `Pedido *#${order.orderNumber}* finalizado com sucesso! ✅\n\nEsperamos que você goste bastante. Muito obrigado por escolher a gente, e até a próxima! 🥰`;
            break;
          case 'CANCELLED':
            text = `Poxa ${name}, seu pedido *#${order.orderNumber}* precisou ser cancelado. 😔\n\nSe houve algum problema ou se precisar de ajuda, é só responder essa mensagem que nossa equipe te atenderá.`;
            break;
        }
        
        if (text) {
          // Fire and forget fetch to microservice
          fetch('http://localhost:3001/api/send', {
            method: 'POST',
            headers: { 
              'Content-Type': 'application/json',
              'Authorization': 'Bearer gestorjet_secret_key_2026'
            },
            body: JSON.stringify({ tenantId, phone: order.phone, message: text })
          }).catch(e => console.error("WhatsApp Error:", e));
        }
      } catch(e) {
        // Ignora erro do whatsapp para não quebrar o fluxo do pedido
        console.error("Erro interno no gatilho do whatsapp:", e);
      }
    }

    revalidatePath("/");
    return { success: true, data: order };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

// ─────────────────────────────────────────────────────────
// SETTINGS
// ─────────────────────────────────────────────────────────
export async function getSettings(tenantId: string): Promise<ActionResponse<any>> {
  noStore(); // Previne cache agressivo do Next.js App Router
  try {
    let settings = await prisma.settings.findUnique({ where: { tenantId } });
    if (!settings) return { success: true, data: null };
    const neighborhoods = await prisma.neighborhood.findMany({ where: { tenantId } });
    const schedule = await prisma.dailySchedule.findMany({ where: { tenantId } });
    const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { whatsappStatus: true, whatsappNumber: true, whatsappQrCode: true } });
    return { success: true, data: { ...settings, neighborhoods, schedule, whatsapp: tenant } };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

export async function updateSettingsData(tenantId: string, data: any): Promise<ActionResponse<boolean>> {
  try {
    const { neighborhoods, schedule, whatsapp, audioAlerts, id, tenantId: _tId, createdAt, updatedAt, tenant, ...settingsData } = data;
    await prisma.settings.upsert({
      where: { tenantId },
      update: { ...settingsData },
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
    revalidatePath("/");
    return { success: true, data: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}

// ─────────────────────────────────────────────────────────
// USERS / AUTH
// ─────────────────────────────────────────────────────────
export async function verifyLogin(email: string, password: string): Promise<ActionResponse<{ id: string; name: string; role: string; tenantId: string }>> {
  try {
    // Check if it's a tenant login (email = tenant email)
    const tenant = await prisma.tenant.findUnique({ where: { email } });
    if (tenant) {
      if (tenant.status === 'SUSPENDED') return { success: false, error: "Conta suspensa. Entre em contato com o suporte." };
      if (tenant.status === 'INACTIVE') return { success: false, error: "Conta inativa." };
      if (tenant.password !== password) return { success: false, error: "Senha inválida" };
      // Update last login
      await prisma.tenant.update({ where: { id: tenant.id }, data: { lastLoginAt: new Date() } });
      // Get or create manager user for this tenant
      let user = await prisma.user.findFirst({ where: { tenantId: tenant.id, role: 'MANAGER' } });
      if (!user) {
        user = await prisma.user.create({
          data: { email: tenant.email, password: tenant.password, name: tenant.ownerName, role: 'MANAGER', tenantId: tenant.id }
        });
      }
      return { success: true, data: { id: user.id, name: user.name, role: 'MANAGER', tenantId: tenant.id } };
    }

    // Check regular user
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return { success: false, error: "Usuário não encontrado" };
    if (user.password !== password) return { success: false, error: "Senha inválida" };
    return { success: true, data: { id: user.id, name: user.name, role: user.role, tenantId: user.tenantId } };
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
    if (!user) return { success: false, error: "Usuário não encontrado" };
    if (user.password !== currentPassword) return { success: false, error: "A senha atual informada está incorreta" };
    const dataToUpdate: any = { email: newEmail };
    if (newPassword?.trim()) dataToUpdate.password = newPassword;
    await prisma.user.update({ where: { id: user.id }, data: dataToUpdate });
    return { success: true, data: true };
  } catch (e: any) {
    if (e.code === 'P2002') return { success: false, error: "Este e-mail já está sendo utilizado." };
    return { success: false, error: e.message };
  }
}

// ─────────────────────────────────────────────────────────
// SUPER ADMIN
// ─────────────────────────────────────────────────────────
export async function verifySuperAdminLogin(email: string, password: string): Promise<ActionResponse<{ id: string; name: string }>> {
  try {
    const admin = await prisma.superAdmin.findUnique({ where: { email } });
    if (!admin) return { success: false, error: "Credenciais inválidas" };
    if (admin.password !== password) return { success: false, error: "Credenciais inválidas" };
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
    if (e.code === 'P2002') return { success: false, error: 'Este e-mail já está em uso.' };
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
    if (e.code === 'P2002') return { success: false, error: 'Este e-mail já está em uso.' };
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
    if (!cleanSlug) return { success: false, error: 'Link inválido.' };

    const existing = await prisma.tenant.findUnique({ where: { slug: cleanSlug } });
    if (existing && existing.id !== tenantId) {
      return { success: false, error: 'Este link já está em uso por outro restaurante.' };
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
    // Apaga os itens primeiro (Cascade já deve fazer isso se configurado, mas garantimos)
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

// ─── SYSTEM ALERTS & ANALYTICS ──────────────────────────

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
