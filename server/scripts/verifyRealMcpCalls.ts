import mongoose from 'mongoose';
import { User } from '../src/models/User.js';
import { MenuItem } from '../src/models/MenuItem.js';
import crypto from 'crypto';
import fetch from 'node-fetch';

async function runRealMcpVerification() {
  const TEST_MONGO_URI = 'mongodb://127.0.0.1:27017/twiggy_genie_mcp_test';
  await mongoose.connect(TEST_MONGO_URI);

  const testUserId = 'u_mcp_test_user';
  const rawTestToken = 'tg_mcp_' + crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawTestToken).digest('hex');

  await User.findOneAndUpdate(
    { userId: testUserId },
    { tokenHash },
    { new: true }
  );

  const dish = await MenuItem.findOne({ restaurantId: 'R001', vegType: 'veg' });
  const sampleDishId = dish ? dish.id : 'D0001';

  await mongoose.disconnect();

  const mcpUrl = 'http://localhost:5000/mcp';
  console.log('=== REAL MCP TOOL EXECUTION VERIFICATION ===');

  let sessionId: string | null = null;

  async function callTool(name: string, args: any) {
    const headers: any = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Authorization': `Bearer ${rawTestToken}`
    };
    if (sessionId) {
      headers['mcp-session-id'] = sessionId;
    }

    const res = await fetch(mcpUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        jsonrpc: '2.0',
        method: 'tools/call',
        params: { name, arguments: args },
        id: Date.now()
      })
    });

    const sId = res.headers.get('mcp-session-id');
    if (sId) sessionId = sId;

    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      return { rawText: text, status: res.status };
    }
  }

  // 1. search_restaurants
  console.log('\n--- 1. Executing search_restaurants ---');
  const searchArgs = { city: 'Bengaluru' };
  const searchRes = await callTool('search_restaurants', searchArgs);
  console.log('Input:', JSON.stringify(searchArgs));
  console.log('Output:', JSON.stringify(searchRes, null, 2));

  // 2. get_menu
  console.log('\n--- 2. Executing get_menu ---');
  const menuArgs = { restaurantId: 'R001' };
  const menuRes = await callTool('get_menu', menuArgs);
  console.log('Input:', JSON.stringify(menuArgs));
  console.log('Output:', JSON.stringify(menuRes, null, 2));

  // 3. add_to_cart
  console.log('\n--- 3. Executing add_to_cart ---');
  const addArgs = {
    restaurantId: 'R001',
    items: [{ dishId: sampleDishId, quantity: 1 }]
  };
  const addRes = await callTool('add_to_cart', addArgs);
  console.log('Input:', JSON.stringify(addArgs));
  console.log('Output:', JSON.stringify(addRes, null, 2));

  // 4. view_cart
  console.log('\n--- 4. Executing view_cart ---');
  const viewArgs = {};
  const viewRes = await callTool('view_cart', viewArgs);
  console.log('Input:', JSON.stringify(viewArgs));
  console.log('Output:', JSON.stringify(viewRes, null, 2));

  // 5. preview_order
  console.log('\n--- 5. Executing preview_order ---');
  const previewArgs = {};
  const previewRes = await callTool('preview_order', previewArgs);
  console.log('Input:', JSON.stringify(previewArgs));
  console.log('Output:', JSON.stringify(previewRes, null, 2));
}

runRealMcpVerification().catch(err => {
  console.error('Real MCP verification failed:', err);
});
