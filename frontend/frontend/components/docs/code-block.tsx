"use client";

import { useState } from "react";
import { Terminal } from "lucide-react";
import { CopyButton } from "@/components/ui/copy-button";
import { cn } from "@/lib/utils";

interface CodeBlockProps {
  code: string;
  language?: string;
  title?: string;
  className?: string;
}

export function CodeBlock({
  code,
  language,
  title,
  className,
}: CodeBlockProps) {
  return (
    <div
      className={cn(
        "rounded-xl border border-slate-800 bg-slate-950 overflow-hidden shadow-sm",
        className
      )}
    >
      <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900/90 border-b border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <Terminal className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span className="text-xs font-medium text-slate-300 truncate">
            {title || language || "Code"}
          </span>
          {title && language && (
            <span className="text-[11px] font-mono text-slate-500 uppercase">
              {language}
            </span>
          )}
        </div>
        <CopyButton value={code} variant="dark" />
      </div>
      <pre className="p-4 overflow-x-auto text-[13px] leading-relaxed font-mono text-slate-100">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export interface CodeTab {
  id: string;
  label: string;
  language: string;
  code: string;
}

interface TabbedCodeBlockProps {
  tabs: CodeTab[];
  title?: string;
  className?: string;
}

export function TabbedCodeBlock({
  tabs,
  title,
  className,
}: TabbedCodeBlockProps) {
  const [activeId, setActiveId] = useState(tabs[0]?.id ?? "");
  const activeTab = tabs.find((t) => t.id === activeId) ?? tabs[0];

  if (!activeTab) return null;

  return (
    <div
      className={cn(
        "rounded-xl border border-slate-800 bg-slate-950 overflow-hidden shadow-sm",
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-900/90 border-b border-slate-800">
        <div className="flex items-center gap-1" role="tablist">
          {title && (
            <span className="text-xs font-medium text-slate-400 px-2 mr-1 hidden sm:inline">
              {title}
            </span>
          )}
          {tabs.map((tab) => {
            const isActive = tab.id === activeTab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveId(tab.id)}
                className={cn(
                  "px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer",
                  isActive
                    ? "bg-indigo-600 text-white"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-800"
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <CopyButton value={activeTab.code} variant="dark" />
      </div>
      <pre className="p-4 overflow-x-auto text-[13px] leading-relaxed font-mono text-slate-100">
        <code>{activeTab.code}</code>
      </pre>
    </div>
  );
}
