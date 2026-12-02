"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Plus,
  Power,
  PowerOff,
  ShieldCheck,
  Tags,
  Trash2,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { useToast } from "@/components/providers/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CopyButton } from "@/components/ui/copy-button";
import { Input, Textarea } from "@/components/ui/input";
import { PageLoader } from "@/components/ui/loading";
import { api } from "@/lib/api";
import type {
  Endpoint,
  EventType,
  Project,
  Subscription,
  UpdateEndpointPayload,
} from "@/lib/types";
import { formatDateTime, formatErrorMessage } from "@/lib/utils";

export function EndpointDetailView({
  projectId,
  endpointId,
}: {
  projectId: string;
  endpointId: string;
}) {
  const router = useRouter();
  const toast = useToast();

  const [project, setProject] = useState<Project | null>(null);
  const [endpoint, setEndpoint] = useState<Endpoint | null>(null);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [eventTypes, setEventTypes] = useState<EventType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [timeoutMs, setTimeoutMs] = useState("");
  const [maxAttempts, setMaxAttempts] = useState("");
  const [saving, setSaving] = useState(false);

  const [toggling, setToggling] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [selectedEventTypeId, setSelectedEventTypeId] = useState("");
  const [subscribing, setSubscribing] = useState(false);
  const [unsubscribeTarget, setUnsubscribeTarget] =
    useState<Subscription | null>(null);
  const [unsubscribing, setUnsubscribing] = useState(false);

  const syncForm = (ep: Endpoint) => {
    setUrl(ep.url);
    setDescription(ep.description ?? "");
    setTimeoutMs(ep.timeoutMs !== null ? String(ep.timeoutMs) : "");
    setMaxAttempts(ep.maxAttempts !== null ? String(ep.maxAttempts) : "");
  };

  useEffect(() => {
    let active = true;
    Promise.all([
      api.getProject(projectId),
      api.getEndpoint(projectId, endpointId),
      api.listSubscriptions(projectId, endpointId),
      api.listEventTypes(projectId),
    ])
      .then(([projRes, epRes, subRes, etRes]) => {
        if (!active) return;
        setProject(projRes.project);
        setEndpoint(epRes.endpoint);
        syncForm(epRes.endpoint);
        setSubscriptions(subRes.subscriptions);
        setEventTypes(etRes.eventTypes);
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
  }, [projectId, endpointId]);

  const handleSaveConfig = async (e: FormEvent) => {
    e.preventDefault();
    if (!endpoint) return;

    const trimmedUrl = url.trim();
    const trimmedDesc = description.trim();
    if (!trimmedUrl) {
      toast.error("Destination URL is required.");
      return;
    }

    let nextTimeout: number | null = null;
    if (timeoutMs.trim() !== "") {
      nextTimeout = Number(timeoutMs);
      if (
        !Number.isInteger(nextTimeout) ||
        nextTimeout < 1000 ||
        nextTimeout > 30000
      ) {
        toast.error("Timeout must be an integer between 1000 and 30000 ms.");
        return;
      }
    }

    let nextMaxAttempts: number | null = null;
    if (maxAttempts.trim() !== "") {
      nextMaxAttempts = Number(maxAttempts);
      if (
        !Number.isInteger(nextMaxAttempts) ||
        nextMaxAttempts < 1 ||
        nextMaxAttempts > 20
      ) {
        toast.error("Max attempts must be an integer between 1 and 20.");
        return;
      }
    }

    const payload: UpdateEndpointPayload = {};
    if (trimmedUrl !== endpoint.url) payload.url = trimmedUrl;
    const nextDesc = trimmedDesc === "" ? null : trimmedDesc;
    if (nextDesc !== endpoint.description) payload.description = nextDesc;
    if (nextTimeout !== endpoint.timeoutMs) payload.timeoutMs = nextTimeout;
    if (nextMaxAttempts !== endpoint.maxAttempts)
      payload.maxAttempts = nextMaxAttempts;

    if (Object.keys(payload).length === 0) {
      toast.info("No changes to save.");
      return;
    }

    setSaving(true);
    try {
      const res = await api.updateEndpoint(projectId, endpointId, payload);
      setEndpoint(res.endpoint);
      syncForm(res.endpoint);
      toast.success("Endpoint configuration updated");
    } catch (err) {
      toast.error(formatErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async () => {
    if (!endpoint) return;
    setToggling(true);
    try {
      if (endpoint.isActive) {
        const res = await api.deactivateEndpoint(projectId, endpointId);
        setEndpoint(res.endpoint);
        toast.success(
          `Endpoint deactivated (${res.pendingDeliveriesCancelled} pending deliveries cancelled)`
        );
      } else {
        const res = await api.activateEndpoint(projectId, endpointId);
        setEndpoint(res.endpoint);
        toast.success("Endpoint activated");
      }
    } catch (err) {
      toast.error(formatErrorMessage(err));
    } finally {
      setToggling(false);
    }
  };

  const handleDeleteEndpoint = async () => {
    setDeleting(true);
    try {
      const { summary } = await api.deleteEndpoint(projectId, endpointId);
      toast.success(
        `Endpoint deleted (${summary.pendingDeliveriesCancelled} pending deliveries cancelled)`
      );
      router.push(`/dashboard/projects/${projectId}/endpoints`);
    } catch (err) {
      toast.error(formatErrorMessage(err));
      setDeleting(false);
    }
  };

  const handleSubscribe = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedEventTypeId) return;
    setSubscribing(true);
    try {
      const res = await api.createSubscription(projectId, endpointId, {
        eventTypeId: selectedEventTypeId,
      });
      setSubscriptions((prev) => [...prev, res.subscription]);
      setSelectedEventTypeId("");
      toast.success(`Subscribed to ${res.subscription.eventType.name}`);
    } catch (err) {
      toast.error(formatErrorMessage(err));
    } finally {
      setSubscribing(false);
    }
  };

  const handleUnsubscribe = async () => {
    if (!unsubscribeTarget) return;
    setUnsubscribing(true);
    try {
      await api.deleteSubscription(
        projectId,
        endpointId,
        unsubscribeTarget.id
      );
      setSubscriptions((prev) =>
        prev.filter((item) => item.id !== unsubscribeTarget.id)
      );
      toast.success(
        `Unsubscribed from ${unsubscribeTarget.eventType.name}`
      );
      setUnsubscribeTarget(null);
    } catch (err) {
      toast.error(formatErrorMessage(err));
    } finally {
      setUnsubscribing(false);
    }
  };

  const subscribedEventTypeIds = new Set(
    subscriptions.map((s) => s.eventType.id)
  );
  const availableEventTypes = eventTypes.filter(
    (et) => !subscribedEventTypeIds.has(et.id)
  );

  return (
    <DashboardShell projectId={projectId} projectName={project?.name}>
      {loading ? (
        <PageLoader />
      ) : error || !endpoint ? (
        <Card className="border-red-200 bg-red-50">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-sm text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error || "Endpoint not found"}</span>
            </div>
            <Link href={`/dashboard/projects/${projectId}/endpoints`}>
              <Button variant="secondary" size="sm">
                Back to Endpoints
              </Button>
            </Link>
          </div>
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="space-y-3">
            <Link
              href={`/dashboard/projects/${projectId}/endpoints`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All Endpoints
            </Link>

            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <Badge
                    variant={endpoint.isActive ? "success" : "default"}
                    dot
                  >
                    {endpoint.isActive ? "Active" : "Inactive"}
                  </Badge>
                  <h1 className="text-xl font-bold font-mono text-slate-900 break-all">
                    {endpoint.url}
                  </h1>
                </div>
                <p className="text-xs text-slate-500">
                  ID:{" "}
                  <code className="font-mono text-slate-700">
                    {endpoint.id}
                  </code>{" "}
                  · Updated {formatDateTime(endpoint.updatedAt)}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <CopyButton value={endpoint.id} label="Copy ID" />
                <Button
                  variant="secondary"
                  size="sm"
                  loading={toggling}
                  onClick={handleToggle}
                >
                  {endpoint.isActive ? (
                    <>
                      <PowerOff className="w-3.5 h-3.5 text-amber-600" />
                      Deactivate
                    </>
                  ) : (
                    <>
                      <Power className="w-3.5 h-3.5 text-emerald-600" />
                      Activate
                    </>
                  )}
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => setDeleteOpen(true)}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </Button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader
                title="Event Subscriptions"
                description="Subscriptions control which future events fan out to this endpoint."
                action={
                  <Link href={`/dashboard/projects/${projectId}/event-types`}>
                    <Button variant="ghost" size="sm">
                      Manage Types
                    </Button>
                  </Link>
                }
              />

              {!endpoint.isActive && (
                <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  This endpoint is inactive. Reactivate it before adding new
                  subscriptions or receiving deliveries.
                </div>
              )}

              <form onSubmit={handleSubscribe} className="flex gap-2 mb-5">
                <select
                  value={selectedEventTypeId}
                  onChange={(e) => setSelectedEventTypeId(e.target.value)}
                  disabled={
                    !endpoint.isActive || availableEventTypes.length === 0
                  }
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 disabled:bg-slate-100 disabled:text-slate-400"
                >
                  <option value="">
                    {availableEventTypes.length === 0
                      ? eventTypes.length === 0
                        ? "No event types created yet"
                        : "Subscribed to all event types"
                      : "Select an event type to subscribe…"}
                  </option>
                  {availableEventTypes.map((et) => (
                    <option key={et.id} value={et.id}>
                      {et.name}
                    </option>
                  ))}
                </select>
                <Button
                  type="submit"
                  size="md"
                  loading={subscribing}
                  disabled={!endpoint.isActive || !selectedEventTypeId}
                >
                  <Plus className="w-4 h-4" />
                  Subscribe
                </Button>
              </form>

              {subscriptions.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 py-8 text-center">
                  <Tags className="w-6 h-6 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm text-slate-500">
                    No active subscriptions on this endpoint.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {subscriptions.map((sub) => (
                    <div
                      key={sub.id}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <code className="text-sm font-mono font-medium text-slate-900">
                          {sub.eventType.name}
                        </code>
                        {sub.eventType.description && (
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            {sub.eventType.description}
                          </p>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setUnsubscribeTarget(sub)}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-red-500" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <CardHeader
                title="Endpoint Configuration"
                description="Leave overrides blank to clear them back to platform defaults (10,000 ms timeout, 5 max attempts)."
              />
              <form onSubmit={handleSaveConfig} className="space-y-4">
                <Input
                  label="Destination URL"
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  maxLength={2048}
                  required
                />

                <Textarea
                  label="Description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional description (clear to remove)"
                  maxLength={500}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Timeout Override (ms)"
                    type="number"
                    placeholder="Platform default (10000)"
                    min={1000}
                    max={30000}
                    value={timeoutMs}
                    onChange={(e) => setTimeoutMs(e.target.value)}
                    hint="1000–30000 ms or blank"
                  />

                  <Input
                    label="Max Attempts Override"
                    type="number"
                    placeholder="Platform default (5)"
                    min={1}
                    max={20}
                    value={maxAttempts}
                    onChange={(e) => setMaxAttempts(e.target.value)}
                    hint="1–20 attempts or blank"
                  />
                </div>

                <div className="flex justify-end pt-1">
                  <Button type="submit" loading={saving}>
                    Save Configuration
                  </Button>
                </div>
              </form>
            </Card>
          </div>

          <Card>
            <CardHeader
              title="Outbound Delivery Headers & Signature Verification"
              description="Every webhook POST includes these headers so your receiver can verify authenticity and prevent replay attacks."
              action={<ShieldCheck className="w-5 h-5 text-emerald-600" />}
            />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-2 text-xs">
                <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 font-mono space-y-1.5 text-slate-700">
                  <div>
                    <span className="text-indigo-600">X-Webhook-Id:</span>{" "}
                    &lt;delivery UUID&gt;
                  </div>
                  <div>
                    <span className="text-indigo-600">X-Webhook-Event-Id:</span>{" "}
                    &lt;event UUID&gt;
                  </div>
                  <div>
                    <span className="text-indigo-600">
                      X-Webhook-Event-Type:
                    </span>{" "}
                    &lt;event type name&gt;
                  </div>
                  <div>
                    <span className="text-indigo-600">
                      X-Webhook-Timestamp:
                    </span>{" "}
                    &lt;unix seconds&gt;
                  </div>
                  <div>
                    <span className="text-indigo-600">X-Webhook-Attempt:</span>{" "}
                    &lt;attempt number&gt;
                  </div>
                  <div>
                    <span className="text-indigo-600">
                      X-Webhook-Signature:
                    </span>{" "}
                    t=&lt;unix&gt;,v1=&lt;hmac-sha256 hex&gt;
                  </div>
                </div>
              </div>

              <pre className="rounded-lg bg-slate-950 text-slate-100 font-mono text-xs p-3.5 overflow-x-auto leading-relaxed">
{`const [tPart, v1Part] = req.headers["x-webhook-signature"].split(",");
const timestamp = tPart.slice(2);
const signature = v1Part.slice(3);
const expected = crypto
  .createHmac("sha256", process.env.WEBHOOK_SECRET)
  .update(\`\${timestamp}.\${rawBody}\`)
  .digest("hex");
const valid = crypto.timingSafeEqual(
  Buffer.from(signature),
  Buffer.from(expected)
);`}
              </pre>
            </div>
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(unsubscribeTarget)}
        onClose={() => setUnsubscribeTarget(null)}
        onConfirm={handleUnsubscribe}
        title="Remove Subscription?"
        description={
          <span>
            Stop routing{" "}
            <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">
              {unsubscribeTarget?.eventType.name}
            </code>{" "}
            events to this endpoint? Existing delivery history is untouched.
          </span>
        }
        confirmLabel="Unsubscribe"
        loading={unsubscribing}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteEndpoint}
        title="Delete Endpoint?"
        description="Soft-deleting this endpoint will deactivate it and cancel all pending deliveries."
        confirmLabel="Delete Endpoint"
        loading={deleting}
      />
    </DashboardShell>
  );
}
