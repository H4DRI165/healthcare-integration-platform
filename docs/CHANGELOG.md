# Changelog

All notable changes to the Healthcare Integration Platform are recorded here, one entry per tagged release. The format follows the idea of Keep a Changelog: newest first, grouped as Added, Changed, Fixed.

## Unreleased

Nothing yet.

## v0.1.0 - 2026-12-11

Phase 1: environment and project setup.

### Added
- Planning documentation set (`docs/00` to `docs/06`), approved on 11 December 2026.
- Repository scaffold: backend, frontend, samples and postman folders, `.gitignore` and `backend/.env.example`.
- GitHub tracking: eight milestones, labels `must` and `should`, one issue for each Must and Should requirement, and a project board.
- Tool versions recorded in `docs/05-engineering-guide.md`.

### Changed
- Documentation split into separate files from the single Documentation Pack (draft 0.1).
- ADR-011 (Vite, Vitest, Supertest) and ADR-012 (`tsx`, `tsc`) moved from Proposed to Accepted.
- Phase order confirmed: FHIR, then HL7 v2, then DICOM.
- MLLP (FR-24) and DICOM `storescp` (FR-35) kept as Could items after v1.0.
- README notice now states that the application has no authentication and must not be exposed to a network (ADR-010).