# STROX CRM

> Pharmacy sales pipeline management and Ontario market density visualization for STROX medical logistics.

---

## Quick Start

```bash
# 1. Clone and install
git clone <repo-url>
cd strox-crm
npm install

# 2. Configure environment
cp .env.example .env.local
# Required vars: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, NEXT_PUBLIC_MAPBOX_TOKEN

# 3. Run locally
npm run dev
```

---

## Architecture at a Glance

```
Browser
  └─ Next.js 14 App Router (React + TypeScript + Tailwind + shadcn/ui)
       ├─ Mapbox GL JS + Supercluster  →  Map view (6,500+ pharmacy pins)
       ├─ TanStack Query v5            →  Pharmacy data cache + mutations
       └─ Supabase JS Client           →  Auth + DB reads/writes

Supabase (PostgreSQL)
  ├─ pharmacies table                  →  OCP data + status + geocoords
  ├─ interaction_logs table            →  Timestamped CRM log entries
  ├─ Row-Level Security (RLS)          →  Admin-only access enforcement
  └─ Supabase Auth                     →  Email/password sessions
```

---

## Environments

| Environment | Purpose | Promotion Rule |
| :--- | :--- | :--- |
| **Local** | Active development | Direct to `dev` branch |
| **Staging** | Pre-release validation | PR to `staging` + CI pass |
| **Production** | Live system | PR to `main` + review + CI pass |

See [docs/ops/environments-deployments.md](docs/ops/environments-deployments.md) for full promotion and rollback rules.

---

## Stack

| Layer | Technology |
| :--- | :--- |
| Frontend | Next.js 14 (App Router), TypeScript, Tailwind CSS |
| UI Components | shadcn/ui (Sheet, Table, Button, Badge, Command) |
| Maps | Mapbox GL JS + Supercluster |
| Backend / Database | Supabase (PostgreSQL + Auth + RLS) |
| Data Fetching | TanStack Query v5 |

---

## Documentation Index

### Product
| Doc | Purpose |
| :--- | :--- |
| [prd.md](prd.md) | Full product requirements — source of truth |
| [docs/product/scope-mvp.md](docs/product/scope-mvp.md) | In-scope vs. out-of-scope boundaries |
| [docs/product/glossary.md](docs/product/glossary.md) | Canonical business term definitions |
| [docs/product/user-roles-permissions.md](docs/product/user-roles-permissions.md) | Role permissions matrix |
| [docs/product/workflows.md](docs/product/workflows.md) | Lifecycle state machine and transitions |

### Data
| Doc | Purpose |
| :--- | :--- |
| [docs/data/csv-contract.md](docs/data/csv-contract.md) | CSV import validation contract |
| [docs/data/geocoding-pipeline.md](docs/data/geocoding-pipeline.md) | Geocoding process and fallback strategy |
| [docs/data/seeding-runbook.md](docs/data/seeding-runbook.md) | Repeatable import runbook |
| [docs/data/schema.md](docs/data/schema.md) | Full schema DDL, indexes, migrations |

### Architecture
| Doc | Purpose |
| :--- | :--- |
| [docs/architecture/overview.md](docs/architecture/overview.md) | System component map and data flow |
| [docs/architecture/map-performance.md](docs/architecture/map-performance.md) | Map clustering and query strategy |
| [docs/architecture/api-contracts.md](docs/architecture/api-contracts.md) | Query/mutation semantics and error model |
| [docs/architecture/adr/0001-status-taxonomy.md](docs/architecture/adr/0001-status-taxonomy.md) | ADR: canonical status decision |

### Security
| Doc | Purpose |
| :--- | :--- |
| [docs/security/security-baseline.md](docs/security/security-baseline.md) | MVP security controls |
| [docs/security/rbac-rls.md](docs/security/rbac-rls.md) | RLS policies and access model |
| [docs/security/audit-logging.md](docs/security/audit-logging.md) | Audit event catalog and retention |

### Operations
| Doc | Purpose |
| :--- | :--- |
| [docs/ops/environments-deployments.md](docs/ops/environments-deployments.md) | Environment promotion and deploy flow |
| [docs/ops/observability.md](docs/ops/observability.md) | Metrics, logging, and alerting |
| [docs/ops/incident-response.md](docs/ops/incident-response.md) | Incident handling and rollback |

### Delivery
| Doc | Purpose |
| :--- | :--- |
| [docs/delivery/roadmap-phases.md](docs/delivery/roadmap-phases.md) | Phase milestone dependency map |
| [docs/delivery/acceptance-criteria.md](docs/delivery/acceptance-criteria.md) | Phase-level definition of done |

### Engineering
| Doc | Purpose |
| :--- | :--- |
| [AGENTS.md](AGENTS.md) | AI agent workflow and execution guardrails |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Branch strategy, PR checklist, review standards |
| [CHANGELOG.md](CHANGELOG.md) | Release and migration history |
