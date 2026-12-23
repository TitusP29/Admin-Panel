# 05. Security & Governance Policy (SECURITY) — WebControl

**System:** WebControl – Centralized Website Management System  
**Classification:** Internal Architecture & Compliance Policy  
**Version:** 1.0  

---

## 1. Security Objectives

Because WebControl acts as a centralized control plane capable of updating multiple production websites, a compromise of the platform carries multiplied blast radius. Security design adheres to **least privilege**, **strict tenant isolation**, **defense in depth**, and **full auditability**.

---

## 2. Authentication & Session Security

- **Identity Verification:** Enforce MFA (TOTP or WebAuthn passkeys) for all Super Administrators and Operations Employees.
- **Token Architecture:** Issue short-lived JWT access tokens (10–15 minutes) paired with rotating HttpOnly, Secure, `SameSite=Lax` refresh tokens stored hashed server-side.
- **Revocation:** Support instant session invalidation on password change, role downgrade, or offboarding.
- **Brute-Force Protection:** Apply progressive rate limiting and IP reputation checks on authentication and webhook endpoints.

---

## 3. Authorization & Multi-Tenant RBAC

- All API endpoints verify **both** the actor's role permissions and explicit tenant scope (`tenantId`).
- Deny by default: missing or ambiguous permissions reject with `403 Forbidden`.
- **Separation of Duties:** Content Editors may prepare and submit drafts; live publishing and production deployments can be restricted to Operations Employees or Super Administrators based on tenant policy.

---

## 4. Website Connector & Credential Management

- **No Plaintext Secrets:** API keys, WordPress application passwords, CMS tokens, and webhook signing secrets are encrypted at rest via AES-256-GCM with keys stored in a managed KMS.
- **Write-Only Secret UI:** Secrets are masked after entry and never returned in full to client browsers.
- **Signed Requests:** Outbound WebControl connector calls include an `X-WebControl-Signature` HMAC-SHA256 header plus timestamp nonce to prevent replay attacks.
- **Key Rotation:** Support scheduled 90-day connector credential rotation with overlapping grace periods to prevent downtime.
- **Network Safety:** Restrict SSRF risks on synthetic uptime checks by blocking private/link-local IP ranges (`127.0.0.0/8`, `10.0.0.0/8`, `169.254.169.254`, `192.168.0.0/16`) before making server-side probes.

---

## 5. Content Safety & Input Validation

- Validate and sanitize all user-supplied HTML, URLs, and metadata fields on both client and server (strict `https://` or relative path allowlist for navigation links).
- Never render unescaped user markup via raw HTML injection APIs.
- Enforce Content Security Policy (CSP), `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and HSTS headers across both the dashboard and managed connector templates.

---

## 6. Immutable Audit Logs

Every sensitive action writes an append-only audit entry containing:
- Unique event ID and UTC timestamp
- Actor identity, email, and effective role
- Target company (`tenantId`) and domain
- Action category (`content`, `seo`, `menu`, `deployment`, `backup`, `security`, `connector`, `access`)
- Human-readable change summary and diff reference

Audit entries cannot be edited or deleted by standard administrators and should be retained for at least 365 days (or exported to cold immutable storage).

---

## 7. Backup & Disaster Recovery Policy

- Capture automatic pre-publish and pre-restore snapshots prior to mutating live site state.
- Run daily automated backups encrypted at rest in versioned object storage.
- Perform quarterly restore drills verifying Recovery Point Objective (RPO <= 24h) and Recovery Time Objective (RTO <= 15m).

---

## 8. Incident Response Playbook

1. **Detect:** Automated monitoring or security alert flags downtime, SSL expiration, unauthorized login spike, or connector anomaly.
2. **Contain:** Rotate compromised connector keys, revoke affected user sessions, and lock the tenant to draft-only mode if tampering is suspected.
3. **Recover:** Restore the last verified clean backup snapshot and verify HTTP 200 + checksum integrity.
4. **Post-Incident Review:** Document root cause from the audit trail, patch contributing weaknesses, and update detection thresholds.
