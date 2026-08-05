const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
prisma.role.findMany().then(res => {
  console.log('Success:', res);
  process.exit(0);
}).catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
