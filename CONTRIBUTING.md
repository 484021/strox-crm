# Contributing to STROX CRM

---

## Branch Strategy

| Branch | Purpose | Direct Push |
| :--- | :--- | :--- |
| `main` | Production-ready code | No — PR + review + CI required |
| `staging` | Pre-release validation | No — PR + CI required |
| `dev` | Active development base | Yes |
| `feature/<name>` | New features | Yes |
| `fix/<name>` | Bug fixes | Yes |
| `chore/<name>` | Tooling, deps, config | Yes |
| `docs/<name>` | Documentation only | Yes |

**Never force-push to `main` or `staging`.**

---

## Commit Conventions

Follows [Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <short description>

[optional body]
[optional footer: BREAKING CHANGE or issue ref]
```

**Types:** `feat` · `fix` · `docs` · `refactor` · `chore` · `test` · `perf`

**Examples:**
```
feat(map): add status multi-select filter
fix(auth): correct 8-hour session expiry handling
chore(deps): upgrade TanStack Query to 5.x
docs(schema): document interaction_logs indexes
refactor(pharmacy): extract status transition validation
test(import): add CSV dedupe edge case coverage
```

---

## PR Checklist

Before requesting review, confirm all of the following:

**Code Quality**
- [ ] PR description explains **what** changed and **why**.
- [ ] `npx tsc --noEmit` passes — zero TypeScript errors.
- [ ] No `console.log`, debug artifacts, or commented-out code left in.
- [ ] No hard-coded secrets, API keys, or credentials.

**Domain Correctness**
- [ ] Canonical status values used everywhere: `prospect`, `contacted`, `onboarding`, `client`, `inactive`.
- [ ] No PII written to logs, error tracking, or external services.
- [ ] All DB queries operate within RLS policies — no service-role bypass in frontend code.

**Schema Changes** *(if applicable)*
- [ ] Migration file included with correct naming convention.
- [ ] `docs/data/schema.md` updated.
- [ ] `prd.md §8` updated if the change is user-visible.
- [ ] RLS policies updated for new tables/columns.

**Security Changes** *(if applicable)*
- [ ] Security checklist in `AGENTS.md §6` completed.
- [ ] `docs/security/audit-logging.md` updated if new auditable events introduced.

**Documentation**
- [ ] Any change to user-facing behavior, DB schema, auth flow, or API contract includes a matching doc update.
- [ ] New dependencies documented in `README.md`.

---

## Review Standards

- Minimum **1 approval** required before merge to `staging` or `main`.
- Schema and security changes require an **explicit approval comment** acknowledging the change type.
- No merge if CI is failing.
- **Squash merge** preferred for feature branches; **merge commit** for release merges to `main`.
- Reviewers should check for canonical status usage, PII handling, and RLS policy coverage — not just code style.

---

## Documentation Updates

Any PR that changes:
- User-facing behavior
- DB schema
- Auth or access control flows
- API contracts or query semantics
- Environment configuration

**must** include matching updates to the relevant `docs/` file. PRs missing required doc updates will be blocked until docs are included.

---

## Running Locally

```bash
npm install
cp .env.example .env.local  # fill in Supabase + Mapbox keys
npm run dev
```

```bash
# Type check
npx tsc --noEmit

# Lint
npm run lint
```
