const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function sync() {
  const tenants = await prisma.tenant.findMany();
  let totalCustomers = 0;
  
  for (const tenant of tenants) {
    const orders = await prisma.order.findMany({ where: { tenantId: tenant.id } });
    
    await prisma.customer.deleteMany({ where: { tenantId: tenant.id } });
    
    const map = new Map();
    for (const o of orders) {
      const phoneId = o.phone || o.customerName;
      if (!phoneId) continue;
      
      if (!map.has(phoneId)) {
        map.set(phoneId, {
          phone: phoneId,
          name: o.customerName || 'Cliente',
          totalOrders: 0,
          totalSpent: 0,
          addresses: new Set()
        });
      }
      
      const c = map.get(phoneId);
      c.totalOrders += 1;
      c.totalSpent += o.total;
      if (o.address) c.addresses.add(o.address);
      if (o.customerName && c.name === 'Cliente') c.name = o.customerName;
    }
    
    for (const [phone, data] of map.entries()) {
      await prisma.customer.create({
        data: {
          tenantId: tenant.id,
          phone,
          name: data.name,
          totalOrders: data.totalOrders,
          totalSpent: data.totalSpent,
          addresses: JSON.stringify(Array.from(data.addresses))
        }
      });
      totalCustomers++;
    }
  }
  
  console.log(`Synced ${totalCustomers} customers across ${tenants.length} tenants.`);
}

sync()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
