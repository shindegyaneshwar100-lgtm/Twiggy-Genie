import { connectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import crypto from 'crypto';
import readline from 'readline';
import mongoose from 'mongoose';

async function recoverAccount() {
  const TARGET_USER_ID = 'u_3df94f5cedf7015b';

  console.log('=== TWIGGY GENIE ACCOUNT RECOVERY UTILITY ===');
  console.log(`Target User ID: ${TARGET_USER_ID}`);

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  const promptConfirmation = (): Promise<string> => {
    return new Promise(resolve => {
      rl.question(`\n⚠️ Are you sure you want to generate a new authentication token for user ${TARGET_USER_ID}? (type 'yes' to confirm): `, answer => {
        resolve(answer.trim());
      });
    });
  };

  try {
    const confirmation = await promptConfirmation();
    rl.close();

    if (confirmation !== 'yes') {
      console.log('Recovery cancelled.');
      return;
    }

    await connectDB();

    // Verify user exists first
    const user = await User.findOne({ userId: TARGET_USER_ID });
    if (!user) {
      console.error('[ERROR] Target user not found in database.');
      return;
    }

    // Generate secure token and SHA-256 hash
    const rawToken = 'tg_' + crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    // Perform atomic update restricted ONLY to tokenHash
    const updateResult = await User.updateOne(
      { userId: TARGET_USER_ID },
      { $set: { tokenHash } },
      { timestamps: false }
    );

    if (updateResult.matchedCount === 0 || updateResult.modifiedCount === 0) {
      console.error('[ERROR] Database update failed or no record was modified.');
      return;
    }

    console.log('\n✅ Account successfully recovered!');
    console.log('--------------------------------------------------');
    console.log('RAW TOKEN (Copy this into browser localStorage twiggy_profile):');
    console.log(rawToken);
    console.log('--------------------------------------------------');
    console.log('⚠️ Keep this token secure. It will not be shown again.');

  } catch (err: any) {
    console.error('Recovery failed with an unexpected error.');
  } finally {
    try {
      rl.close();
    } catch {}
    await mongoose.disconnect().catch(() => {});
  }
}

recoverAccount();
