---
description: Enterprise-level, advanced, world-standard project structure and coding pattern guidelines for NovaERP.
---

# NovaERP Engineering & Architecture Rules

Follow these standards on every task in this repository:

## 1. Enterprise-Level, Advanced, World-Standard Architecture & Coding Patterns
- **Clean Modular Architecture:** Organize code by domain/module (`frontend/src/modules/<module>`, `backend/app/modules/<module>`) with clear separation of concerns (UI components, hooks/state, API clients, types, services, schemas, and routers).
- **Production-Grade Quality:** Write strongly typed, maintainable, accessible, and performant code following current TypeScript/React/Next.js and Python/FastAPI best practices.
- **Enterprise Security & Consistency:** Respect multi-tenant boundaries (`company_no`), RBAC/ABAC permission checks (`useAccess()` / backend auth dependencies), and NovaERP's unified Light/Dark visual design system.
- **Scalable Design:** Prefer clean abstractions, reusable primitives, and idiomatic patterns over quick hacks or monolithic files.

## 2. Skip Unnecessary Folders, Files, and Code
- **Zero Bloat:** Do not create unnecessary wrapper folders, empty/placeholder files, redundant barrel files, dead code, commented-out blocks, or unused dependencies.
- **Lean & Purposeful Additions:** Only introduce a new file or folder when it provides clear modular value and separation of responsibility.
- **Minimal, Focused Changes:** Avoid over-engineering, speculative abstractions, or unrelated refactoring outside the task scope. Keep every file concise, readable, and directly purposeful.
