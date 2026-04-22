# Security Baseline — STROX CRM MVP

> Practical security controls for the MVP. Every item must be verified before production launch. Items marked `[POST-MVP]` are deferred but documented to prevent future gaps.

---

## Data Classification

| Data Category | Examples | Classification | Handling |
| :--- | :--- | :--- | :--- |
| Pharmacy PII | Company name, address, phone, fax | Sensitive — business contact data | Encrypted at rest (Supabase default), HTTPS in transit, RLS-protected |
| Interaction logs | Notes, call summaries | Sensitive — internal operational | Same as above; append-only |
| Admin credentials | Email, password hash | Critical | Managed by Supabase Auth; never stored in app code |
| API keys / secrets | Supabase keys, Mapbox token, geocoding key | Critical | `.env.local` only; never in git; vault for production |
| Geocode coordinates | Lat/long derived from public addresses | Low | Not considered PII; public address data |
| OCP source data | `OCPSearch.csv` | Public source, internal use | Do not re-publish; store in secure access-controlled location |

---

## Authentication Controls

- [ ] Supabase Auth email + password only. No third-party OAuth in MVP.
- [ ] Minimum password length: 12 characters, enforced at registration.
- [ ] No public sign-up endpoint. Admin accounts via dashboard invite only.
- [ ] Session duration: 8-hour sliding window. Re-auth on expiry.
- [ ] `[POST-MVP]` MFA enforcement.
- [ ] `[POST-MVP]` SSO / SAML integration.

---

## Authorization Controls

- [ ] Supabase RLS enabled on `pharmacies` table.
- [ ] Supabase RLS enabled on `interaction_logs` table.
- [ ] Unauthenticated requests receive zero rows from all tables.
- [ ] No Supabase service role key in any frontend code, component, hook, or build artifact.
- [ ] RLS policies match the role model in [docs/security/rbac-rls.md](rbac-rls.md).
- [ ] Admin role verified via JWT claim (`auth.jwt() ->> 'role' = 'admin'`) — not via application-layer check only.

---

## Secret Management

| Secret | Storage (Local) | Storage (Staging/Prod) |
| :--- | :--- | :--- |
| `SUPABASE_URL` | `.env.local` | Environment variable in hosting platform |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `.env.local` | Environment variable (public prefix — safe) |
| `SUPABASE_SERVICE_ROLE_KEY` | `.env.local` (scripts only) | Hosting platform secret — never in frontend bundle |
| `NEXT_PUBLIC_MAPBOX_TOKEN` | `.env.local` | Environment variable (scoped token — public prefix OK) |
| `GEOCODING_API_KEY` | `.env.local` | Hosting platform secret — server-side scripts only |

**Rules:**
- `.env*` files are in `.gitignore` — never commit.
- `.env.example` lists all required variable names with placeholder values — committed to git.
- Rotate all secrets immediately if a leak is suspected.
- Use scoped / restricted API tokens where the provider supports it (e.g., restrict Mapbox token to allowed referrer domains).

---

## Input Validation and Sanitization

- [ ] All user-submitted text (interaction log `body`, city search) is validated for length before writing.
- [ ] `body` max 2,000 characters enforced at client + database (CHECK constraint) level.
- [ ] Status transition inputs validated server-side — client-side validation is UX-only.
- [ ] CSV import data sanitized per [docs/data/csv-contract.md](../data/csv-contract.md) before any database write.
- [ ] Interaction log `body` rendered in UI using React's safe rendering (no `dangerouslySetInnerHTML`).
- [ ] No SQL constructed via string concatenation in application code — Supabase JS client uses parameterized queries.

---

## Logging and PII

- [ ] Application logs (Vercel / hosting platform) must not contain pharmacy PII (names, addresses, phone numbers).
- [ ] Error tracking (Sentry or equivalent) must be configured to scrub PII from error payloads.
- [ ] Interaction log `body` content must not be forwarded to external error tracking services.
- [ ] No `console.log` statements in production builds that could expose sensitive data.

---

## Transport Security

- [ ] All client-server communication over HTTPS only. HTTP redirects to HTTPS.
- [ ] Supabase connections use TLS (default).
- [ ] Content Security Policy (CSP) header configured for the Next.js app:
  - Allow Mapbox GL JS map tiles and API.
  - Allow Supabase API domain.
  - Block inline scripts except where explicitly required.
- [ ] `X-Frame-Options: DENY` header set (clickjacking protection).
- [ ] `X-Content-Type-Options: nosniff` header set.

---

## Dependency Security

- [ ] `npm audit` passes with no high or critical severity vulnerabilities at launch.
- [ ] Dependency updates reviewed monthly.
- [ ] Only necessary packages installed — no unused dependencies.
- [ ] `[POST-MVP]` Automated dependency scanning (Dependabot or equivalent).

---

## Data Retention

| Data | Retention Period | Deletion Method |
| :--- | :--- | :--- |
| Pharmacy records | Indefinite (business asset) | Manual deletion via Supabase dashboard by admin |
| Interaction logs | 24 months from creation | `[POST-MVP]` Automated purge job |
| Auth sessions | 8 hours (auto-expire) | Supabase Auth automatic |
| Import artifacts (CSVs, reports) | 90 days | Manual deletion from secure storage |

---

## Pre-Launch Security Checklist

Complete before production go-live:

- [ ] All items in this document verified as pass or explicitly accepted as known risk with rationale.
- [ ] RLS verified: unauthenticated Supabase query returns 0 rows on all tables.
- [ ] No service role key in frontend bundle (check with `grep -r "service_role" .next/`).
- [ ] No secrets in git history (check with `git log -S "supabase" --all`).
- [ ] `npm audit` clean.
- [ ] CSP headers active and tested.
- [ ] Error tracking scrubs PII.
- [ ] Sign-off from tech lead recorded in the Phase 4 launch checklist.
