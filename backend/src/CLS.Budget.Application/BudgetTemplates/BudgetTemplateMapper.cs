using CLS.Budget.Application.Budgets;
using CLS.Budget.Application.BudgetTemplates.Dtos;
using CLS.Budget.Domain.Entities;

namespace CLS.Budget.Application.BudgetTemplates;

internal static class BudgetTemplateMapper
{
    public static BudgetTemplateResponse ToResponse(BudgetTemplate template) => new()
    {
        BudgetTemplateId = template.BudgetTemplateId,
        Name = template.Name,
        Description = template.Description,
        AccountIds = BudgetTemplateAccountIdsParser.Parse(template.AccountIds)
    };

    public static BudgetTemplate ToEntity(CreateBudgetTemplateRequest request) => new()
    {
        Name = request.Name.Trim(),
        Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim(),
        AccountIds = request.AccountIds is { Count: > 0 }
            ? BudgetTemplateAccountIdsParser.Serialize(request.AccountIds)
            : null
    };

    public static void ApplyUpdate(BudgetTemplate template, CreateBudgetTemplateRequest request)
    {
        template.Name = request.Name.Trim();
        template.Description = string.IsNullOrWhiteSpace(request.Description)
            ? null
            : request.Description.Trim();
        if (request.AccountIds is not null)
        {
            template.AccountIds = request.AccountIds.Count > 0
                ? BudgetTemplateAccountIdsParser.Serialize(request.AccountIds)
                : null;
        }
    }
}
