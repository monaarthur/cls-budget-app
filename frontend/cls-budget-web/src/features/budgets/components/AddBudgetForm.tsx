"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { appHref } from "@/components/AppLink";
import { budgetsApi } from "@/features/budgets/api/budgetsApi";
import { budgetTemplatesApi } from "@/features/budgets/api/budgetTemplatesApi";
import {
  dateInputToIso,
  getDefaultBudgetPeriod,
  nameFromStartDate,
  toDateInputValue,
} from "@/features/budgets/utils/budgetFormat";
import type { BudgetTemplateResponse } from "@/features/budgets/types/budgetTemplate";
import { Card } from "@/components/ui/Card";
import { ApiError } from "@/lib/api/client";

const ADD_TEMPLATE_VALUE = "__add_template__";

export function AddBudgetForm({
  onCreated,
  onTemplateCreated,
}: {
  onCreated: (name: string) => void;
  onTemplateCreated?: () => void;
}) {
  const router = useRouter();
  const defaults = getDefaultBudgetPeriod();
  const [templates, setTemplates] = useState<BudgetTemplateResponse[]>([]);
  const [templateId, setTemplateId] = useState<number | "">("");
  const [addingTemplate, setAddingTemplate] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState("");
  const [newTemplateDescription, setNewTemplateDescription] = useState("");
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [name, setName] = useState(defaults.name);
  const [startDate, setStartDate] = useState(toDateInputValue(defaults.startPeriod));
  const [endDate, setEndDate] = useState(toDateInputValue(defaults.endPeriod));
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadTemplates() {
      setLoadingTemplates(true);
      try {
        const result = await budgetTemplatesApi.getAll();
        const items = result.data ?? [];
        setTemplates(items);
        if (items.length > 0) {
          setTemplateId(items[0].budgetTemplateId);
        }
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : "Failed to load budget templates";
        setError(message);
      } finally {
        setLoadingTemplates(false);
      }
    }

    void loadTemplates();
  }, []);

  function handleStartDateChange(value: string) {
    setStartDate(value);
    setName(nameFromStartDate(value));
  }

  function handleTemplateChange(value: string) {
    if (value === ADD_TEMPLATE_VALUE) {
      setAddingTemplate(true);
      setNewTemplateName("");
      setNewTemplateDescription("");
      setError(null);
      return;
    }

    setAddingTemplate(false);
    setTemplateId(value ? Number(value) : "");
  }

  async function handleCreateTemplate() {
    const trimmed = newTemplateName.trim();
    if (!trimmed) {
      setError("Enter a template name.");
      return;
    }

    setSavingTemplate(true);
    setError(null);
    try {
      const result = await budgetTemplatesApi.create({
        name: trimmed,
        description: newTemplateDescription.trim() || null,
      });
      const created = result.data;
      if (!created) {
        throw new Error("Template was not returned from the API.");
      }

      setTemplates((current) =>
        [...current, created].sort((a, b) => a.name.localeCompare(b.name)),
      );
      setTemplateId(created.budgetTemplateId);
      setAddingTemplate(false);
      setNewTemplateName("");
      setNewTemplateDescription("");
      onTemplateCreated?.();
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.errors.length > 0
            ? err.errors.join(" ")
            : err.message
          : err instanceof Error
            ? err.message
            : "Failed to create budget template";
      setError(message);
    } finally {
      setSavingTemplate(false);
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    if (templateId === "") {
      setError("Select a budget template.");
      return;
    }

    const trimmedName = name.trim();
    if (endDate < startDate) {
      setError("End date must be on or after the start date.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const result = await budgetsApi.create({
        name: trimmedName,
        startPeriod: dateInputToIso(startDate),
        endPeriod: dateInputToIso(endDate),
        budgetTemplateId: templateId,
      });

      const created = result.data;
      if (!created) {
        throw new Error("Budget was not returned from the API.");
      }

      onCreated(trimmedName);
      router.push(appHref(`/budgets/detail?id=${created.budgetId}`));
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.errors.length > 0
            ? err.errors.join(" ")
            : err.message
          : err instanceof Error
            ? err.message
            : "Failed to create budget";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  const selectedTemplate = templates.find(
    (template) => template.budgetTemplateId === templateId,
  );

  return (
    <Card className="p-5">
      <h2 className="text-base font-semibold">New budget</h2>
      <p className="mt-1 text-sm text-[var(--muted)]">
        Choose a template and set the budget period.
      </p>

      <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
        <label className="block">
          <span className="text-sm font-medium">Template</span>
          <select
            required={!addingTemplate}
            disabled={loadingTemplates || submitting || savingTemplate}
            value={addingTemplate ? ADD_TEMPLATE_VALUE : templateId}
            onChange={(e) => handleTemplateChange(e.target.value)}
            className="mt-1 w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--link)] disabled:opacity-60"
          >
            {loadingTemplates ? (
              <option value="">Loading templates…</option>
            ) : templates.length === 0 ? (
              <option value="">No templates available</option>
            ) : (
              templates.map((template) => (
                <option key={template.budgetTemplateId} value={template.budgetTemplateId}>
                  {template.name}
                </option>
              ))
            )}
            <option value={ADD_TEMPLATE_VALUE}>+ New template…</option>
          </select>
          {selectedTemplate?.description && !addingTemplate ? (
            <span className="mt-1 block text-xs text-[var(--muted)]">
              {selectedTemplate.description}
            </span>
          ) : null}
        </label>

        {addingTemplate ? (
          <div className="space-y-3 rounded-xl border border-[var(--border)] p-3">
            <label className="block">
              <span className="text-sm font-medium">Template name</span>
              <input
                type="text"
                required
                value={newTemplateName}
                onChange={(e) => setNewTemplateName(e.target.value)}
                disabled={savingTemplate || submitting}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleCreateTemplate();
                  }
                }}
                className="mt-1 w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--link)]"
              />
            </label>
            <label className="block">
              <span className="text-sm font-medium">Description (optional)</span>
              <input
                type="text"
                value={newTemplateDescription}
                onChange={(e) => setNewTemplateDescription(e.target.value)}
                disabled={savingTemplate || submitting}
                className="mt-1 w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--link)]"
              />
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void handleCreateTemplate()}
                disabled={savingTemplate || submitting || !newTemplateName.trim()}
                className="rounded-full bg-[var(--link)] px-3 py-1.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {savingTemplate ? "Saving…" : "Save template"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddingTemplate(false);
                  setError(null);
                }}
                disabled={savingTemplate || submitting}
                className="rounded-full border border-[var(--border)] px-3 py-1.5 text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : null}

        <label className="block">
          <span className="text-sm font-medium">Name</span>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={submitting}
            className="mt-1 w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--link)]"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-sm font-medium">Start</span>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => handleStartDateChange(e.target.value)}
              disabled={submitting}
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--link)]"
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium">End</span>
            <input
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              disabled={submitting}
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm outline-none focus:border-[var(--link)]"
            />
          </label>
        </div>

        {error ? (
          <p className="text-sm text-[var(--negative)]">{error}</p>
        ) : null}

        <button
          type="submit"
          disabled={
            submitting ||
            loadingTemplates ||
            addingTemplate ||
            savingTemplate ||
            templateId === "" ||
            templates.length === 0 ||
            !name.trim()
          }
          className="inline-flex items-center gap-2 rounded-full bg-[var(--link)] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          {submitting ? "Creating…" : "Create budget"}
        </button>
      </form>
    </Card>
  );
}
