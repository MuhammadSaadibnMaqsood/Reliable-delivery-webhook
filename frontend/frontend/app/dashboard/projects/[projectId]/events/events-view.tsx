"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Info,
  RefreshCw,
  Send,
  Sparkles,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { useToast } from "@/components/providers/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { Input, Textarea } from "@/components/ui/input";
import { PageLoader } from "@/components/ui/loading";
import { API_BASE, api } from "@/lib/api";
import type {
  Delivery,
  DeliveryStatus,
  EventType,
  IngestEventResponse,
  Project,
} from "@/lib/types";
import {
  EVENT_TYPE_NAME_PATTERN,
  UUID_PATTERN,
  formatDateTime,
  formatErrorMessage,
} from "@/lib/utils";

const STATUS_BADGE: Record<
  DeliveryStatus,
  "default" | "info" | "success" | "error" | "warning"
> = {
  pending: "info",
  processing: "warning",
  succeeded: "success",
  failed: "error",
  dead_lettered: "error",
  cancelled: "default",
};

function makeIdempotencyKey() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `evt_${crypto.randomUUID()}`;
  }
  return `evt_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function EventsAndRetriesView({ projectId }: { projectId: string }) {
  const toast = useToast();

  const [project, setProject] = useState<Project | null>(null);
  const [eventTypes, setEventTypes] = useState<EventType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [apiKey, setApiKey] = useState("");
  const [eventType, setEventType] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState(makeIdempotencyKey);
  const [payloadText, setPayloadText] = useState(
    '{\n  "orderId": "ord_001",\n  "amount": 4900,\n  "currency": "USD"\n}'
  );
  const [sending, setSending] = useState(false);
  const [ingestError, setIngestError] = useState<string | null>(null);
  const [ingestResult, setIngestResult] = useState<IngestEventResponse | null>(
    null
  );

  const [deliveryId, setDeliveryId] = useState("");
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | null>(null);
  const [retryResult, setRetryResult] = useState<Delivery | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([api.getProject(projectId), api.listEventTypes(projectId)])
      .then(([projRes, etRes]) => {
        if (!active) return;
        setProject(projRes.project);
        setEventTypes(etRes.eventTypes);
        if (etRes.eventTypes.length > 0) {
          setEventType((prev) => prev || etRes.eventTypes[0].name);
        }
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(formatErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [projectId]);

  const handleIngest = async (e: FormEvent) => {
    e.preventDefault();
    setIngestError(null);
    setIngestResult(null);

    const trimmedKey = apiKey.trim();
    const trimmedType = eventType.trim();
    const trimmedIdem = idempotencyKey.trim();

    if (!trimmedKey) {
      setIngestError("An active project X-API-Key is required.");
      return;
    }
    if (!trimmedType || !EVENT_TYPE_NAME_PATTERN.test(trimmedType)) {
      setIngestError(
        "Event type must match dot-notation format (e.g. order.paid)."
      );
      return;
    }
    if (!trimmedIdem || trimmedIdem.length > 255) {
      setIngestError("Idempotency-Key must be between 1 and 255 characters.");
      return;
    }

    let parsedPayload: unknown;
    try {
      parsedPayload = JSON.parse(payloadText);
    } catch {
      setIngestError("Payload must be valid JSON.");
      return;
    }

    if (
      typeof parsedPayload !== "object" ||
      parsedPayload === null ||
      Array.isArray(parsedPayload)
    ) {
      setIngestError(
        "Payload must be a JSON object (not an array or primitive)."
      );
      return;
    }

    setSending(true);
    try {
      const res = await api.ingestEvent(trimmedKey, trimmedIdem, {
        eventType: trimmedType,
        payload: parsedPayload as Record<string, unknown>,
      });
      setIngestResult(res);
      toast.success(
        res.idempotentReplay
          ? "Idempotent replay returned original event (200)"
          : `Event accepted — ${res.deliveriesCreated ?? 0} delivery job(s) created`
      );
    } catch (err) {
      setIngestError(formatErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const handleRetry = async (e: FormEvent) => {
    e.preventDefault();
    setRetryError(null);
    setRetryResult(null);

    const trimmedId = deliveryId.trim();
    if (!UUID_PATTERN.test(trimmedId)) {
      setRetryError("Please enter a valid Delivery UUID.");
      return;
    }

    setRetrying(true);
    try {
      const res = await api.retryDelivery(projectId, trimmedId);
      setRetryResult(res.delivery);
      toast.success("Delivery scheduled for manual retry");
    } catch (err) {
      setRetryError(formatErrorMessage(err));
    } finally {
      setRetrying(false);
    }
  };

  const curlSnippet = `curl -X POST ${API_BASE}/api/v1/events \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: ${apiKey.trim() || "whk_YOUR_API_KEY"}" \\
  -H "Idempotency-Key: ${idempotencyKey.trim() || "evt_123"}" \\
  -d '${JSON.stringify({
    eventType: eventType.trim() || "order.paid",
    payload: (() => {
      try {
        return JSON.parse(payloadText);
      } catch {
        return {};
      }
    })(),
  })}'`;

  return (
    <DashboardShell projectId={projectId} projectName={project?.name}>
      {loading ? (
        <PageLoader />
      ) : error ? (
        <Card className="border-red-200 bg-red-50">
          <div className="flex items-center gap-2.5 text-sm text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        </Card>
      ) : (
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Events & Delivery Retries
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Test idempotent event ingestion against{" "}
              <code className="font-mono text-slate-700">
                POST /api/v1/events
              </code>{" "}
              or trigger a manual delivery retry.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <Card>
              <CardHeader
                title="Event Ingestion Playground"
                description="Authenticates with a project X-API-Key and fans out to active subscribed endpoints."
              />

              <form onSubmit={handleIngest} className="space-y-4">
                {ingestError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 p-3 flex items-start gap-2 text-xs text-red-700">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{ingestError}</span>
                  </div>
                )}

                <Input
                  label="Project API Key (X-API-Key)"
                  type="password"
                  placeholder="whk_..."
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  hint="Paste the plaintext API key shown when you minted it."
                  required
                />

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-sm font-medium text-slate-700">
                      Event Type
                    </label>
                    <Link
                      href={`/dashboard/projects/${projectId}/event-types`}
                      className="text-xs text-indigo-600 hover:text-indigo-500"
                    >
                      Manage event types
                    </Link>
                  </div>

                  {eventTypes.length > 0 ? (
                    <select
                      value={eventType}
                      onChange={(e) => setEventType(e.target.value)}
                      className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
                    >
                      {eventTypes.map((et) => (
                        <option key={et.id} value={et.name}>
                          {et.name}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <Input
                      placeholder="e.g. order.paid"
                      value={eventType}
                      onChange={(e) => setEventType(e.target.value)}
                      hint="No registered event types found yet; create one first or test validation."
                      required
                    />
                  )}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-sm font-medium text-slate-700">
                      Idempotency-Key Header
                    </label>
                    <button
                      type="button"
                      onClick={() => setIdempotencyKey(makeIdempotencyKey())}
                      className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-500 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      Generate New
                    </button>
                  </div>
                  <Input
                    value={idempotencyKey}
                    onChange={(e) => setIdempotencyKey(e.target.value)}
                    maxLength={255}
                    className="font-mono text-xs"
                    hint="Resending with the same key & payload returns 200 Replay; different payload returns 409 Conflict."
                    required
                  />
                </div>

                <Textarea
                  label="JSON Payload (Object)"
                  value={payloadText}
                  onChange={(e) => setPayloadText(e.target.value)}
                  rows={6}
                  className="font-mono text-xs"
                />

                <div className="flex items-center justify-between gap-2 pt-1">
                  <CopyButton value={curlSnippet} label="Copy cURL" />
                  <Button type="submit" loading={sending}>
                    <Send className="w-4 h-4" />
                    Send Event
                  </Button>
                </div>
              </form>

              {ingestResult && (
                <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-emerald-900 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      {ingestResult.idempotentReplay
                        ? "200 OK — Idempotent Replay"
                        : "202 Accepted — Event Persisted"}
                    </span>
                    {!ingestResult.idempotentReplay && (
                      <Badge variant="success">
                        {ingestResult.deliveriesCreated ?? 0} deliveries queued
                      </Badge>
                    )}
                  </div>
                  <div className="font-mono text-emerald-800 space-y-1 pt-1">
                    <div>event.id: {ingestResult.event.id}</div>
                    <div>event.eventType: {ingestResult.event.eventType}</div>
                    <div>
                      receivedAt:{" "}
                      {formatDateTime(ingestResult.event.receivedAt)}
                    </div>
                  </div>
                </div>
              )}
            </Card>

            <div className="space-y-6">
              <Card>
                <CardHeader
                  title="Manual Delivery Retry"
                  description="Re-open a failed, dead_lettered, or cancelled delivery by its Delivery ID."
                />

                <div className="mb-4 rounded-lg border border-blue-200 bg-blue-50 p-3 flex items-start gap-2.5 text-xs text-blue-800 leading-relaxed">
                  <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <div>
                    Grants <strong>exactly one</strong> additional attempt (
                    <code className="font-mono">
                      maxAttempts = attemptCount + 1
                    </code>
                    ) and resets status to{" "}
                    <code className="font-mono">pending</code>. Cancelled
                    deliveries can only be retried if the target endpoint is
                    active again.
                  </div>
                </div>

                <form onSubmit={handleRetry} className="space-y-4">
                  {retryError && (
                    <div className="rounded-lg border border-red-200 bg-red-50 p-3 flex items-start gap-2 text-xs text-red-700">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{retryError}</span>
                    </div>
                  )}

                  <Input
                    label="Delivery UUID"
                    placeholder="0193..."
                    value={deliveryId}
                    onChange={(e) => setDeliveryId(e.target.value)}
                    className="font-mono text-xs"
                    required
                  />

                  <div className="flex justify-end">
                    <Button type="submit" loading={retrying}>
                      <RefreshCw className="w-4 h-4" />
                      Schedule Retry
                    </Button>
                  </div>
                </form>

                {retryResult && (
                  <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        Updated Delivery State
                      </span>
                      <Badge variant={STATUS_BADGE[retryResult.status]} dot>
                        {retryResult.status}
                      </Badge>
                    </div>
                    <div className="font-mono text-slate-700 space-y-1">
                      <div>id: {retryResult.id}</div>
                      <div>
                        attempts: {retryResult.attemptCount} /{" "}
                        {retryResult.maxAttempts}
                      </div>
                      <div>
                        nextAttemptAt:{" "}
                        {retryResult.nextAttemptAt
                          ? formatDateTime(retryResult.nextAttemptAt)
                          : "—"}
                      </div>
                      {retryResult.lastError && (
                        <div className="text-red-600">
                          lastError: {retryResult.lastError}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </Card>

              <Card className="bg-slate-50/70">
                <CardHeader
                  title="Delivery Logs & Event History"
                  description="Backend scope notice"
                />
                <p className="text-xs text-slate-600 leading-relaxed">
                  The current backend exposes{" "}
                  <code className="font-mono text-slate-800">
                    POST /api/v1/events
                  </code>{" "}
                  and{" "}
                  <code className="font-mono text-slate-800">
                    POST /api/v1/projects/:projectId/deliveries/:deliveryId/retry
                  </code>
                  . Read/list APIs for historical events and delivery attempt
                  logs are scheduled in the backend&apos;s Phase 6 roadmap.
                </p>
              </Card>
            </div>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
