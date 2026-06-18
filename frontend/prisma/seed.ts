// prisma/seed.ts
// Executar com: npx prisma db seed
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Iniciando seed do banco de dados multi-tenant...');

  // ─── 1. Super Administrador da Plataforma ──────────────
  const superAdmin = await prisma.superAdmin.upsert({
    where: { email: 'superadmin@gestorjet.com' },
    update: {},
    create: {
      email: 'superadmin@gestorjet.com',
      password: 'GestorJet@2025',
      name: 'Super Administrador',
    },
  });
  console.log('✅ SuperAdmin criado:', superAdmin.email);

  // ─── 2. Tenant Padrão (Restaurante RM R) ───────────────
  const tenant = await prisma.tenant.upsert({
    where: { email: 'gerente@gestorjet.com' },
    update: {
      slug: 'demo',
      customerLinkEnabled: true
    },
    create: {
      name: 'Restaurante Exemplo',
      ownerName: 'Administrador',
      email: 'gerente@gestorjet.com',
      password: 'MMar300200@',
      phone: '(92) 99000-0000',
      status: 'ACTIVE',
      plan: 'BASIC',
      slug: 'demo',
      customerLinkEnabled: true
    },
  });
  console.log('✅ Tenant padrão criado:', tenant.name, '| ID:', tenant.id);

  // ─── 3. Usuário Gestor vinculado ao Tenant ─────────────
  const existingUser = await prisma.user.findUnique({ where: { email: 'gerente@gestorjet.com' } });
  if (!existingUser) {
    await prisma.user.create({
      data: {
        email: 'gerente@gestorjet.com',
        password: 'MMar300200@',
        name: 'Administrador',
        role: 'MANAGER',
        tenantId: tenant.id,
      },
    });
    console.log('✅ Usuário gestor criado');
  } else {
    await prisma.user.update({
      where: { email: 'gerente@gestorjet.com' },
      data: { tenantId: tenant.id },
    });
    console.log('✅ Usuário gestor atualizado com tenantId');
  }

  // ─── 4. Configurações padrão do Tenant ─────────────────
  const existingSettings = await prisma.settings.findUnique({ where: { tenantId: tenant.id } });
  if (!existingSettings) {
    await prisma.settings.create({
      data: {
        tenantId: tenant.id,
        storeName: 'RM Restaurante',
        storeAddress: 'Manaus - AM',
        storePhone: '(92) 99000-0000',
        pixKey: '',
        bankName: '',
        bankAgency: '',
        bankAccount: '',
        defaultDeliveryFee: 5.0,
        manualStatus: 'OPEN',
      },
    });

    // Horários padrão (Seg-Dom, 08:00-22:00)
    const days = [0, 1, 2, 3, 4, 5, 6];
    for (const day of days) {
      await prisma.dailySchedule.create({
        data: {
          tenantId: tenant.id,
          dayOfWeek: day,
          isOpen: true,
          openTime: '08:00',
          closeTime: '22:00',
        },
      });
    }
    console.log('✅ Configurações padrão criadas');
  }

  console.log('');
  console.log('🎉 Seed concluído com sucesso!');
  console.log('');
  console.log('═══════════════════════════════════════════════');
  console.log('  CREDENCIAIS DE ACESSO');
  console.log('═══════════════════════════════════════════════');
  console.log('');
  console.log('  🔴 SUPER ADMINISTRADOR (Dono da Plataforma)');
  console.log('     URL:   /superadmin');
  console.log('     Email: superadmin@gestorjet.com');
  console.log('     Senha: GestorJet@2025');
  console.log('');
  console.log('  🟢 GESTOR DO RESTAURANTE (RM Restaurante)');
  console.log('     URL:   / (triple-click no logo)');
  console.log('     Email: gerente@gestorjet.com');
  console.log('     Senha: MMar300200@');
  console.log('');
  console.log('═══════════════════════════════════════════════');
}

main()
  .catch((e) => {
    console.error('❌ Erro no seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
