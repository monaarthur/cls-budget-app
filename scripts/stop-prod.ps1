# Park production to stop hourly compute. Leaves S3 + CloudFront up (the UI
# still loads; API/login will fail until you run start-prod.ps1).
#
# Still billed while stopped: RDS 20 GB storage, EBS 8 GB, RDS public IPv4,
# and the unused Elastic IP 52.207.206.214.
# RDS auto-starts after 7 days — run this again if you want it parked longer.
param(
    [string]$Region = "us-east-1",
    [string]$InstanceId = "i-0f6d870899134b56c",
    [string]$DbInstanceId = "cls-budget-db"
)

$ErrorActionPreference = "Stop"

function Invoke-AwsOkIf {
    param(
        [string[]]$AwsArgs,
        [string]$IgnorePattern
    )
    $prev = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    $output = & aws @AwsArgs 2>&1 | Out-String
    $code = $LASTEXITCODE
    $ErrorActionPreference = $prev
    if ($code -eq 0) { return }
    if ($IgnorePattern -and $output -match $IgnorePattern) {
        Write-Host $output.Trim() -ForegroundColor Yellow
        return
    }
    throw $output
}

Write-Host "Stopping EC2 $InstanceId ..." -ForegroundColor Cyan
Invoke-AwsOkIf -AwsArgs @(
    "ec2", "stop-instances",
    "--instance-ids", $InstanceId,
    "--region", $Region
) -IgnorePattern "IncorrectInstanceState"

Write-Host "Stopping RDS $DbInstanceId ..." -ForegroundColor Cyan
Invoke-AwsOkIf -AwsArgs @(
    "rds", "stop-db-instance",
    "--db-instance-identifier", $DbInstanceId,
    "--region", $Region
) -IgnorePattern "InvalidDBInstanceState"

Write-Host "Waiting for EC2 to stop ..." -ForegroundColor Yellow
& aws ec2 wait instance-stopped --instance-ids $InstanceId --region $Region
if ($LASTEXITCODE -ne 0) { throw "Timed out waiting for EC2 to stop." }

Write-Host "Waiting for RDS to stop (several minutes) ..." -ForegroundColor Yellow
& aws rds wait db-instance-stopped --db-instance-identifier $DbInstanceId --region $Region
if ($LASTEXITCODE -ne 0) { throw "Timed out waiting for RDS to stop." }

Write-Host ""
Write-Host "Production compute is parked." -ForegroundColor Green
Write-Host "UI: https://d12onqucnncuke.cloudfront.net  (static only; API is down)"
Write-Host "Bring it back with:  .\scripts\start-prod.ps1"
Write-Host "RDS will auto-start after 7 days if you leave it stopped."
