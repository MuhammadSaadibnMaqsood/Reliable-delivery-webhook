"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Plus, Tags, Trash2 } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { useToast } from "@/components/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Textarea } from "@/components/ui/input";
import { PageLoader } from "@/components/ui/loading";
import { api } from "@/lib/api";
import type { EventType, Project } from "@/lib/types";
import {
  EVENT_TYPE_NAME_PATTERN,
  formatDate,
  formatErrorMessage,
} from "@/lib/utils";

export function EventTypesView({ projectId }: { projectId: string }) {
  const toast = useToast();

  const [project, setProject] = useState<Project | null>(null);
  const [eventTypes, setEventTypes] = useState<EventType[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<EventType | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([api.getProject(projectId), api.listEventTypes(projectId)])
      .then(([projRes, etRes]) => {
        if (!active) return;
        setProject(projRes.project);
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
  }, [projectId]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = name.trim();
    const trimmedDesc = description.trim();
    if (!trimmedName || trimmedName.length > 200) {
      setFormError("Event type name must be between 1 and 200 characters.");
      return;
    }
    if (!EVENT_TYPE_NAME_PATTERN.test(trimmedName)) {
      setFormError(
        "Must be dot-separated segments of letters, digits, _ or - (e.g. order.paid)."
      );
      return;
    }
    if (trimmedDesc.length > 500) {
      setFormError("Description must be at most 500 characters.");
      return;
    }

    setCreating(true);
    try {
      const res = await api.createEventType(projectId, {
        name: trimmedName,
        ...(trimmedDesc ? { description: trimmedDesc } : {}),
      });
      setEventTypes((prev) =>
        [...prev, res.eventType].sort((a, b) => a.name.localeCompare(b.name))
      );
      setCreateOpen(false);
      setName("");
      setDescription("");
      toast.success(`Event type "${res.eventType.name}" created`);
    } catch (err) {
      setFormError(formatErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteEventType(projectId, deleteTarget.id);
      setEventTypes((prev) => prev.filter((et) => et.id !== deleteTarget.id));
      toast.success(`Event type "${deleteTarget.name}" deleted`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(formatErrorMessage(err));
      setDeleteTarget(null);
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
              Event Types
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Registry of allowed event names for ingestion and endpoint
              subscriptions.
            </p>
          </div>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" />
            Create Event Type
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
        ) : eventTypes.length === 0 ? (
          <Card>
            <EmptyState
              icon={Tags}
              title="No event types registered"
              description="Define dot-notation event names like order.paid or user.signup_completed before ingesting events."
              action={
                <Button onClick={() => setCreateOpen(true)}>
                  <Plus className="w-4 h-4" />
                  Create Event Type
                </Button>
              }
            />
          </Card>
        ) : (
          <Card padding={false}>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/75 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-6 py-3.5">Name</th>
                    <th className="px-6 py-3.5">Description</th>
                    <th className="px-6 py-3.5">Created</th>
                    <th className="px-6 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {eventTypes.map((et) => (
                    <tr key={et.id} className="hover:bg-slate-50/60">
                      <td className="px-6 py-4">
                        <code className="font-mono font-medium text-indigo-700 bg-indigo-50 px-2 py-1 rounded">
                          {et.name}
                        </code>
                      </td>
                      <td className="px-6 py-4 text-slate-600">
                        {et.description || (
                          <span className="text-slate-400 italic">
                            No description
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-slate-500 whitespace-nowrap">
                        {formatDate(et.createdAt)}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeleteTarget(et)}
                          title="Delete unused event type"
                        >
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>

      <Dialog
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setFormError(null);
        }}
        title="Create Event Type"
        description="Event types act as the source of truth for ingestion validation."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {formError}
            </div>
          )}

          <Input
            label="Event Type Name"
            placeholder="e.g. order.paid"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={200}
            hint="Dot-separated segments of letters, digits, _ or -."
            required
          />

          <Textarea
            label="Description (optional)"
            placeholder="Emitted when an invoice payment succeeds"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={500}
          />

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
              Create Event Type
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Event Type?"
        description={
          <span>
            Delete{" "}
            <code className="font-mono text-xs bg-slate-100 px-1 py-0.5 rounded">
              {deleteTarget?.name}
            </code>
            ? This only succeeds if no historical events or active endpoint
            subscriptions reference it.
          </span>
        }
        confirmLabel="Delete"
        loading={deleting}
      />
    </DashboardShell>
  );
}
