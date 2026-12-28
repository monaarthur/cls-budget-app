import { apiDelete, apiGet, apiPost, apiPut } from "@/lib/api/client";
import type {
  BudgetTemplateResponse,
  CreateBudgetTemplateRequest,
} from "@/features/budgets/types/budgetTemplate";

const basePath = "/api/v1/budget-templates";

export const budgetTemplatesApi = {
  getAll: () => apiGet<BudgetTemplateResponse[]>(basePath),
  create: (body: CreateBudgetTemplateRequest) =>
    apiPost<BudgetTemplateResponse, CreateBudgetTemplateRequest>(basePath, body),
  update: (id: number, body: CreateBudgetTemplateRequest) =>
    apiPut<BudgetTemplateResponse, CreateBudgetTemplateRequest>(
      `${basePath}/${id}`,
      body,
    ),
  remove: (id: number) => apiDelete<null>(`${basePath}/${id}`),
};
