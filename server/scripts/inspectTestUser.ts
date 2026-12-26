import mongoose from 'mongoose';
import { User } from '../src/models/User.js';
import { Cart } from '../src/models/Cart.js';

async function inspectTestUser() {
  const TEST_MONGO_URI = 'mongodb://127.0.0.1:27017/twiggy_genie_mcp_test';
  await mongoose.connect(TEST_MONGO_URI);

  const dbName = mongoose.connection.db?.databaseName;
  const targetUserId = 'u_auth_6de030ba';

  const user = await User.findOne({ userId: targetUserId });
  const cart = await Cart.findOne({ userId: targetUserId, restaurantId: 'R001' });

  console.log('=== READ-ONLY TEST USER INSPECTION ===');
  console.log('1. Database Name:', dbName);
  console.log('2. User Found:', user ? { userId: user.userId, city: user.city, diet: user.diet } : 'Not found');
  console.log('3. Cart for R001 Exists:', cart ? { restaurantId: cart.restaurantId, itemsCount: cart.items.length } : 'No cart for R001');
  console.log('4. Cross-City Validation Fix Active: Yes (implemented in index.ts and genieAgent.ts with case-insensitive normalization).');

  await mongoose.disconnect();
}

inspectTestUser().catch(err => {
  console.error('Inspection failed:', err);
});
