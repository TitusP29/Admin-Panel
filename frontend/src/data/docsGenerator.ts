import { DocKey, ProjectRequirements, SpecDocument } from '../types/webcontrol';

export const DEFAULT_REQUIREMENTS: ProjectRequirements = {
  companyScale: 'unlimited',
  websiteTypes: [
    'WordPress websites',
    'Custom React / Next.js websites',
    'Node.js / Express websites',
    'Headless CMS websites',
    'Static / Git-deployed sites',
  ],
  managedFeatures: [
    'Content, images, text and pages',
    'Website sections builder',
    'Navigation and menus',
    'SEO settings and metadata',
    'Deployments and rollbacks',
    'Backups and version restore',
    'Users and permissions (RBAC)',
  ],
  monitoringScope: [
    'Online / offline availability',
    'Loading speed & Core Web Vitals',
    'SSL certificate expiration',
    'Security headers & connector health',
    'Failed login spikes & audit alerts',
  ],
  accessModel: 'admin_employees_clients',
  publishWorkflow: 'hybrid',
  techPreferences:
    'React + TypeScript, Tailwind CSS, Node.js + Express + TypeScript, multi-tenant document store, JWT + rotating refresh tokens, Socket.IO real-time monitoring, S3/Cloudinary storage, Vercel + Render deployment.',
};

function accessLabel(model: ProjectRequirements['accessModel']): string {
  switch (model) {
    case 'super_admin_only':
      return 'Single Super Administrator only';
    case 'admin_and_employees':
      return 'Super Administrator and internal employees';
    case 'admin_employees_clients':
      return 'Super Administrator, internal employees, and restricted company clients';
  }
}

function publishLabel(workflow: ProjectRequirements['publishWorkflow']): string {
  switch (workflow) {
    case 'approval':
      return 'Draft and explicit approval required before publishing live';
    case 'automatic':
      return 'Authorized updates publish automatically to connected sites';
    case 'hybrid':
      return 'Hybrid by change type (routine copy auto-publishes; structural/code changes require approval)';
  }
}

