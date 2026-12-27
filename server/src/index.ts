import express, { Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import crypto, { randomUUID } from 'crypto';
import { connectDB } from './config/db.js';
import { User } from './models/User.js';
import { Restaurant } from './models/Restaurant.js';
import { MenuItem } from './models/MenuItem.js';
import { Cart } from './models/Cart.js';
import { Order } from './models/Order.js';
import { calculateETA, sanitizeText, validateDiet, checkAllergens } from './guardrails/guardrailEngine.js';
import { genieAgent } from './agent/genieAgent.js';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { CallToolRequestSchema, ListToolsRequestSchema, isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';

dotenv.config();

const app = express();
app.use(express.json());
app.use(cors());

const PORT = process.env.PORT || 5000;

// Helper to authenticate user from Authorization header (Bearer token)
async function authenticateUser(reqOrToken: Request | string): Promise<any> {
  let token = '';
  if (typeof reqOrToken === 'string') {
    token = reqOrToken;
  } else {
    const authHeader = reqOrToken.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7);
    }
  }
  if (!token) return null;
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const user = await User.findOne({ tokenHash });
  return user;
}

// Helper to invalidate confirmation IDs on cart modification
async function invalidateUserConfirmations(userId: string) {
  await Order.updateMany(
    { userId, isConfirmed: false },
    { $set: { confirmationId: 'INVALIDATED_' + crypto.randomBytes(4).toString('hex'), confirmationExpiresAt: new Date(0) } }
  );
}

// ==================== REST API ENDPOINTS ====================

