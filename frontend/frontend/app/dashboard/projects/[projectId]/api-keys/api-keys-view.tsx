"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Ban, KeyRound, Plus } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { useToast } from "@/components/providers/toast-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { PageLoader } from "@/components/ui/loading";
import { SecretModal } from "@/components/ui/secret-modal";
import { API_BASE, api } from "@/lib/api";
import type { ApiKeyRecord, Project } from "@/lib/types";
import {
  formatDateTime,
  formatErrorMessage,
  formatRelativeTime,
} from "@/lib/utils";

export function ApiKeysView({ projectId }: { projectId: string }) {
  const toast = useToast();

  const [project, setProject] = useState<Project | null>(null);
  const [apiKeys, setApiKeys] = useState<ApiKeyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [plaintextKey, setPlaintextKey] = useState<string | null>(null);

  const [revokeTarget, setRevokeTarget] = useState<ApiKeyRecord | null>(null);
  const [revoking, setRevoking] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([api.getProject(projectId), api.listApiKeys(projectId)])
      .then(([projRes, keysRes]) => {
        if (!active) return;
        setProject(projRes.project);
        setApiKeys(keysRes.apiKeys);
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

    const trimmed = name.trim();
    if (!trimmed || trimmed.length > 100) {
      setFormError("API key name must be between 1 and 100 characters.");
      return;
    }

    setCreating(true);
    try {
      const res = await api.createApiKey(projectId, { name: trimmed });
      const createdRecord: ApiKeyRecord = {
        ...res.apiKey,
        lastUsedAt: null,
        revokedAt: null,
      };
      setApiKeys((prev) => [createdRecord, ...prev]);
      setCreateOpen(false);
      setName("");
      setPlaintextKey(res.plaintextKey);
      toast.success("API key created");
    } catch (err) {
      setFormError(formatErrorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    setRevoking(true);
    try {
      const res = await api.revokeApiKey(projectId, revokeTarget.id);
      setApiKeys((prev) =>
        prev.map((k) => (k.id === revokeTarget.id ? res.apiKey : k))
      );
      toast.success(`API key "${revokeTarget.name}" revoked`);
      setRevokeTarget(null);
    } catch (err) {
      toast.error(formatErrorMessage(err));
    } finally {
      setRevoking(false);
    }
  };

  return (
    <DashboardShell projectId={projectId} projectName={project?.name}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              API Keys
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Used via the{" "}
              <code className="font-mono text-slate-700">X-API-Key</code> header
              to publish events to this project.
            </p>
          </div>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" />
            Create API Key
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
        ) : apiKeys.length === 0 ? (
          <Card>
            <EmptyState
              icon={KeyRound}
              title="No API keys minted"
              description="Mint a project API key to authenticate producers calling POST /api/v1/events."
              action={
                <Button onClick={() => setCreateOpen(true)}>
                  <Plus className="w-4 h-4" />
                  Create API Key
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
                    <th className="px-6 py-3.5">Key Prefix</th>
                    <th className="px-6 py-3.5">Status</th>
                    <th className="px-6 py-3.5">Last Used</th>
                    <th className="px-6 py-3.5">Created</th>
                    <th className="px-6 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {apiKeys.map((key) => {
                    const isRevoked = key.revokedAt !== null;
                    return (
                      <tr key={key.id} className="hover:bg-slate-50/60">
                        <td className="px-6 py-4 font-medium text-slate-900">
                          {key.name}
                        </td>
                        <td className="px-6 py-4">
                          <code className="font-mono text-xs bg-slate-100 text-slate-700 px-2 py-1 rounded">
                            {key.keyPrefix}_••••••••
                          </code>
                        </td>
                        <td className="px-6 py-4">
                          {isRevoked ? (
                            <Badge variant="error" dot>
                              Revoked
                            </Badge>
                          ) : (
                            <Badge variant="success" dot>
                              Active
                            </Badge>
                          )}
                        </td>
                        <td className="px-6 py-4 text-slate-500 whitespace-nowrap">
                          {key.lastUsedAt
                            ? formatRelativeTime(key.lastUsedAt)
                            : "Never"}
                        </td>
                        <td className="px-6 py-4 text-slate-500 whitespace-nowrap">
                          {formatDateTime(key.createdAt)}
                        </td>
                        <td className="px-6 py-4 text-right">
                          {isRevoked ? (
                            <span className="text-xs text-slate-400">
                              Revoked{" "}
                              {key.revokedAt
                                ? formatRelativeTime(key.revokedAt)
                                : ""}
                            </span>
                          ) : (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setRevokeTarget(key)}
                              className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              Revoke
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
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
        title="Create API Key"
        description="Give this key a descriptive name so you can identify which service uses it."
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {formError}
            </div>
          )}

          <Input
            label="Key Name"
            placeholder="e.g. Production Backend"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            required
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
              Mint Key
            </Button>
          </div>
        </form>
      </Dialog>

      <SecretModal
        open={Boolean(plaintextKey)}
        onClose={() => setPlaintextKey(null)}
        title="API Key Created"
        subtitle="Copy your API key now — it cannot be retrieved again."
        secretLabel="Plaintext API Key"
        secretValue={plaintextKey || ""}
        warningText="Only the SHA-256 hash of this key is stored by the server. Once you close this dialog, the full key cannot be shown again."
        codeHint={`curl -X POST ${API_BASE}/api/v1/events \\
  -H "Content-Type: application/json" \\
  -H "X-API-Key: ${plaintextKey || "whk_..."}" \\
  -H "Idempotency-Key: evt_12345" \\
  -d '{"eventType":"order.paid","payload":{"amount":1000}}'`}
      />

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        onConfirm={handleRevoke}
        title="Revoke API Key?"
        description={
          <span>
            Revoking <strong>{revokeTarget?.name}</strong> (
            <code className="font-mono text-xs">{revokeTarget?.keyPrefix}</code>
            ) immediately blocks all event ingestion requests using it. Keys
            remain in the audit log and cannot be un-revoked.
          </span>
        }
        confirmLabel="Revoke Key"
        loading={revoking}
      />
    </DashboardShell>
  );
}
