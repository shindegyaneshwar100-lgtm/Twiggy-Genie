# Twiggy Genie — System Architecture

## 🏛️ Architecture Overview

```text
┌────────────────────────────────────────────────────────┐
│                   Genie AI Agent                       │
│  (Multi-turn LLM Orchestration & Natural Language)     │
└───────────────┬────────────────────────┬───────────────┘
                │                        │
                ▼                        ▼
┌───────────────────────────┐    ┌───────────────────────────────┐
│     REST API Endpoints    │    │   Official MCP Server (/mcp)  │
│  (Restaurants, Menu, Cart)│    │   (Streamable HTTP Transport) │
└───────────────┬───────────┘    └───────────────┬───────────────┘
                │                                │
                └───────────────┬────────────────┘
                                │
                                ▼
┌────────────────────────────────────────────────────────┐
│              Guardrail & Security Engine               │
│  (Diet Validation, Allergen Checks, Prompt Sanitization)│
└───────────────┬────────────────────────┬───────────────┘
                │                        │
                ▼                        ▼
┌───────────────────────────┐    ┌───────────────────────────────┐
│     Mongoose Models       │    │     Official Dataset          │
│(User, Restaurant, MenuItem)│    │   (120 Restaurants, 3k Dishes)│
└───────────────────────────┘    └───────────────────────────────┘
```

---

## 🗄️ 1. Core Data Models (Mongoose Schemas)

### User Model (`User.ts`)
- `userId`: Unique string identifier (`u_...`).
- `tokenHash`: SHA-256 hashed bearer authentication token.
- `city`: Default user delivery city (e.g., `Hyderabad`, `Bengaluru`).
- `diet`: Dietary preference (`veg`, `jain`, `eggetarian`, `nonveg`).
- `allergens`: Array of restricted allergen strings (e.g., `["peanut"]`).
- `defaultBudget`: Default budget limit (default: `1000`).

### Restaurant Model (`Restaurant.ts`)
- `id`: Unique restaurant ID (`R001`, `R046`, etc.).
- `name`: Restaurant name.
- `city`: Operating city.
- `cuisine`: Primary cuisine category.
- `description`: Restaurant description and highlights.
- `lat` / `lng`: Geo-coordinates for dynamic ETA calculation.
- `rating`: Customer rating (float).
- `isOpen`: Operating status boolean.
- `priceBand`: Price tier (1 to 4).

### MenuItem Model (`MenuItem.ts`)
- `id`: Unique dish ID (`D0001`, `D1139`, etc.).
- `restaurantId`: Parent restaurant reference.
- `name`: Dish name and variant (e.g., `Millet Khichdi (Large)`).
- `vegType`: `veg`, `egg`, or `nonveg`.
- `jainFriendly`: Boolean indicator.
- `spiceLevel`: Integer spice rating (0 to 4).
- `allergens`: Array of allergen tags.
- `price`: Price in INR (`₹`).
- `prepMinutes`: Preparation time in minutes.

### Cart Model (`Cart.ts`)
- `userId`: Unique user reference (ensuring 1 cart per user).
- `restaurantId`: Active restaurant locking (single-restaurant cart policy).
- `items`: Array of cart items (`dishId`, `name`, `price`, `quantity`).
- `updatedAt`: Last modification timestamp.

### Order Model (`Order.ts`)
- `orderId`: Unique order reference (`ord_...`).
- `userId`: Buyer reference.
- `restaurantId`: Vendor reference.
- `items`: Ordered items snapshot.
- `totalAmount`: Total price in INR.
- `status`: Lifecycle state (`PLACED`, `ACCEPTED`, `PREPARING`, `OUT_FOR_DELIVERY`, `DELIVERED`, `CANCELLED`).
- `confirmationId`: Single-use 6-digit confirmation code.
- `confirmationExpiresAt`: 5-minute expiration timestamp.
- `isConfirmed`: Boolean fulfillment approval status.

---

## 🤖 2. API, MCP, & AI Tool-Calling Flow
1. **Request Reception**: Clients (React frontend or MCP clients) invoke REST endpoints (`/api/chat`, `/api/restaurants`, `/api/menu`, `/api/cart`) or send JSON-RPC requests to `/mcp`.
2. **Authentication**: Requests are authenticated via `Bearer` tokens, which are hashed with SHA-256 (`tokenHash`) and verified against the `User` collection.
3. **Agent & LLM Orchestration**: The `GenieAgent` (`genieAgent.ts`) coordinates with `llmService.ts` to process multi-turn conversations in English or Hinglish.
4. **Tool Execution**: The LLM emits structured tool calls (`search_restaurants`, `get_menu`, `add_to_cart`, `remove_from_cart`, `update_cart_quantity`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`).
5. **Guardrail Enforcement**: All tool inputs and cart modifications pass through `guardrailEngine.ts` to validate diet compliance, allergen safety, cross-city blocks, and budget limits.
6. **Database Persistence**: Validated operations update MongoDB models (`Cart`, `Order`) and return JSON responses.

---

## ⚖️ 3. Architecture Trade-Offs & Design Decisions
- **Rule-Based Fallback Simulation**: To guarantee robust offline evaluations and automated testability even without live Anthropic/OpenAI API keys, a comprehensive rule-based simulation engine mirrors the exact tool-dispatch behavior.
- **Single-Restaurant Cart Enforcement**: Preventing multi-restaurant cart mixing simplifies kitchen dispatch logistics and mirrors top-tier food delivery platform conventions.
- **SHA-256 Token Hashing**: Storing token hashes instead of raw bearer tokens prevents plaintext credential exposure in the database.
