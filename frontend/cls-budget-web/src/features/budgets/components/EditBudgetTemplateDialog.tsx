"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Save, X } from "lucide-react";
import { accountsApi } from "@/features/accounts/api/accountsApi";
import { budgetTemplatesApi } from "@/features/budgets/api/budgetTemplatesApi";
import { getAccountCategoryName } from "@/features/accounts/data/accountCategories";
import type { AccountResponse } from "@/features/accounts/types/account";
import type { BudgetTemplateResponse } from "@/features/budgets/types/budgetTemplate";
import { Card } from "@/components/ui/Card";
import { ApiError } from "@/lib/api/client";

export function EditBudgetTemplateDialog({
  template,
  onClose,
  onSaved,
}: {
  template: BudgetTemplateResponse;
  onClose: () => void;
  onSaved: (updated: BudgetTemplateResponse) => void;
}) {
  const [name, setName] = useState(template.name);
  const [description, setDescription] = useState(template.description ?? "");
  const [accountIds, setAccountIds] = useState<number[]>(template.accountIds);
  const [accounts, setAccounts] = useState<AccountResponse[]>([]);
  const [accountsLoaded, setAccountsLoaded] = useState(false);
  const [addAccountId, setAddAccountId] = useState<number | "">("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !submitting) onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose, submitting]);

  useEffect(() => {
    void accountsApi
      .getAll()
      .then((result) => setAccounts(result.data ?? []))
      .catch(() => setAccounts([]))
      .finally(() => setAccountsLoaded(true));
  }, []);

  const selectedAccounts = useMemo(
    () =>
      accounts
        .filter((account) => accountIds.includes(account.accountId))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [accounts, accountIds],
  );

  const availableAccounts = useMemo(
    () =>
      accounts
        .filter((account) => !accountIds.includes(account.accountId))
        .sort((a, b) => a.name.localeCompare(b.name)),
    [accounts, accountIds],
  );

  useEffect(() => {
    setAddAccountId(availableAccounts[0]?.accountId ?? "");
  }, [availableAccounts]);

  function handleAddAccount() {
    if (addAccountId === "") return;
    setAccountIds((current) =>
      current.includes(addAccountId) ? current : [...current, addAccountId],
    );
  }

  function handleRemoveAccount(accountId: number) {
    setAccountIds((current) => current.filter((id) => id !== accountId));
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Enter a template name.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const result = await budgetTemplatesApi.update(template.budgetTemplateId, {
        name: trimmed,
        description: description.trim() || null,
        accountIds,
      });
      const updated = result.data;
      if (!updated) {
        throw new Error("Template was not returned from the API.");
      }
      onSaved(updated);
      onClose();
    } catch (err) {
      const message =
        err instanceof ApiError
          ? err.errors.length > 0
            ? err.errors.join(" ")
            : err.message
          : err instanceof Error
            ? err.message
            : "Failed to update budget template";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-budget-template-title"
      onClick={submitting ? undefined : onClose}
    >
      <Card className="w-full max-w-lg p-5 shadow-xl">
        <div onClick={(event) => event.stopPropagation()}>
          <div className="mb-4 flex items-start justify-between gap-3">
            <h2
              id="edit-budget-template-title"
              className="text-lg font-semibold text-[var(--foreground)]"
            >
              Edit template
            </h2>
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg p-1 text-[var(--muted)] hover:bg-black/[0.04] disabled:opacity-40"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>

          <form onSubmit={(event) => void handleSave(event)} className="space-y-4">
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium">Name</span>
              <input
                type="text"
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                disabled={submitting}
                className="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm"
              />
            </label>

            <label className="block text-sm">
              <span className="mb-1.5 block font-medium">Description (optional)</span>
              <input
                type="text"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                disabled={submitting}
                className="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm"
              />
            </label>

            <div>
              <p className="mb-1.5 text-sm font-medium">Accounts</p>
              {accountIds.length === 0 ? (
                <p className="mb-2 text-sm text-[var(--muted)]">
                  Includes all accounts. Add one to limit this template.
                </p>
              ) : (
                <ul className="mb-2 divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
                  {selectedAccounts.map((account) => (
                    <li
                      key={account.accountId}
                      className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                    >
                      <span className="min-w-0 truncate">
                        {account.name}
                        <span className="text-[var(--muted)]">
                          {" "}
                          · {getAccountCategoryName(account.accountCategoryId)}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveAccount(account.accountId)}
                        disabled={submitting}
                        className="shrink-0 text-xs font-medium text-[var(--link)] hover:underline disabled:opacity-40"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {!accountsLoaded ? (
                <p className="text-sm text-[var(--muted)]">Loading accounts…</p>
              ) : availableAccounts.length > 0 ? (
                <div className="flex gap-2">
                  <select
                    value={addAccountId}
                    onChange={(event) =>
                      setAddAccountId(
                        event.target.value === ""
                          ? ""
                          : Number(event.target.value),
                      )
                    }
                    disabled={submitting}
                    className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm"
                  >
                    {availableAccounts.map((account) => (
                      <option key={account.accountId} value={account.accountId}>
                        {account.name} · {getAccountCategoryName(account.accountCategoryId)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleAddAccount}
                    disabled={submitting || addAccountId === ""}
                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-3 py-2 text-sm font-medium disabled:opacity-40"
                  >
                    <Plus size={14} aria-hidden />
                    Add
                  </button>
                </div>
              ) : (
                <p className="text-sm text-[var(--muted)]">
                  All accounts are already on this template.
                </p>
              )}
            </div>

            {error ? (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900">
                {error}
              </p>
            ) : null}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-medium disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || !name.trim()}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--link)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
              >
                <Save size={15} aria-hidden />
                {submitting ? "Saving…" : "Save template"}
              </button>
            </div>
          </form>
        </div>
      </Card>
    </div>
  );
}
