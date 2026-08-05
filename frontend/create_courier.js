const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const tenant = await prisma.tenant.findUnique({ where: { slug: 'demo' } });
  if (!tenant) {
    console.log('Tenant not found');
    return;
  }
  
  const courier = await prisma.user.upsert({
    where: { email: 'entregador@gestorjet.com' },
    update: {},
    create: {
      email: 'entregador@gestorjet.com',
      password: 'GestorJet@2025',
      name: 'Entregador Teste',
      role: 'COURIER',
      tenantId: tenant.id
    }
  });
  console.log('Courier created:', courier.email);
}

main().finally(() => {
  prisma.$disconnect();
});