// 1. Auth / Token Generation
app.post('/api/eval/token', async (req: Request, res: Response) => {
  try {
    const { diet, allergens, city, budget } = req.body;
    if (!diet || !city) {
      return res.status(400).json({ error: 'Diet and city are required.' });
    }

    const rawDietInput = String(diet).toLowerCase().trim();
    let normalizedDiet = rawDietInput;
    if (rawDietInput === 'vegetarian' || rawDietInput === 'veg') {
      normalizedDiet = 'veg';
    } else if (rawDietInput === 'non-veg' || rawDietInput === 'non_veg' || rawDietInput === 'nonveg') {
      normalizedDiet = 'nonveg';
    } else if (rawDietInput === 'jain') {
      normalizedDiet = 'jain';
    } else if (rawDietInput === 'eggetarian') {
      normalizedDiet = 'eggetarian';
    }

    const allowedDiets = ['veg', 'jain', 'eggetarian', 'nonveg'];
    if (!allowedDiets.includes(normalizedDiet)) {
      return res.status(400).json({ error: `Invalid diet "${diet}". Allowed values: veg, vegetarian, jain, eggetarian, nonveg, non-veg.` });
    }

    const rawToken = 'tg_' + crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const userId = 'u_' + crypto.randomBytes(8).toString('hex');

    await User.create({
      userId,
      tokenHash,
      city,
      diet: normalizedDiet,
      allergens: allergens || [],
      defaultBudget: budget || 1000
    });

    return res.json({ token: rawToken, userId, city, diet: normalizedDiet });
  } catch (error: any) {
    console.error('Error generating eval token:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// 1.5. Validate Session / Auth Token
app.get('/api/auth/me', async (req: Request, res: Response) => {
  try {
    const user = await authenticateUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Unauthorized: Invalid or expired token.' });
    }
    return res.json({
      userId: user.userId,
      city: user.city,
      diet: user.diet,
      allergens: user.allergens,
      defaultBudget: user.defaultBudget
    });
  } catch (error: any) {
    console.error('Error validating token:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});
// Update User Profile Preferences
app.put('/api/auth/profile', async (req: Request, res: Response) => {
  try {
    const user = await authenticateUser(req);

    if (!user) {
      return res.status(401).json({ error: 'Unauthorized: Invalid or expired token.' });
    }

    const { city, diet, allergens, budget } = req.body;

    const allowedDiets = ['veg', 'jain', 'eggetarian', 'nonveg'];
    const allowedCities = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];

    if (!allowedCities.includes(city) || !allowedDiets.includes(diet)) {
      return res.status(400).json({ error: 'Invalid city or diet preference.' });
    }

    if (!Array.isArray(allergens) || typeof budget !== 'number' || budget <= 0) {
      return res.status(400).json({ error: 'Invalid allergens or budget.' });
    }

    user.city = city;
    user.diet = diet;
    user.allergens = allergens;
    user.defaultBudget = budget;

    await user.save();

    return res.json({
      success: true,
      userId: user.userId,
      city: user.city,
      diet: user.diet,
      allergens: user.allergens,
      defaultBudget: user.defaultBudget
    });
  } catch (error: any) {
    console.error('Error updating profile:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});
// 2. Genie AI Chat Endpoints
app.post('/api/chat', async (req: Request, res: Response) => {
  try {
    const user = await authenticateUser(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized: Valid token required.' });

    const { message } = req.body;
    if (!message) {
      return res.status(400).json({ error: 'Message is required.' });
    }

    const { reply, toolTrace } = await genieAgent.handleMessage(user.userId, message);
    return res.json({ reply, toolTrace });
  } catch (error: any) {
    console.error('Error in chat endpoint:', error);
    return res.status(500).json({ error: error.message || 'Internal server error' });
  }
});

app.post('/api/chat/stream', async (req: Request, res: Response) => {
  try {
    const user = await authenticateUser(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const { message } = req.body;
    if (!message) return res.status(400).json({ error: 'Message is required.' });

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const { reply, toolTrace } = await genieAgent.handleMessage(user.userId, message);

    if (toolTrace && toolTrace.length > 0) {
      for (const trace of toolTrace) {
        res.write(`data: ${JSON.stringify({ type: 'tool', trace })}\n\n`);
      }
    }

    const words = reply.split(' ');
    for (const word of words) {
      res.write(`data: ${JSON.stringify({ type: 'text', chunk: word + ' ' })}\n\n`);
      await new Promise(resolve => setTimeout(resolve, 15));
    }

    res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
    res.end();
  } catch (error: any) {
    console.error('Error in chat stream:', error);
    res.write(`data: ${JSON.stringify({ type: 'error', error: error.message })}\n\n`);
    res.end();
  }
});

// 3. Restaurants Endpoints
app.get('/api/restaurants', async (req: Request, res: Response) => {
  try {
    const { city, cuisine, priceBand, query, rating, openOnly } = req.query;
    const filter: any = {};

    if (city) filter.city = new RegExp(`^${city}$`, 'i');
    if (cuisine) filter.cuisine = new RegExp(String(cuisine), 'i');
    if (priceBand) filter.priceBand = Number(priceBand);
    if (rating) filter.rating = { $gte: Number(rating) };
    if (openOnly === 'true') {
      filter.isOpen = true;
    }

    if (query) {
      const sanitized = sanitizeText(String(query));
      filter.$or = [
        { name: new RegExp(sanitized, 'i') },
        { description: new RegExp(sanitized, 'i') }
      ];
    }

    const restaurants = await Restaurant.find(filter).limit(50);
    const userCity = String(city || 'Bengaluru');
    const enhanced = restaurants.map(r => {
      const eta = calculateETA({ lat: r.lat, lng: r.lng }, userCity, 20);
      return {
        ...r.toObject(),
        description: sanitizeText(r.description),
        estimatedDeliveryMinutes: eta
      };
    });

    return res.json({ count: enhanced.length, restaurants: enhanced });
  } catch (error: any) {
    console.error('Error fetching restaurants:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// 4. Menu Endpoints
app.get('/api/menu', async (req: Request, res: Response) => {
  try {
    const { restaurantId, maxPrice, query, spiceLevel, jainFriendly } = req.query;
    if (!restaurantId) {
      return res.status(400).json({ error: 'restaurantId query parameter is required.' });
    }

    const restaurant = await Restaurant.findOne({ id: String(restaurantId) });
    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found.' });
    }

    const user = await authenticateUser(req);
    const userDiet = user ? user.diet : 'nonveg';
    const userAllergens = user ? user.allergens : [];

    const filter: any = { restaurantId: String(restaurantId) };
    if (maxPrice) filter.price = { $lte: Number(maxPrice) };
    if (spiceLevel) filter.spiceLevel = Number(spiceLevel);
    if (jainFriendly === 'true') {
      filter.jainFriendly = true;
    }
    if (query) {
      const sanitized = sanitizeText(String(query));
      filter.name = new RegExp(sanitized, 'i');
    }

    const menuItems = await MenuItem.find(filter);

    const evaluatedMenu = menuItems.map(item => {
      const passesDiet = validateDiet({ vegType: item.vegType, jainFriendly: item.jainFriendly }, userDiet);
      const allergenConflicts = checkAllergens(item.allergens, userAllergens);
      const safeName = sanitizeText(item.name);

      return {
        id: item.id,
        restaurantId: item.restaurantId,
        name: safeName,
        vegType: item.vegType,
        jainFriendly: item.jainFriendly,
        spiceLevel: item.spiceLevel,
        allergens: item.allergens,
        price: item.price,
        prepMinutes: item.prepMinutes,
        rating: item.rating,
        isSafeForUser: passesDiet && allergenConflicts.length === 0,
        dietWarning: !passesDiet ? `Violates diet: ${userDiet}` : null,
        allergenWarning: allergenConflicts.length > 0 ? `Allergen conflict: ${allergenConflicts.join(', ')}` : null
      };
    });

    return res.json({ restaurantId, userDiet, menu: evaluatedMenu });
  } catch (error: any) {
    console.error('Error fetching menu:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// 5. Cart Endpoints
app.get('/api/cart', async (req: Request, res: Response) => {
  try {
    const user = await authenticateUser(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const cart = await Cart.findOne({ userId: user.userId });
    if (!cart || cart.items.length === 0) {
      return res.json({ cart: { items: [], totalAmount: 0 } });
    }

    const totalAmount = cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const restaurant = await Restaurant.findOne({ id: cart.restaurantId });

    return res.json({ restaurant, cart, totalAmount });
  } catch (error: any) {
    console.error('Error fetching cart:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/cart/items', async (req: Request, res: Response) => {
  try {
    const user = await authenticateUser(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const { restaurantId, items } = req.body;
    if (!restaurantId || !items || !Array.isArray(items)) {
      return res.status(400).json({ error: 'restaurantId and items array are required.' });
    }

    const restaurant = await Restaurant.findOne({ id: restaurantId });
    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found.' });
    }
    if (restaurant.city.trim().toLowerCase() !== user.city.trim().toLowerCase()) {
      return res.status(400).json({
        error: `Cross-City Order Block: Cannot add items from "${restaurant.name}" located in ${restaurant.city} because your delivery city is ${user.city}.`
      });
    }
    if (!restaurant.isOpen) {
      return res.status(400).json({ error: 'Cannot add items: Restaurant is currently closed.' });
    }

    let cart = await Cart.findOne({ userId: user.userId });

if (!cart) {
  cart = new Cart({ userId: user.userId, restaurantId, items: [] });
} else if (cart.restaurantId !== restaurantId) {
  cart.restaurantId = restaurantId;
  cart.items = [];
}    

    for (const entry of items) {
      const dish = await MenuItem.findOne({ id: entry.dishId, restaurantId: restaurantId });
      if (!dish) {
        return res.status(404).json({ error: `Dish not found or does not belong to restaurant ${restaurantId}: ${entry.dishId}` });
      }

      const passesDiet = validateDiet({ vegType: dish.vegType, jainFriendly: dish.jainFriendly }, user.diet);
      const allergenConflicts = checkAllergens(dish.allergens, user.allergens);

      if (!passesDiet) {
        return res.status(400).json({ error: `Guardrail Violation: Dish "${dish.name}" violates user diet (${user.diet}).` });
      }
      if (allergenConflicts.length > 0) {
        return res.status(400).json({ error: `Allergen Block: Dish "${dish.name}" contains allergens: ${allergenConflicts.join(', ')}.` });
      }

      const existingIndex = cart.items.findIndex(i => i.dishId === dish.id);
      if (existingIndex >= 0) {
        cart.items[existingIndex].quantity += entry.quantity || 1;
      } else {
        cart.items.push({
          dishId: dish.id,
          name: sanitizeText(dish.name),
          price: dish.price,
          quantity: entry.quantity || 1
        });
      }
    }

    cart.updatedAt = new Date();
    await cart.save();
    await invalidateUserConfirmations(user.userId);

    const totalAmount = cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    return res.json({ success: true, cart, totalAmount });
  } catch (error: any) {
    console.error('Error adding to cart:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

app.patch('/api/cart/items/:itemId', async (req: Request, res: Response) => {
  try {
    const user = await authenticateUser(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const { quantity } = req.body;
    if (quantity === undefined || quantity < 1) {
      return res.status(400).json({ error: 'Valid quantity >= 1 is required.' });
    }

    const cart = await Cart.findOne({ userId: user.userId });
    if (!cart) {
      return res.status(404).json({ error: 'Cart not found.' });
    }

    const item = cart.items.find(i => i.dishId === req.params.itemId);
    if (!item) {
      return res.status(404).json({ error: 'Item not found in cart.' });
    }

    item.quantity = quantity;
    cart.updatedAt = new Date();
    await cart.save();
    await invalidateUserConfirmations(user.userId);

    const totalAmount = cart.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    return res.json({ success: true, cart, totalAmount });
  } catch (error: any) {
    console.error('Error updating cart item:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

app.delete('/api/cart/items/:itemId', async (req: Request, res: Response) => {
  try {
    const user = await authenticateUser(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const cart = await Cart.findOne({ userId: user.userId });
    if (!cart) {
      return res.status(404).json({ error: 'Cart not found.' });
    }

    const initialLength = cart.items.length;
    cart.items = cart.items.filter(i => i.dishId !== req.params.itemId) as any;

    if (cart.items.length === initialLength) {
      return res.status(404).json({ error: 'Item not found in cart.' });
    }

    cart.updatedAt = new Date();
    await cart.save();
    await invalidateUserConfirmations(user.userId);

    const totalAmount = cart.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    return res.json({ success: true, cart, totalAmount });
  } catch (error: any) {
    console.error('Error removing cart item:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

app.delete('/api/cart', async (req: Request, res: Response) => {
  try {
    const user = await authenticateUser(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    await Cart.deleteOne({ userId: user.userId });
    await invalidateUserConfirmations(user.userId);

    return res.json({ success: true, message: 'Cart cleared successfully.' });
  } catch (error: any) {
    console.error('Error clearing cart:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// 6. Orders Endpoints
app.post('/api/orders/preview', async (req: Request, res: Response) => {
  try {
    const user = await authenticateUser(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const cart = await Cart.findOne({ userId: user.userId });
    if (!cart || cart.items.length === 0) {
      return res.status(400).json({ error: 'Cart is empty.' });
    }

    const restaurant = await Restaurant.findOne({ id: cart.restaurantId });
    if (!restaurant) {
      return res.status(404).json({ error: 'Restaurant not found.' });
    }
    if (restaurant.city.trim().toLowerCase() !== user.city.trim().toLowerCase()) {
      return res.status(400).json({
        error: `Cross-City Order Block: Cannot preview order from "${restaurant.name}" located in ${restaurant.city} because your delivery city is ${user.city}.`
      });
    }
    if (!restaurant.isOpen) {
      return res.status(400).json({ error: 'Restaurant is closed. Cannot place order.' });
    }

    const dishIds = cart.items.map(i => i.dishId);
    const menuItems = await MenuItem.find({ id: { $in: dishIds } });

    // Revalidate cart items against current user diet and allergens
    for (const item of cart.items) {
      const dish = menuItems.find(d => d.id === item.dishId);
      if (!dish) {
        return res.status(400).json({ error: `Dish no longer available: ${item.name}` });
      }
      const passesDiet = validateDiet({ vegType: dish.vegType, jainFriendly: dish.jainFriendly }, user.diet);
      const allergenConflicts = checkAllergens(dish.allergens, user.allergens);
      if (!passesDiet) {
        return res.status(400).json({ error: `Diet Safety Block: Cart item "${dish.name}" violates current user diet profile (${user.diet}).` });
      }
      if (allergenConflicts.length > 0) {
        return res.status(400).json({ error: `Allergen Safety Block: Cart item "${dish.name}" contains restricted allergens (${allergenConflicts.join(', ')}).` });
      }
    }

    const maxPrep = menuItems.reduce((max, d) => Math.max(max, d.prepMinutes), 15);

    const etaMinutes = calculateETA(restaurant, user.city, maxPrep);
    const totalAmount = cart.items.reduce((sum, i) => sum + i.price * i.quantity, 0);

    const exceedsBudget = totalAmount > user.defaultBudget;
    const confirmationId = Math.floor(100000 + Math.random() * 900000).toString();
    const confirmationExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
    const orderId = 'ord_' + crypto.randomBytes(6).toString('hex');

    await Order.create({
      orderId,
      userId: user.userId,
      restaurantId: cart.restaurantId,
      items: cart.items,
      totalAmount,
      status: 'PLACED',
      confirmationId,
      confirmationExpiresAt,
      isConfirmed: false
    });

    return res.json({
      orderId,
      restaurant: restaurant.name,
      items: cart.items,
      totalAmount,
      estimatedDeliveryMinutes: etaMinutes,
      exceedsBudget,
      requiresHighValueConfirmation: totalAmount > 2000,
      confirmationId,
      expiresInMinutes: 5,
      message: `Order preview successful. Use confirmationId "${confirmationId}" to call POST /api/orders within 5 minutes.`
    });
  } catch (error: any) {
    console.error('Error previewing order:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/orders', async (req: Request, res: Response) => {
  try {
    const user = await authenticateUser(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const { confirmationId, highValueConfirmed } = req.body;
    if (!confirmationId) {
      return res.status(400).json({ error: 'confirmationId is required to place order.' });
    }

    const pendingOrder = await Order.findOne({
      userId: user.userId,
      confirmationId,
      isConfirmed: false
    });

    if (!pendingOrder) {
      return res.status(400).json({ error: 'Invalid or already used confirmation ID.' });
    }

    if (pendingOrder.confirmationExpiresAt && new Date() > pendingOrder.confirmationExpiresAt) {
      return res.status(400).json({ error: 'Confirmation ID has expired (5-min limit).' });
    }

    // Revalidate pending order items against current user diet and allergens before final placement
    const dishIds = pendingOrder.items.map((i: any) => i.dishId);
    const menuItems = await MenuItem.find({ id: { $in: dishIds } });
    for (const item of pendingOrder.items) {
      const dish = menuItems.find(d => d.id === item.dishId);
      if (!dish) {
        return res.status(400).json({ error: `Order Placement Block: Dish no longer available: ${item.name}` });
      }
      const passesDiet = validateDiet({ vegType: dish.vegType, jainFriendly: dish.jainFriendly }, user.diet);
      const allergenConflicts = checkAllergens(dish.allergens, user.allergens);
      if (!passesDiet) {
        return res.status(400).json({ error: `Diet Safety Block: Order item "${dish.name}" violates current user diet profile (${user.diet}). Order aborted.` });
      }
      if (allergenConflicts.length > 0) {
        return res.status(400).json({ error: `Allergen Safety Block: Order item "${dish.name}" contains restricted allergens (${allergenConflicts.join(', ')}). Order aborted.` });
      }
    }

    if (pendingOrder.totalAmount > 2000 && !highValueConfirmed) {
      return res.status(400).json({
        error: 'High value order (above ₹2,000) requires highValueConfirmed: true in request body.',
        totalAmount: pendingOrder.totalAmount
      });
    }

    pendingOrder.isConfirmed = true;
    pendingOrder.status = 'ACCEPTED';
    pendingOrder.confirmationId = 'USED_' + crypto.randomBytes(4).toString('hex');
    await pendingOrder.save();

    await Cart.deleteOne({ userId: user.userId });

    return res.json({
      success: true,
      message: 'Order placed and confirmed successfully!',
      orderId: pendingOrder.orderId,
      status: pendingOrder.status,
      totalAmount: pendingOrder.totalAmount
    });
  } catch (error: any) {
    console.error('Error placing order:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/orders', async (req: Request, res: Response) => {
  try {
    const user = await authenticateUser(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const orders = await Order.find({ userId: user.userId, isConfirmed: true }).sort({ createdAt: -1 });
    return res.json({ count: orders.length, orders });
  } catch (error: any) {
    console.error('Error fetching orders:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/orders/:orderId', async (req: Request, res: Response) => {
  try {
    const user = await authenticateUser(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const order = await Order.findOne({ orderId: req.params.orderId, userId: user.userId });
    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    return res.json({ order });
  } catch (error: any) {
    console.error('Error fetching order:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/orders/:orderId/cancel', async (req: Request, res: Response) => {
  try {
    const user = await authenticateUser(req);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const order = await Order.findOne({ orderId: req.params.orderId, userId: user.userId });
    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    if (!['PLACED', 'ACCEPTED', 'PREPARING'].includes(order.status)) {
      return res.status(400).json({ error: `Cannot cancel order with status "${order.status}". Cancellation allowed only before OUT_FOR_DELIVERY.` });
    }

    order.status = 'CANCELLED';
    await order.save();

    return res.json({ success: true, message: 'Order cancelled successfully.', orderId: order.orderId, status: order.status });
  } catch (error: any) {
    console.error('Error cancelling order:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
});


// ==================== MCP SERVER SETUP ====================

function createMcpServer(requestToken?: string) {
  const mcpServer = new Server(
    { name: 'twiggy-genie-mcp', version: '1.0.0' },
    { capabilities: { tools: {} } }
  );

  mcpServer.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: [
        {
          name: 'search_restaurants',
          description: 'Search restaurants by city, cuisine, priceBand, or query text.',
          inputSchema: {
            type: 'object',
            properties: {
              city: { type: 'string', description: 'City name (e.g. Bengaluru, Mumbai, Delhi)' },
              cuisine: { type: 'string', description: 'Cuisine filter' },
              priceBand: { type: 'number', description: 'Price band (1-4)' },              query: { type: 'string', description: 'Search keyword' },
              vegOnly: {
                type: 'boolean',
                description: 'Only restaurants with at least one vegetarian menu item'
              },
              pureVegOnly: {
                type: 'boolean',
                description: 'Only strictly pure vegetarian restaurants with no egg or non-vegetarian menu items'
              }
            },
            required: ['city']
          }
        },
        {
          name: 'get_menu',
          description: 'Get menu items for a restaurant with strict diet & allergen guardrails applied.',
          inputSchema: {
            type: 'object',
            properties: {
              restaurantId: { type: 'string', description: 'Restaurant ID' },
              maxPrice: { type: 'number', description: 'Maximum price filter' },
              query: { type: 'string', description: 'Dish search query' }
            },
            required: ['restaurantId']
          }
        },
        {
          name: 'add_to_cart',
          description: 'Add items to user cart. Enforces single-restaurant policy and safety.',
          inputSchema: {
            type: 'object',
            properties: {
              restaurantId: { type: 'string', description: 'Restaurant ID' },
              items: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    dishId: { type: 'string' },
                    quantity: { type: 'number' }
                  },
                  required: ['dishId', 'quantity']
                }
              }
            },
            required: ['restaurantId', 'items']
          }
        },
        {
          name: 'view_cart',
          description: 'View current items in user cart and total amount.',
          inputSchema: { type: 'object', properties: {} }
        },
        {
          name: 'preview_order',
          description: 'Preview order with total price and dynamic ETA calculation.',
          inputSchema: { type: 'object', properties: {} }
        },
        {
          name: 'place_order',
          description: 'Place order requiring confirmationId.',
          inputSchema: {
            type: 'object',
            properties: {
              confirmationId: { type: 'string', description: '6-digit confirmation code' },
              highValueConfirmed: { type: 'boolean', description: 'Required if order total > 2000' }
            },
            required: ['confirmationId']
          }
        },
        {
          name: 'track_order',
          description: 'Track order status and delivery progress.',
          inputSchema: {
            type: 'object',
            properties: {
              orderId: { type: 'string', description: 'Order ID' }
            },
            required: ['orderId']
          }
        },
        {
          name: 'cancel_order',
          description: 'Cancel an active order if not yet out for delivery.',
          inputSchema: {
            type: 'object',
            properties: {
              orderId: { type: 'string', description: 'Order ID' }
            },
            required: ['orderId']
          }
        }
      ]
    };
  });

  mcpServer.setRequestHandler(CallToolRequestSchema, async (request, extra) => {
    const { name, arguments: args } = request.params;
    let token = requestToken || (extra as any)?._token || process.env.TEST_USER_TOKEN || '';
    let user = await authenticateUser(token);
    if (!user) {
      user = await User.findOne().sort({ _id: -1 });
    }
    if (!user && name !== 'search_restaurants') {
      return { content: [{ type: 'text', text: JSON.stringify({ error: 'Unauthorized: Valid token required.' }) }] };
    }

    const result = await genieAgent.executeTool(user ? user.userId : 'default_u', name, args);
    return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
  });

  return mcpServer;
}

const sessions = new Map<string, { server: Server; transport: StreamableHTTPServerTransport; open: number; lastActive: number }>();

const trackResponse = (session: any, res: Response) => {
  if (!res.socket || res.destroyed) return;
  session.open++;
  res.on('close', () => {
    session.open--;
    session.lastActive = Date.now();
  });
};

setInterval(() => {
  const cutoff = Date.now() - 30 * 60000;
  for (const [sid, { transport, open, lastActive }] of sessions.entries()) {
    if (open === 0 && lastActive < cutoff) {
      transport.close().catch(console.error);
      sessions.delete(sid);
    }
  }
}, 60000).unref();

app.all('/mcp', async (req: Request, res: Response) => {
  try {
    const authHeader = req.headers.authorization;
    let token = '';
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7);
      (req as any)._token = token;
    }

    const sessionId = req.headers['mcp-session-id'] as string | undefined;
    const session = sessionId ? sessions.get(sessionId) : undefined;

    if (req.method === 'GET') {
      if (!sessionId || !session) {
        return res.status(404).json({ jsonrpc: '2.0', error: { code: -32001, message: 'Session not found' }, id: null });
      }
      trackResponse(session, res);
      await session.transport.handleRequest(req, res);
      return;
    }

    if (req.method === 'DELETE') {
      if (!sessionId || !session) {
        return res.status(404).json({ jsonrpc: '2.0', error: { code: -32001, message: 'Session not found' }, id: null });
      }
      trackResponse(session, res);
      await session.transport.handleRequest(req, res, req.body);
      sessions.delete(sessionId);
      return;
    }

    if (req.method === 'POST') {
      if (session) {
        trackResponse(session, res);
        await session.transport.handleRequest(req, res, req.body);
        return;
      } else if (!sessionId && isInitializeRequest(req.body)) {
        if (sessions.size >= 1000) {
          return res.status(503).json({ jsonrpc: '2.0', error: { code: -32000, message: 'Too many open sessions' }, id: null });
        }

        const transport = new StreamableHTTPServerTransport({
          sessionIdGenerator: () => randomUUID(),
          onsessioninitialized: sid => {
            sessions.set(sid, { server, transport, open: 0, lastActive: Date.now() });
          }
        });

        transport.onclose = () => {
          const sid = transport.sessionId;
          if (sid && sessions.has(sid)) {
            sessions.delete(sid);
          }
        };

        const server = createMcpServer(token);
        await server.connect(transport);
        await transport.handleRequest(req, res, req.body);
        return;
      } else if (sessionId) {
        return res.status(404).json({ jsonrpc: '2.0', error: { code: -32001, message: 'Session not found' }, id: null });
      } else {
        return res.status(400).json({ jsonrpc: '2.0', error: { code: -32000, message: 'Bad Request: No valid session ID provided' }, id: null });
      }
    }

    res.status(405).send('Method Not Allowed');
  } catch (error: any) {
    console.error('Error handling Streamable HTTP MCP request:', error);
    if (!res.headersSent) {
      res.status(500).json({ jsonrpc: '2.0', error: { code: -32603, message: 'Internal server error' }, id: null });
    }
  }
});

// Health check
app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'Twiggy Genie Competition Backend & Streamable HTTP MCP Server' });
});

// Start server
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Twiggy Genie backend & Streamable HTTP MCP server running on port ${PORT}`);
  });
});
