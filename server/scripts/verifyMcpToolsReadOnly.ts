import mongoose from 'mongoose';
import { User } from '../src/models/User.js';
import crypto from 'crypto';
import fetch from 'node-fetch'; // or global fetch in Node 18+

async function runReadOnlyMcpVerification() {
  const TEST_MONGO_URI = 'mongodb://127.0.0.1:27017/twiggy_genie_mcp_test';
  await mongoose.connect(TEST_MONGO_URI);

  // Get test user and generate a fresh test session token
  const testUserId = 'u_mcp_test_user';
  const rawTestToken = 'tg_mcp_' + crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawTestToken).digest('hex');

  await User.findOneAndUpdate(
    { userId: testUserId },
    { tokenHash },
    { new: true }
  );

  await mongoose.disconnect();

  const mcpUrl = 'http://localhost:5000/mcp';
  console.log('=== MCP READ-ONLY TOOLS VERIFICATION ===');

  // Helper for JSON-RPC call over Streamable HTTP transport
  async function callMcpTool(toolName: string, args: any) {
    // Initialize session / transport or send JSON-RPC
    const res = await fetch(mcpUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${rawTestToken}`
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        method: 'tools/call',
        params: {
          name: toolName,
          arguments: args
        },
        id: Date.now()
      })
    });
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      return { rawText: text, status: res.status };
    }
  }

  // 1. search_restaurants
  console.log('\n--- 1. Testing tool: search_restaurants ---');
  const searchResult = await callMcpTool('search_restaurants', { city: 'Bengaluru' });
  console.log('Result:', JSON.stringify(searchResult, null, 2));

  let sampleRestId = 'R001';
  try {
    const content = JSON.parse(searchResult.result.content[0].text);
    if (content.restaurants && content.restaurants.length > 0) {
      sampleRestId = content.restaurants[0].id;
    }
  } catch {}

  // 2. get_menu
  console.log(`\n--- 2. Testing tool: get_menu (restaurantId: ${sampleRestId}) ---`);
  const menuResult = await callMcpTool('get_menu', { restaurantId: sampleRestId });
  console.log('Result:', JSON.stringify(menuResult, null, 2));

  // 3. view_cart
  console.log('\n--- 3. Testing tool: view_cart ---');
  const cartResult = await callMcpTool('view_cart', {});
  console.log('Result:', JSON.stringify(cartResult, null, 2));
}

runReadOnlyMcpVerification().catch(err => {
  console.error('Verification failed:', err);
});
