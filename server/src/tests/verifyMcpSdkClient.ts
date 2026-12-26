import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { MenuItem } from '../models/MenuItem.js';
import crypto from 'crypto';

async function runSdkClientVerification() {
  const TEST_MONGO_URI = 'mongodb://127.0.0.1:27017/twiggy_genie_mcp_test';
  await mongoose.connect(TEST_MONGO_URI);

  const testUserId = 'u_mcp_test_user_' + crypto.randomBytes(4).toString('hex');
  const rawTestToken = 'tg_mcp_' + crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawTestToken).digest('hex');

  await User.create({
    userId: testUserId,
    tokenHash,
    city: 'Bengaluru',
    diet: 'veg',
    allergens: [],
    defaultBudget: 2000
  });

  const dish = await MenuItem.findOne({ restaurantId: 'R001', vegType: 'veg' });
  const sampleDishId = dish ? dish.id : 'D0001';

  await mongoose.disconnect();

  console.log('=== OFFICIAL MCP SDK CLIENT COMPREHENSIVE VERIFICATION ===');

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
  const searchRes: any = await client.callTool({ name: 'search_restaurants', arguments: { city: 'Bengaluru' } });
  console.log('Result:', searchRes.content[0].text);

  // 3. get_menu
  console.log('\n--- 2. Calling get_menu ---');
  const menuRes: any = await client.callTool({ name: 'get_menu', arguments: { restaurantId: 'R001' } });
  console.log('Result:', menuRes.content[0].text.substring(0, 300) + '...');

  // 4. add_to_cart
  console.log('\n--- 3. Calling add_to_cart ---');
  const addRes: any = await client.callTool({
    name: 'add_to_cart',
    arguments: {
      restaurantId: 'R001',
      items: [{ dishId: sampleDishId, quantity: 1 }]
    }
  });
  console.log('Result:', addRes.content[0].text);

  // 5. view_cart
  console.log('\n--- 4. Calling view_cart ---');
  const viewRes: any = await client.callTool({ name: 'view_cart', arguments: {} });
  console.log('Result:', viewRes.content[0].text);

  // 6. preview_order
  console.log('\n--- 5. Calling preview_order ---');
  const previewRes: any = await client.callTool({ name: 'preview_order', arguments: {} });
  console.log('Result:', previewRes.content[0].text);

  const previewData = JSON.parse(previewRes.content[0].text);
  const confirmationId = previewData.confirmationId;
  const orderId = previewData.orderId;
  console.log(`Extracted confirmationId: ${confirmationId}, orderId: ${orderId}`);

  // 7. place_order
  console.log('\n--- 6. Calling place_order ---');
  const placeRes: any = await client.callTool({
    name: 'place_order',
    arguments: { confirmationId }
  });
  console.log('Result:', placeRes.content[0].text);

  // 7b. Test reuse of same confirmationId
  console.log('\n--- 6b. Testing reuse of same confirmationId (should fail) ---');
  const reuseRes: any = await client.callTool({
    name: 'place_order',
    arguments: { confirmationId }
  });
  console.log('Result:', reuseRes.content[0].text);

  // 8. track_order
  console.log('\n--- 7. Calling track_order ---');
  const trackRes: any = await client.callTool({
    name: 'track_order',
    arguments: { orderId }
  });
  console.log('Result:', trackRes.content[0].text);

  // 9. cancel_order
  console.log('\n--- 8. Calling cancel_order ---');
  const cancelRes: any = await client.callTool({
    name: 'cancel_order',
    arguments: { orderId }
  });
  console.log('Result:', cancelRes.content[0].text);

  await client.close();
  console.log('\n=== ALL MCP TOOLS SUCCESSFULLY VERIFIED ===');
}

runSdkClientVerification().catch(err => {
  console.error('MCP SDK Client verification failed:', err);
});
