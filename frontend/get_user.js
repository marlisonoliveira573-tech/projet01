const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const user = await prisma.user.findFirst();
  console.log("Email:", user?.email);
  // Default plain password if we update it
  console.log("Password hash (or manual reset):", user?.password);
  
  // Create a default user if none exists
  if (!user) {
      console.log("No user found.");
  }
}
main().finally(() => prisma.$disconnect());
