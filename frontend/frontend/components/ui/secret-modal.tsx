"use client";

import { Dialog } from "./dialog";
import { Button } from "./button";
import { CopyButton } from "./copy-button";
import { KeyRound, ShieldAlert } from "lucide-react";

interface SecretModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  secretLabel: string;
  secretValue: string;
  warningText: string;
  codeHint?: string;
}

export function SecretModal({
  open,
  onClose,
  title,
  subtitle,
  secretLabel,
  secretValue,
  warningText,
  codeHint,
}: SecretModalProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description={subtitle}
      className="max-w-lg"
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-800 leading-relaxed">
            {warningText}
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-slate-400" />
              {secretLabel}
            </span>
            <CopyButton value={secretValue} />
          </div>
          <div className="rounded-lg bg-slate-950 text-emerald-300 font-mono text-xs p-3 break-all select-all border border-slate-800">
            {secretValue}
          </div>
        </div>

        {codeHint && (
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-slate-600">
              Usage Example
            </span>
            <pre className="rounded-lg bg-slate-100 text-slate-800 font-mono text-xs p-3 overflow-x-auto border border-slate-200">
              {codeHint}
            </pre>
          </div>
        )}

        <div className="flex justify-end pt-2">
          <Button type="button" onClick={onClose}>
            I&apos;ve saved it securely
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