export function generateSpecsFromRequirements(
  req: ProjectRequirements,
  updatedAt = new Date().toISOString()
): Record<DocKey, SpecDocument> {
  const scaleText =
    req.companyScale === 'unlimited'
      ? 'Multi-tenant SaaS supporting unlimited companies and websites'
      : 'Dedicated single-company management deployment';

  const typesList = req.websiteTypes.map((t) => `- ${t}`).join('\n');
  const featuresList = req.managedFeatures.map((f, i) => `${i + 1}. **${f}**`).join('\n');
  const monitorList = req.monitoringScope.map((m) => `- ${m}`).join('\n');

  return {
    prd: {
      key: 'prd',
      filename: '01-PRD.md',
      title: '01. Product Requirements Document',
      subtitle: 'Product vision, scope, personas, and success criteria',
      updatedAt,
      content: `# 01. Product Requirements Document (PRD) — WebControl

**Product Name:** WebControl – Centralized Website Management System  
**Architecture Model:** ${scaleText}  
**Access Model:** ${accessLabel(req.accessModel)}  
**Publishing Workflow:** ${publishLabel(req.publishWorkflow)}  
**Last Generated:** ${updatedAt.slice(0, 10)}

---

## 1. Executive Summary

WebControl provides one central admin dashboard to register companies, connect authorized websites, monitor uptime and performance, manage content and SEO, respond to security alerts, deploy updates, and restore backups.

## 2. Supported Website Technologies
${typesList}

## 3. Core Managed Capabilities
${featuresList}

## 4. Monitoring Scope
${monitorList}

## 5. Multi-Tenant Isolation

Every company operates as an isolated tenant boundary (\`tenantId\`). Website credentials, content drafts, SEO metadata, backups, monitoring logs, users, and audit trails are partitioned so clients only access their authorized websites.

## 6. Target Personas

- **Super Administrator:** Full governance across all tenants, connectors, billing, security, and users.
- **Operations Employee:** Day-to-day monitoring, alert triage, deployments, and backups for assigned companies.
- **Content Editor:** Edits headlines, banners, sections, navigation, and SEO metadata.
- **Client Viewer / Approver:** Scoped read/preview/approval access for their own company site only.

## 7. Key Outcomes

- Detect downtime within 60 seconds and escalate through structured notifications.
- Publish verified homepage banner and contact updates in under 2 minutes.
- Maintain complete audit attribution and one-click backup rollback on every connected site.`,
    },
    srs: {
      key: 'srs',
      filename: '02-SRS.md',
      title: '02. Software Requirements Specification',
      subtitle: 'Functional behaviors, non-functional budgets, and acceptance criteria',
      updatedAt,
      content: `# 02. Software Requirements Specification (SRS) — WebControl

**Scale Target:** ${scaleText}  
**Publishing Policy:** ${publishLabel(req.publishWorkflow)}  
**Last Generated:** ${updatedAt.slice(0, 10)}

---

## 1. Functional Requirements

### FR-01: Multi-Company Onboarding
- Authorized operators can register, edit, archive, and switch between companies without losing isolation.
- Each company tracks domain, industry, hosting region, technology stack, and authorized connector profile.

### FR-02: Authorized Website Connections
- External sites are never modified without an explicit connector handshake (\`wordpress_rest\`, \`webcontrol_sdk\`, \`headless_cms\`, or \`git_webhook\`).
- Operators can verify connection health and rotate masked credentials safely.

### FR-03: Monitoring & Core Web Vitals
- Track status (\`online\`, \`degraded\`, \`offline\`), HTTP code, uptime %, TTFB, LCP, INP, CLS, and SSL certificate expiry.
- Support both single-site checks and fleet-wide checks.

### FR-04: Content, Sections, Navigation & SEO
- Live preview mirrors edits to banners, headlines, contact info, modular sections, header/footer menus, and SEO metadata.
- Search snippet preview enforces title (50–60 chars) and meta description (120–160 chars) guidance.

### FR-05: Publishing, Deployments & Backups
- Active workflow: **${publishLabel(req.publishWorkflow)}**.
- Manual and pre-publish backup snapshots capture full site state and restore atomically.

### FR-06: Security Alerts, RBAC & Audit Trail
- Access configuration: **${accessLabel(req.accessModel)}**.
- Security findings support \`open\`, \`acknowledged\`, and \`resolved\` states.
- Audit logs support search, tenant filtering, and CSV/JSON export.

---

## 2. Non-Functional Requirements

| ID | Quality | Target |
| --- | --- | --- |
| NFR-01 | UI Latency | View transitions under 150ms; dashboard interactive under 1.5s |
| NFR-02 | Availability | Control plane SLA >= 99.9% |
| NFR-03 | Accessibility | WCAG 2.1 AA contrast; non-color-only status indicators |
| NFR-04 | Security | TLS 1.2+, write-only secrets, tenant-scoped RBAC on every request |
| NFR-05 | Recovery | RPO <= 24h automated snapshots, RTO <= 15m restore |

## 3. Acceptance Checklist

- [ ] Registering a new company updates fleet overview metrics and filters immediately.
- [ ] Updating a company's hero banner and contact details persists and renders in live preview.
- [ ] Restoring a snapshot reverts content, sections, menus, and SEO accurately.
- [ ] Switching user role enforces approval restrictions before live publishing.`,
    },
    sad: {
      key: 'sad',
      filename: '03-SAD.md',
      title: '03. System Architecture Document',
      subtitle: 'Frontend, API, database, connector adapters, and infrastructure',
      updatedAt,
      content: `# 03. System Architecture Document (SAD) — WebControl

**Model:** ${scaleText}  
**Last Generated:** ${updatedAt.slice(0, 10)}

---

## 1. Architecture Overview

\`\`\`text
[ Browser Control Plane (React + TypeScript + Tailwind) ]
                        |
                   HTTPS / WSS
                        |
[ Control Plane API (Node.js + Express + TypeScript) ]
   |          |           |           |            |
[Auth/RBAC] [CMS Core] [Probers]  [Backups]  [Connector Hub]
   |          |           |           |            |
[Primary DB] [Audit]   [Alerts]   [Object Store]   +--> WordPress REST
                                                   +--> React/Next.js SDK
                                                   +--> Headless CMS API
                                                   +--> Git / CI Webhook
\`\`\`

## 2. Technology Preferences & Stack

${req.techPreferences}

## 3. Connector Adapter Contract

\`\`\`ts
interface SiteConnectorAdapter {
  type: 'wordpress_rest' | 'webcontrol_sdk' | 'headless_cms' | 'git_webhook';
  verifyConnection(config: ConnectorConfig): Promise<HealthCheckResult>;
  pullSnapshot(config: ConnectorConfig): Promise<SiteSnapshot>;
  pushContent(config: ConnectorConfig, payload: PublishedSitePayload): Promise<PublishResult>;
  triggerDeploy?(config: ConnectorConfig, ref: string): Promise<DeployResult>;
}
\`\`\`

Supported stacks configured for this workspace:
${typesList}

## 4. Partitioned Data Entities

- \`companies\` — tenant metadata, hosting region, publish policy, connector profile
- \`site_states\` — live content, sections, menus, SEO, version counter, pending draft
- \`monitoring_checks\` — uptime %, HTTP status, latency series, Core Web Vitals, SSL expiry
- \`security_alerts\` — categorized severity findings and triage status
- \`backups\` — immutable serialized site snapshots
- \`deployments\` — build ref, environment, duration, and outcome
- \`users\` — role assignments, company scope, granular permission flags
- \`audit_logs\` — append-only activity ledger`,
    },
    roadmap: {
      key: 'roadmap',
      filename: '04-ROADMAP.md',
      title: '04. Implementation Roadmap',
      subtitle: 'Phased build milestones, deliverables, and testing strategy',
      updatedAt,
      content: `# 04. Implementation Roadmap (ROADMAP) — WebControl

**Scope:** ${scaleText}  
**Last Generated:** ${updatedAt.slice(0, 10)}

---

## Phase 1 — Core Platform & Tenant Registry (Weeks 1–2)
- Design tokens, light/dark dual theme, responsive sidebar workspace.
- Multi-company CRUD registry, connector profiles, and tenant isolation model.
- RBAC roles matching: **${accessLabel(req.accessModel)}**.

## Phase 2 — Content Editors & Live Preview (Weeks 3–4)
- Hero banner, copy, and contact editor synchronized with live website preview.
- Modular section builder (add, reorder, toggle visibility, edit, remove).
- Header/footer navigation menu editor and SEO snippet preview.

## Phase 3 — Monitoring, Security & Alerts (Weeks 5–6)
- Fleet-wide and per-site uptime checks with Core Web Vitals trend visualizations.
- Security alerts triage workflow and SSL expiry thresholds.
- Notification center with unread tracking and alert rules.

## Phase 4 — Deployments, Backups & Living Specs (Weeks 7–8)
- Snapshot backup creation, version comparison, and one-click restore.
- Deployment history logs and manual deploy triggers.
- Interactive editor & exporter for PRD, SRS, SAD, ROADMAP, and SECURITY docs.

## Phase 5 — Production Backend & Live Connectors (Weeks 9–12)
- Connect production database, KMS secret storage, and rotating JWT auth.
- Ship signed connector plugins/SDKs for:
${typesList}
- Run end-to-end tests, cross-tenant authorization audits, and disaster-recovery drills.`,
    },
    security: {
      key: 'security',
      filename: '05-SECURITY.md',
      title: '05. Security & Governance Policy',
      subtitle: 'Authentication, authorization, secret handling, audit logs, and backups',
      updatedAt,
      content: `# 05. Security & Governance Policy (SECURITY) — WebControl

**Access Model:** ${accessLabel(req.accessModel)}  
**Publishing Control:** ${publishLabel(req.publishWorkflow)}  
**Last Generated:** ${updatedAt.slice(0, 10)}

---

## 1. Authentication & Sessions
- Enforce MFA (TOTP / Passkeys) for Super Administrators and Operations staff.
- Short-lived JWT access tokens (15m) with rotating HttpOnly, Secure refresh tokens.
- Instant session revocation when roles change or accounts are offboarded.

## 2. Authorization & Tenant Isolation
- Every request checks both **RBAC permission flags** and explicit **tenantId scope**.
- Default-deny policy: unmapped permissions return \`403 Forbidden\`.
- Strict separation between draft preparation and live publishing per tenant policy.

## 3. Connector Secret Management
- Encrypt API keys, CMS tokens, and webhook secrets using AES-256-GCM via KMS.
- Never return raw plaintext connector tokens to browser UIs.
- Sign outbound connector payloads with \`X-WebControl-Signature\` HMAC-SHA256 + timestamp nonce.
- Rotate connector credentials on a 90-day schedule with overlapping grace periods.

## 4. Network & Input Hardening
- Block SSRF targets (loopback, RFC1918 private, link-local metadata IPs) in monitoring probers.
- Enforce strict URL allowlists (\`https://\` or relative paths) and safe framework rendering (no raw HTML injection).
- Deploy CSP, HSTS, \`X-Content-Type-Options: nosniff\`, and strict \`Referrer-Policy\`.

## 5. Auditability & Recovery
- Append-only audit trail retained >= 365 days capturing actor, role, tenant, action, and timestamp.
- Automatic pre-publish and pre-restore backup snapshots prior to live state mutations.
- Quarterly restore drills verifying RPO <= 24h and RTO <= 15m.

## 6. Incident Response
1. **Detect** downtime, SSL expiration, or suspicious connector activity.
2. **Contain** by rotating connector keys, revoking sessions, and pausing live publishes.
3. **Recover** via verified clean backup restoration.
4. **Review** audit history to prevent recurrence.`,
    },
  };
}
