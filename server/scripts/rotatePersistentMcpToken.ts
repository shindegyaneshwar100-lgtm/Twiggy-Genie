import mongoose from 'mongoose';
import { User } from '../src/models/User.js';
import crypto from 'crypto';

async function rotateToken() {
  const TEST_MONGO_URI = 'mongodb://127.0.0.1:27017/twiggy_genie_mcp_test';
  const targetUserId = 'u_mcp_inspector_persistent';

  await mongoose.connect(TEST_MONGO_URI);

  const user = await User.findOne({ userId: targetUserId });
  if (!user) {
    console.error(`[ERROR] User ${targetUserId} not found in twiggy_genie_mcp_test.`);
    await mongoose.disconnect();
    process.exit(1);
  }

  const rawToken = 'tg_mcp_' + crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

  const updateResult = await User.updateOne(
    { userId: targetUserId },
    { $set: { tokenHash } },
    { timestamps: false }
  );

  if (updateResult.matchedCount === 0 || updateResult.modifiedCount === 0) {
    console.error('[ERROR] Failed to update tokenHash.');
    await mongoose.disconnect();
    process.exit(1);
  }

  console.log('=== MCP INSPECTOR TOKEN ROTATION SUCCESSFUL ===');
  console.log(`Database: twiggy_genie_mcp_test`);
  console.log(`UserId: ${targetUserId}`);
  console.log('\n--------------------------------------------------');
  console.log('NEW RAW TOKEN (Copy this into MCP Inspector Authorization header):');
  console.log(rawToken);
  console.log('--------------------------------------------------');
  console.log('⚠️ Keep this token secure. It will not be shown again.');

  await mongoose.disconnect();
}

rotateToken().catch(err => {
  console.error('Token rotation failed:', err);
  process.exit(1);
});
