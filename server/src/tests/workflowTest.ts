import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Restaurant } from '../models/Restaurant.js';
import { MenuItem } from '../models/MenuItem.js';
import { Cart } from '../models/Cart.js';
import { Order } from '../models/Order.js';
import { genieAgent } from '../agent/genieAgent.js';
import crypto from 'crypto';

async function runCompleteMcpWorkflowTests() {
  console.log('=== RUNNING COMPREHENSIVE MCP TOOL & WORKFLOW INTEGRATION TESTS ===');

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string) {
    if (condition) {
      console.log(`[PASS] ${testName}`);
      passed++;
    } else {
      console.error(`[FAIL] ${testName}`);
      failed++;
    }
  }

  try {
    await connectDB();

    const userId = 'u_workflow_test_' + crypto.randomBytes(4).toString('hex');
    const tokenHash = crypto.createHash('sha256').update('test_token_' + userId).digest('hex');
    await User.create({
      userId,
      tokenHash,
      city: 'Bengaluru',
      diet: 'veg',
      allergens: [],
      defaultBudget: 3000
    });

    // 1. Test search_restaurants
    const searchRes = await genieAgent.executeTool(userId, 'search_restaurants', { city: 'Bengaluru', cuisine: 'South Indian' });
    assert(searchRes.count > 0 && searchRes.restaurants.length > 0, 'Tool search_restaurants returned restaurants');

    // 2. Test get_menu
    const menuRes = await genieAgent.executeTool(userId, 'get_menu', { restaurantId: 'R001' });
    assert(menuRes.restaurantId === 'R001' && menuRes.menu.length > 0, 'Tool get_menu returned evaluated menu');

    // 3. Test add_to_cart
    const vegDish = menuRes.menu.find((m: any) => m.vegType === 'veg' && m.isSafeForUser);
    assert(vegDish !== undefined, 'Found safe veg dish');
    const addRes = await genieAgent.executeTool(userId, 'add_to_cart', {
      restaurantId: 'R001',
      items: [{ dishId: vegDish.id, quantity: 2 }]
    });
    assert(addRes.success === true && addRes.cart.items.length === 1, 'Tool add_to_cart added item successfully');

    // 4. Test view_cart
    const viewRes = await genieAgent.executeTool(userId, 'view_cart', {});
    assert(viewRes.cart.items.length === 1 && viewRes.totalAmount > 0, 'Tool view_cart returned correct cart state');

    // 5. Test preview_order
    const previewRes = await genieAgent.executeTool(userId, 'preview_order', {});
    assert(previewRes.orderId && previewRes.confirmationId && previewRes.estimatedDeliveryMinutes > 0, 'Tool preview_order generated order and confirmation ID');
    const confirmationId = previewRes.confirmationId;
    const orderId = previewRes.orderId;

    // 6. Test place_order
    const placeRes = await genieAgent.executeTool(userId, 'place_order', { confirmationId });
    assert(placeRes.success === true && placeRes.status === 'ACCEPTED', 'Tool place_order successfully placed and confirmed order');

    // 6b. Test reuse of same confirmationId (should fail)
    const reuseRes = await genieAgent.executeTool(userId, 'place_order', { confirmationId });
    assert(reuseRes.error !== undefined, 'Reused confirmation ID correctly rejected');

    // 7. Test track_order
    const trackRes = await genieAgent.executeTool(userId, 'track_order', { orderId });
    assert(trackRes.orderId === orderId && trackRes.status === 'ACCEPTED', 'Tool track_order returned correct status');

    // 8. Test cancel_order
    const cancelRes = await genieAgent.executeTool(userId, 'cancel_order', { orderId });
    assert(cancelRes.success === true, 'Tool cancel_order successfully cancelled order');

    // 9. Test Allergen / Diet Revalidation Block on Profile Update
    // Add item again, then update profile to restrict it
    await genieAgent.executeTool(userId, 'add_to_cart', {
      restaurantId: 'R001',
      items: [{ dishId: vegDish.id, quantity: 1 }]
    });
    // Update user profile to add allergen matching dish
    const targetAllergen = vegDish.allergens.length > 0 ? vegDish.allergens[0] : 'dairy';
    await User.updateOne({ userId }, { $set: { allergens: [targetAllergen] } });
    // Also ensure dish explicitly has this allergen in DB so revalidation catches it
    await MenuItem.updateOne({ id: vegDish.id }, { $set: { allergens: [targetAllergen] } });

    const previewUnsafe = await genieAgent.executeTool(userId, 'preview_order', {});
    assert(previewUnsafe.error !== undefined, 'Preview order blocked when profile update makes cart item unsafe');

    // 10. Test Explicit City Override Guard & Unsupported City (Indore)
    const userId1 = 'u_city_test_1_' + crypto.randomBytes(4).toString('hex');
    await User.create({ userId: userId1, tokenHash: 'h1', city: 'Bengaluru', diet: 'veg', allergens: [], defaultBudget: 2000 });

    // Explicit Mumbai request -> returns Mumbai
    await genieAgent.handleMessage(userId1, 'Find vegetarian restaurants in Mumbai');
    const mumbaiSearch = await genieAgent.executeTool(userId1, 'search_restaurants', { city: 'Bengaluru' });
    assert(mumbaiSearch.count > 0 && mumbaiSearch.restaurants.every((r: any) => r.city.toLowerCase() === 'mumbai'), 'Explicit Mumbai request overrides Bengaluru profile city');

    // Test explicit Indore request -> returns zero results (honest empty response)
    const userId2 = 'u_city_test_2_' + crypto.randomBytes(4).toString('hex');
    await User.create({ userId: userId2, tokenHash: 'h2', city: 'Bengaluru', diet: 'veg', allergens: [], defaultBudget: 2000 });
    await genieAgent.handleMessage(userId2, 'Find vegetarian restaurants in Indore');
    const indoreSearch = await genieAgent.executeTool(userId2, 'search_restaurants', { city: 'Bengaluru' });
    assert(indoreSearch.count === 0, 'Explicit Indore request returns zero results');

    // Test "my selected city" -> uses Bengaluru profile city
    const userId3 = 'u_city_test_3_' + crypto.randomBytes(4).toString('hex');
    await User.create({ userId: userId3, tokenHash: 'h3', city: 'Bengaluru', diet: 'veg', allergens: [], defaultBudget: 2000 });
    await genieAgent.handleMessage(userId3, 'Show me vegetarian restaurants in my selected city');
    const defaultCitySearch = await genieAgent.executeTool(userId3, 'search_restaurants', {});
    assert(defaultCitySearch.count > 0 && defaultCitySearch.restaurants.every((r: any) => r.city.toLowerCase() === 'bengaluru'), '"my selected city" correctly uses Bengaluru profile city');

    console.log(`\n=== COMPREHENSIVE MCP WORKFLOW TEST SUMMARY ===`);
    console.log(`Passed: ${passed}`);
    console.log(`Failed: ${failed}`);

    if (failed > 0) {
      process.exit(1);
    } else {
      process.exit(0);
    }
  } catch (error) {
    console.error('Workflow test error:', error);
    process.exit(1);
  }
}

runCompleteMcpWorkflowTests();
