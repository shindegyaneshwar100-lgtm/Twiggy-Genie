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

## 🤖 1. LLM Provider & Tool-Calling Architecture
- **Provider-Independent Service (`llmService.ts`)**: Interfaces with Anthropic Claude or OpenAI APIs dynamically via environment variables (`LLM_PROVIDER`, `ANTHROPIC_API_KEY`, `MODEL_NAME`).
- **Tool Dispatch (`genieAgent.ts`)**: The LLM analyzes user requests in English or Hinglish, determines appropriate tool calls from the 8 official MCP tools, and executes them with backend guardrail enforcement.
- **Graceful Fallback**: If LLM credentials are unconfigured, a robust rule-based simulation engine takes over to ensure complete testability and offline usability.

---

## 🔒 2. Order Security & Confirmation Flow
1. **Cart Validation**: Adding items enforces single-restaurant rules and strict diet/allergen guardrails.
2. **Preview Generation (`preview_order`)**: Computes dynamic ETA and generates a 6-digit single-use confirmation ID (expires in 5 minutes). Any cart modification immediately invalidates pending confirmations.
3. **High-Value Threshold**: Orders strictly **above ₹2,000** (`totalAmount > 2000`) require explicit high-value confirmation (`highValueConfirmed: true`). Exactly ₹2,000 does not trigger this restriction.
4. **Order Placement (`place_order`)**: Requires a valid, unexpired, user-specific confirmation ID and explicit user approval.

---

## 🛡️ 3. Guardrail & Security Engine
- **Diet Rules**: Strict validation for `veg`, `jain` (`jainFriendly: true`), `eggetarian`, and `nonveg`.
- **Allergen Protection**: Intersects user allergen lists with dish allergens to block conflicts.
- **Prompt Injection Defense**: Sanitizes all incoming text and restaurant descriptions against malicious instruction overrides.
- **Per-User Isolation**: SHA-256 token hashing (`tokenHash`) ensures absolute user session separation.
