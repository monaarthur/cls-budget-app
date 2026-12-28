"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { budgetTemplatesApi } from "@/features/budgets/api/budgetTemplatesApi";
import { EditBudgetTemplateDialog } from "@/features/budgets/components/EditBudgetTemplateDialog";
import type { BudgetTemplateResponse } from "@/features/budgets/types/budgetTemplate";
import { Card } from "@/components/ui/Card";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { ApiError } from "@/lib/api/client";

function accountsLabel(template: BudgetTemplateResponse): string {
  if (template.accountIds.length === 0) return "All accounts";
  const count = template.accountIds.length;
  return `${count} ${count === 1 ? "account" : "accounts"}`;
}

export function BudgetTemplateList({
  onChanged,
}: {
  onChanged?: () => void;
}) {
  const [templates, setTemplates] = useState<BudgetTemplateResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<BudgetTemplateResponse | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await budgetTemplatesApi.getAll();
      setTemplates(result.data ?? []);
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Failed to load budget templates";
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleDelete(template: BudgetTemplateResponse) {
    if (
      !window.confirm(
        `Delete template "${template.name}"? Budgets that already use it are not changed.`,
      )
    ) {
      return;
    }

    setDeletingId(template.budgetTemplateId);
    setError(null);
    try {
      await budgetTemplatesApi.remove(template.budgetTemplateId);
      setTemplates((current) =>
        current.filter(
          (item) => item.budgetTemplateId !== template.budgetTemplateId,
        ),
      );
      onChanged?.();
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.errors.length > 0
            ? err.errors.join(" ")
            : err.message
          : err instanceof Error
            ? err.message
            : "Failed to delete budget template";
      setError(message);
    } finally {
      setDeletingId(null);
    }
  }

  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2].map((i) => (
          <div
            key={i}
            className="h-16 animate-pulse rounded-2xl bg-[var(--card)]"
          />
        ))}
      </div>
    );
  }

  return (
    <section>
      <SectionTitle title="Budget templates" />
      {error ? (
        <p className="mb-3 text-sm text-[var(--negative)]">{error}</p>
      ) : null}
      {templates.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-[var(--muted)]">No templates yet.</p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Create one from the Add budget form.
          </p>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="grid grid-cols-[1fr_1fr_auto_auto] gap-4 border-b border-[var(--border)] bg-[#f8fafc]/80 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--muted)]">
            <span>Name</span>
            <span>Description</span>
            <span>Accounts</span>
            <span className="sr-only">Actions</span>
          </div>
          <ul className="divide-y divide-[var(--border)]">
            {templates.map((template) => (
              <li
                key={template.budgetTemplateId}
                className="grid grid-cols-[1fr_1fr_auto_auto] items-center gap-4 px-4 py-3"
              >
                <p className="min-w-0 truncate font-medium">{template.name}</p>
                <p className="min-w-0 truncate text-sm text-[var(--muted)]">
                  {template.description || "—"}
                </p>
                <p className="text-sm tabular-nums text-[var(--muted)]">
                  {accountsLabel(template)}
                </p>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setEditing(template)}
                    disabled={deletingId === template.budgetTemplateId}
                    className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-black/[0.04] disabled:opacity-40"
                    aria-label={`Edit ${template.name}`}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(template)}
                    disabled={deletingId === template.budgetTemplateId}
                    className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-black/[0.04] disabled:opacity-40"
                    aria-label={`Delete ${template.name}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {editing ? (
        <EditBudgetTemplateDialog
          template={editing}
          onClose={() => setEditing(null)}
          onSaved={(updated) => {
            setTemplates((current) =>
              current
                .map((item) =>
                  item.budgetTemplateId === updated.budgetTemplateId
                    ? updated
                    : item,
                )
                .sort((a, b) => a.name.localeCompare(b.name)),
            );
            onChanged?.();
          }}
        />
      ) : null}
    </section>
  );
}
