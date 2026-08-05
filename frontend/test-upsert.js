const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function test() {
  try {
    const role = await prisma.role.create({
      data: {
        tenantId: 'test-tenant',
        name: 'test-role',
        description: 'test-desc',
        suggestedSalary: 1000.50,
        permissions: '["VIEW_ORDERS"]',
      }
    });
    console.log('Success:', role);
  } catch (err) {
    console.error('Error:', err);
  }
}

test();
