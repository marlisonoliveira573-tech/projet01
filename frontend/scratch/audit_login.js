const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();
const crypto = require("crypto");

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

async function main() {
  console.log("=== AUDITORIA COMPLETA DE AUTENTICAÇÃO ===\n");

  // 1. Checar o banco de dados
  const couriers = await prisma.courier.findMany();
  console.log("1. ENTREGADORES NO BANCO DE DADOS:");
  couriers.forEach(c => {
    console.log(`  Nome: ${c.name}`);
    console.log(`  Login: "${c.login}"`);
    console.log(`  Senha (hash): ${c.password}`);
    console.log(`  Ativo: ${c.active}`);
    console.log(`  Token: ${c.token}`);
    console.log("");
  });

  // 2. Simular o exato processo de login para várias tentativas
  const attempts = [
    { login: "marlisson", password: "123456" },
    { login: "MARLISSON", password: "123456" },
    { login: "Marlisson", password: "123456" },
  ];

  console.log("2. SIMULAÇÃO DE TENTATIVAS DE LOGIN:");
  for (const attempt of attempts) {
    const hashedInput = hashPassword(attempt.password);
    const match = couriers.find(
      c => c.login && c.login.trim().toLowerCase() === attempt.login.trim().toLowerCase()
    );

    if (!match) {
      console.log(`  Login "${attempt.login}" -> ❌ Usuário NÃO encontrado no banco`);
      continue;
    }

    const passwordMatch = match.password === hashedInput;
    console.log(`  Login "${attempt.login}" / Senha "${attempt.password}":`);
    console.log(`    Hash digitado:  ${hashedInput}`);
    console.log(`    Hash no banco:  ${match.password}`);
    console.log(`    Senha correta?  ${passwordMatch ? "✅ SIM" : "❌ NÃO"}`);
    console.log(`    Ativo?          ${match.active ? "✅ SIM" : "❌ NÃO"}`);
    if (passwordMatch && match.active) {
      console.log(`    RESULTADO: ✅ LOGIN APROVADO - Token: ${match.token}`);
    } else {
      console.log(`    RESULTADO: ❌ LOGIN REJEITADO`);
    }
    console.log("");
  }

  // 3. Qual seria a senha que gera o hash armazenado?
  console.log("3. DIAGNÓSTICO DO HASH ARMAZENADO:");
  const storedHash = couriers[0]?.password;
  if (storedHash) {
    const testPasswords = ["123456", "marlisson", "MARLISSON", "Marlisson", "123456\n", " 123456", "123456 "];
    for (const pwd of testPasswords) {
      const hash = hashPassword(pwd);
      if (hash === storedHash) {
        console.log(`  ✅ Hash coincide com a senha: "${pwd}" (${Buffer.from(pwd).toString('hex')})`);
      }
    }
    
    // O hash 8d969eef é conhecido como SHA256 de "123456"
    console.log(`  Hash SHA-256 de "123456": ${hashPassword("123456")}`);
    console.log(`  Hash no banco:            ${storedHash}`);
    console.log(`  Coincidem? ${hashPassword("123456") === storedHash ? "✅ SIM" : "❌ NÃO"}`);
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
