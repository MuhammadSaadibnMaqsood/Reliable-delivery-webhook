"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  KeyRound,
  Radio,
  Send,
  Tags,
  Trash2,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { useToast } from "@/components/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CopyButton } from "@/components/ui/copy-button";
import { Input, Textarea } from "@/components/ui/input";
import { PageLoader } from "@/components/ui/loading";
import { API_BASE, api } from "@/lib/api";
import type { ApiKeyRecord, Endpoint, EventType, Project } from "@/lib/types";
import { formatDateTime, formatErrorMessage } from "@/lib/utils";

export function ProjectOverviewView({ projectId }: { projectId: string }) {
  const router = useRouter();
  const toast = useToast();

  const [project, setProject] = useState<Project | null>(null);
  const [endpoints, setEndpoints] = useState<Endpoint[]>([]);
  const [eventTypes, setEventTypes] = useState<EventType[]>([]);
  const [apiKeys, setApiKeys] = useState<ApiKeyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      api.getProject(projectId),
      api.listEndpoints(projectId),
      api.listEventTypes(projectId),
      api.listApiKeys(projectId),
    ])
      .then(([projRes, epRes, etRes, keyRes]) => {
        if (!active) return;
        setProject(projRes.project);
        setName(projRes.project.name);
        setDescription(projRes.project.description ?? "");
        setEndpoints(epRes.endpoints);
        setEventTypes(etRes.eventTypes);
        setApiKeys(keyRes.apiKeys);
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

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!project) return;

    const trimmedName = name.trim();
    const trimmedDesc = description.trim();

    if (!trimmedName || trimmedName.length > 100) {
      toast.error("Project name must be between 1 and 100 characters.");
      return;
    }
    if (trimmedDesc.length > 500) {
      toast.error("Description must be at most 500 characters.");
      return;
    }

    const payload: { name?: string; description?: string | null } = {};
    if (trimmedName !== project.name) payload.name = trimmedName;
    const nextDesc = trimmedDesc === "" ? null : trimmedDesc;
    if (nextDesc !== project.description) payload.description = nextDesc;

    if (Object.keys(payload).length === 0) {
      toast.info("No changes to save.");
      return;
    }

    setSaving(true);
    try {
      const res = await api.updateProject(projectId, payload);
      setProject(res.project);
      setName(res.project.name);
      setDescription(res.project.description ?? "");
      toast.success("Project updated");
    } catch (err) {
      toast.error(formatErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const { summary } = await api.deleteProject(projectId);
      toast.success(
        `Project deleted (${summary.apiKeysRevoked} keys revoked, ${summary.endpointsDeactivated} endpoints deactivated, ${summary.pendingDeliveriesCancelled} pending deliveries cancelled)`
      );
      router.push("/dashboard");
    } catch (err) {
      toast.error(formatErrorMessage(err));
      setDeleting(false);
    }
  };

  const activeEndpointsCount = endpoints.filter((e) => e.isActive).length;
  const activeKeysCount = apiKeys.filter((k) => !k.revokedAt).length;

  return (
    <DashboardShell projectId={projectId} projectName={project?.name}>
      {loading ? (
        <PageLoader />
      ) : error || !project ? (
        <Card className="border-red-200 bg-red-50">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-sm text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error || "Project not found"}</span>
            </div>
            <Link href="/dashboard">
              <Button variant="secondary" size="sm">
                Back to Projects
              </Button>
            </Link>
          </div>
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                {project.name}
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                {project.description || "No description set."}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <code className="text-xs font-mono bg-white border border-slate-200 px-2.5 py-1.5 rounded-lg text-slate-600">
                {project.id}
              </code>
              <CopyButton value={project.id} />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link
              href={`/dashboard/projects/${projectId}/endpoints`}
              className="block group"
            >
              <Card className="hover:border-indigo-300 transition-colors h-full">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                    Endpoints
                  </span>
                  <Radio className="w-4 h-4 text-indigo-500" />
                </div>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  {endpoints.length}
                </p>
                <p className="mt-1 text-xs text-slate-500 flex items-center justify-between">
                  <span>{activeEndpointsCount} active</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600 transition-colors" />
                </p>
              </Card>
            </Link>

            <Link
              href={`/dashboard/projects/${projectId}/event-types`}
              className="block group"
            >
              <Card className="hover:border-indigo-300 transition-colors h-full">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                    Event Types
                  </span>
                  <Tags className="w-4 h-4 text-emerald-500" />
                </div>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  {eventTypes.length}
                </p>
                <p className="mt-1 text-xs text-slate-500 flex items-center justify-between">
                  <span>Registered schemas</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600 transition-colors" />
                </p>
              </Card>
            </Link>

            <Link
              href={`/dashboard/projects/${projectId}/api-keys`}
              className="block group"
            >
              <Card className="hover:border-indigo-300 transition-colors h-full">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                    API Keys
                  </span>
                  <KeyRound className="w-4 h-4 text-amber-500" />
                </div>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  {activeKeysCount}
                </p>
                <p className="mt-1 text-xs text-slate-500 flex items-center justify-between">
                  <span>{apiKeys.length} total minted</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600 transition-colors" />
                </p>
              </Card>
            </Link>

            <Link
              href={`/dashboard/projects/${projectId}/events`}
              className="block group"
            >
              <Card className="hover:border-indigo-300 transition-colors h-full">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                    Event Tester
                  </span>
                  <Send className="w-4 h-4 text-indigo-500" />
                </div>
                <p className="mt-2 text-sm font-semibold text-slate-900">
                  Ingest & Retry
                </p>
                <p className="mt-2 text-xs text-slate-500 flex items-center justify-between">
                  <span>Test pipeline</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-indigo-600 transition-colors" />
                </p>
              </Card>
            </Link>
          </div>

          <Card>
            <CardHeader
              title="Quick Start: Ingest an Event"
              description="Publish events from your backend using a project API key and an Idempotency-Key header."
              action={
                <Link href={`/dashboard/projects/${projectId}/events`}>
                  <Button variant="secondary" size="sm">
                    Open Playground
                  </Button>
                </Link>
              }
            />
            <pre className="rounded-lg bg-slate-950 text-slate-100 font-mono text-xs p-4 overflow-x-auto leading-relaxed">
{`curl -X POST ${API_BASE}/api/v1/events \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: whk_YOUR_API_KEY" \\
  -H "Idempotency-Key: evt_$(date +%s)" \\
  -d '{
    "eventType": "${eventTypes[0]?.name || "order.paid"}",
    "payload": { "orderId": "ord_123", "amount": 4900 }
  }'`}
            </pre>
          </Card>

          <Card>
            <CardHeader
              title="Project Settings"
              description={`Created ${formatDateTime(project.createdAt)} · Last updated ${formatDateTime(project.updatedAt)}`}
            />
            <form onSubmit={handleSave} className="space-y-4 max-w-xl">
              <Input
                label="Project Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
                required
              />
              <Textarea
                label="Description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional project description (leave blank to clear)"
                maxLength={500}
              />
              <div className="flex justify-end">
                <Button type="submit" loading={saving}>
                  Save Changes
                </Button>
              </div>
            </form>
          </Card>

          <Card className="border-red-200">
            <CardHeader
              title="Danger Zone"
              description="Soft-deleting a project immediately revokes all API keys, deactivates all endpoints, and cancels pending deliveries."
            />
            <Button variant="danger" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="w-4 h-4" />
              Delete Project
            </Button>
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDelete}
        title="Delete Project?"
        description={
          <span>
            Deleting <strong>{project?.name}</strong> will atomically revoke all{" "}
            {activeKeysCount} active API key(s), deactivate all{" "}
            {activeEndpointsCount} active endpoint(s), and cancel any pending
            deliveries. Historical logs remain preserved.
          </span>
        }
        confirmLabel="Delete Project"
        loading={deleting}
      />
    </DashboardShell>
  );
}
