"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  Plus,
  AlertCircle,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { useToast } from "@/components/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CopyButton } from "@/components/ui/copy-button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Textarea } from "@/components/ui/input";
import { PageLoader } from "@/components/ui/loading";
import { api } from "@/lib/api";
import type { PaginationMeta, Project } from "@/lib/types";
import { formatErrorMessage, formatRelativeTime } from "@/lib/utils";

export default function DashboardPage() {
  const toast = useToast();

  const [projects, setProjects] = useState<Project[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    pageSize: 12,
    totalItems: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadProjects = useCallback(async (page = 1) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listProjects(page, 12);
      setProjects(res.items);
      setPagination(res.pagination);
    } catch (err) {
      setError(formatErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    api
      .listProjects(1, 12)
      .then((res) => {
        if (!active) return;
        setProjects(res.items);
        setPagination(res.pagination);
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
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedName = name.trim();
    const trimmedDesc = description.trim();
    if (!trimmedName || trimmedName.length > 100) {
      setFormError("Project name must be between 1 and 100 characters.");
      return;
    }
    if (trimmedDesc.length > 500) {
      setFormError("Description must be at most 500 characters.");
      return;
    }

    setCreating(true);
    try {
      await api.createProject({
        name: trimmedName,
        ...(trimmedDesc ? { description: trimmedDesc } : {}),
      });
      toast.success("Project created");
      setCreateOpen(false);
      setName("");
      setDescription("");
      await loadProjects(1);
    } catch (err) {
      setFormError(formatErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Projects
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Each project isolates its own endpoints, event types, API keys,
              and webhook deliveries.
            </p>
          </div>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" />
            New Project
          </Button>
        </div>

        {loading ? (
          <PageLoader />
        ) : error ? (
          <Card className="border-red-200 bg-red-50">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 text-sm text-red-700">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => loadProjects(pagination.page)}
              >
                Retry
              </Button>
            </div>
          </Card>
        ) : projects.length === 0 ? (
          <Card>
            <EmptyState
              icon={FolderKanban}
              title="No projects yet"
              description="Create your first webhook project to register endpoints, define event types, and mint API keys."
              action={
                <Button onClick={() => setCreateOpen(true)}>
                  <Plus className="w-4 h-4" />
                  Create Project
                </Button>
              }
            />
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {projects.map((project) => (
                <Card
                  key={project.id}
                  padding={false}
                  className="flex flex-col justify-between hover:border-indigo-300 transition-colors"
                >
                  <div className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/dashboard/projects/${project.id}`}
                        className="font-semibold text-slate-900 hover:text-indigo-600 transition-colors line-clamp-1"
                      >
                        {project.name}
                      </Link>
                      <span className="text-xs text-slate-400 shrink-0">
                        {formatRelativeTime(project.createdAt)}
                      </span>
                    </div>

                    <p className="text-sm text-slate-500 line-clamp-2 min-h-[2.5rem]">
                      {project.description || "No description provided."}
                    </p>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <code className="text-[11px] font-mono text-slate-500 bg-slate-100 px-2 py-1 rounded truncate">
                        {project.id}
                      </code>
                      <CopyButton value={project.id} label="ID" />
                    </div>
                  </div>

                  <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 rounded-b-xl flex justify-end">
                    <Link
                      href={`/dashboard/projects/${project.id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                    >
                      Open Workspace
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </Card>
              ))}
            </div>

            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between pt-2">
                <p className="text-xs text-slate-500">
                  Page {pagination.page} of {pagination.totalPages} (
                  {pagination.totalItems} total)
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={pagination.page <= 1}
                    onClick={() => loadProjects(pagination.page - 1)}
                  >
                    <ChevronLeft className="w-4 h-4" />
                    Previous
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => loadProjects(pagination.page + 1)}
                  >
                    Next
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Create Project Dialog */}
      <Dialog
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setFormError(null);
        }}
        title="Create Project"
        description="Group endpoints, event types, and API keys for an application."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {formError}
            </div>
          )}

          <Input
            label="Project Name"
            placeholder="e.g. Billing Service"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            required
          />

          <Textarea
            label="Description (optional)"
            placeholder="What events does this project emit?"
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
              Create Project
            </Button>
          </div>
        </form>
      </Dialog>
    </DashboardShell>
  );
}
