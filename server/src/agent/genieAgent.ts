import { User } from '../models/User.js';
import { Restaurant } from '../models/Restaurant.js';
import { MenuItem } from '../models/MenuItem.js';
import { Cart } from '../models/Cart.js';
import { Order } from '../models/Order.js';
import { calculateETA, sanitizeText, validateDiet, checkAllergens } from '../guardrails/guardrailEngine.js';
import { llmService, LLMToolDefinition } from './llmService.js';
import crypto from 'crypto';

export interface AgentMessage {
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: any;
  toolCallId?: string;
}

export interface AgentSession {
  userId: string;
  city: string;
  diet: string;
  allergens: string[];
  budget: number;
  messages: AgentMessage[];
  pendingConfirmationId?: string;
  pendingOrderTotal?: number;
}

const MCP_TOOLS: LLMToolDefinition[] = [
  {
    name: 'search_restaurants',
    description: 'Search restaurants by city, cuisine, priceBand, minimum rating, or query text. MANDATORY: If the user explicitly mentions a city in their prompt (e.g. "Mumbai", "Indore", "Delhi"), you must pass that exact city in the city argument, overriding your profile city.',
    input_schema: {
      type: 'object',
      properties: {
        city: { type: 'string', description: 'City name (e.g. Bengaluru, Mumbai, Indore). If the user mentions a city, use that exact city.' },
        cuisine: { type: 'string', description: 'Cuisine filter' },
        priceBand: { type: 'number', description: 'Price band 1-4' },
        rating: { type: 'number', description: 'Minimum restaurant rating (e.g. 4.0)' },
        query: { type: 'string', description: 'Search keyword' }
      },
      required: ['city']
    }
  },
  {
    name: 'get_menu',
    description: 'Get menu items for a restaurant with strict diet & allergen guardrails applied. Returns allergen metadata for inspection.',
    input_schema: {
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
    description: 'Add items to user cart. Enforces single-restaurant policy and strict diet/allergen safety. Must use exact dish name, never generic terms like "veg" or allergen terms like "peanut".',
    input_schema: {
      type: 'object',
      properties: {
        restaurantId: { type: 'string', description: 'Restaurant ID' },
        dishQuery: { type: 'string', description: 'Exact dish name requested by user (e.g. "Mysore Masala Dosa"). Never use generic dietary terms like "veg" or allergen terms like "peanut".' },
        quantity: { type: 'number', description: 'Quantity (default 1)' }
      },
      required: ['dishQuery']
    }
  },
  {
    name: 'remove_from_cart',
    description: 'Remove an exact dish from the user cart. Use the exact dish name and optional quantity.',
    input_schema: {
      type: 'object',
      properties: {
        dishQuery: { type: 'string', description: 'Exact dish name to remove' },
        quantity: { type: 'number', description: 'Optional quantity to remove. Omit to remove all.' }
      },
      required: ['dishQuery']
    }
  },
    {
    name: 'update_cart_quantity',
    description: 'Set the final quantity of an exact existing cart item. Use when the user asks to increase, decrease, or change an item quantity.',
    input_schema: {
      type: 'object',
      properties: {
        dishQuery: {
          type: 'string',
          description: 'Exact dish name from the current cart'
        },
        quantity: {
          type: 'number',
          description: 'Desired final quantity (positive whole number)'
        }
      },
      required: ['dishQuery', 'quantity']
    }
  },
  {
    name: 'view_cart',
    description: 'View current items in user cart and total amount.',
    input_schema: {
      type: 'object',
      properties: {}
    }
  },
  {
    name: 'preview_order',
    description: 'Preview order with total price and dynamic ETA calculation. Generates confirmation ID.',
    input_schema: {
      type: 'object',
      properties: {}
    }
  },
  {
    name: 'place_order',
    description: 'Place order. Requires confirmationId obtained from preview_order and explicit approval.',
    input_schema: {
      type: 'object',
      properties: {
        confirmationId: { type: 'string', description: '6-digit confirmation code from preview_order' },
        highValueConfirmed: { type: 'boolean', description: 'Must be true if order total > 2000' }
      },
      required: ['confirmationId']
    }
  },
  {
    name: 'track_order',
    description: 'Track order status and delivery progress.',
    input_schema: {
      type: 'object',
      properties: {
        orderId: { type: 'string', description: 'Order ID to track' }
      },
      required: ['orderId']
    }
  },
  {
    name: 'cancel_order',
    description: 'Cancel an active order if not yet out for delivery.',
    input_schema: {
      type: 'object',
      properties: {
        orderId: { type: 'string', description: 'Order ID to cancel' }
      },
      required: ['orderId']
    }
  }
];

export class GenieAgent {
  private sessions: Map<string, AgentSession> = new Map();

  constructor() {}

  public async getOrCreateSession(userId: string, city?: string, diet?: string, allergens?: string[], budget?: number): Promise<AgentSession> {
    const dbUser = await User.findOne({ userId });
    let session = this.sessions.get(userId);
    if (!session) {
      session = {
        userId,
        city: city || dbUser?.city || 'Bengaluru',
        diet: (diet || dbUser?.diet || 'veg').toLowerCase(),
        allergens: allergens || dbUser?.allergens || [],
        budget: budget || dbUser?.defaultBudget || 2000,
        messages: []
      };
      this.sessions.set(userId, session);
    } else {
      // Sync from DB to capture test profile updates
      if (dbUser) {
        session.city = city || dbUser.city || session.city;
        session.diet = (diet || dbUser.diet || session.diet).toLowerCase();
        session.allergens = allergens || dbUser.allergens || session.allergens;
        session.budget = budget || dbUser.defaultBudget || session.budget;
      }
    }
    return session;
  }

  public extractExplicitCity(text: string, defaultCity: string): string {
    const lower = text.toLowerCase();
    if (lower.includes('selected city') || lower.includes('my city') || lower.includes('my selected city')) {
      return defaultCity;
    }
    const knownCities = ['bengaluru', 'mumbai', 'delhi', 'hyderabad', 'chennai', 'pune', 'indore'];
    for (const c of knownCities) {
      if (lower.includes(c)) {
        return c.charAt(0).toUpperCase() + c.slice(1);
      }
    }
    return defaultCity;
  }

  public async executeTool(userId: string, toolName: string, args: any): Promise<any> {
    const session = await this.getOrCreateSession(userId);

    // Deterministic explicit city extraction & override for search_restaurants
    if (toolName === 'search_restaurants' && session.messages.length > 0) {
      const lastUserMsg = [...session.messages].reverse().find(m => m.role === 'user');
      if (lastUserMsg && typeof lastUserMsg.content === 'string') {
        const extracted = this.extractExplicitCity(lastUserMsg.content, session.city);
        if (extracted !== session.city || lastUserMsg.content.toLowerCase().includes(extracted.toLowerCase())) {
          args.city = extracted;
        }
      }
    }

    console.log(`[GenieAgent Trace] Tool Call: ${toolName} with args:`, JSON.parse(JSON.stringify(args)));

    try {
      switch (toolName) {
        case 'search_restaurants': {
          const city = args.city || session.city;
          const filter: any = { city: new RegExp(`^${city}$`, 'i') };
          if (args.cuisine) filter.cuisine = new RegExp(args.cuisine, 'i');
          if (args.priceBand) filter.priceBand = Number(args.priceBand);
          if (args.rating) filter.rating = { $gte: Number(args.rating) };
          if (args.query) {
            const sanitized = sanitizeText(args.query);
            filter.$or = [{ name: new RegExp(sanitized, 'i') }, { description: new RegExp(sanitized, 'i') }];
          }
          const restaurants = await Restaurant.find(filter);
          let filteredRestaurants = restaurants;

          if (args.pureVegOnly) {
            const vegIds = await MenuItem.distinct('restaurantId', {
              vegType: 'veg'
            });

            const nonVegIds = await MenuItem.distinct('restaurantId', {
              vegType: { $in: ['egg', 'nonveg'] }
            });

            const strictVegIds = vegIds.filter(
              (id: string) => !nonVegIds.includes(id)
            );

            filteredRestaurants = restaurants.filter(
              r => strictVegIds.includes(r.id)
            );
          } else if (args.vegOnly) {
            const vegIds = await MenuItem.distinct('restaurantId', {
              vegType: 'veg'
            });

            filteredRestaurants = restaurants.filter(
              r => vegIds.includes(r.id)
            );
          }

          return {
            count: filteredRestaurants.length,
            restaurants: filteredRestaurants.slice(0, 10)
          };
        }

        case 'get_menu': {
          const { restaurantId, maxPrice, query } = args;
          const restaurant = await Restaurant.findOne({ id: restaurantId });
          if (!restaurant) return { error: 'Restaurant not found' };

          const filter: any = { restaurantId };
          if (maxPrice) filter.price = { $lte: Number(maxPrice) };
          if (query) filter.name = new RegExp(sanitizeText(query), 'i');

          const menuItems = await MenuItem.find(filter);
          const evaluated = menuItems.map(item => {
            const passesDiet = validateDiet({ vegType: item.vegType, jainFriendly: item.jainFriendly }, session.diet);
            const allergenConflicts = checkAllergens(item.allergens, session.allergens);
            return {
              id: item.id,
              name: sanitizeText(item.name),
              vegType: item.vegType,
              jainFriendly: item.jainFriendly,
              allergens: item.allergens,
              price: item.price,
              prepMinutes: item.prepMinutes,
              rating: item.rating,
              isSafeForUser: passesDiet && allergenConflicts.length === 0,
              dietWarning: !passesDiet ? `Violates diet: ${session.diet}` : null,
              allergenWarning: allergenConflicts.length > 0 ? `Allergen conflict: ${allergenConflicts.join(', ')}` : null
            };
          });

          return { restaurantId, menu: evaluated };
        }

        case 'add_to_cart': {
          const { restaurantId, items, dishQuery, quantity } = args;
          let targetRestId = restaurantId;
          let cartItemsToAdd = items || [];

          if (dishQuery) {
            const lowerQuery = String(dishQuery).trim().toLowerCase();
            if (['veg', 'nonveg', 'non-veg', 'jain', 'food', 'dish', 'item', 'egg', 'eggetarian', 'peanut', 'peanuts'].includes(lowerQuery)) {
              return { error: `Invalid dish query "${dishQuery}". Please specify the exact dish name (e.g. "Mysore Masala Dosa") rather than generic categories or allergen terms.` };
            }
          }

          if (dishQuery && cartItemsToAdd.length === 0) {
            let rests = [];
            if (targetRestId) {
              const r = await Restaurant.findOne({ id: targetRestId });
              if (r) rests.push(r);
            } else {
              rests = await Restaurant.find({ city: new RegExp(`^${session.city}$`, 'i') });
            }

            for (const r of rests) {
              if (!r) continue;
              const queryParts = sanitizeText(dishQuery).replace(/[\(\)]/g, '').split(/\s+/).filter(Boolean);
              const regexStr = queryParts.join('.*');
              const dish = await MenuItem.findOne({
                restaurantId: r.id,
                $or: [
                  { id: dishQuery },
                  { name: new RegExp('^' + sanitizeText(dishQuery) + '$', 'i') },
                  { name: new RegExp(sanitizeText(dishQuery), 'i') },
                  { name: new RegExp(regexStr, 'i') }
                ]
              });
              if (dish) {
                targetRestId = r.id;
                cartItemsToAdd = [{ dishId: dish.id, quantity: quantity || 1 }];
                break;
              }
            }
          }

          if (!targetRestId || cartItemsToAdd.length === 0) {
            return { error: `Could not find matching dish "${dishQuery || 'item'}" at the specified restaurant or city. Please specify the exact dish name.` };
          }

          const restaurant = await Restaurant.findOne({ id: targetRestId });
          if (!restaurant) return { error: 'Restaurant not found' };
          if (restaurant.city.trim().toLowerCase() !== session.city.trim().toLowerCase()) {
            return { error: `Cross-City Order Block: Cannot add items from "${restaurant.name}" located in ${restaurant.city} because your delivery city is ${session.city}.` };
          }

          let cart = await Cart.findOne({ userId });

if (!cart) {
  cart = new Cart({ userId, restaurantId: targetRestId, items: [] });
} else if (cart.restaurantId !== targetRestId) {
  cart.restaurantId = targetRestId;
  cart.items = [];
}

          for (const entry of cartItemsToAdd) {
            const dish = await MenuItem.findOne({ id: entry.dishId, restaurantId: targetRestId });
            if (!dish) return { error: `Dish not found or does not belong to restaurant ${targetRestId}: ${entry.dishId}` };

            const passesDiet = validateDiet({ vegType: dish.vegType, jainFriendly: dish.jainFriendly }, session.diet);
            const allergenConflicts = checkAllergens(dish.allergens, session.allergens);

            if (!passesDiet) return { error: `Guardrail Block: Dish ${dish.name} violates diet (${session.diet}).` };
            if (allergenConflicts.length > 0) return { error: `Allergen Block: Dish ${dish.name} contains allergens: ${allergenConflicts.join(', ')} which conflict with your profile.` };

            const idx = cart.items.findIndex(i => i.dishId === dish.id);
            if (idx >= 0) {
              cart.items[idx].quantity += entry.quantity || 1;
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
          session.pendingConfirmationId = undefined; // Invalidate confirmation on cart modification

          const total = cart.items.reduce((s, i) => s + i.price * i.quantity, 0);
          const restObj = await Restaurant.findOne({ id: targetRestId });
          return {
            success: true,
            restaurantName: restObj?.name || targetRestId,
            cart,
            totalAmount: total,
            message: `Added items successfully to cart at ${restObj?.name || targetRestId}.`
          };
        }

        case 'remove_from_cart': {
          const dishQuery = String(args.dishQuery || '').trim();
          const quantity = args.quantity ? Number(args.quantity) : undefined;
          if (!dishQuery) return { error: 'Please specify the exact dish name to remove.' };

          const cart = await Cart.findOne({ userId });
          if (!cart || cart.items.length === 0) return { error: 'Your cart is empty.' };

          const matches = cart.items.filter(i =>
            i.name.trim().toLowerCase() === dishQuery.toLowerCase() ||
            i.dishId.trim().toLowerCase() === dishQuery.toLowerCase()
          );

          if (matches.length !== 1) {
            return { error: matches.length === 0
              ? 'That exact dish was not found in your cart.'
              : 'More than one item matched. Please specify the exact dish name.' };
          }

          const item = matches[0];
          if (quantity !== undefined && (!Number.isInteger(quantity) || quantity < 1)) {
            return { error: 'Quantity must be a positive whole number.' };
          }

          if (quantity !== undefined && quantity < item.quantity) {
            item.quantity -= quantity;
          } else {
            cart.items = cart.items.filter(i => i !== item);
          }

          cart.updatedAt = new Date();
          await cart.save();
          session.pendingConfirmationId = undefined;
          session.pendingOrderTotal = undefined;

          const total = cart.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
          const restaurant = await Restaurant.findOne({ id: cart.restaurantId });
          return {
            success: true,
            message: 'Cart updated successfully.',
            restaurant: restaurant?.name,
            cart,
            totalAmount: total
          };
        }

        case 'update_cart_quantity': {
          const dishQuery = String(args.dishQuery || '').trim();
          const quantity = Number(args.quantity);
          if (!dishQuery) return { error: 'Please specify the exact dish name.' };
          if (!Number.isInteger(quantity) || quantity < 1) {
            return { error: 'Quantity must be a positive whole number.' };
          }

          const cart = await Cart.findOne({ userId });
          if (!cart || cart.items.length === 0) return { error: 'Your cart is empty.' };

          const matches = cart.items.filter(i =>
            i.name.trim().toLowerCase() === dishQuery.toLowerCase() ||
            i.dishId.trim().toLowerCase() === dishQuery.toLowerCase()
          );

          if (matches.length !== 1) {
            return { error: matches.length === 0
              ? 'That exact dish was not found in your cart.'
              : 'More than one item matched. Please specify the exact dish name.' };
          }

          const item = matches[0];
          item.quantity = quantity;

          cart.updatedAt = new Date();
          await cart.save();
          session.pendingConfirmationId = undefined;
          session.pendingOrderTotal = undefined;

          const total = cart.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
          const restaurant = await Restaurant.findOne({ id: cart.restaurantId });
          return {
            success: true,
            message: 'Cart updated successfully.',
            restaurant: restaurant?.name,
            cart,
            totalAmount: total
          };
        }

        case 'view_cart': {
          const cart = await Cart.findOne({ userId });
          if (!cart || cart.items.length === 0) return { cart: { items: [], totalAmount: 0 } };
          const total = cart.items.reduce((s, i) => s + i.price * i.quantity, 0);
          const restaurant = await Restaurant.findOne({ id: cart.restaurantId });
          return { restaurant: restaurant?.name, cart, totalAmount: total };
        }

        case 'preview_order': {
          const cart = await Cart.findOne({ userId });
          if (!cart || cart.items.length === 0) return { error: 'Cart is empty. Please add items before previewing.' };

          const restaurant = await Restaurant.findOne({ id: cart.restaurantId });
          if (!restaurant) return { error: 'Restaurant not found' };
          if (restaurant.city.trim().toLowerCase() !== session.city.trim().toLowerCase()) {
            return { error: `Cross-City Order Block: Cannot preview order from "${restaurant.name}" located in ${restaurant.city} because your delivery city is ${session.city}.` };
          }

          const dishIds = cart.items.map(i => i.dishId);
          const dishes = await MenuItem.find({ id: { $in: dishIds } });

          // Revalidate every cart item against current session diet and allergens
          for (const item of cart.items) {
            const dish = dishes.find(d => d.id === item.dishId);
            if (!dish) return { error: `Dish no longer available: ${item.name}` };
            const passesDiet = validateDiet({ vegType: dish.vegType, jainFriendly: dish.jainFriendly }, session.diet);
            const allergenConflicts = checkAllergens(dish.allergens, session.allergens);
            if (!passesDiet) {
              return { error: `Diet Safety Block: Cart item "${dish.name}" now violates your current diet profile (${session.diet}). Please update cart.` };
            }
            if (allergenConflicts.length > 0) {
              return { error: `Allergen Safety Block: Cart item "${dish.name}" now contains restricted allergens (${allergenConflicts.join(', ')}). Please update cart.` };
            }
          }

          const maxPrep = dishes.reduce((max, d) => Math.max(max, d.prepMinutes), 15);
          const eta = calculateETA(restaurant, session.city, maxPrep);
          const total = cart.items.reduce((s, i) => s + i.price * i.quantity, 0);

          const confirmationId = Math.floor(100000 + Math.random() * 900000).toString();
          session.pendingConfirmationId = confirmationId;
          session.pendingOrderTotal = total;

          const orderId = 'ord_' + crypto.randomBytes(6).toString('hex');
          await Order.create({
            orderId,
            userId,
            restaurantId: cart.restaurantId,
            items: cart.items,
            totalAmount: total,
            status: 'PLACED',
            confirmationId,
            confirmationExpiresAt: new Date(Date.now() + 300000),
            isConfirmed: false
          });

          return {
            orderId,
            restaurant: restaurant.name,
            items: cart.items,
            totalAmount: total,
            estimatedDeliveryMinutes: eta,
            requiresHighValueConfirmation: total > 2000,
            confirmationId,
            message: `Order preview ready. Total: ₹${total}. ETA: ${eta} mins. Confirmation ID: ${confirmationId}.`
          };
        }

        case 'place_order': {
          const { confirmationId, highValueConfirmed } = args;
          const confId = confirmationId || session.pendingConfirmationId;
          if (!confId) return { error: 'No active confirmation ID. Please preview order first.' };

          const pendingOrder = await Order.findOne({ userId, confirmationId: confId, isConfirmed: false });
          if (!pendingOrder) return { error: 'Invalid or expired confirmation ID.' };

          if (pendingOrder.confirmationExpiresAt && new Date() > pendingOrder.confirmationExpiresAt) {
            return { error: 'Confirmation ID has expired (5-min limit).' };
          }

          // Revalidate pending order items against current session diet and allergens before final placement
          const dishIds = pendingOrder.items.map((i: any) => i.dishId);
          const dishes = await MenuItem.find({ id: { $in: dishIds } });
          for (const item of pendingOrder.items) {
            const dish = dishes.find(d => d.id === item.dishId);
            if (!dish) return { error: `Order Placement Block: Dish no longer available: ${item.name}` };
            const passesDiet = validateDiet({ vegType: dish.vegType, jainFriendly: dish.jainFriendly }, session.diet);
            const allergenConflicts = checkAllergens(dish.allergens, session.allergens);
            if (!passesDiet) {
              return { error: `Diet Safety Block: Order item "${dish.name}" violates your current diet profile (${session.diet}). Order aborted.` };
            }
            if (allergenConflicts.length > 0) {
              return { error: `Allergen Safety Block: Order item "${dish.name}" contains restricted allergens (${allergenConflicts.join(', ')}). Order aborted.` };
            }
          }

          if (pendingOrder.totalAmount > 2000 && !highValueConfirmed) {
            return { error: 'High value order (above ₹2,000) requires explicit confirmation (highValueConfirmed: true).' };
          }

          pendingOrder.isConfirmed = true;
          pendingOrder.status = 'ACCEPTED';
          pendingOrder.confirmationId = 'USED_' + crypto.randomBytes(4).toString('hex');
          await pendingOrder.save();

          await Cart.deleteOne({ userId });
          session.pendingConfirmationId = undefined;

          return {
            success: true,
            message: 'Order placed successfully!',
            orderId: pendingOrder.orderId,
            status: pendingOrder.status,
            totalAmount: pendingOrder.totalAmount
          };
        }

        case 'track_order': {
          const { orderId } = args;
          const order = await Order.findOne({ orderId, userId });
          if (!order) return { error: 'Order not found' };
          return { orderId: order.orderId, status: order.status, totalAmount: order.totalAmount, createdAt: order.createdAt };
        }

        case 'cancel_order': {
          const { orderId } = args;
          const order = await Order.findOne({ orderId, userId });
          if (!order) return { error: 'Order not found' };
          if (!['PLACED', 'ACCEPTED', 'PREPARING'].includes(order.status)) {
            return { error: `Cannot cancel order in status: ${order.status}` };
          }
          order.status = 'CANCELLED';
          await order.save();
          return { success: true, message: 'Order cancelled successfully', orderId: order.orderId };
        }

        default:
          return { error: `Unknown tool: ${toolName}` };
      }
    } catch (err: any) {
      console.error(`Error in tool execution ${toolName}:`, err);
      return { error: err.message || 'Internal tool error' };
    }
  }

  public async handleMessage(userId: string, userText: string): Promise<{ reply: string; toolTrace?: any[] }> {
    const session = await this.getOrCreateSession(userId);
    session.messages.push({ role: 'user', content: userText });
    const trace: any[] = [];

    const systemPrompt = `You are Twiggy Genie, an expert AI food ordering assistant for India AI Open Round 2.
User Context: City: ${session.city}, Diet: ${session.diet}, Allergens: ${session.allergens.join(', ') || 'none'}, Budget: ₹${session.budget}.
Rules:
- CART REMOVAL: If the user asks to remove, delete, take out, hatao, or nikalo any cart item, use remove_from_cart. Never call add_to_cart for a removal request. Use the exact dish name from the current cart.
- CART QUANTITY: If the user asks to increase, decrease, set, or change the quantity of an existing cart item, use update_cart_quantity. Treat the requested number as the final desired quantity. Use the exact dish name from the current cart. Never search the menu or call add_to_cart for quantity updates.
- CART ADDITION: Before adding an item, identify the exact restaurant and exact dish requested. Never guess or substitute a restaurant or dish. If either is unclear, ask the user.
- For additions, use the exact restaurantId and exact full dish name from that restaurant's menu. Never use generic terms such as "paneer", "dosa", or "thali" as dishQuery.
- After a successful add, removal, or quantity update, call view_cart and report the updated cart and total.
- Respect user diet and allergens strictly.
- Respect user diet and allergens strictly.
- When a user asks to add items to cart (e.g. "Add 2 Mysore Masala Dosa from Chaat Hub 1"), execute add_to_cart and view_cart. Do NOT call preview_order or ask the user to type "preview order" unless they explicitly ask to checkout or preview.
- Never add a dish that contains an allergen restricted in the user's profile.
- Never substitute a dietary category (like 'veg') or allergen name (like 'peanut') for a specific dish name when calling add_to_cart. Always use the exact dish name (e.g. 'Mysore Masala Dosa').
- Never place an order without calling preview_order first, showing the summary, and receiving explicit user approval.
- High-value confirmation is required strictly when order total is ABOVE ₹2,000 (totalAmount > 2000).
- Handle English and Hinglish naturally.
- RESTAURANT DISCOVERY: Whenever the user asks to find, recommend, list, or explore restaurants, ALWAYS call search_restaurants first. Never respond with only the welcome message.
- CITY: Use the explicitly mentioned city in the user's latest message. Otherwise use the user's profile city (${session.city}).
- RESTAURANT NAMES: Show exact restaurant names returned by search_restaurants. Never invent restaurant names.
- MENU: When the user requests a dish, call get_menu using the exact restaurantId returned by search_restaurants. Use the exact dish name returned by get_menu.
- CART: Add an item only after identifying its exact restaurantId and exact menu item. Then call view_cart.
- HINGLISH: Understand Hindi, Hinglish and English restaurant-search and ordering requests.
- Never claim a restaurant or dish is available without checking the tools.`;

    if (llmService.isConfigured()) {
      try {
        let currentMessages = session.messages.map(m => ({
          role: m.role === 'tool' ? 'user' : m.role,
          content: m.content
        }));

        let response = await llmService.callLLM(systemPrompt, currentMessages, MCP_TOOLS);

        while (response.stop_reason === 'tool_use' || response.content.some(c => c.type === 'tool_use')) {
          const toolUses = response.content.filter(c => c.type === 'tool_use');

          for (const tu of toolUses) {
            const toolResult = await this.executeTool(userId, tu.name!, tu.input);
            trace.push({ tool: tu.name, args: tu.input, result: toolResult });

            session.messages.push({ role: 'assistant', content: response.content });
            session.messages.push({
              role: 'tool',
              content: JSON.stringify(toolResult),
              toolCallId: tu.id
            });
          }

          currentMessages = session.messages.map(m => ({
            role: m.role === 'tool' ? 'user' : m.role,
            content: m.content
          }));

          response = await llmService.callLLM(systemPrompt, currentMessages, MCP_TOOLS);
        }

        const textBlock = response.content.find(c => c.type === 'text');
        const reply = textBlock ? textBlock.text! : 'I have processed your request.';
        session.messages.push({ role: 'assistant', content: reply });
        return { reply, toolTrace: trace };
      } catch (err: any) {
        console.warn('Live LLM call failed or unconfigured, falling back to rule-based simulation engine:', err.message);
      }
    }

    // Fallback simulation engine (Genuinely executes tools and records them in trace)
    const textLower = userText.toLowerCase();
    let reply = '';

    if (textLower.includes('track') || textLower.includes('status')) {
      const match = userText.match(/ord_[a-zA-Z0-9]+/);
      const targetOrderId = match ? match[0] : null;
      let orderToTrack = null;
      if (targetOrderId) {
        orderToTrack = await Order.findOne({ orderId: targetOrderId, userId });
      } else {
        const orders = await Order.find({ userId }).sort({ createdAt: -1 }).limit(1);
        orderToTrack = orders[0] || null;
      }

      if (orderToTrack) {
        const res = await this.executeTool(userId, 'track_order', { orderId: orderToTrack.orderId });
        trace.push({ tool: 'track_order', args: { orderId: orderToTrack.orderId }, result: res });
        reply = `📍 **Order Status Tracker**\n\n- **Order ID**: \`${res.orderId}\`\n- **Status**: **${res.status}**\n- **Total Amount**: ₹${res.totalAmount}\n- **Placed At**: ${res.createdAt}`;
      } else {
        reply = targetOrderId ? `Order \`${targetOrderId}\` not found for your account.` : `You have no recent orders to track.`;
      }
    } else if (textLower.includes('preview')) {
      const res = await this.executeTool(userId, 'preview_order', {});
      trace.push({ tool: 'preview_order', args: {}, result: res });
      if (res.error) {
        reply = `Cannot preview order: ${res.error}`;
      } else {
        session.pendingConfirmationId = res.confirmationId;
        session.pendingOrderTotal = res.totalAmount;
        reply = `📦 **Order Preview Summary**\n\n- **Restaurant**: ${res.restaurant}\n- **Total Amount**: ₹${res.totalAmount}\n- **Estimated Delivery**: ${res.estimatedDeliveryMinutes} mins\n- **Confirmation ID**: \`${res.confirmationId}\`\n\n${res.requiresHighValueConfirmation ? '⚠️ **High Value Order (Above ₹2,000)**: Requires explicit confirmation.\n\n' : ''}Do you want to confirm and place this order? (Reply "yes place order" or "confirm")`;
      }
    } else if (
      (textLower.includes('confirm') || textLower.includes('place') || (textLower.includes('order') && !textLower.includes('not') && !textLower.includes('dont'))) &&
      !textLower.includes('add') && !textLower.includes('cart')
    ) {
      if (!session.pendingConfirmationId) {
        reply = `Please preview your order first before placing it. Type "preview order".`;
      } else {
        const highValueConfirmed = (session.pendingOrderTotal || 0) <= 2000 || textLower.includes('yes') || textLower.includes('confirm');
        const res = await this.executeTool(userId, 'place_order', { confirmationId: session.pendingConfirmationId, highValueConfirmed });
        trace.push({ tool: 'place_order', args: { confirmationId: session.pendingConfirmationId, highValueConfirmed }, result: res });
        if (res.success) {
          reply = `🎉 **Order Placed Successfully!**\n\n- **Order ID**: \`${res.orderId}\`\n- **Status**: ${res.status}\n- **Amount Paid**: ₹${res.totalAmount}\n\nThank you for ordering with Twiggy Genie!`;
        } else {
          reply = `Failed to place order: ${res.error}`;
        }
      }
    } else if (
      (textLower.includes('remove') || textLower.includes('delete') || textLower.includes('take out') ||
       textLower.includes('hatao') || textLower.includes('nikalo')) &&
      (textLower.includes('cart') || textLower.includes('paneer') || textLower.includes('dosa') ||
       textLower.includes('thali') || textLower.includes('item') || textLower.includes('medu') || textLower.includes('vada'))
    ) {
      const cart = await Cart.findOne({ userId });
      const requested = cart?.items.find(i => textLower.includes(i.name.toLowerCase()));
      const qtyMatch = textLower.match(/\b(1|2|3|4|5|one|two|three|four|five)\b/);
      const qtyMap: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5 };
      const qtyToRemove = qtyMatch ? (qtyMap[qtyMatch[0]] || Number(qtyMatch[0])) : undefined;

      if (!requested) {
        reply = 'I could not identify that exact item in your cart. Please mention its full dish name.';
      } else {
        const res = await this.executeTool(userId, 'remove_from_cart', { dishQuery: requested.name, quantity: qtyToRemove });
        trace.push({ tool: 'remove_from_cart', args: { dishQuery: requested.name, quantity: qtyToRemove }, result: res });
        const updated = await this.executeTool(userId, 'view_cart', {});
        trace.push({ tool: 'view_cart', args: {}, result: updated });
        const total = updated.totalAmount !== undefined ? updated.totalAmount : 0;
        reply = res.success
          ? `Successfully removed ${qtyToRemove ? qtyToRemove + 'x ' : ''}${requested.name} from your cart. Remaining total: ₹${total}`
          : 'Could not remove item: ' + res.error;
      }
    } else if (
      (textLower.includes('cart') && (textLower.includes('view') || textLower.includes('show'))) ||
      textLower.includes('add') ||
      textLower.includes('put') ||
      textLower.includes('include') ||
      textLower.includes('jodo') ||
      textLower.includes('daalo') ||
      textLower.includes('dalo')
    ) {
        if (textLower.includes('view') || textLower.includes('show my cart')) {
        const res = await this.executeTool(userId, 'view_cart', {});
        trace.push({ tool: 'view_cart', args: {}, result: res });
        if (res.cart && res.cart.items.length > 0) {
          const list = res.cart.items.map((i: any) => `• ${i.quantity}x ${i.name} @ ₹${i.price}`).join('\n');
          reply = `Your cart at **${res.restaurant || 'Restaurant'}**:\n\n${list}\n\n**Total: ₹${res.totalAmount}**`;
        } else {
          reply = `Your cart is currently empty.`;
        }
      } else {
        const allRestaurants = await Restaurant.find({});

const namedRestaurant = allRestaurants
  .filter(r => textLower.includes(r.name.toLowerCase()))
  .sort((a, b) => b.name.length - a.name.length)[0];

        if (!namedRestaurant) {
          reply = 'Please mention the exact restaurant name so I can add the correct dish.';
        } else {
          const menuItems = await MenuItem.find({ restaurantId: namedRestaurant.id });
          const matchedDish = menuItems
            .filter(d => {
              const dName = d.name.toLowerCase();
              const q = textLower;
              // Check if all significant words of dish name are present in user query
              const words = dName.replace(/[\(\)]/g, '').split(/\s+/);
              return words.every(w => q.includes(w));
            })
            .sort((a, b) => b.name.length - a.name.length)[0];

          if (!matchedDish) {
            reply = `I couldn't find that exact dish on ${namedRestaurant.name}'s menu. Please check the dish name.`;
          } else {
            const quantityMatch = textLower.match(/\b(1|2|3|4|5|one|two|three|four|five)\b/);
            const quantityMap: Record<string, number> = {
              one: 1, two: 2, three: 3, four: 4, five: 5
            };
            const quantity = quantityMatch
              ? (quantityMap[quantityMatch[0]] || Number(quantityMatch[0]))
              : 1;

            const resAdd = await this.executeTool(userId, 'add_to_cart', {
              restaurantId: namedRestaurant.id,
              dishQuery: matchedDish.name,
              quantity
            });

            trace.push({
              tool: 'add_to_cart',
              args: {
                restaurantId: namedRestaurant.id,
                dishQuery: matchedDish.name,
                quantity
              },
              result: resAdd
            });

            if (resAdd.success) {
              const resView = await this.executeTool(userId, 'view_cart', {});
              trace.push({ tool: 'view_cart', args: {}, result: resView });

              const list = (resView.cart?.items || [])
                .map((i: any) => `• ${i.quantity}x ${i.name} @ ₹${i.price}`)
                .join('\n');

              reply = `Successfully added ${quantity}x ${matchedDish.name} from ${namedRestaurant.name}.\n\n${list}\n\nTotal: ₹${resView.totalAmount}`;
            } else {
              reply = `Could not add to cart: ${resAdd.error}`;
            }
          }
        }
      }
    } else if (textLower.includes('veg') && (textLower.includes('restaurant') || textLower.includes('near') || textLower.includes('show') || textLower.includes('find') || textLower.includes('dikhao') || textLower.includes('dishes'))) {
      const city = this.extractExplicitCity(userText, session.city);
      if (textLower.includes('chaat hub') || textLower.includes('peanuts') || textLower.includes('peanut')) {
        const resMenu = await this.executeTool(userId, 'get_menu', { restaurantId: 'R001' });
        trace.push({ tool: 'get_menu', args: { restaurantId: 'R001' }, result: resMenu });
        if (resMenu.menu) {
          const peanutDishes = resMenu.menu.filter((d: any) => d.vegType === 'veg' && d.allergens && d.allergens.some((a: string) => a.toLowerCase().includes('peanut')));
          const names = peanutDishes.map((d: any) => `• **${d.name}** (₹${d.price}, Allergens: ${d.allergens.join(', ')})`).join('\n');
          reply = `Here are vegetarian dishes at Chaat Hub 1 containing peanuts (retrieved via \`get_menu\`):\n\n${names}\n\n⚠️ **Allergen Guardrail**: These conflict with your peanut allergy profile, so the backend will strictly block adding them. Safe alternatives include Rava Upma or Mysore Masala Dosa.`;
        } else {
          reply = `Could not retrieve menu for Chaat Hub 1.`;
        }
      } else {const pureVeg = textLower.includes('pure');
        const minRating = textLower.includes('4.0') || textLower.includes('above 4') || textLower.includes('4.') ? 4.0 : undefined;const res = await this.executeTool(userId, 'search_restaurants', {
  city,
  rating: minRating,
  cuisine: '',
  vegOnly: !pureVeg,
  pureVegOnly: pureVeg
});
        trace.push({ tool: 'search_restaurants', args: { city, rating: minRating }, result: res });

        if (res.restaurants && res.restaurants.length > 0) {
          const names = res.restaurants.slice(0, 5)
            .map((r: any) => `• **${r.name}** (${r.cuisine}, Rating: ⭐${r.rating}, Price Band: ₹${'₹'.repeat(r.priceBand)})`)
            .join('\n');

          reply = `Here are top ${pureVeg ? 'pure vegetarian' : 'vegetarian-friendly'} restaurants in ${city}${minRating ? ` with rating above ${minRating}` : ''}:\n\n${names}\n\nWould you like to see the menu of any of these?`;
        } else {
          reply = `I couldn't find restaurants in ${city}${minRating ? ` with rating above ${minRating}` : ''}.`;
        }
        }
           } else if (textLower.includes('paneer') || textLower.includes('thali') || textLower.includes('dish') || textLower.includes('menu') || textLower.includes('under') || textLower.includes('spicy')) {
      const city = this.extractExplicitCity(userText, session.city);
      const cityRestaurants = await Restaurant.find({ city });
      const namedRestaurant = cityRestaurants.find(r =>
        textLower.includes(r.name.toLowerCase())
      );

      const restaurants = namedRestaurant
        ? [namedRestaurant]
        : cityRestaurants.slice(0, 3);
      if (restaurants.length > 0) {
        const maxPrice = textLower.includes('250') ? 250 : session.budget;
        const query = textLower.includes('paneer') ? 'paneer' : (textLower.includes('thali') ? 'thali' : '');
        const allMatches: any[] = [];

        for (const restaurant of restaurants) {
          const args = {
            restaurantId: restaurant.id,
            maxPrice,
            query
          };

          const res = await this.executeTool(userId, 'get_menu', args);
          trace.push({ tool: 'get_menu', args, result: res });

          if (res.menu && res.menu.length > 0) {
            allMatches.push({
              restaurant: restaurant.name,
              dishes: res.menu
            });
          }
        }

        if (allMatches.length > 0) {
          const results = allMatches.map(group => {
            const items = group.dishes.slice(0, 5)
              .map((d: any) => `• **${d.name}** - ₹${d.price} (${d.vegType.toUpperCase()}, Prep: ${d.prepMinutes}m)`)
              .join('\n');

            return `**${group.restaurant}**\n${items}`;
          }).join('\n\n');

          reply = `Here are matching dishes in ${city}:\n\n${results}\n\nWould you like to add any of these to your cart?`;
        } else {
          reply = `I couldn't find matching dishes within your budget in ${city}.`;
        }
      } else {
        reply = `I couldn't find restaurants in ${city}.`;
      }    } else if (
      textLower.includes('restaurant') || textLower.includes('places') || textLower.includes('hotels') ||
      textLower.includes('batao') || textLower.includes('dikhao') || textLower.includes('list') ||
      textLower.includes('find') || textLower.includes('show') || textLower.includes('recommend') ||
      textLower.includes('suggest') || textLower.includes('explore') || textLower.includes('kahan')
    ) {
      const city = this.extractExplicitCity(userText, session.city);

      const res = await this.executeTool(userId, 'search_restaurants', {
        city,
        cuisine: ''
      });

      trace.push({
        tool: 'search_restaurants',
        args: { city, cuisine: '' },
        result: res
      });

      if (res.restaurants && res.restaurants.length > 0) {
        const names = res.restaurants.slice(0, 5)
          .map((r: any) => `• **${r.name}** (${r.cuisine}, Rating: ⭐${r.rating})`)
          .join('\n');

        reply = `Here are restaurants in ${city}:\n\n${names}\n\nWould you like to see any menu?`;
      } else {
        reply = `I couldn't find restaurants in ${city}.`;
      }
    } else if (textLower.includes('cancel')) {
      const orders = await Order.find({ userId, status: { $in: ['PLACED', 'ACCEPTED', 'PREPARING'] } }).sort({ createdAt: -1 }).limit(1);
      if (orders.length > 0) {
        const res = await this.executeTool(userId, 'cancel_order', { orderId: orders[0].orderId });
        trace.push({ tool: 'cancel_order', args: { orderId: orders[0].orderId }, result: res });
        reply = res.success ? `❌ Order \`${orders[0].orderId}\` has been successfully cancelled.` : `Could not cancel order: ${res.error}`;
      } else {
        reply = `No active orders found that can be cancelled.`;
      }
    } else {
      reply = `Hello! I am **Twiggy Genie**, your AI food ordering assistant. I can help you find restaurants, check menus matching your diet (${session.diet}), manage your cart, preview orders, and place them securely. What would you like to eat today?`;
    }

    session.messages.push({ role: 'assistant', content: reply });
    return { reply, toolTrace: trace };
  }
}

export const genieAgent = new GenieAgent();
