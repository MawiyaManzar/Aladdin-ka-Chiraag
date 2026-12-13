---
trigger: glob
globs: "frontend/**"
description: CharityAtEase tenancy, donation integrity, and auth constraints for frontend changes.
---

# CharityAtEase

The authoritative security text is `.cursor/rules/security-guardrails.mdc`. The frontend working agreements are `frontend/AGENTS.md`. Read both before editing `frontend/`.

While you work:

- Resolve the active organization from the session. Do not hardcode a tenant id.
- Authorize mutations with `requireAuth`, `requireRole`, or `requireOrgAdmin`. A client role header is not authority.
- Campaign raised totals come from verified claims. Do not add a field an admin can type.
- A guest claim does not take `donorUserId` from the request body.
- Keep a write path and its read path on the same store. Do not swallow a database or filesystem error.
- When the change touches auth, an API route, or a donation, verify with profile `security`.
- When the change touches a page or component, verify with profile `ui`.

`docs/FEATURE_CATALOG.md` records a disagreement between `PRODUCT.md` (no payment gateway) and the Razorpay routes. Do not extend either path unless the spec says which one this task changes.
