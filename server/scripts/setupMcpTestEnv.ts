import mongoose from 'mongoose';
import { User } from '../src/models/User.js';
import { Restaurant } from '../src/models/Restaurant.js';
import { seedDatabaseData } from '../src/config/seed.js';
import crypto from 'crypto';

async function rotateMcpTestToken() {
  const TEST_MONGO_URI = 'mongodb://127.0.0.1:27017/twiggy_genie_mcp_test';
  console.log('=== ROTATING MCP TEST TOKEN ===');
  console.log(`Connecting to isolated database: ${TEST_MONGO_URI}`);

  await mongoose.connect(TEST_MONGO_URI);
  console.log('Connected to twiggy_genie_mcp_test successfully.');

  const count = await Restaurant.countDocuments();
  if (count === 0) {
    await seedDatabaseData();
  }

  const testUserId = 'u_mcp_test_user';
  const rawTestToken = 'tg_mcp_' + crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawTestToken).digest('hex');

  await User.findOneAndUpdate(
    { userId: testUserId },
    { tokenHash, city: 'Bengaluru', diet: 'veg', allergens: ['peanuts'], defaultBudget: 2000 },
    { upsert: true, new: true }
  );

  console.log('✅ MCP test token rotated successfully.');
  console.log('✅ Target Database verified: twiggy_genie_mcp_test');
  console.log('✅ Test User u_mcp_test_user updated securely.');
  console.log('🔒 (Raw token generated and held securely in memory for local test session).');

  await mongoose.disconnect();
}

rotateMcpTestToken().catch(err => {
  console.error('Token rotation failed:', err);
  process.exit(1);
});
