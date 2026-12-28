using CLS.Budget.Application.Abstractions.Repositories;
using CLS.Budget.Domain.Entities;
using CLS.Budget.Infrastructure.Persistance;
using Microsoft.EntityFrameworkCore;

namespace CLS.Budget.Infrastructure.Repositories;

public sealed class BudgetTemplateRepository(BudgetDbContext dbContext) : IBudgetTemplateRepository
{
    public async Task<IReadOnlyList<BudgetTemplate>> GetAllAsync(
        CancellationToken cancellationToken = default) =>
        await dbContext.BudgetTemplates
            .AsNoTracking()
            .OrderBy(t => t.Name)
            .ToListAsync(cancellationToken);

    public Task<BudgetTemplate?> GetByIdAsync(int budgetTemplateId, CancellationToken cancellationToken = default) =>
        dbContext.BudgetTemplates
            .AsNoTracking()
            .FirstOrDefaultAsync(t => t.BudgetTemplateId == budgetTemplateId, cancellationToken);

    public async Task<BudgetTemplate> AddAsync(
        BudgetTemplate template,
        CancellationToken cancellationToken = default)
    {
        dbContext.BudgetTemplates.Add(template);
        await dbContext.SaveChangesAsync(cancellationToken);
        return template;
    }

    public async Task UpdateAsync(
        BudgetTemplate template,
        CancellationToken cancellationToken = default)
    {
        dbContext.BudgetTemplates.Update(template);
        await dbContext.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteAsync(
        BudgetTemplate template,
        CancellationToken cancellationToken = default)
    {
        dbContext.BudgetTemplates.Remove(template);
        await dbContext.SaveChangesAsync(cancellationToken);
    }
}
