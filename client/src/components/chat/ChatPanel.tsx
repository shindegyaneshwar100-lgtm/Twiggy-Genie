import React from 'react';
import { Sparkles, Send, Bot, User } from 'lucide-react';
import { Message } from '../../types';

interface ChatPanelProps {
  messages: Message[];
  loadingChat: boolean;
  inputMsg: string;
  setInputMsg: (msg: string) => void;
  onSendMessage: (e: React.FormEvent) => void;
  onQuickPrompt: (prompt: string) => void;
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  messages,
  loadingChat,
  inputMsg,
  setInputMsg,
  onSendMessage,
  onQuickPrompt
}) => {
  const quickPrompts = [
    "Show top rated veg restaurants in Bengaluru",
    "Find south indian dishes under 300 Rs",
    "Add 2 Mysore Masala Dosa from Chaat Hub 1 to cart",
    "Preview my order and calculate ETA"
  ];

  return (
    <div className="flex flex-col h-[75vh]">
      <div className="p-5 border-b border-gray-100 bg-[#FAF8F5] flex items-center justify-between">
        <div className="flex items-center gap-2.5 text-gray-900 font-semibold text-sm">
          <div className="w-7 h-7 bg-primary/10 rounded-lg flex items-center justify-center text-primary">
            <Sparkles size={16} />
          </div>
          <span className="font-serif">Genie AI Concierge</span>
        </div>
        <div className="text-xs text-gray-400 font-mono">Autonomous MCP Enabled</div>
      </div>

      {/* Message List */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {messages.map((m, idx) => (
          <div key={idx} className={`flex gap-3.5 ${m.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold ${m.role === 'user' ? 'bg-gray-900 text-white' : 'bg-primary/10 text-primary'}`}>
              {m.role === 'user' ? <User size={14} /> : <Bot size={14} />}
            </div>
            <div className={`max-w-[80%] rounded-2xl px-5 py-3.5 text-sm leading-relaxed shadow-xs ${m.role === 'user' ? 'bg-gray-900 text-white rounded-tr-none' : 'bg-white border border-gray-200/60 text-gray-800 rounded-tl-none font-light'}`}>
              <div className="whitespace-pre-wrap">{m.content}</div>
            </div>
          </div>
        ))}
        {loadingChat && (
          <div className="flex gap-3.5">
            <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
              <Sparkles size={14} className="animate-spin" />
            </div>
            <div className="bg-white border border-gray-200/60 text-gray-500 rounded-2xl rounded-tl-none px-5 py-3.5 text-sm flex items-center gap-2 font-light shadow-xs">
              <span>Genie is reasoning and executing tools...</span>
            </div>
          </div>
        )}
      </div>

      {/* Suggested Prompts */}
      <div className="px-6 py-2.5 border-t border-gray-100 bg-gray-50/50 flex gap-2 overflow-x-auto">
        {quickPrompts.map((qp, idx) => (
          <button
            key={idx}
            onClick={() => onQuickPrompt(qp)}
            className="text-xs bg-white border border-gray-200/80 hover:border-primary text-gray-700 px-3.5 py-1.5 rounded-full whitespace-nowrap transition shadow-2xs font-medium"
          >
            {qp}
          </button>
        ))}
      </div>

      {/* Chat Input */}
      <form onSubmit={onSendMessage} className="p-4 border-t border-gray-200/60 bg-white flex items-center gap-3">
        <input
          type="text"
          value={inputMsg}
          onChange={e => setInputMsg(e.target.value)}
          placeholder="Ask Genie for restaurant recommendations or dishes..."
          className="flex-1 px-4 py-3 rounded-xl border border-gray-200 bg-gray-50/30 focus:ring-2 focus:ring-primary focus:outline-none text-sm font-light"
        />
        <button
          type="submit"
          disabled={loadingChat || !inputMsg.trim()}
          className="bg-primary hover:bg-primary-hover disabled:opacity-50 text-white p-3 rounded-xl transition shadow-md shadow-primary/20 flex items-center justify-center"
        >
          <Send size={18} />
        </button>
      </form>
    </div>
  );
};
