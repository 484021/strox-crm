# Observability — STROX CRM

> Metrics, logging, alerting, and monitoring strategy for MVP. Goal: detect and diagnose issues before users report them.

---

## Observability Stack (MVP)

| Concern | Tool | Environment |
| :--- | :--- | :--- |
| Frontend error tracking | Sentry (or Vercel error logs) | Staging + Production |
| Backend error tracking | Sentry (or Vercel function logs) | Staging + Production |
| Database performance | Supabase Dashboard → Query Performance | All |
| Deployment logs | Hosting platform (Vercel) | All |
| Auth event logs | Supabase Dashboard → Auth Logs | All |
| Uptime monitoring | UptimeRobot (free tier) or Better Uptime | Production |

---

## Key Metrics to Monitor

### Application Health

| Metric | Target | Alert Threshold |
| :--- | :--- | :--- |
| App uptime | ≥ 99% during business hours (ET) | < 99% in any 1-hour window |
| Error rate (unhandled JS exceptions) | < 0.5% of page loads | > 1% in a 5-min window |
| Failed login attempts | Baseline TBD | > 10 failures in 5 min from same IP |

### Database Health

| Metric | Target | Alert Threshold |
| :--- | :--- | :--- |
| Pharmacy query p95 latency | < 300 ms | > 1 s consistently |
| Interaction log query p95 latency | < 500 ms | > 2 s consistently |
| DB connection pool usage | < 70% | > 85% |
| Slow queries (> 1 s) | 0 per day | Any slow query on critical paths |

### Data Pipeline (Phase 1)

| Metric | Check |
| :--- | :--- |
| Import row count | Matches expected (~6,582 minus validation failures) |
| Geocode success rate | ≥ 95% |
| Unresolved geocodes | Exported to `geocode-failures.csv` — zero silent drops |

---

## Error Tracking Setup (Sentry)

### Installation

```bash
npm install @sentry/nextjs
npx @sentry/wizard@latest -i nextjs
```

### Key Configuration

```javascript
// sentry.client.config.ts
Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NEXT_PUBLIC_APP_ENV,
  tracesSampleRate: 0.1,   // 10% trace sampling in production
  beforeSend(event) {
    // Scrub PII from error payloads
    if (event.extra) {
      delete event.extra.pharmacy_name;
      delete event.extra.address;
      delete event.extra.phone;
      delete event.extra.body;   // interaction log body
    }
    return event;
  },
});
```

**Rule:** `beforeSend` must scrub all pharmacy PII and interaction log body content before sending to Sentry. See [docs/security/audit-logging.md](../security/audit-logging.md).

### Key Error Events to Track

| Event | Sentry Tag |
| :--- | :--- |
| Supabase query failure | `db.query_error` |
| Status transition validation failure | `crm.invalid_transition` |
| Auth failure (not user error) | `auth.error` |
| Map rendering failure | `map.render_error` |
| CSV import hard failure | `import.hard_failure` |

---

## Uptime Monitoring

Configure a synthetic uptime check against the production app URL:

- Check frequency: every 5 minutes.
- Check type: HTTP GET to the login page — expect 200 response.
- Alert channel: email to tech lead + admin on downtime > 2 minutes.

---

## Supabase Query Performance

In the Supabase dashboard → Database → Query Performance:

Monitor and optimize:
1. **Pharmacy viewport query** — bounding box + status filter. Should use `idx_pharmacies_coords` index.
2. **Interaction log history query** — by `pharmacy_id` ordered by `created_at`. Should use `idx_interaction_logs_pharmacy_id` index.
3. **City filter query** — should use `idx_pharmacies_city` index.

If any critical path query appears in slow query logs (> 1 s), add to the issue tracker and investigate before the next production deploy.

---

## Logging Guidelines

### What to Log

- Application startup and configuration loaded (non-sensitive).
- Import pipeline step completion with row counts.
- Geocoding run completion with success/failure rate.
- Server-side auth failures (without PII or credentials).
- Database connection errors.

### What Not to Log

- Pharmacy names, addresses, phone, fax numbers.
- Admin email addresses.
- Interaction log body content.
- API keys or JWT tokens.
- User passwords (never, ever).

---

## Alerting Matrix

| Condition | Severity | Channel | Response |
| :--- | :--- | :--- | :--- |
| App downtime > 2 min | Critical | Email + SMS to tech lead | Incident response — see [docs/ops/incident-response.md](incident-response.md) |
| Error rate > 1% in 5 min | High | Email to tech lead | Investigate within 30 min |
| Slow DB query on critical path | Medium | Dashboard notification | Investigate within 24 h |
| Failed login spike (> 10 in 5 min from one IP) | High | Email | Review auth logs; consider IP block |
| Geocode success rate < 90% | Medium | Email to admin | Review `geocode-failures.csv` |
