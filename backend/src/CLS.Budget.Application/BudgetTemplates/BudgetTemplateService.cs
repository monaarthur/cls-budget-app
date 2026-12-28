using CLS.Budget.Application.Abstractions.Repositories;
using CLS.Budget.Application.Abstractions.Services;
using CLS.Budget.Application.BudgetTemplates.Dtos;
using CLS.Budget.Application.Common;

namespace CLS.Budget.Application.BudgetTemplates;

public sealed class BudgetTemplateService(
    IBudgetTemplateRepository budgetTemplateRepository,
    IBudgetRepository budgetRepository)
    : IBudgetTemplateService
{
    public async Task<ApiResponse<IReadOnlyList<BudgetTemplateResponse>>> GetAllAsync(
        CancellationToken cancellationToken = default)
    {
        var templates = await budgetTemplateRepository.GetAllAsync(cancellationToken);
        var data = templates.Select(BudgetTemplateMapper.ToResponse).ToList();
        return ApiResponse<IReadOnlyList<BudgetTemplateResponse>>.Ok(data);
    }

    public async Task<ApiResponse<BudgetTemplateResponse>> CreateAsync(
        CreateBudgetTemplateRequest request,
        CancellationToken cancellationToken = default)
    {
        var created = await budgetTemplateRepository.AddAsync(
            BudgetTemplateMapper.ToEntity(request),
            cancellationToken);

        return ApiResponse<BudgetTemplateResponse>.Ok(BudgetTemplateMapper.ToResponse(created));
    }

    public async Task<ApiResponse<BudgetTemplateResponse>> UpdateAsync(
        int budgetTemplateId,
        CreateBudgetTemplateRequest request,
        CancellationToken cancellationToken = default)
    {
        var template = await budgetTemplateRepository.GetByIdAsync(budgetTemplateId, cancellationToken);
        if (template is null)
        {
            return ApiResponse<BudgetTemplateResponse>.Fail(
                $"Budget template with id {budgetTemplateId} was not found.");
        }

        BudgetTemplateMapper.ApplyUpdate(template, request);
        await budgetTemplateRepository.UpdateAsync(template, cancellationToken);
        return ApiResponse<BudgetTemplateResponse>.Ok(BudgetTemplateMapper.ToResponse(template));
    }

    public async Task<ApiResponse<object>> DeleteAsync(
        int budgetTemplateId,
        CancellationToken cancellationToken = default)
    {
        var template = await budgetTemplateRepository.GetByIdAsync(budgetTemplateId, cancellationToken);
        if (template is null)
        {
            return ApiResponse<object>.Fail(
                $"Budget template with id {budgetTemplateId} was not found.");
        }

        var budgets = await budgetRepository.GetAllAsync(cancellationToken);
        if (budgets.Any(budget => budget.BudgetTemplateId == budgetTemplateId))
        {
            return ApiResponse<object>.Fail(
                "This template is used by one or more budgets and cannot be deleted.");
        }

        await budgetTemplateRepository.DeleteAsync(template, cancellationToken);
        return ApiResponse<object>.Ok(new { });
    }
}
