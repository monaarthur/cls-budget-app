namespace CLS.Budget.Application.BudgetTemplates.Dtos;

public sealed class CreateBudgetTemplateRequest
{
    public string Name { get; init; } = null!;
    public string? Description { get; init; }
    public IReadOnlyList<int>? AccountIds { get; init; }
}
