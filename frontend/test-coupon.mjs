import { PrismaClient } from '@prisma/client';
const p = new PrismaClient();
try {
  const coupons = await p.coupon.findMany();
  console.log('Coupon table OK, rows:', coupons.length);
} catch (e) {
  console.log('ERROR:', e.message);
} finally {
  await p['$disconnect']();
}
