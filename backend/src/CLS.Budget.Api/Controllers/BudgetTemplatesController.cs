using CLS.Budget.Api.Auth;
using CLS.Budget.Application.Abstractions.Services;
using CLS.Budget.Application.BudgetTemplates.Dtos;
using CLS.Budget.Application.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CLS.Budget.Api.Controllers;

[ApiController]
[Route("api/v1/budget-templates")]
public class BudgetTemplatesController(IBudgetTemplateService budgetTemplateService) : ControllerBase
{
    [HttpGet]
    [AllowAnonymous]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken)
    {
        var result = await budgetTemplateService.GetAllAsync(cancellationToken);
        return Ok(result);
    }

    [HttpPost]
    [Authorize(Policy = AuthorizationPolicies.TenantMember)]
    [ProducesResponseType(typeof(ApiResponse<BudgetTemplateResponse>), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ApiResponse<BudgetTemplateResponse>), StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Create(
        [FromBody] CreateBudgetTemplateRequest request,
        CancellationToken cancellationToken)
    {
        var result = await budgetTemplateService.CreateAsync(request, cancellationToken);
        if (!result.Success)
        {
            return BadRequest(result);
        }

        return CreatedAtAction(nameof(GetAll), result);
    }

    [HttpPut("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.TenantMember)]
    [ProducesResponseType(typeof(ApiResponse<BudgetTemplateResponse>), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ApiResponse<BudgetTemplateResponse>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<BudgetTemplateResponse>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(
        int id,
        [FromBody] CreateBudgetTemplateRequest request,
        CancellationToken cancellationToken)
    {
        var result = await budgetTemplateService.UpdateAsync(id, request, cancellationToken);
        if (!result.Success)
        {
            return result.Errors.Any(e => e.Contains("was not found", StringComparison.OrdinalIgnoreCase))
                ? NotFound(result)
                : BadRequest(result);
        }

        return Ok(result);
    }

    [HttpDelete("{id:int}")]
    [Authorize(Policy = AuthorizationPolicies.TenantMember)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status204NoContent)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ApiResponse<object>), StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(int id, CancellationToken cancellationToken)
    {
        var result = await budgetTemplateService.DeleteAsync(id, cancellationToken);
        if (!result.Success)
        {
            return result.Errors.Any(e => e.Contains("was not found", StringComparison.OrdinalIgnoreCase))
                ? NotFound(result)
                : BadRequest(result);
        }

        return NoContent();
    }
}
