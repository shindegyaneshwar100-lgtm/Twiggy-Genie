import React from 'react';
import { Terminal, ShieldCheck } from 'lucide-react';

interface TerminalInspectorProps {
  toolTraces: any[];
}

export const TerminalInspector: React.FC<TerminalInspectorProps> = ({ toolTraces }) => {
  return (
    <div className="bg-white rounded-3xl border border-gray-200/80 shadow-sm p-6 flex flex-col h-[75vh]">
      <div className="flex items-center justify-between pb-4 border-b border-gray-100">
        <div className="flex items-center gap-2.5 text-gray-900 font-bold text-sm">
          <div className="w-7 h-7 bg-primary/10 rounded-lg flex items-center justify-center text-primary">
            <Terminal size={16} />
          </div>
          <span className="font-serif">MCP Tool Inspector</span>
        </div>
        <span className="text-[10px] font-mono bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full font-bold tracking-wide">Live Stream</span>
      </div>

      <div className="flex-1 overflow-y-auto space-y-3.5 pt-4 pr-1 font-mono text-xs">
        {toolTraces.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-gray-400 p-6">
            <Terminal size={32} className="mb-2 opacity-30 text-gray-500" />
            <p className="text-xs font-sans font-medium text-gray-500">No tool executions recorded yet.</p>
            <p className="text-[11px] font-sans font-light text-gray-400 mt-1">Interact with Genie AI to trigger autonomous Model Context Protocol tools.</p>
          </div>
        ) : (
          toolTraces.map((trace, idx) => (
            <div key={idx} className="bg-gray-900 text-gray-100 p-4 rounded-2xl space-y-2.5 shadow-sm border border-gray-800">
              <div className="flex items-center justify-between text-[11px] border-b border-gray-800 pb-2">
                <span className="text-orange-400 font-bold flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  {trace.tool || 'tool_call'}
                </span>
                <span className="text-gray-500">{new Date().toLocaleTimeString()}</span>
              </div>
              <div>
                <span className="text-gray-500 block text-[10px] uppercase tracking-wider mb-1">Arguments</span>
                <pre className="text-gray-300 overflow-x-auto text-[11px] bg-black/40 p-2.5 rounded-xl">{JSON.stringify(trace.args || trace, null, 2)}</pre>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="pt-4 border-t border-gray-100 mt-4">
        <div className="bg-[#FAF8F5] border border-orange-100/60 rounded-2xl p-3.5 flex items-start gap-3">
          <ShieldCheck size={18} className="text-primary flex-shrink-0 mt-0.5" />
          <div className="text-[11px] text-gray-600 space-y-0.5">
            <p className="font-semibold text-gray-900 font-serif">Model Context Protocol (MCP)</p>
            <p className="font-light leading-relaxed">All tool execution requests are validated against strict guardrails before hitting the database.</p>
          </div>
        </div>
      </div>
    </div>
  );
};
