import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Cart } from '../models/Cart.js';
import { Order } from '../models/Order.js';

async function inspectDatabase() {
  console.log('=== RUNNING READ-ONLY DATABASE RUNTIME INSPECTION ===');
  try {
    const uri = await connectDB();
    console.log('Database URI / Identity:', uri.replace(/\/\/[^:]+:[^@]+@/, '//[REDACTED]@'));

    const users = await User.find({});
    console.log(`Total Users in DB: ${users.length}`);
    for (const u of users) {
      console.log(`- User ID: ${u.userId}, City: ${u.city}, Diet: ${u.diet}, TokenHash: ${u.tokenHash.substring(0, 10)}...`);
    }

    const carts = await Cart.find({});
    console.log(`Total Carts in DB: ${carts.length}`);
    for (const c of carts) {
      console.log(`- Cart UserID: ${c.userId}, RestaurantID: ${c.restaurantId}, Items Count: ${c.items.length}`);
      console.log('  Items:', JSON.stringify(c.items, null, 2));
    }

    const orders = await Order.find({});
    console.log(`Total Orders in DB: ${orders.length}`);

  } catch (err) {
    console.error('Inspection error:', err);
  }
  process.exit(0);
}

inspectDatabase();
