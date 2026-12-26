import mongoose from 'mongoose';
import { User } from '../src/models/User.js';
import crypto from 'crypto';

async function createPersistentMcpUser() {
  const TEST_MONGO_URI = 'mongodb://127.0.0.1:27017/twiggy_genie_mcp_test';
  console.log('=== CREATING PERSISTENT MCP INSPECTOR TEST USER ===');
  console.log(`Target Database: twiggy_genie_mcp_test`);

  await mongoose.connect(TEST_MONGO_URI);

  const userId = 'u_mcp_inspector_persistent';
  const rawToken = 'tg_mcp_' + crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

  // Upsert persistent user record
  await User.findOneAndUpdate(
    { userId },
    {
      userId,
      tokenHash,
      city: 'Bengaluru',
      diet: 'veg',
      allergens: ['peanuts'],
      defaultBudget: 1500
    },
    { upsert: true, new: true }
  );

  console.log('\n==================================================');
  console.log('PERSISTENT MCP INSPECTOR ACCOUNT CREATED');
  console.log('==================================================');
  console.log(`Database Name: twiggy_genie_mcp_test`);
  console.log(`Created userId: ${userId}`);
  console.log('Profile Details: City: Bengaluru | Diet: veg | Allergens: peanuts | Budget: ₹1500');
  console.log('\n--------------------------------------------------');
  console.log('RAW TOKEN (Copy this into MCP Inspector Authorization header):');
  console.log(rawToken);
  console.log('--------------------------------------------------');
  console.log('⚠️ Keep this token secure. It will not be shown again.');
  console.log('==================================================\n');

  await mongoose.disconnect();
}

createPersistentMcpUser().catch(err => {
  console.error('Failed to create persistent MCP user:', err);
  process.exit(1);
});
