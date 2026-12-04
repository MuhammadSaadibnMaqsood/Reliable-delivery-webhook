"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils";

interface CopyButtonProps {
  value: string;
  className?: string;
  label?: string;
  variant?: "light" | "dark";
}

export function CopyButton({
  value,
  className,
  label,
  variant = "light",
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer",
        variant === "dark"
          ? copied
            ? "bg-emerald-500/20 text-emerald-300"
            : "bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
          : copied
            ? "bg-emerald-50 text-emerald-600"
            : "bg-slate-100 text-slate-600 hover:bg-slate-200",
        className
      )}
    >
      {copied ? (
        <Check className="w-3.5 h-3.5" />
      ) : (
        <Copy className="w-3.5 h-3.5" />
      )}
      {copied ? "Copied!" : label || "Copy"}
    </button>
  );
}
