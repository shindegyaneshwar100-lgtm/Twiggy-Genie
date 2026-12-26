# Twiggy Genie — AI Food Ordering Platform & MCP Server

**Competition**: India AI Open – Round 2  
**Project**: Twiggy Genie (Advanced AI-Powered Food Ordering Assistant & MCP Server)  

---

## 🚀 Overview
Twiggy Genie is an enterprise-grade, secure, AI-powered food ordering platform built for India AI Open Round 2. It features a robust TypeScript/Node.js backend, official MCP Remote Streamable HTTP transport (`/mcp`), strict security guardrails, per-user session isolation, and a genuine LLM-powered conversational agent supporting natural language food discovery in English and Hinglish.

---

## 🛠️ Tech Stack
- **Backend**: Node.js, Express, TypeScript, Mongoose
- **Database**: MongoDB (with embedded `MongoMemoryServer` fallback for local testing)
- **Protocol**: Model Context Protocol (MCP) over Remote Streamable HTTP (`/mcp`)
- **AI & LLM Integration**: Provider-independent LLM Service supporting Anthropic Claude and OpenAI-compatible models
- **Security**: SHA-256 token hashing, strict diet & allergen guardrails, prompt injection sanitization, single-use confirmation IDs, and ₹2,000 high-value order confirmation threshold.

---

## ⚙️ Environment Variables
Create a `.env` file inside `server/` with the following variables:

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/twiggy_genie # Optional (falls back to embedded MongoMemoryServer)
LLM_PROVIDER=anthropic # or openai
ANTHROPIC_API_KEY=your_anthropic_api_key_here
MODEL_NAME=claude-3-5-sonnet-20241022
```

---

## 📦 Setup & Installation

1. Install server dependencies:
   ```bash
   cd server
   npm install
   ```
2. Seed MongoDB with the official dataset (`120 restaurants`, `3,000 dishes`):
   ```bash
   npm run seed
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```

---

## 🧪 Running Automated Tests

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
