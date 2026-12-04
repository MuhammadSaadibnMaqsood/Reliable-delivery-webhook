"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { Input, Textarea } from "@/components/ui/input";

const DEFAULT_SECRET = "whsec_demo_9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c";
const DEFAULT_BODY = JSON.stringify(
  {
    orderId: "ord_01J9X4K2M8",
    customerId: "cus_849201",
    amount: 4900,
    currency: "USD",
    status: "paid",
  },
  null,
  2
);

async function computeHmacSha256Hex(
  secret: string,
  message: string
): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(message)
  );
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

type VerifyStatus =
  | { state: "valid"; message: string }
  | { state: "expired"; message: string }
  | { state: "mismatch"; message: string }
  | { state: "malformed"; message: string };

export function SignaturePlayground() {
  const [secret, setSecret] = useState(DEFAULT_SECRET);
  const [timestamp, setTimestamp] = useState("");
  const [rawBody, setRawBody] = useState(DEFAULT_BODY);
  const [generatedHeader, setGeneratedHeader] = useState("");
  const [testHeader, setTestHeader] = useState("");
  const [followGenerated, setFollowGenerated] = useState(true);
  const [verifyResult, setVerifyResult] = useState<VerifyStatus | null>(null);

  // Initialize timestamp on the client after hydration so prerendering
  // never reads Date.now() during static page generation.
  useEffect(() => {
    const id = setTimeout(() => {
      setTimestamp((prev) => prev || String(Math.floor(Date.now() / 1000)));
    }, 0);
    return () => clearTimeout(id);
  }, []);

  const parsedTimestamp = Number(timestamp);
  const canSign =
    Boolean(secret) && Number.isInteger(parsedTimestamp) && parsedTimestamp > 0;
  const activeSignature = canSign ? generatedHeader : "";

  // Recompute X-Webhook-Signature whenever inputs change
  useEffect(() => {
    if (!canSign) return;

    let active = true;
    computeHmacSha256Hex(secret, `${parsedTimestamp}.${rawBody}`)
      .then((hex) => {
        if (!active) return;
        const header = `t=${parsedTimestamp},v1=${hex}`;
        setGeneratedHeader(header);
        if (followGenerated) {
          setTestHeader(header);
        }
      })
      .catch(() => {
        if (active) setGeneratedHeader("");
      });

    return () => {
      active = false;
    };
  }, [canSign, secret, parsedTimestamp, rawBody, followGenerated]);

  // Verify the incoming testHeader against current secret & rawBody
  useEffect(() => {
    let active = true;

    async function runVerification() {
      await Promise.resolve();
      if (!active) return;

      if (!testHeader.trim()) {
        setVerifyResult({
          state: "malformed",
          message: "Enter or generate an X-Webhook-Signature header to verify.",
        });
        return;
      }

      const pairs = new Map<string, string>();
      for (const part of testHeader.split(",")) {
        const idx = part.indexOf("=");
        if (idx > 0) {
          pairs.set(part.slice(0, idx).trim(), part.slice(idx + 1).trim());
        }
      }

      const tRaw = pairs.get("t");
      const v1 = pairs.get("v1");
      const parsedTs = Number(tRaw);

      if (!tRaw || !Number.isInteger(parsedTs) || !v1 || !/^[0-9a-f]+$/i.test(v1)) {
        setVerifyResult({
          state: "malformed",
          message:
            "Header must match format t=<unix_seconds>,v1=<hex_digest>.",
        });
        return;
      }

      const nowSeconds = Math.floor(Date.now() / 1000);
      const toleranceSeconds = 300;
      const age = Math.abs(nowSeconds - parsedTs);
      if (age > toleranceSeconds) {
        setVerifyResult({
          state: "expired",
          message: `Timestamp ${parsedTs} is ${age}s away from current time (exceeds ${toleranceSeconds}s replay window).`,
        });
        return;
      }

      const expected = await computeHmacSha256Hex(
        secret,
        `${parsedTs}.${rawBody}`
      );
      if (!active) return;

      if (timingSafeHexEqual(expected.toLowerCase(), v1.toLowerCase())) {
        setVerifyResult({
          state: "valid",
          message: `Signature verified (${age}s old, within 300s tolerance).`,
        });
      } else {
        setVerifyResult({
          state: "mismatch",
          message:
            "HMAC-SHA256 digest does not match. The raw body, timestamp, or signing secret differs.",
        });
      }
    }

    void runVerification();
    return () => {
      active = false;
    };
  }, [testHeader, secret, rawBody]);

  const handleUseCurrentTime = () => {
    setTimestamp(String(Math.floor(Date.now() / 1000)));
    setFollowGenerated(true);
  };

  const handleSimulateTamperedBody = () => {
    setFollowGenerated(false);
    setTestHeader(activeSignature);
    setRawBody((prev) =>
      prev.includes("4900")
        ? prev.replace("4900", "100")
        : `${prev}\n// tampered`
    );
  };

  const handleSimulateExpired = () => {
    const expiredTs = Math.floor(Date.now() / 1000) - 600;
    setTimestamp(String(expiredTs));
    setFollowGenerated(true);
  };

  const handleResetValid = () => {
    setSecret(DEFAULT_SECRET);
    setRawBody(DEFAULT_BODY);
    setTimestamp(String(Math.floor(Date.now() / 1000)));
    setFollowGenerated(true);
  };

  return (
    <Card className="border-indigo-200/80 bg-gradient-to-b from-white to-slate-50/70">
      <CardHeader
        title="Interactive Signature Playground"
        description="Test HookRelay's HMAC-SHA256 signing and verification algorithm directly in your browser using Web Crypto."
        action={
          <Badge variant="info" className="shrink-0">
            Client-Side Simulator
          </Badge>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Inputs */}
        <div className="space-y-4">
          <Input
            label="Endpoint Signing Secret (whsec_...)"
            value={secret}
            onChange={(e) => setSecret(e.target.value)}
            className="font-mono text-xs"
            placeholder="whsec_..."
          />

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-medium text-slate-700">
                Unix Timestamp (seconds)
              </label>
              <button
                type="button"
                onClick={handleUseCurrentTime}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
              >
                <Clock className="w-3 h-3" />
                Use current time
              </button>
            </div>
            <Input
              value={timestamp}
              onChange={(e) => setTimestamp(e.target.value)}
              className="font-mono text-xs"
            />
          </div>

          <Textarea
            label="Raw Request Body (exact JSON bytes)"
            rows={7}
            value={rawBody}
            onChange={(e) => setRawBody(e.target.value)}
            className="font-mono text-xs"
          />
        </div>

        {/* Right: Generated Signature & Verification Result */}
        <div className="space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-slate-950 p-4">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-medium text-slate-400">
                  Generated <code className="text-indigo-300">X-Webhook-Signature</code>
                </span>
                {activeSignature && (
                  <CopyButton value={activeSignature} variant="dark" />
                )}
              </div>
              <p className="font-mono text-xs text-emerald-400 break-all leading-relaxed">
                {activeSignature || "Enter a valid secret and integer timestamp"}
              </p>
              <p className="mt-2 text-[11px] text-slate-500 font-mono">
                Signed string: {`${timestamp || "<t>"}.<rawBody>`}
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-sm font-medium text-slate-700">
                  Incoming Header to Verify
                </label>
                {!followGenerated && (
                  <button
                    type="button"
                    onClick={() => {
                      setFollowGenerated(true);
                      setTestHeader(activeSignature);
                    }}
                    className="text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
                  >
                    Sync with generated
                  </button>
                )}
              </div>
              <Input
                value={testHeader}
                onChange={(e) => {
                  setFollowGenerated(false);
                  setTestHeader(e.target.value);
                }}
                className="font-mono text-xs"
                placeholder="t=...,v1=..."
              />
            </div>

            {/* Verification Verdict */}
            {verifyResult && (
              <div
                className={
                  verifyResult.state === "valid"
                    ? "rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 flex items-start gap-2.5"
                    : verifyResult.state === "expired"
                      ? "rounded-lg border border-amber-200 bg-amber-50 p-3.5 flex items-start gap-2.5"
                      : "rounded-lg border border-red-200 bg-red-50 p-3.5 flex items-start gap-2.5"
                }
              >
                {verifyResult.state === "valid" ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : verifyResult.state === "expired" ? (
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                )}
                <div className="text-xs leading-relaxed">
                  <p
                    className={
                      verifyResult.state === "valid"
                        ? "font-semibold text-emerald-800"
                        : verifyResult.state === "expired"
                          ? "font-semibold text-amber-800"
                          : "font-semibold text-red-800"
                    }
                  >
                    {verifyResult.state === "valid"
                      ? "Signature Valid"
                      : verifyResult.state === "expired"
                        ? "Replay Window Exceeded"
                        : verifyResult.state === "mismatch"
                          ? "Signature Mismatch"
                          : "Malformed Signature Header"}
                  </p>
                  <p
                    className={
                      verifyResult.state === "valid"
                        ? "text-emerald-700 mt-0.5"
                        : verifyResult.state === "expired"
                          ? "text-amber-700 mt-0.5"
                          : "text-red-700 mt-0.5"
                    }
                  >
                    {verifyResult.message}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Quick Scenario Presets */}
          <div className="pt-2 border-t border-slate-200">
            <p className="text-xs font-medium text-slate-500 mb-2">
              Try failure scenarios:
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleResetValid}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                Valid Example
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleSimulateTamperedBody}
              >
                Tamper Body
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleSimulateExpired}
              >
                <RefreshCw className="w-3.5 h-3.5 text-amber-600" />
                Expired Timestamp (-10m)
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
