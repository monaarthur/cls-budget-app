# AWS cost — CLS Budget

Account: `955598401326` (cls)  
Region: `us-east-1`  
Pulled: 1–5 November 2026 from Cost Explorer and live Describe APIs.

The app is CloudFront → S3 (frontend) + `/api/*` to EC2 → RDS PostgreSQL.

October invoice was **$0.00**. Usage was **$29.93**; Free Tier credits canceled all of it. Account created **2026-06-14**. Credits should continue until about **June 2027**. After that this stack is about **$29–$30/month** on-demand.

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
