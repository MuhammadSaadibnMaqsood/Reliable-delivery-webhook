"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  Webhook,
  Zap,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { api } from "@/lib/api";
import type { HealthReport } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function HomePage() {
  const { user, loading } = useAuth();
  const [health, setHealth] = useState<HealthReport | null>(null);
  const [healthError, setHealthError] = useState(false);

  useEffect(() => {
    api
      .health()
      .then((res) => {
        setHealth(res);
        setHealthError(false);
      })
      .catch(() => setHealthError(true));
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Top Bar */}
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
              <Webhook className="w-4 h-4" />
            </div>
            <span className="font-semibold text-slate-900 tracking-tight">
              HookRelay
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/docs"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            >
              <BookOpen className="w-4 h-4" />
              Docs
            </Link>

            {health && (
              <Badge
                variant={health.status === "ok" ? "success" : "warning"}
                dot
                className="hidden sm:inline-flex"
              >
                API {health.status === "ok" ? "Operational" : "Degraded"}
              </Badge>
            )}
            {healthError && (
              <Badge variant="error" dot className="hidden sm:inline-flex">
                API Offline
              </Badge>
            )}

            {!loading &&
              (user ? (
                <Link href="/dashboard">
                  <Button size="sm">
                    Go to Dashboard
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

      {/* Hero */}
      <main className="flex-1">
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-16 pb-20">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 mb-6">
              <Zap className="w-3.5 h-3.5" />
              Production-Grade Webhook Infrastructure
            </div>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.15]">
              Deliver webhooks reliably with cryptographic trust.
            </h1>
            <p className="mt-5 text-lg text-slate-600 leading-relaxed">
              Manage multi-project webhook endpoints, event type registries,
              HMAC-SHA256 signing secrets, idempotent event ingestion, and
              automated exponential-backoff retries from one clean control plane.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              {user ? (
                <Link href="/dashboard">
                  <Button size="lg">
                    Open Dashboard
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              ) : (
                <>
                  <Link href="/register">
                    <Button size="lg">
                      Create Free Account
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                  </Link>
                  <Link href="/login">
                    <Button variant="secondary" size="lg">
                      Sign In
                    </Button>
                  </Link>
                </>
              )}
              <Link href="/docs">
                <Button variant="ghost" size="lg">
                  <BookOpen className="w-4 h-4" />
                  Read Documentation
                </Button>
              </Link>
            </div>
          </div>

          {/* Feature Grid */}
          <div className="mt-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <div className="w-9 h-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center mb-3">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-slate-900 text-sm">
                HMAC-SHA256 & SSRF Guard
              </h3>
              <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                Every outbound delivery is signed with{" "}
                <code className="font-mono text-slate-700">X-Webhook-Signature</code>{" "}
                and validated against private-network SSRF at both registration
                and dispatch.
              </p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-slate-900 text-sm">
                Idempotent Event Ingestion
              </h3>
              <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                Send events via{" "}
                <code className="font-mono text-slate-700">POST /api/v1/events</code>{" "}
                with an <code className="font-mono text-slate-700">Idempotency-Key</code>{" "}
                for atomic fan-out and replay protection.
              </p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center mb-3">
                <RefreshCw className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-slate-900 text-sm">
                Jittered Backoff & Retry
              </h3>
              <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                Configurable per-endpoint timeouts (1–30s) and attempt budgets
                (1–20), plus one-click manual retry for failed or dead-lettered
                deliveries.
              </p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center mb-3">
                <KeyRound className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-slate-900 text-sm">
                Scoped Project API Keys
              </h3>
              <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
                Mint SHA-256 hashed{" "}
                <code className="font-mono text-slate-700">whk_</code> keys per
                project, track last usage, and revoke compromised keys
                immediately.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>HookRelay Control Plane</span>
          {health ? (
            <span>
              Backend: {health.checks.api} · Database: {health.checks.database}{" "}
              · Uptime: {health.uptimeSeconds}s
            </span>
          ) : (
            <span>
              {healthError
                ? "Unable to reach backend health endpoint"
                : "Checking backend status…"}
            </span>
          )}
        </div>
      </footer>
    </div>
  );
}
