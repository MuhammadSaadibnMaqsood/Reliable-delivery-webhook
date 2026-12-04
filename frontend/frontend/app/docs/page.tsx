"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Code2,
  KeyRound,
  Lock,
  Radio,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Tags,
  Webhook,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { CodeBlock, TabbedCodeBlock } from "@/components/docs/code-block";
import { SignaturePlayground } from "@/components/docs/signature-playground";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { API_BASE, api } from "@/lib/api";
import type { HealthReport } from "@/lib/types";

const TOC_ITEMS = [
  { id: "overview", label: "Overview & Flow" },
  { id: "setup", label: "1. Project Setup" },
  { id: "publish", label: "2. Publish an Event" },
  { id: "outbound", label: "3. Outbound Request" },
  { id: "verify", label: "4. Verify Signatures" },
  { id: "playground", label: "5. Signature Playground" },
  { id: "retries", label: "6. Retries & Best Practices" },
] as const;

export default function DocsPage() {
  const { user, loading } = useAuth();
  const [health, setHealth] = useState<HealthReport | null>(null);

  useEffect(() => {
    api
      .health()
      .then((res) => setHealth(res))
      .catch(() => setHealth(null));
  }, []);

  const publishTabs = [
    {
      id: "curl",
      label: "cURL",
      language: "bash",
      code: `curl -X POST "${API_BASE}/api/v1/events" \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: whk_your_prefix_your_secret" \\
  -H "Idempotency-Key: evt_order_01J9X4K2M8" \\
  -d '{
    "eventType": "order.paid",
    "payload": {
      "orderId": "ord_01J9X4K2M8",
      "customerId": "cus_849201",
      "amount": 4900,
      "currency": "USD"
    }
  }'`,
    },
    {
      id: "node",
      label: "Node.js (fetch)",
      language: "javascript",
      code: `import { randomUUID } from "node:crypto";

const response = await fetch("${API_BASE}/api/v1/events", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-API-Key": process.env.HOOKRELAY_API_KEY,
    "Idempotency-Key": \`evt_\${randomUUID()}\`,
  },
  body: JSON.stringify({
    eventType: "order.paid",
    payload: {
      orderId: "ord_01J9X4K2M8",
      customerId: "cus_849201",
      amount: 4900,
      currency: "USD",
    },
  }),
});

const result = await response.json();
console.log(response.status, result);`,
    },
    {
      id: "python",
      label: "Python (requests)",
      language: "python",
      code: `import os
import uuid
import requests

response = requests.post(
    "${API_BASE}/api/v1/events",
    headers={
        "Content-Type": "application/json",
        "X-API-Key": os.environ["HOOKRELAY_API_KEY"],
        "Idempotency-Key": f"evt_{uuid.uuid4()}",
    },
    json={
        "eventType": "order.paid",
        "payload": {
            "orderId": "ord_01J9X4K2M8",
            "customerId": "cus_849201",
            "amount": 4900,
            "currency": "USD",
        },
    },
    timeout=10,
)

print(response.status_code, response.json())`,
    },
  ];

  const verifyTabs = [
    {
      id: "express",
      label: "Node.js (Express)",
      language: "javascript",
      code: `import express from "express";
import { createHmac, timingSafeEqual } from "node:crypto";

const app = express();
const SIGNING_SECRET = process.env.HOOKRELAY_SIGNING_SECRET; // whsec_...
const processedDeliveries = new Set();

function verifyHookRelaySignature(secret, header, rawBody, toleranceSec = 300) {
  if (!header) return false;
  const pairs = new Map(
    header.split(",").map((part) => {
      const idx = part.indexOf("=");
      return [part.slice(0, idx).trim(), part.slice(idx + 1).trim()];
    })
  );

  const timestamp = Number(pairs.get("t"));
  const providedSig = pairs.get("v1");
  if (!Number.isInteger(timestamp) || !providedSig) return false;

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSeconds - timestamp) > toleranceSec) return false;

  const expectedSig = createHmac("sha256", secret)
    .update(\`\${timestamp}.\${rawBody}\`, "utf8")
    .digest("hex");

  const a = Buffer.from(expectedSig, "hex");
  const b = Buffer.from(providedSig, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

// IMPORTANT: Use express.raw() so JSON parsing never alters byte formatting
app.post(
  "/webhooks/hookrelay",
  express.raw({ type: "application/json" }),
  (req, res) => {
    const rawBody = req.body.toString("utf8");
    const sigHeader = req.header("x-webhook-signature");

    if (!verifyHookRelaySignature(SIGNING_SECRET, sigHeader, rawBody)) {
      return res.status(401).json({ error: "Invalid webhook signature" });
    }

    const deliveryId = req.header("x-webhook-id");
    if (deliveryId && processedDeliveries.has(deliveryId)) {
      return res.status(200).json({ ok: true, duplicate: true });
    }

    const eventType = req.header("x-webhook-event-type");
    const payload = JSON.parse(rawBody);

    // Handle the verified event (prefer queuing heavy work asynchronously)
    console.log("Verified webhook:", { deliveryId, eventType, payload });
    if (deliveryId) processedDeliveries.add(deliveryId);

    return res.status(200).json({ received: true });
  }
);

app.listen(3001, () => console.log("Receiver listening on :3001"));`,
    },
    {
      id: "nextjs",
      label: "Next.js (Route Handler)",
      language: "typescript",
      code: `import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";

const SIGNING_SECRET = process.env.HOOKRELAY_SIGNING_SECRET!;

function verifySignature(secret: string, header: string | null, rawBody: string) {
  if (!header) return false;

  const parts = Object.fromEntries(
    header.split(",").map((kv) => {
      const idx = kv.indexOf("=");
      return [kv.slice(0, idx).trim(), kv.slice(idx + 1).trim()];
    })
  );

  const t = Number(parts.t);
  const v1 = parts.v1;
  if (!Number.isInteger(t) || !v1) return false;
  if (Math.abs(Math.floor(Date.now() / 1000) - t) > 300) return false;

  const expected = createHmac("sha256", secret)
    .update(\`\${t}.\${rawBody}\`, "utf8")
    .digest("hex");

  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(v1, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  // Read the raw body text BEFORE parsing JSON
  const rawBody = await request.text();
  const signature = request.headers.get("x-webhook-signature");

  if (!verifySignature(SIGNING_SECRET, signature, rawBody)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const deliveryId = request.headers.get("x-webhook-id");
  const eventType = request.headers.get("x-webhook-event-type");
  const payload = JSON.parse(rawBody);

  console.log("Webhook accepted:", { deliveryId, eventType, payload });
  return NextResponse.json({ received: true }, { status: 200 });
}`,
    },
    {
      id: "fastapi",
      label: "Python (FastAPI)",
      language: "python",
      code: `import hashlib
import hmac
import json
import os
import time
from fastapi import FastAPI, Header, HTTPException, Request

app = FastAPI()
SIGNING_SECRET = os.environ["HOOKRELAY_SIGNING_SECRET"]  # whsec_...


def verify_signature(secret: str, header: str | None, raw_body: bytes, tolerance: int = 300) -> bool:
    if not header:
        return False

    parts = {}
    for item in header.split(","):
        if "=" in item:
            k, v = item.split("=", 1)
            parts[k.strip()] = v.strip()

    try:
        timestamp = int(parts.get("t", ""))
    except ValueError:
        return False

    provided = parts.get("v1", "")
    if not provided or abs(int(time.time()) - timestamp) > tolerance:
        return False

    signed_payload = f"{timestamp}.".encode("utf-8") + raw_body
    expected = hmac.new(
        secret.encode("utf-8"),
        signed_payload,
        hashlib.sha256,
    ).hexdigest()

    return hmac.compare_digest(expected, provided)


@app.post("/webhooks/hookrelay")
async def receive_webhook(
    request: Request,
    x_webhook_signature: str | None = Header(default=None),
    x_webhook_id: str | None = Header(default=None),
    x_webhook_event_type: str | None = Header(default=None),
):
    raw_body = await request.body()
    if not verify_signature(SIGNING_SECRET, x_webhook_signature, raw_body):
        raise HTTPException(status_code=401, detail="Invalid webhook signature")

    payload = json.loads(raw_body.decode("utf-8"))
    print("Verified webhook:", x_webhook_id, x_webhook_event_type, payload)
    return {"received": True}`,
    },
  ];

  const acceptedResponseCode = `// HTTP 202 Accepted (First time this Idempotency-Key is seen)
{
  "success": true,
  "message": "Event accepted",
  "data": {
    "event": {
      "id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
      "eventType": "order.paid",
      "receivedAt": "2026-12-04T10:30:00.000Z"
    },
    "idempotentReplay": false,
    "deliveriesCreated": 1
  }
}

// HTTP 200 OK (Same Idempotency-Key + identical payload — no duplicate deliveries)
{
  "success": true,
  "message": "Event already accepted (idempotent replay)",
  "data": {
    "event": {
      "id": "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d",
      "eventType": "order.paid",
      "receivedAt": "2026-12-04T10:30:00.000Z"
    },
    "idempotentReplay": true
  }
}`;

  const outboundRequestCode = `POST /webhooks/hookrelay HTTP/1.1
Host: receiver.example.com
Content-Type: application/json
User-Agent: webhook-platform/0.1
X-Webhook-Id: 4a6c2f3e-8d12-49a4-a7e9-8f0123456789
X-Webhook-Event-Id: 9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d
X-Webhook-Event-Type: order.paid
X-Webhook-Timestamp: 1733329000
X-Webhook-Attempt: 1
X-Webhook-Signature: t=1733329000,v1=7d8e9a1c3f4b...6a20

{"orderId":"ord_01J9X4K2M8","customerId":"cus_849201","amount":4900,"currency":"USD"}`;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Top Navigation */}
      <header className="border-b border-slate-200 bg-white/85 backdrop-blur sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
                <Webhook className="w-4 h-4" />
              </div>
              <span className="font-semibold text-slate-900 tracking-tight">
                HookRelay
              </span>
            </Link>
            <span className="text-slate-300">/</span>
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-md">
              <BookOpen className="w-3.5 h-3.5" />
              Documentation
            </span>
          </div>

          <div className="flex items-center gap-3">
            {health && (
              <Badge
                variant={health.status === "ok" ? "success" : "warning"}
                dot
                className="hidden sm:inline-flex"
              >
                API {health.status === "ok" ? "Operational" : "Degraded"}
              </Badge>
            )}

            {!loading &&
              (user ? (
                <Link href="/dashboard">
                  <Button size="sm">
                    Dashboard
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              ) : (
                <>
                  <Link href="/login">
                    <Button variant="ghost" size="sm">
                      Sign in
                    </Button>
                  </Link>
                  <Link href="/register">
                    <Button size="sm">Get Started</Button>
                  </Link>
                </>
              ))}
          </div>
        </div>
      </header>

      {/* Main Content Layout */}
      <div className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-10">
        <div className="flex flex-col lg:flex-row gap-10">
          {/* Sticky Desktop Table of Contents */}
          <aside className="hidden lg:block w-56 shrink-0">
            <div className="sticky top-24 space-y-6">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-3 mb-2">
                  On this page
                </p>
                <nav className="space-y-1">
                  {TOC_ITEMS.map((item) => (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      className="block px-3 py-1.5 rounded-lg text-sm text-slate-600 hover:text-indigo-700 hover:bg-indigo-50/70 transition-colors"
                    >
                      {item.label}
                    </a>
                  ))}
                </nav>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
                <p className="text-xs font-semibold text-slate-900">
                  Base API URL
                </p>
                <code className="block text-[11px] font-mono text-indigo-700 bg-indigo-50 px-2.5 py-1.5 rounded-md break-all">
                  {API_BASE}
                </code>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Configure endpoints and test live events inside your{" "}
                  <Link
                    href="/dashboard"
                    className="text-indigo-600 hover:underline font-medium"
                  >
                    project dashboard
                  </Link>
                  .
                </p>
              </div>
            </div>
          </aside>

          {/* Documentation Body */}
          <main className="flex-1 min-w-0 space-y-14 pb-16">
            {/* Hero / Overview */}
            <section id="overview" className="scroll-mt-24 space-y-6">
              <div>
                <Badge variant="info" className="mb-3">
                  Developer Guide · v1 API
                </Badge>
                <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">
                  How to Use HookRelay Webhooks
                </h1>
                <p className="mt-3 text-base text-slate-600 leading-relaxed max-w-3xl">
                  Walk through a complete end-to-end integration: register an
                  event type and receiver endpoint, publish an idempotent event
                  with your project API key, and verify outbound{" "}
                  <code className="font-mono text-sm bg-slate-100 px-1.5 py-0.5 rounded text-slate-800">
                    X-Webhook-Signature
                  </code>{" "}
                  headers on your server.
                </p>
              </div>

              {/* Mobile Quick-Jump Nav */}
              <div className="flex lg:hidden flex-wrap gap-2">
                {TOC_ITEMS.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className="px-3 py-1.5 rounded-full text-xs font-medium bg-white border border-slate-200 text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
                  >
                    {item.label}
                  </a>
                ))}
              </div>

              {/* 4-step Visual Lifecycle */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <Card className="p-4">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3">
                    <Tags className="w-4 h-4" />
                  </div>
                  <p className="text-xs font-semibold text-indigo-600 uppercase tracking-wide">
                    Step 1
                  </p>
                  <h3 className="text-sm font-semibold text-slate-900 mt-0.5">
                    Define Event & Endpoint
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Register <code className="font-mono">order.paid</code>, add
                    your HTTPS URL, and subscribe the endpoint.
                  </p>
                </Card>

                <Card className="p-4">
                  <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center mb-3">
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <p className="text-xs font-semibold text-indigo-600 uppercase tracking-wide">
                    Step 2
                  </p>
                  <h3 className="text-sm font-semibold text-slate-900 mt-0.5">
                    Mint API Key
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Create a scoped <code className="font-mono">whk_...</code>{" "}
                    key and save the endpoint{" "}
                    <code className="font-mono">whsec_...</code> secret.
                  </p>
                </Card>

                <Card className="p-4">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
                    <Send className="w-4 h-4" />
                  </div>
                  <p className="text-xs font-semibold text-indigo-600 uppercase tracking-wide">
                    Step 3
                  </p>
                  <h3 className="text-sm font-semibold text-slate-900 mt-0.5">
                    Publish Event
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Call <code className="font-mono">POST /api/v1/events</code>{" "}
                    with <code className="font-mono">Idempotency-Key</code>.
                  </p>
                </Card>

                <Card className="p-4">
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <p className="text-xs font-semibold text-indigo-600 uppercase tracking-wide">
                    Step 4
                  </p>
                  <h3 className="text-sm font-semibold text-slate-900 mt-0.5">
                    Verify & Acknowledge
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Validate the HMAC-SHA256 signature on the raw body and
                    return <code className="font-mono">2xx</code>.
                  </p>
                </Card>
              </div>
            </section>

            {/* Section 1: Project Setup */}
            <section id="setup" className="scroll-mt-24 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center text-xs font-bold">
                  1
                </div>
                <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                  Configure Your Project
                </h2>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Every project isolates its own event types, endpoints,
                subscriptions, and API keys. Before sending your first webhook,
                complete these four quick steps in the{" "}
                <Link
                  href="/dashboard"
                  className="text-indigo-600 hover:underline font-medium"
                >
                  HookRelay Dashboard
                </Link>
                :
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card className="p-5 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Tags className="w-4 h-4 text-indigo-600" />
                    Register an Event Type
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Use dot-separated segments of letters, digits,{" "}
                    <code className="font-mono">_</code>, or{" "}
                    <code className="font-mono">-</code> (for example{" "}
                    <code className="font-mono bg-slate-100 px-1 py-0.5 rounded">
                      order.paid
                    </code>{" "}
                    or{" "}
                    <code className="font-mono bg-slate-100 px-1 py-0.5 rounded">
                      user.signup_completed
                    </code>
                    ). Unregistered event types are rejected at ingestion.
                  </p>
                </Card>

                <Card className="p-5 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Radio className="w-4 h-4 text-indigo-600" />
                    Add a Destination Endpoint
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Provide your receiver URL (HTTPS only and publicly routable
                    in production) and optionally customize{" "}
                    <code className="font-mono">timeoutMs</code> (1,000–30,000
                    ms, default 10,000 ms) and{" "}
                    <code className="font-mono">maxAttempts</code> (1–20, default
                    5). Copy the generated{" "}
                    <code className="font-mono bg-slate-100 px-1 py-0.5 rounded">
                      whsec_...
                    </code>{" "}
                    signing secret — it is shown once.
                  </p>
                </Card>

                <Card className="p-5 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    Subscribe Endpoint to Event Types
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Open your endpoint&apos;s detail page and attach one or more
                    event types. Only active, subscribed endpoints receive
                    deliveries when an event is ingested.
                  </p>
                </Card>

                <Card className="p-5 space-y-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <KeyRound className="w-4 h-4 text-amber-600" />
                    Generate a Project API Key
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Create an API key under <strong>API Keys</strong>. Keys use
                    the format{" "}
                    <code className="font-mono bg-slate-100 px-1 py-0.5 rounded">
                      whk_&lt;12-hex&gt;_&lt;secret&gt;
                    </code>{" "}
                    and are stored as SHA-256 hashes — store yours in a server
                    environment variable.
                  </p>
                </Card>
              </div>
            </section>

            {/* Section 2: Publishing Events */}
            <section id="publish" className="scroll-mt-24 space-y-5">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center text-xs font-bold">
                  2
                </div>
                <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                  Publish an Event
                </h2>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">
                Your backend publishes events by sending an authenticated{" "}
                <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">
                  POST /api/v1/events
                </code>{" "}
                request. HookRelay validates the event type, atomically fans out
                one delivery job per active subscribed endpoint, and enforces
                idempotency per project.
              </p>

              {/* Required Headers Table */}
              <Card padding={false} className="overflow-hidden">
                <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Required Request Headers
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 text-xs text-slate-500 bg-white">
                      <tr>
                        <th className="py-2.5 px-5 font-medium">Header</th>
                        <th className="py-2.5 px-5 font-medium">Example</th>
                        <th className="py-2.5 px-5 font-medium">Description</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      <tr>
                        <td className="py-3 px-5 font-mono font-medium text-slate-900">
                          X-API-Key
                        </td>
                        <td className="py-3 px-5 font-mono text-slate-600">
                          whk_a1b2c3d4e5f6_...
                        </td>
                        <td className="py-3 px-5 text-slate-600">
                          Project-scoped API key. Project identity is derived
                          strictly from this key.
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 px-5 font-mono font-medium text-slate-900">
                          Idempotency-Key
                        </td>
                        <td className="py-3 px-5 font-mono text-slate-600">
                          evt_order_01J9X4K2M8
                        </td>
                        <td className="py-3 px-5 text-slate-600">
                          Required unique key (1–255 chars). Reusing the same
                          key with the same payload replays the original{" "}
                          <code className="font-mono">200</code> response;
                          reusing it with a different payload returns{" "}
                          <code className="font-mono">409 Conflict</code>.
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 px-5 font-mono font-medium text-slate-900">
                          Content-Type
                        </td>
                        <td className="py-3 px-5 font-mono text-slate-600">
                          application/json
                        </td>
                        <td className="py-3 px-5 text-slate-600">
                          Body must be a JSON object containing{" "}
                          <code className="font-mono">eventType</code> and{" "}
                          <code className="font-mono">payload</code> (an object).
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </Card>

              <TabbedCodeBlock
                title="Ingest Event"
                tabs={publishTabs}
              />

              <CodeBlock
                title="Response Examples"
                language="json"
                code={acceptedResponseCode}
              />
            </section>

            {/* Section 3: Outbound Request Format */}
            <section id="outbound" className="scroll-mt-24 space-y-5">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center text-xs font-bold">
                  3
                </div>
                <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                  Outbound Webhook Request
                </h2>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">
                When the worker dispatches a delivery, it sends an HTTP{" "}
                <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">
                  POST
                </code>{" "}
                request to your endpoint URL. The request body is the exact
                JSON-serialized <code className="font-mono">payload</code>{" "}
                object from ingestion, accompanied by these headers:
              </p>

              <Card padding={false} className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 text-xs text-slate-500 bg-slate-50">
                      <tr>
                        <th className="py-2.5 px-5 font-medium">Header</th>
                        <th className="py-2.5 px-5 font-medium">Purpose</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      <tr>
                        <td className="py-3 px-5 font-mono font-medium text-slate-900">
                          X-Webhook-Signature
                        </td>
                        <td className="py-3 px-5 text-slate-600">
                          Format{" "}
                          <code className="font-mono bg-slate-100 px-1 py-0.5 rounded">
                            t=&lt;unix_seconds&gt;,v1=&lt;hmac_sha256_hex&gt;
                          </code>
                          . Signed over{" "}
                          <code className="font-mono">
                            &quot;{"${t}.${rawBody}"}&quot;
                          </code>
                          .
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 px-5 font-mono font-medium text-slate-900">
                          X-Webhook-Id
                        </td>
                        <td className="py-3 px-5 text-slate-600">
                          Stable delivery UUID across all retry attempts. Use
                          this as your receiver-side deduplication key.
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 px-5 font-mono font-medium text-slate-900">
                          X-Webhook-Event-Id
                        </td>
                        <td className="py-3 px-5 text-slate-600">
                          UUID of the ingested event.
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 px-5 font-mono font-medium text-slate-900">
                          X-Webhook-Event-Type
                        </td>
                        <td className="py-3 px-5 text-slate-600">
                          Event type name (e.g.{" "}
                          <code className="font-mono">order.paid</code>).
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 px-5 font-mono font-medium text-slate-900">
                          X-Webhook-Timestamp
                        </td>
                        <td className="py-3 px-5 text-slate-600">
                          Unix epoch timestamp in seconds when this attempt was
                          signed.
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 px-5 font-mono font-medium text-slate-900">
                          X-Webhook-Attempt
                        </td>
                        <td className="py-3 px-5 text-slate-600">
                          1-based attempt number (<code className="font-mono">1</code>,{" "}
                          <code className="font-mono">2</code>, ...).
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </Card>

              <CodeBlock
                title="Example Outbound HTTP Request"
                language="http"
                code={outboundRequestCode}
              />
            </section>

            {/* Section 4: Verifying Signatures */}
            <section id="verify" className="scroll-mt-24 space-y-5">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center text-xs font-bold">
                  4
                </div>
                <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                  Verify Webhook Signatures
                </h2>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3">
                <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-900 leading-relaxed">
                  <strong>Always verify against the raw request body.</strong>{" "}
                  Parsing JSON and re-stringifying it can change whitespace or
                  key ordering, which will break HMAC verification. Read the raw
                  request bytes before calling{" "}
                  <code className="font-mono">JSON.parse()</code>.
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <Card className="p-4">
                  <p className="font-semibold text-slate-900">
                    1. Parse <code className="font-mono">t</code> &{" "}
                    <code className="font-mono">v1</code>
                  </p>
                  <p className="text-slate-600 mt-1 leading-relaxed">
                    Split{" "}
                    <code className="font-mono">X-Webhook-Signature</code> by{" "}
                    <code className="font-mono">,</code> and extract{" "}
                    <code className="font-mono">t</code> and{" "}
                    <code className="font-mono">v1</code>.
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="font-semibold text-slate-900">
                    2. Check Replay Window
                  </p>
                  <p className="text-slate-600 mt-1 leading-relaxed">
                    Verify <code className="font-mono">|now - t| &lt;= 300</code>{" "}
                    seconds (5 minutes) to reject replayed requests.
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="font-semibold text-slate-900">
                    3. Constant-Time Compare
                  </p>
                  <p className="text-slate-600 mt-1 leading-relaxed">
                    Compute{" "}
                    <code className="font-mono">
                      HMAC-SHA256(secret, &quot;{"${t}.${rawBody}"}&quot;)
                    </code>{" "}
                    and compare via <code className="font-mono">timingSafeEqual</code>.
                  </p>
                </Card>
              </div>

              <TabbedCodeBlock
                title="Receiver Verification Examples"
                tabs={verifyTabs}
              />
            </section>

            {/* Section 5: Interactive Playground */}
            <section id="playground" className="scroll-mt-24 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center text-xs font-bold">
                  5
                </div>
                <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                  Test Signature Verification Live
                </h2>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                Modify the secret, timestamp, or JSON body below to inspect the
                resulting{" "}
                <code className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">
                  X-Webhook-Signature
                </code>{" "}
                header and test how your verifier handles valid requests, body
                tampering, and expired timestamps.
              </p>

              <SignaturePlayground />
            </section>

            {/* Section 6: Retries, Statuses & Best Practices */}
            <section id="retries" className="scroll-mt-24 space-y-5">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center text-xs font-bold">
                  6
                </div>
                <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                  Retries, Statuses & Best Practices
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card className="p-5 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <RefreshCw className="w-4 h-4 text-indigo-600" />
                    Retry & Backoff Policy
                  </div>
                  <ul className="space-y-2 text-xs text-slate-600 leading-relaxed">
                    <li>
                      <strong>Success:</strong> Any <code className="font-mono">2xx</code>{" "}
                      status within the endpoint timeout (default 10s, max 30s).
                    </li>
                    <li>
                      <strong>Retryable failures:</strong> Timeouts, DNS /
                      connection errors, <code className="font-mono">408</code>,{" "}
                      <code className="font-mono">429</code>, and{" "}
                      <code className="font-mono">5xx</code> responses.
                    </li>
                    <li>
                      <strong>Backoff formula:</strong> Exponential backoff
                      starting at 30s (<code className="font-mono">30s * 2^(n-1)</code>),
                      capped at 1 hour with &plusmn;20% jitter.
                    </li>
                    <li>
                      <strong>Permanent failures:</strong> Other{" "}
                      <code className="font-mono">4xx</code> responses (like 400
                      or 401), <code className="font-mono">3xx</code> redirects
                      (not followed), and SSRF-blocked addresses stop immediately.
                    </li>
                  </ul>
                </Card>

                <Card className="p-5 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <ShieldAlert className="w-4 h-4 text-emerald-600" />
                    Production Receiver Checklist
                  </div>
                  <ul className="space-y-2 text-xs text-slate-600 leading-relaxed">
                    <li>
                      <strong>Respond quickly:</strong> Return{" "}
                      <code className="font-mono">200 OK</code> immediately after
                      verifying the signature and enqueuing work locally.
                    </li>
                    <li>
                      <strong>Deduplicate on <code className="font-mono">X-Webhook-Id</code>:</strong>{" "}
                      Because retries reuse the same delivery ID, store processed
                      IDs to keep handlers idempotent.
                    </li>
                    <li>
                      <strong>No redirects or private IPs:</strong> HookRelay
                      pins DNS resolution and blocks private networks and{" "}
                      <code className="font-mono">3xx</code> redirects against
                      SSRF.
                    </li>
                    <li>
                      <strong>Manual replay:</strong> Dead-lettered or failed
                      deliveries can be retried from the dashboard or{" "}
                      <code className="font-mono">
                        POST /api/v1/projects/:id/deliveries/:deliveryId/retry
                      </code>
                      .
                    </li>
                  </ul>
                </Card>
              </div>

              {/* Delivery Status Badges Reference */}
              <Card className="p-5">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-3">
                  <Code2 className="w-4 h-4 text-slate-600" />
                  Delivery States
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  <div className="flex items-start gap-2.5 p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                    <Badge variant="info">pending</Badge>
                    <span className="text-slate-600">
                      Queued for initial dispatch or scheduled retry backoff.
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5 p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                    <Badge variant="warning">processing</Badge>
                    <span className="text-slate-600">
                      Currently leased by a worker and executing HTTP POST.
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5 p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                    <Badge variant="success">succeeded</Badge>
                    <span className="text-slate-600">
                      Endpoint returned an HTTP <code className="font-mono">2xx</code>{" "}
                      response.
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5 p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                    <Badge variant="error">failed</Badge>
                    <span className="text-slate-600">
                      Permanent non-retryable error (e.g. 4xx or SSRF block).
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5 p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                    <Badge variant="error">dead_lettered</Badge>
                    <span className="text-slate-600">
                      Retryable failures exhausted all{" "}
                      <code className="font-mono">maxAttempts</code>.
                    </span>
                  </div>
                  <div className="flex items-start gap-2.5 p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                    <Badge variant="default">cancelled</Badge>
                    <span className="text-slate-600">
                      Endpoint was deactivated or deleted before dispatch.
                    </span>
                  </div>
                </div>
              </Card>
            </section>
          </main>
        </div>
      </div>
    </div>
  );
}
