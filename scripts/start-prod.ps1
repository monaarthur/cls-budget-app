# Bring production back: start RDS + EC2, then point CloudFront /api/* at the
# new EC2 public DNS (the auto-assigned IP changes on each start unless you
# attach Elastic IP 52.207.206.214).
param(
    [string]$Region = "us-east-1",
    [string]$InstanceId = "i-0f6d870899134b56c",
    [string]$DbInstanceId = "cls-budget-db",
    [string]$DistributionId = "E39ZGQHXGCF905",
    [switch]$SkipCloudFront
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
    if ($code -eq 0) { return $output }
    if ($IgnorePattern -and $output -match $IgnorePattern) {
        Write-Host $output.Trim() -ForegroundColor Yellow
        return $output
    }
    throw $output
}

Write-Host "Starting RDS $DbInstanceId ..." -ForegroundColor Cyan
Invoke-AwsOkIf -AwsArgs @(
    "rds", "start-db-instance",
    "--db-instance-identifier", $DbInstanceId,
    "--region", $Region
) -IgnorePattern "InvalidDBInstanceState"

Write-Host "Starting EC2 $InstanceId ..." -ForegroundColor Cyan
Invoke-AwsOkIf -AwsArgs @(
    "ec2", "start-instances",
    "--instance-ids", $InstanceId,
    "--region", $Region
) -IgnorePattern "IncorrectInstanceState"

Write-Host "Waiting for EC2 to be running ..." -ForegroundColor Yellow
& aws ec2 wait instance-running --instance-ids $InstanceId --region $Region
if ($LASTEXITCODE -ne 0) { throw "Timed out waiting for EC2." }

Write-Host "Waiting for RDS to be available (often 5–10 min) ..." -ForegroundColor Yellow
& aws rds wait db-instance-available --db-instance-identifier $DbInstanceId --region $Region
if ($LASTEXITCODE -ne 0) { throw "Timed out waiting for RDS." }

$instJson = & aws ec2 describe-instances --instance-ids $InstanceId --region $Region --output json
if ($LASTEXITCODE -ne 0) { throw "describe-instances failed." }
$inst = $instJson | ConvertFrom-Json
$ec2 = $inst.Reservations[0].Instances[0]
$publicIp = $ec2.PublicIpAddress
$publicDns = $ec2.PublicDnsName
if (-not $publicDns) { throw "EC2 has no public DNS yet. Retry in a minute." }

Write-Host "EC2 is $publicIp ($publicDns)" -ForegroundColor Green

if (-not $SkipCloudFront) {
    Write-Host "Pointing CloudFront /api/* at $publicDns ..." -ForegroundColor Cyan
    & (Join-Path $PSScriptRoot "update-cloudfront-ec2-origin.ps1") `
        -DistributionId $DistributionId `
        -Ec2PublicDnsName $publicDns
}

Write-Host ""
Write-Host "Production is up." -ForegroundColor Green
Write-Host "App: https://d12onqucnncuke.cloudfront.net"
Write-Host "API origin: $publicDns"
Write-Host "If /api/* still fails, wait for CloudFront to finish deploying, then hard-refresh."
