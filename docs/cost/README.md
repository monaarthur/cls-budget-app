# AWS cost — CLS Budget

Account: `955598401326` (cls)  
Region: `us-east-1`  
Pulled: 1–5 November 2026 from Cost Explorer and live Describe APIs.

The app is CloudFront → S3 (frontend) + `/api/*` to EC2 → RDS PostgreSQL.

October invoice was **$0.00**. Usage was **$29.93**; Free Tier credits canceled all of it. Account created **2026-06-14**. Credits should continue until about **June 2027**. After that this stack is about **$29–$30/month** on-demand.

- [Turn the app off and on](#turn-the-app-off-and-on)
- [Deploy via GitHub](#deploy-via-github)
- [Manual AWS deploy (fallback)](#manual-aws-deploy-fallback)
- [What to stop (the meter)](#what-to-stop-the-meter)

---

## Turn the app off and on

Park hourly compute when you are not using prod. S3 and CloudFront stay up, so the website still loads; login and data fail until you start again.

```powershell
.\scripts\stop-prod.ps1    # stop EC2 + RDS
.\scripts\start-prod.ps1   # start both, then retarget CloudFront /api/* to the new EC2 DNS
```

Stop takes a few minutes. Start often takes 5–10 minutes for RDS, plus CloudFront deploy after the EC2 IP change.

**RDS auto-starts after 7 days.** Run `stop-prod.ps1` again if you want it parked longer.

The EC2 public IP **changes on each start** (`44.214.181.61` as of 5 Nov 2026). `start-prod.ps1` updates CloudFront origin `EC2-api` to the new public DNS. Elastic IP `52.207.206.214` is allocated but not on the API instance; attaching it would keep the IP stable.

---

## Deploy via GitHub

Two AWS pipelines. Do **not** run **Deploy API to Azure** for this stack.

| Pipeline (Actions name) | Workflow file | Deploys |
|-------------------------|---------------|---------|
| **AWS Deploy React to S3** | [AWS-DeployReactAppS3.yml](../../.github/workflows/AWS-DeployReactAppS3.yml) | Frontend → S3 + CloudFront |
| **AWS Deploy API to EC2** | [AWS-DeployApiEc2.yml](../../.github/workflows/AWS-DeployApiEc2.yml) | Backend → EC2 Docker (`cls-budget-api`) |

Frontend Actions: [AWS Deploy React to S3](https://github.com/monaarthur/cls-budget-app/actions/workflows/AWS-DeployReactAppS3.yml)  
API Actions: [AWS Deploy API to EC2](https://github.com/monaarthur/cls-budget-app/actions/workflows/AWS-DeployApiEc2.yml)  
Live site: [https://d12onqucnncuke.cloudfront.net](https://d12onqucnncuke.cloudfront.net)

The API job publishes the .NET app, uploads a short-lived zip, SSM-copies it onto the instance, **restores the existing** `/opt/cls-budget-api/cls-budget-api.env` (JWT / RDS / admin keys stay), and `docker restart cls-budget-api`. EC2 + RDS must already be running (`start-prod.ps1`).

### One-time: secrets (optional)

The workflow already defaults to this CloudFront URL and distribution. Set secrets only if you want to override them.

1. Open [github.com/monaarthur/cls-budget-app](https://github.com/monaarthur/cls-budget-app) while signed in.
2. **Settings** → **Secrets and variables** → **Actions**.
3. **New repository secret** for each:

| Name | Value |
|------|--------|
| `NEXT_PUBLIC_API_BASE_URL` | `https://d12onqucnncuke.cloudfront.net` |
| `CLOUDFRONT_DISTRIBUTION_ID` | `E39ZGQHXGCF905` |

No AWS access keys in GitHub. The job assumes IAM role `github-actions-react-deploy-role` with OIDC (`id-token: write` is already in the workflow).

### Each release: run the workflow

**Option A — button (no code change needed)**

1. Open **Actions**, then pick **AWS Deploy React to S3** (frontend) or **AWS Deploy API to EC2** (backend).
2. **Run workflow** (right side).
3. Branch **main**.
4. **Run workflow**.
5. Open the new run. You want a green check on every step.

**Option B — push / merge to `main`**

- Frontend job: changes under `frontend/cls-budget-web/` (or that workflow file).
- API job: changes under `backend/` (or that workflow file).

### What a good run looks like

| Step | Meaning |
|------|---------|
| Checkout / Setup Node / npm ci | Install |
| Prepare static export build | Drops Next.js server files so S3 can host a static `out/` |
| Build static site | `npm run build` |
| Configure AWS credentials | OIDC login to AWS (this already succeeds) |
| Deploy to S3 | `aws s3 sync out/ s3://cls-budget-app-prod --delete` |
| Invalidate CloudFront cache | Busts CDN so the new `index.html` is visible |

**AWS Deploy API to EC2:** Publish API → AWS login → upload zip → SSM copy/restart (env file kept) → delete zip → health check `GET /api/v1/budget-templates` = 200.

After a green run, hard-refresh [https://d12onqucnncuke.cloudfront.net](https://d12onqucnncuke.cloudfront.net).

### If the run is red

Latest run after the S3 permission fix: **Deploy to S3 succeeded**, **Invalidate CloudFront cache** failed (AWS CLI exit 254 = AccessDenied). The new files are in the bucket; the CDN may still show the old site until cache expires or you invalidate.

**Fix in AWS (not GitHub):** on role `github-actions-react-deploy-role` allow:

```
cloudfront:CreateInvalidation
```

on distribution `E39ZGQHXGCF905`. Then **Re-run failed jobs** on the Actions run, or **Run workflow** again.

Until that IAM change exists, after a run that got past Deploy to S3 you can invalidate from a machine with `budget-admin`:

```powershell
aws cloudfront create-invalidation --distribution-id E39ZGQHXGCF905 --paths "/*" --region us-east-1
```

Node.js 20 deprecation on the frontend workflow (`checkout@v4` / `setup-node@v4` / `configure-aws-credentials@v4`) is a warning, not the failure.

### API pipeline IAM (one-time)

On role `github-actions-react-deploy-role` also allow SSM, or the API job fails at **Deploy on EC2 via SSM**:

```
ssm:SendCommand
ssm:GetCommandInvocation
```

on instance `i-0f6d870899134b56c` and document `AWS-RunShellScript`. S3 object access for `_api-deploy/*` is already on the bucket policy.

Do not use **Actions → Deploy API to Azure**.

---

## Manual AWS deploy (fallback)

Use this only if GitHub Actions cannot reach S3, or you are shipping an API build.

Do this from the **repo root** (`c:\Repos\cls-budget-app`) with AWS CLI signed in as `budget-admin`, Node 20, and .NET 9 (API only). Prod must be **running** (`start-prod.ps1`) before an API deploy.

Live site: [https://d12onqucnncuke.cloudfront.net](https://d12onqucnncuke.cloudfront.net)

### 1. Frontend (most releases)

```powershell
.\scripts\deploy-frontend-s3.ps1 `
  -CloudFrontUrl "https://d12onqucnncuke.cloudfront.net" `
  -DistributionId "E39ZGQHXGCF905"
```

That script:

1. Static-exports Next.js (`NEXT_OUTPUT=export`, API URL = CloudFront)
2. Syncs `frontend/cls-budget-web/out/` to `s3://cls-budget-app-prod` (`--delete`)
3. Invalidates CloudFront `/*`

Hard-refresh the CloudFront URL (or an incognito window) so you are not looking at a cached `index.html`.

### 2. API (only if backend code changed)

Do **not** run `.\scripts\deploy-api-ec2.ps1` unless you pass the **existing** `-JwtSigningKey` and `-AdminApiKey` from `/opt/cls-budget-api/cls-budget-api.env`. Without those flags the script mints new keys and logs everyone out.

SSH to `44.214.181.61` port 22 is often blocked from this network. Use SSM (instance `i-0f6d870899134b56c`, agent must be **Online**).

```powershell
# 1. Publish locally
dotnet publish backend\src\CLS.Budget.Api\CLS.Budget.Api.csproj -c Release -o "$env:TEMP\cls-budget-api-publish"

# 2. Zip (Linux unzip warns on Windows backslashes; that is OK if files extract)
$zip = "$env:TEMP\cls-budget-api.zip"
if (Test-Path $zip) { Remove-Item $zip -Force }
Compress-Archive -Path "$env:TEMP\cls-budget-api-publish\*" -DestinationPath $zip -Force

# 3. Upload a short-lived zip, then delete it after the instance has it
aws s3 cp $zip s3://cls-budget-app-prod/_api-deploy/cls-budget-api.zip --region us-east-1
$presign = aws s3 presign s3://cls-budget-app-prod/_api-deploy/cls-budget-api.zip --expires-in 600 --region us-east-1
```

Send this on the instance (SSM → Run command → `AWS-RunShellScript`). Copy the env file **before** replacing binaries. If `unzip` exits 1 because of backslash paths, run the copy/restart part anyway as long as `CLS.Budget.Api.dll` unpacked:

```bash
set -eux
cp -a /opt/cls-budget-api/cls-budget-api.env /tmp/cls-budget-api.env.bak
curl -fsSL -o /tmp/cls-budget-api.zip "PASTE_PRESIGNED_URL"
rm -rf /tmp/cls-budget-api-unpack
mkdir -p /tmp/cls-budget-api-unpack
unzip -o /tmp/cls-budget-api.zip -d /tmp/cls-budget-api-unpack || true
test -f /tmp/cls-budget-api-unpack/CLS.Budget.Api.dll
cp -a /tmp/cls-budget-api-unpack/. /opt/cls-budget-api/
cp /tmp/cls-budget-api.env.bak /opt/cls-budget-api/cls-budget-api.env
docker restart cls-budget-api
```

Then delete the zip so CloudFront cannot serve it:

```powershell
aws s3 rm s3://cls-budget-app-prod/_api-deploy/cls-budget-api.zip --region us-east-1
```

If SSH works instead:

```powershell
scp -i scripts\keys\cls-budget-api.pem -r $env:TEMP\cls-budget-api-publish\* ec2-user@<EC2_PUBLIC_IP>:/opt/cls-budget-api/
ssh -i scripts\keys\cls-budget-api.pem ec2-user@<EC2_PUBLIC_IP> "docker restart cls-budget-api"
```

Leave `cls-budget-api.env` on the instance as-is.

### 3. Check it

```powershell
Invoke-WebRequest https://d12onqucnncuke.cloudfront.net/api/v1/budget-templates -UseBasicParsing
```

Expect HTTP 200 and JSON. A 401 on other `/api/v1/*` routes is fine when auth is on — it means the API is up.

### Do not

- Do not add CodePipeline, CodeBuild, or an ALB just to ship a static site
- Do not leave `_api-deploy/` in the website bucket
- Do not rotate JWT / admin keys on a routine redeploy
- Prefer [Deploy via GitHub](#deploy-via-github) for the frontend; use this section for API or if Actions cannot reach S3

---

## What to stop (the meter)

| Service | Resource | Oct usage | You paid | When stopped |
|---------|----------|-----------|----------|--------------|
| Amazon RDS | Postgres `cls-budget-db`, `db.t4g.micro`, 20 GB gp2, public. Endpoint `cls-budget-db.cm7e8coy6c7r.us-east-1.rds.amazonaws.com` | $14.17 | $0.00 | Instance hours stop. Storage (~$2.30) and the RDS public IPv4 (~$3.60) keep billing. |
| Amazon EC2 | API `cls-budget-api`, `t3.micro`, `i-0f6d870899134b56c`, `44.214.181.61` | $7.70 | $0.00 | Compute and its auto public IP stop. 8 GB gp3 disk (~$0.64) keeps billing. |

Parking both for a full month cuts about **$22** of compute. Leftover while parked is about **$7–$10** (RDS disk, RDS public IP, EBS, idle Elastic IP).

---

## Leave on (pennies; this is the website)

| Service | Resource | Oct usage | How billed |
|---------|----------|-----------|------------|
| Amazon S3 | Frontend bucket `cls-budget-app-prod` (~43 MB), created 2026-06-28 | $0.00 | GB-month Standard storage + PUT/GET requests + data transfer out |
| Amazon CloudFront | `E39ZGQHXGCF905` — `d12onqucnncuke.cloudfront.net`. Origins: S3 + `ec2-44-214-181-61.compute-1.amazonaws.com` | $0.00 | HTTPS requests + GB transferred out by edge region |
| AWS KMS | AWS-managed keys `alias/aws/rds` and `alias/aws/sns` | $0.00 | AWS-managed keys are free. Customer-managed keys would be $1/month + $0.03 per 10k requests |
| Amazon SNS | Topic `UserAccountCreated` | $0.00 | Per published message after the free allowance |
| IAM | Roles `cls-budget-api-ec2-role` and `github-actions-react-deploy-role` | $0.00 | Users, roles, and policies are not billed |

---

## Still billed when the app is parked

| Item | Detail | Approx. monthly |
|------|--------|-----------------|
| RDS storage | 20 GB gp2 | ~$2.30 |
| RDS public IPv4 | Instance is `PubliclyAccessible`; AWS still charges the public IP while RDS is stopped | ~$3.60 |
| EBS gp3 | `vol-05fb545fb6da5b020`, 8 GB root volume on the API instance | ~$0.64 |
| Elastic IP | `52.207.206.214` allocated, not attached to the API instance | ~$3.60 |

Public IPv4 is **$0.005 per hour** per address (in-use or idle) under Amazon VPC. October usage was **$7.42** for two in-use IPs (EC2 + public RDS) plus a sliver of idle EIP time.

Releasing Elastic IP `52.207.206.214` is the only unused paid resource. Do that in EC2 → Elastic IPs if you do not need a reserved address.

---

## How each paid service is billed

**Amazon RDS — $14.17 usage in October**  
Hourly `db.t4g.micro` in us-east-1 (~$0.016/hour, ~$11.70 for a 31-day month) plus gp2 storage ($0.115 per GB-month, ~$2.30 for 20 GB). Automated snapshots (1-day retention) stay inside the free backup window equal to allocated storage.

**EC2 Compute — $7.70**  
On-Demand Linux `t3.micro` at $0.0104/hour, billed per second after the first minute. October recorded 740.5 hours.

**VPC public IPv4 — $7.42**  
$0.005/hour per public IPv4. Two in-use addresses for the whole month plus idle EIP hours.

**EC2 Other (EBS) — $0.63**  
GB-month of provisioned gp3 (~$0.08 per GB-month).

---

## October cost mix (usage before credits)

| Service | USD |
|---------|-----|
| RDS | $14.17 |
| EC2 compute | $7.70 |
| Public IPv4 (VPC) | $7.42 |
| EBS (gp3) | $0.63 |
| S3 | $0.00 |
| CloudFront, KMS, SNS, Glue, data transfer | $0.00 |
| **Usage total** | **$29.93** |
| Free Tier credits | **−$29.93** |
| **Invoice** | **$0.00** |

Same pattern July–September (~$29–$30 usage, $0 invoice). June was $1.12 (partial month). November usage forecast was $28.57 before credits.

---

## Other account resources (no extra charge)

- Internet gateway `igw-05f2601ceadf10a43`
- Security groups `cls-budget-api-sg`, `cls-budget-db-sg`, default
- No Lambda, load balancers, API Gateway, Route 53, NAT gateways, Secrets Manager secrets, or CloudWatch log groups
- Glue catalog pings showed in Cost Explorer at $0.00
