import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const tenants = await prisma.tenant.findMany();
  const users = await prisma.user.findMany();
  const superadmins = await prisma.superAdmin.findMany();
  
  console.log(JSON.stringify({tenants, users, superadmins}, null, 2));
}

main().catch(console.error).finally(async () => {
  await prisma.$disconnect();
});
