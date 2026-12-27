# Twiggy Genie — AI Food Ordering Platform & MCP Server

**Competition**: India AI Open – Round 2  
**Project**: Twiggy Genie (Advanced AI-Powered Food Ordering Assistant & MCP Server)  

---

## 🚀 Overview
Twiggy Genie is an enterprise-grade, secure, AI-powered food ordering platform built for India AI Open Round 2. It features a robust TypeScript/Node.js backend, official MCP Remote Streamable HTTP transport (`/mcp`), strict security guardrails, per-user session isolation, and a genuine LLM-powered conversational agent supporting natural language food discovery in English and Hinglish.

---

## 🛠️ Tech Stack
- **Backend**: Node.js, Express, TypeScript, Mongoose
- **Frontend**: React, Vite, TypeScript, Tailwind CSS
- **Database**: MongoDB (with embedded `MongoMemoryServer` fallback for local testing)
- **Protocol**: Model Context Protocol (MCP) over Remote Streamable HTTP (`/mcp`)
- **AI & LLM Integration**: Provider-independent LLM Service supporting Anthropic Claude and OpenAI-compatible models
- **Security**: SHA-256 token hashing, strict diet & allergen guardrails, prompt injection sanitization, single-use confirmation IDs, and ₹2,000 high-value order confirmation threshold.

---

## ⚙️ Environment Variables
Create a `.env` file inside `server/` following the template provided in `server/.env.example`:

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/twiggy_genie
LLM_PROVIDER=anthropic
ANTHROPIC_API_KEY=your_anthropic_api_key_here
MODEL_NAME=claude-3-5-sonnet-20241022
```

---

## 📦 Local Setup & Installation

### 1. Server Setup
```bash
cd server
npm install
# Configure your .env file (see server/.env.example)
npm run seed  # Seeds MongoDB with 120 restaurants and 3,000+ dishes
npm run dev   # Starts backend and MCP server on port 5000
```

### 2. Client Setup
```bash
cd client
npm install
npm run dev   # Starts Vite development server
```

---

## 🧪 Testing & Verification

### Automated Backend Tests
Run the test scripts from the `server/` directory:
- **Guardrail Unit Tests**:
  ```bash
  npx tsx src/tests/guardrailUnit.ts
  ```
- **Business Logic & Security Unit Tests**:
  ```bash
  npx tsx src/tests/businessLogicUnit.ts
  ```
- **Genie AI Agent & Security Integration Tests**:
  ```bash
  npx tsx src/tests/agentTests.ts
  ```

---

## 📊 Feature Status Table

| Feature / Capability | Status | Description |
| :--- | :--- | :--- |
| **Restaurant Discovery** | Working | Search by city, cuisine, price band, rating, or natural language query (English/Hinglish). |
| **Menu & Guardrails** | Working | Filter dishes by diet (`veg`, `jain`, `eggetarian`, `nonveg`) and strict allergen checking. |
| **Cart Management** | Working | Add items, view cart, update quantities (`update_cart_quantity`), and partial/full removal. |
| **Order Preview & ETA** | Working | Dynamic ETA calculation based on restaurant coordinates, city traffic, and max prep time. |
| **Secure Checkout** | Working | Single-use 6-digit confirmation IDs (5-min expiry), ₹2,000 high-value order confirmation threshold. |
| **MCP Server (`/mcp`)** | Working | Remote Streamable HTTP transport exposing all 9 tools to MCP clients. |
| **React Frontend UI** | Working | Interactive chat interface, restaurant explorer, menu viewer, and live cart management. |

---

## 🤖 AI Usage Log
During the development and debugging of Twiggy Genie for India AI Open Round 2:
- **Architecture & Tool Design**: AI assisted in architecting the Model Context Protocol (MCP) Streamable HTTP transport layer and multi-turn tool-dispatch loop in `genieAgent.ts`.
- **Guardrails & Security**: AI helped formulate strict validation rules for diet verification, allergen filtering, and cross-city ordering blocks.
- **Debugging & Edge Cases**: AI aided in resolving variant disambiguation (`Millet Khichdi (Large)` vs `(Combo)`), fallback simulation edge cases, and per-user cart isolation consistency.
