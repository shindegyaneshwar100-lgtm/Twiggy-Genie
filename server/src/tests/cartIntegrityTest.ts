import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Restaurant } from '../models/Restaurant.js';
import { MenuItem } from '../models/MenuItem.js';
import { Cart } from '../models/Cart.js';
import { genieAgent } from '../agent/genieAgent.js';
import crypto from 'crypto';

async function runCartIntegrityTests() {
  console.log('=== RUNNING CART ADDITION ROUTING & REGRESSION TESTS ===');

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

    // 1. Create test user profile
    const userId = 'u_route_test_' + crypto.randomBytes(4).toString('hex');
    const tokenHash = crypto.createHash('sha256').update('test_token_' + userId).digest('hex');
    await User.create({
      userId,
      tokenHash,
      city: 'Bengaluru',
      diet: 'veg',
      allergens: [],
      defaultBudget: 2000
    });

    // 2. Test exact user prompt: "Add 2 Mysore Masala Dosa from Chaat Hub 1 to my cart. Do not place an order."
    const chatResult = await genieAgent.handleMessage(
      userId,
      'Add 2 Mysore Masala Dosa from Chaat Hub 1 to my cart. Do not place an order.'
    );

    // 3. Verify toolTrace contains add_to_cart and view_cart, NOT preview_order
    assert(chatResult.toolTrace !== undefined && chatResult.toolTrace.length > 0, 'toolTrace is non-empty');
    const hasAddToCart = chatResult.toolTrace!.some(t => t.tool === 'add_to_cart');
    const hasViewCart = chatResult.toolTrace!.some(t => t.tool === 'view_cart');
    const hasPreviewOrder = chatResult.toolTrace!.some(t => t.tool === 'preview_order');

    assert(hasAddToCart, 'toolTrace executed add_to_cart');
    assert(hasViewCart, 'toolTrace executed view_cart');
    assert(hasPreviewOrder === false, 'toolTrace did NOT incorrectly execute preview_order');

    // 4. Verify reply does not ask to type "preview order"
    assert(!chatResult.reply.toLowerCase().includes('preview your order first'), 'Reply does not demand order preview');

    // 5. Verify database cart contains 2x Mysore Masala Dosa from R001 (Chaat Hub 1)
    const cart = await Cart.findOne({ userId });
    assert(cart !== null, 'Cart exists in database');
    assert(cart!.restaurantId === 'R001', 'Cart restaurantId is R001 (Chaat Hub 1)');
    assert(cart!.items.length === 1, 'Cart has 1 item type');
    assert(cart!.items[0].dishId === 'D0001', 'Cart item is D0001 (Mysore Masala Dosa)');
    assert(cart!.items[0].quantity === 2, 'Cart quantity is 2');
    const total = cart!.items[0].price * 2;
    assert(total === 686, 'Cart total is ₹686');

    console.log(`\n=== ROUTING & CART REGRESSION TEST SUMMARY ===`);
    console.log(`Passed: ${passed}`);
    console.log(`Failed: ${failed}`);

    if (failed > 0) {
      process.exit(1);
    } else {
      process.exit(0);
    }
  } catch (error) {
    console.error('Routing test error:', error);
    process.exit(1);
  }
}

runCartIntegrityTests();
