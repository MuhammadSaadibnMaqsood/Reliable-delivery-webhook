"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ExternalLink,
  Plus,
  Power,
  PowerOff,
  Radio,
  Settings2,
  Trash2,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { useToast } from "@/components/providers/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Textarea } from "@/components/ui/input";
import { PageLoader } from "@/components/ui/loading";
import { SecretModal } from "@/components/ui/secret-modal";
import { api } from "@/lib/api";
import type { Endpoint, Project } from "@/lib/types";
import { formatErrorMessage, formatRelativeTime } from "@/lib/utils";

export function EndpointsView({ projectId }: { projectId: string }) {
  const toast = useToast();

  const [project, setProject] = useState<Project | null>(null);
  const [endpoints, setEndpoints] = useState<Endpoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [timeoutMs, setTimeoutMs] = useState("");
  const [maxAttempts, setMaxAttempts] = useState("");
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [createdSecret, setCreatedSecret] = useState<string | null>(null);

  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Endpoint | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([api.getProject(projectId), api.listEndpoints(projectId)])
      .then(([projRes, epRes]) => {
        if (!active) return;
        setProject(projRes.project);
        setEndpoints(epRes.endpoints);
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

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedUrl = url.trim();
    const trimmedDesc = description.trim();
    if (!trimmedUrl) {
      setFormError("Destination URL is required.");
      return;
    }

    let parsedTimeout: number | undefined;
    if (timeoutMs.trim() !== "") {
      parsedTimeout = Number(timeoutMs);
      if (
        !Number.isInteger(parsedTimeout) ||
        parsedTimeout < 1000 ||
        parsedTimeout > 30000
      ) {
        setFormError("Timeout must be an integer between 1000 and 30000 ms.");
        return;
      }
    }

    let parsedMaxAttempts: number | undefined;
    if (maxAttempts.trim() !== "") {
      parsedMaxAttempts = Number(maxAttempts);
      if (
        !Number.isInteger(parsedMaxAttempts) ||
        parsedMaxAttempts < 1 ||
        parsedMaxAttempts > 20
      ) {
        setFormError("Max attempts must be an integer between 1 and 20.");
        return;
      }
    }

    setCreating(true);
    try {
      const res = await api.createEndpoint(projectId, {
        url: trimmedUrl,
        ...(trimmedDesc ? { description: trimmedDesc } : {}),
        ...(parsedTimeout !== undefined ? { timeoutMs: parsedTimeout } : {}),
        ...(parsedMaxAttempts !== undefined
          ? { maxAttempts: parsedMaxAttempts }
          : {}),
      });
      setEndpoints((prev) => [res.endpoint, ...prev]);
      setCreateOpen(false);
      setUrl("");
      setDescription("");
      setTimeoutMs("");
      setMaxAttempts("");
      setCreatedSecret(res.signingSecret);
      toast.success("Endpoint registered");
    } catch (err) {
      setFormError(formatErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const handleToggle = async (ep: Endpoint) => {
    setTogglingId(ep.id);
    try {
      if (ep.isActive) {
        const res = await api.deactivateEndpoint(projectId, ep.id);
        setEndpoints((prev) =>
          prev.map((item) => (item.id === ep.id ? res.endpoint : item))
        );
        toast.success(
          `Endpoint deactivated (${res.pendingDeliveriesCancelled} pending deliveries cancelled)`
        );
      } else {
        const res = await api.activateEndpoint(projectId, ep.id);
        setEndpoints((prev) =>
          prev.map((item) => (item.id === ep.id ? res.endpoint : item))
        );
        toast.success("Endpoint activated");
      }
    } catch (err) {
      toast.error(formatErrorMessage(err));
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const { summary } = await api.deleteEndpoint(projectId, deleteTarget.id);
      setEndpoints((prev) =>
        prev.filter((item) => item.id !== deleteTarget.id)
      );
      toast.success(
        `Endpoint deleted (${summary.pendingDeliveriesCancelled} pending deliveries cancelled)`
      );
      setDeleteTarget(null);
    } catch (err) {
      toast.error(formatErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DashboardShell projectId={projectId} projectName={project?.name}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Endpoints
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              HTTPS webhook destinations with SSRF validation and per-endpoint
              HMAC-SHA256 signing secrets.
            </p>
          </div>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" />
            Register Endpoint
          </Button>
        </div>

        {loading ? (
          <PageLoader />
        ) : error ? (
          <Card className="border-red-200 bg-red-50">
            <div className="flex items-center gap-2.5 text-sm text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          </Card>
        ) : endpoints.length === 0 ? (
          <Card>
            <EmptyState
              icon={Radio}
              title="No endpoints registered"
              description="Register a public HTTPS endpoint URL to start subscribing to event types and receiving webhooks."
              action={
                <Button onClick={() => setCreateOpen(true)}>
                  <Plus className="w-4 h-4" />
                  Register Endpoint
                </Button>
              }
            />
          </Card>
        ) : (
          <div className="space-y-3">
            {endpoints.map((ep) => (
              <Card key={ep.id} padding={false}>
                <div className="p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <Badge
                        variant={ep.isActive ? "success" : "default"}
                        dot
                      >
                        {ep.isActive ? "Active" : "Inactive"}
                      </Badge>
                      <Link
                        href={`/dashboard/projects/${projectId}/endpoints/${ep.id}`}
                        className="font-mono text-sm font-medium text-slate-900 hover:text-indigo-600 truncate inline-flex items-center gap-1.5"
                      >
                        {ep.url}
                        <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      </Link>
                    </div>

                    {ep.description && (
                      <p className="text-sm text-slate-500">{ep.description}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 pt-1">
                      <span>
                        Timeout:{" "}
                        <strong className="text-slate-700">
                          {ep.timeoutMs
                            ? `${ep.timeoutMs} ms`
                            : "Default (10s)"}
                        </strong>
                      </span>
                      <span>·</span>
                      <span>
                        Max Attempts:{" "}
                        <strong className="text-slate-700">
                          {ep.maxAttempts ?? "Default (5)"}
                        </strong>
                      </span>
                      <span>·</span>
                      <span>Created {formatRelativeTime(ep.createdAt)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      href={`/dashboard/projects/${projectId}/endpoints/${ep.id}`}
                    >
                      <Button variant="secondary" size="sm">
                        <Settings2 className="w-3.5 h-3.5" />
                        Subscriptions & Config
                      </Button>
                    </Link>

                    <Button
                      variant="secondary"
                      size="sm"
                      loading={togglingId === ep.id}
                      onClick={() => handleToggle(ep)}
                    >
                      {ep.isActive ? (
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
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeleteTarget(ep)}
                      aria-label="Delete endpoint"
                    >
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setFormError(null);
        }}
        title="Register Endpoint"
        description="URLs must use HTTPS and resolve to public IP addresses."
        className="max-w-lg"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {formError}
            </div>
          )}

          <Input
            label="Destination URL"
            type="url"
            placeholder="https://api.example.com/webhooks"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            maxLength={2048}
            hint="HTTPS required. Private IPs, localhost, and credentials in URLs are blocked."
            required
          />

          <Textarea
            label="Description (optional)"
            placeholder="Receives billing & checkout events"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={500}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Timeout Override (ms)"
              type="number"
              placeholder="10000"
              min={1000}
              max={30000}
              value={timeoutMs}
              onChange={(e) => setTimeoutMs(e.target.value)}
              hint="1000–30000 ms (optional)"
            />

            <Input
              label="Max Attempts Override"
              type="number"
              placeholder="5"
              min={1}
              max={20}
              value={maxAttempts}
              onChange={(e) => setMaxAttempts(e.target.value)}
              hint="1–20 attempts (optional)"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCreateOpen(false)}
              disabled={creating}
            >
              Cancel
            </Button>
            <Button type="submit" loading={creating}>
              Register Endpoint
            </Button>
          </div>
        </form>
      </Dialog>

      <SecretModal
        open={Boolean(createdSecret)}
        onClose={() => setCreatedSecret(null)}
        title="Endpoint Signing Secret"
        subtitle="Store this secret in your receiver environment."
        secretLabel="Signing Secret"
        secretValue={createdSecret || ""}
        warningText="This signing secret is shown only once and is stored AES-256-GCM encrypted on the server. You will not be able to view it again."
        codeHint={`// Verify X-Webhook-Signature: t=<unix>,v1=<hex>
const crypto = require("crypto");
const [tPart, v1Part] = header.split(",");
const t = tPart.split("=")[1];
const expected = crypto
  .createHmac("sha256", "${createdSecret || "whsec_..."}")
  .update(\`\${t}.\${rawBody}\`)
  .digest("hex");`}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Endpoint?"
        description={
          <span>
            Soft-deleting{" "}
            <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">
              {deleteTarget?.url}
            </code>{" "}
            will deactivate it and cancel all pending deliveries. Historical
            delivery records are preserved.
          </span>
        }
        confirmLabel="Delete Endpoint"
        loading={deleting}
      />
    </DashboardShell>
  );
}
