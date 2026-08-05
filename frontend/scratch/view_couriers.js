const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  const couriers = await prisma.courier.findMany();
  console.log("=== COURIERS IN DB ===");
  console.dir(couriers, { depth: null });
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
