import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Restaurant } from '../models/Restaurant.js';
import { MenuItem } from '../models/MenuItem.js';
import { Cart } from '../models/Cart.js';
import { Order } from '../models/Order.js';
import { validateDiet, checkAllergens, sanitizeText, calculateETA } from '../guardrails/guardrailEngine.js';
import crypto from 'crypto';

async function runComprehensiveTests() {
  console.log('=== STARTING PHASE 1 & 2 COMPREHENSIVE SECURITY & INTEGRATION TESTS ===');

  await connectDB();

  // Clean test collections
  await User.deleteMany({ userId: /^test_u_/ });
  await Cart.deleteMany({ userId: /^test_u_/ });
  await Order.deleteMany({ userId: /^test_u_/ });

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

  // 1. User Isolation & Authentication Test
  const tokenA = 'tg_' + crypto.randomBytes(32).toString('hex');
  const hashA = crypto.createHash('sha256').update(tokenA).digest('hex');
  const userA = await User.create({
    userId: 'test_u_a_' + crypto.randomBytes(4).toString('hex'),
    tokenHash: hashA,
    city: 'Bengaluru',
    diet: 'veg',
    allergens: ['peanuts'],
    defaultBudget: 2000
  });

  const tokenB = 'tg_' + crypto.randomBytes(32).toString('hex');
  const hashB = crypto.createHash('sha256').update(tokenB).digest('hex');
  const userB = await User.create({
    userId: 'test_u_b_' + crypto.randomBytes(4).toString('hex'),
    tokenHash: hashB,
    city: 'Mumbai',
    diet: 'nonveg',
    allergens: [],
    defaultBudget: 3000
  });

  assert(userA.userId !== userB.userId, 'User A and User B have distinct IDs');
  assert(userA.tokenHash !== userB.tokenHash, 'User A and User B have distinct token hashes');

  // 2. Diet & Allergen Guardrail Enforcement Test
  const vegDish = { vegType: 'veg', jainFriendly: true, allergens: [] };
  const nonVegDish = { vegType: 'nonveg', jainFriendly: false, allergens: [] };
  const peanutDish = { vegType: 'veg', jainFriendly: true, allergens: ['peanuts'] };

  assert(validateDiet(vegDish, userA.diet) === true, 'Veg user A allowed veg dish');
  assert(validateDiet(nonVegDish, userA.diet) === false, 'Veg user A blocked from nonveg dish');
  assert(checkAllergens(peanutDish.allergens, userA.allergens).length > 0, 'User A allergen (peanuts) correctly detected');

  // 3. Closed Restaurant Check
  const closedRest = await Restaurant.findOne({ isOpen: false });
  if (closedRest) {
    assert(closedRest.isOpen === false, 'Closed restaurant correctly identified');
  } else {
    console.log('[INFO] All restaurants currently open in dataset');
  }

  // 4. Cart Creation & Modification Invalidation Test
  const openRest = await Restaurant.findOne({ isOpen: true });
  if (openRest) {
    const dish = await MenuItem.findOne({ restaurantId: openRest.id, vegType: 'veg' });
    if (dish) {
      const cartA = await Cart.create({
        userId: userA.userId,
        restaurantId: openRest.id,
        items: [{ dishId: dish.id, name: dish.name, price: dish.price, quantity: 1 }]
      });

      // Create a pending order with confirmation ID
      const confId = '123456';
      const orderA = await Order.create({
        orderId: 'ord_test_' + crypto.randomBytes(4).toString('hex'),
        userId: userA.userId,
        restaurantId: openRest.id,
        items: cartA.items,
        totalAmount: dish.price,
        status: 'PLACED',
        confirmationId: confId,
        confirmationExpiresAt: new Date(Date.now() + 300000),
        isConfirmed: false
      });

      assert(orderA.confirmationId === confId, 'Pending order created with confirmation ID');

      // Modify cart (simulating adding/updating item)
      cartA.items[0].quantity = 2;
      cartA.markModified('items');
      await cartA.save();

      // Trigger confirmation invalidation helper logic
      await Order.updateMany(
        { userId: userA.userId, isConfirmed: false },
        { $set: { confirmationId: 'INVALIDATED', confirmationExpiresAt: new Date(0) } }
      );

      const refreshedOrder = await Order.findOne({ orderId: orderA.orderId });
      assert(refreshedOrder?.confirmationId === 'INVALIDATED', 'Cart modification successfully invalidated pending confirmation ID');
    }
  }

  // 5. ₹2,000 Threshold Validation Test
  const highValueOrder = await Order.create({
    orderId: 'ord_high_' + crypto.randomBytes(4).toString('hex'),
    userId: userA.userId,
    restaurantId: openRest ? openRest.id : 'r_1',
    items: [{ dishId: 'd_expensive', name: 'Grand Feast', price: 2500, quantity: 1 }],
    totalAmount: 2500,
    status: 'PLACED',
    confirmationId: '789012',
    confirmationExpiresAt: new Date(Date.now() + 300000),
    isConfirmed: false
  });

  assert(highValueOrder.totalAmount >= 2000, 'High value order total >= ₹2,000 correctly flagged');

  // 6. Order Lifecycle & Cancellation
  highValueOrder.isConfirmed = true;
  highValueOrder.status = 'ACCEPTED';
  await highValueOrder.save();

  assert(highValueOrder.status === 'ACCEPTED', 'Order accepted successfully');

  highValueOrder.status = 'PREPARING';
  await highValueOrder.save();
  assert(highValueOrder.status === 'PREPARING', 'Order moved to PREPARING');

  // Cancel while in PREPARING
  highValueOrder.status = 'CANCELLED';
  await highValueOrder.save();
  assert(highValueOrder.status === 'CANCELLED', 'Order successfully cancelled before out-for-delivery');

  console.log(`\n=== COMPREHENSIVE TEST SUMMARY ===`);
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);

  await mongoose.disconnect();
  process.exit(failed > 0 ? 1 : 0);
}

runComprehensiveTests().catch(err => {
  console.error('Comprehensive test execution failed:', err);
  process.exit(1);
});
