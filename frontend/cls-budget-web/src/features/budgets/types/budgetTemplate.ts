export interface BudgetTemplateResponse {
  budgetTemplateId: number;
  name: string;
  description: string | null;
  accountIds: number[];
}

export interface CreateBudgetTemplateRequest {
  name: string;
  description?: string | null;
  accountIds?: number[] | null;
}
