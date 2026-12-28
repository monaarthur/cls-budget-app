# Production fix

Date: 1 November 2026  
Environment: CloudFront `https://d12onqucnncuke.cloudfront.net` → EC2 API → RDS `cls-budget-db` (us-east-1)

## Problem

The production budget app failed for signed-in users. Pages that load data (accounts, budgets, payments) never finished.

The frontend on CloudFront/S3 was healthy (HTML `200`). The API process on EC2 was also running. Unauthenticated routes that do **not** hit the database returned quickly (`401`). Routes that **do** hit Postgres hung until they timed out.

Root cause: RDS instance `cls-budget-db` was in state **`inaccessible-encryption-credentials-recoverable`**.

On 31 October 2026 Amazon RDS could not use the KMS key that encrypts the database volume. After that continued, RDS stopped the instance. While the database was stopped or unreadable, the API could not complete any query, so the UI looked down.

The KMS key (`alias` default RDS key `c60a4931-428d-49ba-90f3-dfca4aab62d9` in `us-east-1`) was **Enabled** again by the time of the incident. The instance still needed to be started.

The EC2 host public IP had also changed after a restart (`44.214.181.61`). CloudFront origin `EC2-api` already pointed at the new public DNS, so that was not the blocker.

## Solution

1. Confirm the outage is the database, not the website:
   - Frontend: `https://d12onqucnncuke.cloudfront.net/` → `200`
   - `GET /api/v1/accounts` without a token → `401` (API is up)
   - `GET /api/v1/budget-payment-statuses` (anonymous, reads DB) → hang/`000` if RDS is down
2. In AWS (us-east-1), open RDS → `cls-budget-db` and check **Status**.
3. If status is `inaccessible-encryption-credentials-recoverable`:
   - Confirm the instance KMS key is **Enabled** (KMS → Customer managed / AWS managed keys).
   - If the key is disabled or scheduled for deletion, enable it or cancel deletion first.
   - Start the instance: `aws rds start-db-instance --db-instance-identifier cls-budget-db --region us-east-1`
4. Wait until status is **`available`** (several minutes).
5. Recheck `GET https://d12onqucnncuke.cloudfront.net/api/v1/budget-payment-statuses` → `200` with status rows.
6. Hard-refresh the app and sign in.

### After this incident

RDS was started and returned to **available**. The statuses API responded `200` through CloudFront. Users can sign in and use budgets again.

### Prevent a repeat

- Do not disable or schedule deletion of the RDS encryption KMS key.
- If RDS warns it cannot access the KMS key, fix the key immediately. After about seven days the state can become **`inaccessible-encryption-credentials`**, which is not recoverable by a simple start.
- Prefer an Elastic IP (or keep CloudFront origin DNS updated) when the EC2 API instance is stopped and started, so `/api/*` does not point at a stale address.
