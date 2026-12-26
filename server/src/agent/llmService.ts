import dotenv from 'dotenv';
dotenv.config();

export interface LLMToolDefinition {
  name: string;
  description: string;
  input_schema: {
    type: 'object';
    properties: Record<string, any>;
    required?: string[];
  };
}

export interface LLMResponse {
  content: Array<{
    type: 'text' | 'tool_use';
    text?: string;
    id?: string;
    name?: string;
    input?: any;
  }>;
  stop_reason: string;
}

export class LLMService {
  private provider: string;
  private apiKey: string;
  private modelName: string;

  constructor() {
    this.provider = process.env.LLM_PROVIDER || 'anthropic';
    this.apiKey = process.env.ANTHROPIC_API_KEY || process.env.OPENAI_API_KEY || '';
    this.modelName = process.env.MODEL_NAME || 'claude-3-5-sonnet-20241022';
  }

  public isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey !== 'your_anthropic_api_key_here');
  }

  public async callLLM(systemPrompt: string, messages: any[], tools: LLMToolDefinition[]): Promise<LLMResponse> {
    if (!this.isConfigured()) {
      throw new Error('LLM Configuration Error: ANTHROPIC_API_KEY or OPENAI_API_KEY environment variable is missing or invalid. Please configure your .env file.');
    }

    if (this.provider === 'anthropic') {
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model: this.modelName,
          max_tokens: 4096,
          system: systemPrompt,
          messages: messages,
          tools: tools.map(t => ({
            name: t.name,
            description: t.description,
            input_schema: t.input_schema
          }))
        })
      });

      if (!response.ok) {
        const errBody = await response.text();
        throw new Error(`LLM Provider Error (${response.status}): ${errBody}`);
      }

      const data: any = await response.json();
      return {
        content: data.content,
        stop_reason: data.stop_reason
      };
    } else {
      // OpenAI-compatible provider support
      const openaiMessages = [
        { role: 'system', content: systemPrompt },
        ...messages.map(m => ({
          role: m.role,
          content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content)
        }))
      ];

      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.apiKey}`
        },
        body: JSON.stringify({
          model: this.modelName || 'gpt-4o',
          messages: openaiMessages,
          tools: tools.map(t => ({
            type: 'function',
            function: {
              name: t.name,
              description: t.description,
              parameters: t.input_schema
            }
          }))
        })
      });

      if (!response.ok) {
        const errBody = await response.text();
        throw new Error(`OpenAI Provider Error (${response.status}): ${errBody}`);
      }

      const data: any = await response.json();
      const choice = data.choices[0];
      const content: any[] = [];
      if (choice.message.content) {
        content.push({ type: 'text', text: choice.message.content });
      }
      if (choice.message.tool_calls) {
        for (const tc of choice.message.tool_calls) {
          content.push({
            type: 'tool_use',
            id: tc.id,
            name: tc.function.name,
            input: JSON.parse(tc.function.arguments)
          });
        }
      }

      return {
        content,
        stop_reason: choice.finish_reason
      };
    }
  }
}

export const llmService = new LLMService();
