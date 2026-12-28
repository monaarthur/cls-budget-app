using CLS.Budget.Application.BudgetTemplates.Dtos;
using CLS.Budget.Application.Common;

namespace CLS.Budget.Application.Abstractions.Services;

public interface IBudgetTemplateService
{
    Task<ApiResponse<IReadOnlyList<BudgetTemplateResponse>>> GetAllAsync(
        CancellationToken cancellationToken = default);

    Task<ApiResponse<BudgetTemplateResponse>> CreateAsync(
        CreateBudgetTemplateRequest request,
        CancellationToken cancellationToken = default);

    Task<ApiResponse<BudgetTemplateResponse>> UpdateAsync(
        int budgetTemplateId,
        CreateBudgetTemplateRequest request,
        CancellationToken cancellationToken = default);

    Task<ApiResponse<object>> DeleteAsync(
        int budgetTemplateId,
        CancellationToken cancellationToken = default);
}
