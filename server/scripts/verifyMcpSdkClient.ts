import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import mongoose from 'mongoose';
import { User } from '../src/models/User.js';
import { MenuItem } from '../src/models/MenuItem.js';
import crypto from 'crypto';

async function runSdkClientVerification() {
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

  console.log('=== OFFICIAL MCP SDK CLIENT VERIFICATION ===');

  const transport = new StreamableHTTPClientTransport(
    new URL('http://localhost:5000/mcp'),
    {
      requestInit: {
        headers: {
          'Authorization': `Bearer ${rawTestToken}`
        }
      }
    }
  );

  const client = new Client({ name: 'twiggy-test-client', version: '1.0.0' });
  await client.connect(transport);

  // 1. List tools
  const toolsList = await client.listTools();
  console.log('Discovered Tools:', toolsList.tools.map(t => t.name));

  // 2. search_restaurants
  console.log('\n--- 1. Calling search_restaurants ---');
  const searchRes = await client.callTool({ name: 'search_restaurants', arguments: { city: 'Bengaluru' } });
  console.log('Result:', JSON.stringify(searchRes, null, 2));

  // 3. get_menu
  console.log('\n--- 2. Calling get_menu ---');
  const menuRes = await client.callTool({ name: 'get_menu', arguments: { restaurantId: 'R001' } });
  console.log('Result:', JSON.stringify(menuRes, null, 2));

  // 4. add_to_cart
  console.log('\n--- 3. Calling add_to_cart ---');
  const addRes = await client.callTool({
    name: 'add_to_cart',
    arguments: {
      restaurantId: 'R001',
      items: [{ dishId: sampleDishId, quantity: 1 }]
    }
  });
  console.log('Result:', JSON.stringify(addRes, null, 2));

  // 5. view_cart
  console.log('\n--- 4. Calling view_cart ---');
  const viewRes = await client.callTool({ name: 'view_cart', arguments: {} });
  console.log('Result:', JSON.stringify(viewRes, null, 2));

  // 6. preview_order
  console.log('\n--- 5. Calling preview_order ---');
  const previewRes: any = await client.callTool({ name: 'preview_order', arguments: {} });
  console.log('Result:', JSON.stringify(previewRes, null, 2));

  // Extract confirmationId and orderId from preview result text content
  const previewData = JSON.parse(previewRes.content[0].text);
  const confirmationId = previewData.confirmationId;
  const orderId = previewData.orderId;
  console.log(`Extracted confirmationId: ${confirmationId}, orderId: ${orderId}`);

  // 7. place_order
  console.log('\n--- 6. Calling place_order ---');
  const placeRes = await client.callTool({
    name: 'place_order',
    arguments: { confirmationId }
  });
  console.log('Result:', JSON.stringify(placeRes, null, 2));

  // 7b. Test reuse of same confirmationId
  console.log('\n--- 6b. Testing reuse of same confirmationId (should fail) ---');
  const reuseRes = await client.callTool({
    name: 'place_order',
    arguments: { confirmationId }
  });
  console.log('Result:', JSON.stringify(reuseRes, null, 2));

  // 8. track_order
  console.log('\n--- 7. Calling track_order ---');
  const trackRes = await client.callTool({
    name: 'track_order',
    arguments: { orderId }
  });
  console.log('Result:', JSON.stringify(trackRes, null, 2));

  // 9. cancel_order
  console.log('\n--- 8. Calling cancel_order ---');
  const cancelRes = await client.callTool({
    name: 'cancel_order',
    arguments: { orderId }
  });
  console.log('Result:', JSON.stringify(cancelRes, null, 2));

  await client.close();
}

runSdkClientVerification().catch(err => {
  console.error('MCP SDK Client verification failed:', err);
});
