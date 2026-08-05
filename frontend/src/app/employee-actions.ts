"use server";
// Cache invalidation for Prisma Client update 1

import { prisma } from "@/lib/prisma";
import { hasPermission, PERMISSIONS, Permission } from "@/lib/rbac";
import { ActionResponse } from "./actions";

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// ROLES (CARGOS)
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
export async function getRoles(tenantId: string, actorId: string): Promise<ActionResponse<any[]>> {
  if (!(await hasPermission(actorId, 'VIEW_EMPLOYEES' as any)) && !(await hasPermission(actorId, 'MANAGE_ROLES' as any))) return { success: false, error: 'Acesso negado.' };
  try {
    const roles = await prisma.role.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' }
    });
    return { success: true, data: roles };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function upsertRole(tenantId: string, actorId: string, id: string | null, data: { name: string, description?: string, color?: string, suggestedSalary?: number, permissions: string[] }): Promise<ActionResponse<any>> {
  if (!(await hasPermission(actorId, 'MANAGE_ROLES' as any))) return { success: false, error: 'Acesso negado: VocÃª nÃ£o tem permissÃ£o para gerenciar cargos.' };
  try {
    const permissionsStr = JSON.stringify(data.permissions);
    let role;
    if (id) {
      role = await prisma.role.update({
        where: { id, tenantId },
        data: {
          name: data.name,
          description: data.description,
          color: data.color,
          suggestedSalary: data.suggestedSalary,
          permissions: permissionsStr,
        }
      });
    } else {
      role = await prisma.role.create({
        data: {
          tenantId,
          name: data.name,
          description: data.description,
          color: data.color,
          suggestedSalary: data.suggestedSalary,
          permissions: permissionsStr,
        }
      });
    }
    return { success: true, data: role };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function deleteRole(id: string, tenantId: string, actorId: string): Promise<ActionResponse<boolean>> {
  if (!(await hasPermission(actorId, 'MANAGE_ROLES' as any))) return { success: false, error: 'Acesso negado.' };
  try {
    await prisma.role.delete({
      where: { id, tenantId }
    });
    return { success: true, data: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// EMPLOYEES (COLABORADORES)
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function getEmployees(tenantId: string, actorId: string): Promise<ActionResponse<any[]>> {
  if (!(await hasPermission(actorId, 'VIEW_EMPLOYEES' as any))) return { success: false, error: 'Acesso negado.' };
  try {
    const employees = await prisma.user.findMany({
      where: { tenantId },
      include: { roleRef: true },
      orderBy: { name: 'asc' }
    });
    return { success: true, data: employees };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function upsertEmployee(tenantId: string, actorId: string, id: string | null, data: any): Promise<ActionResponse<any>> {
  if (id) {
    if (!(await hasPermission(actorId, 'EDIT_EMPLOYEE' as any))) return { success: false, error: 'Acesso negado: VocÃª nÃ£o tem permissÃ£o para editar colaboradores.' };
  } else {
    if (!(await hasPermission(actorId, 'CREATE_EMPLOYEE' as any))) return { success: false, error: 'Acesso negado: VocÃª nÃ£o tem permissÃ£o para cadastrar colaboradores.' };
  }
  try {
    const permissionsStr = data.systemPermissions ? JSON.stringify(data.systemPermissions) : null;
    
    // Preparar payload base
    const baseData = {
      name: data.name,
      cpf: data.cpf,
      rg: data.rg,
      birthDate: data.birthDate ? new Date(data.birthDate) : null,
      phone: data.phone,
      email: data.email, // email pessoal ou de acesso
      
      zipCode: data.zipCode,
      address: data.address,
      number: data.number,
      neighborhood: data.neighborhood,
      city: data.city,
      state: data.state,
      
      roleId: data.roleId || null,
      role: data.roleId ? 'EMPLOYEE' : (data.role || 'WAITER'), // Fallback legado se nao usar roleId
      admissionDate: data.admissionDate ? new Date(data.admissionDate) : null,
      salary: data.salary ? parseFloat(data.salary) : null,
      contractType: data.contractType,
      employeeStatus: data.employeeStatus || 'ACTIVE',
      
      bank: data.bank,
      agency: data.agency,
      account: data.account,
      pixType: data.pixType,
      pixKey: data.pixKey,
      
      hasSystemAccess: data.hasSystemAccess || false,
      systemPermissions: permissionsStr,
    };

    if (data.password) {
      (baseData as any).password = data.password;
    }

    let user;
    if (id) {
      user = await prisma.user.update({
        where: { id, tenantId },
        data: baseData
      });
      await createEmployeeLog(tenantId, user.id, "UPDATED", "Cadastro atualizado via painel.");
    } else {
      user = await prisma.user.create({
        data: {
          ...baseData,
          tenantId,
          password: data.password || 'Mudar123', // required fallback
        }
      });
      await createEmployeeLog(tenantId, user.id, "CREATED", "Colaborador cadastrado no sistema.");
    }
    
    return { success: true, data: user };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function deleteEmployee(id: string, tenantId: string, actorId: string): Promise<ActionResponse<boolean>> {
  if (!(await hasPermission(actorId, 'DELETE_EMPLOYEE' as any))) return { success: false, error: 'Acesso negado.' };
  try {
    await prisma.user.delete({
      where: { id, tenantId }
    });
    return { success: true, data: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// PAYMENTS (PAGAMENTOS E ADIANTAMENTOS)
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function getEmployeePayments(tenantId: string, actorId: string): Promise<ActionResponse<any[]>> {
  if (!(await hasPermission(actorId, 'VIEW_PAYMENTS' as any))) return { success: false, error: 'Acesso negado.' };
  try {
    const payments = await prisma.employeePayment.findMany({
      where: { tenantId },
      include: { user: { select: { name: true, roleRef: true } } },
      orderBy: { date: 'desc' }
    });
    return { success: true, data: payments };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function upsertEmployeePayment(tenantId: string, actorId: string, id: string | null, data: any): Promise<ActionResponse<any>> {
  if (!(await hasPermission(actorId, 'VIEW_PAYMENTS' as any))) return { success: false, error: 'Acesso negado.' };
  try {
    let payment;
    if (id) {
      payment = await prisma.employeePayment.update({
        where: { id, tenantId },
        data: {
          type: data.type,
          amount: parseFloat(data.amount),
          date: new Date(data.date),
          notes: data.notes,
          status: data.status,
        }
      });
    } else {
      payment = await prisma.employeePayment.create({
        data: {
          tenantId,
          userId: data.userId,
          type: data.type,
          amount: parseFloat(data.amount),
          date: new Date(data.date),
          notes: data.notes,
          status: data.status || 'PAID',
          createdBy: data.createdBy // Nome de quem aprovou
        }
      });
    }
    return { success: true, data: payment };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function deleteEmployeePayment(id: string, tenantId: string, actorId: string): Promise<ActionResponse<boolean>> {
  if (!(await hasPermission(actorId, 'VIEW_PAYMENTS' as any))) return { success: false, error: 'Acesso negado.' };
  try {
    await prisma.employeePayment.delete({
      where: { id, tenantId }
    });
    return { success: true, data: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// HISTORY (HISTÃ“RICO / AUDITORIA)
// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export async function getEmployeeLogs(tenantId: string, actorId: string): Promise<ActionResponse<any[]>> {
  if (!(await hasPermission(actorId, 'VIEW_EMPLOYEES' as any))) return { success: false, error: 'Acesso negado.' };
  try {
    const logs = await prisma.employeeLog.findMany({
      where: { tenantId },
      include: { user: { select: { name: true, email: true, role: true } } },
      orderBy: { createdAt: 'desc' }
    });
    return { success: true, data: logs };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

async function createEmployeeLog(tenantId: string, userId: string, action: string, description: string) {
  try {
    await prisma.employeeLog.create({
      data: {
        tenantId,
        userId,
        action,
        description
      }
    });
  } catch (e) {
    console.error("Failed to create log", e);
  }
}
