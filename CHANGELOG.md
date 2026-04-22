# Changelog

All notable changes to STROX CRM are documented here.

Format: [Keep a Changelog](https://keepachangelog.com/en/1.0.0/)
Versioning: [Semantic Versioning](https://semver.org/)

> **Notation:**
> `[MIGRATION]` — includes a DB schema migration
> `[BREAKING]` — breaking change to API contract or schema
> `[SECURITY]` — security-relevant change

---

## [Unreleased]

### Added
- Full project documentation scaffold: `prd.md` (normalized), `AGENTS.md`, `README.md`, `CONTRIBUTING.md`, and all `docs/` files.
- Canonical status taxonomy locked: `prospect` · `contacted` · `onboarding` · `client` · `inactive`.
- Interaction log data model defined: `author`, `timestamp` (system-set), `type` (enum), `body`.
- MVP Admin-only access model defined and documented.
- Non-functional targets established (map load < 3 s, geocode success ≥ 95%, etc.).
- Three-environment model defined: Local, Staging, Production.
- Security baseline documented: PII handling, RBAC/RLS intent, audit logging, backup/restore policy.

---

<!-- Template for future releases:

## [x.y.z] — YYYY-MM-DD

### Added
- Description of new feature or capability.

### Changed
- Description of modification to existing behavior.

### Fixed
- Description of bug fix.

### Removed
- Description of removed feature or field.

### Security [SECURITY]
- Description of security improvement or fix.

### Migration Notes [MIGRATION]
- Migration file: `YYYYMMDD_NNN_description.sql`
- Impact: describe what the migration changes and any data implications.
- Rollback: describe how to reverse if needed.

-->
