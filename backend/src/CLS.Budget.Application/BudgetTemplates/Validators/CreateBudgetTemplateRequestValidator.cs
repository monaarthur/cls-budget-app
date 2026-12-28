using CLS.Budget.Application.BudgetTemplates.Dtos;
using FluentValidation;

namespace CLS.Budget.Application.BudgetTemplates.Validators;

public sealed class CreateBudgetTemplateRequestValidator : AbstractValidator<CreateBudgetTemplateRequest>
{
    public CreateBudgetTemplateRequestValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Description).MaximumLength(1000);
    }
}
