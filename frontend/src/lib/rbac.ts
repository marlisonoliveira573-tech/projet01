import { prisma } from './prisma';
import { Permission, PERMISSIONS } from './permissions';

export * from './permissions';

export async function hasPermission(userId: string, permission: Permission): Promise<boolean> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { roleRef: true }
    });

    if (!user) return false;

    // Se tiver acesso a tudo por ser super admin (não mapeado) ou dono, pulemos
    if (!user.hasSystemAccess && user.role !== 'SUPER_ADMIN') {
        // Legado compatibility: Se ainda não migrou
        if (user.role === 'SUPER_ADMIN') return true;
        // Para n quebrar, se hasSystemAccess for falso mas role for MANAGER, deixamos passar pra n quebrar as lojas que ja rodam.
        if (user.role === 'MANAGER' || user.role === 'WAITER' || user.role === 'CASHIER' || user.role === 'KITCHEN') {
            // Permitir continuar verificando
        } else {
            return false; // Realmente não tem acesso ao sistema e não tem role legado
        }
    }

    // Role legado mapping
    if (!user.roleRef) {
        if (user.role === 'MANAGER') return true; // Manager legado tem tudo
        
        const legacyPermissions = getLegacyPermissions(user.role);
        return legacyPermissions.includes(permission);
    }

    // Verificamos permissões customizadas do usuário
    if (user.systemPermissions) {
      try {
        const userPerms = JSON.parse(user.systemPermissions);
        if (userPerms.includes(permission)) return true;
      } catch (e) {}
    }

    // Verificamos permissões do cargo
    if (user.roleRef && user.roleRef.permissions) {
      try {
        const rolePerms = JSON.parse(user.roleRef.permissions);
        if (rolePerms.includes(permission)) return true;
      } catch (e) {}
    }

    return false;
  } catch (error) {
    console.error('Error checking permission:', error);
    return false;
  }
}

export async function getUserPermissions(userId: string): Promise<Permission[]> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { roleRef: true }
    });

    if (!user) return [];

    if ((user.role === 'MANAGER' || user.role === 'SUPER_ADMIN') && !user.roleRef) {
       // All permissions
       return Object.keys(PERMISSIONS) as Permission[];
    }
    
    if (!user.roleRef) {
       return getLegacyPermissions(user.role);
    }
    
    const perms = new Set<Permission>();
    
    if (user.roleRef && user.roleRef.permissions) {
      try {
        const rolePerms = JSON.parse(user.roleRef.permissions) as Permission[];
        rolePerms.forEach(p => perms.add(p));
      } catch (e) {}
    }
    
    if (user.systemPermissions) {
      try {
        const userPerms = JSON.parse(user.systemPermissions) as Permission[];
        userPerms.forEach(p => perms.add(p));
      } catch (e) {}
    }
    
    return Array.from(perms);
  } catch (error) {
    return [];
  }
}

function getLegacyPermissions(role: string): Permission[] {
    switch(role) {
        case 'WAITER':
            return ['VIEW_SALON', 'CREATE_SALON_ORDER', 'EDIT_SALON_ORDER', 'VIEW_TABLES', 'OPEN_TABLE', 'CLOSE_TABLE', 'TRANSFER_TABLE', 'VIEW_PRODUCTS'];
        case 'CASHIER':
            return ['VIEW_ORDERS', 'VIEW_SALON', 'FINISH_SALE', 'VIEW_FINANCE', 'OPEN_REGISTER', 'CLOSE_REGISTER'];
        case 'KITCHEN':
            return ['VIEW_ORDERS', 'CHANGE_ORDER_STATUS'];
        default:
            return [];
    }
}
