const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();
const crypto = require("crypto");

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

async function main() {
  const updated = await prisma.courier.updateMany({
    where: { name: 'Marlisson' },
    data: {
      login: 'marlisson',
      password: hashPassword('123456')
    }
  });
  console.log("Updated Marlisson couriers:", updated);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
