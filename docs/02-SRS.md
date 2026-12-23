# 02. Software Requirements Specification (SRS) — WebControl

**System:** WebControl – Centralized Website Management System  
**Document Type:** Functional & Non-Functional Specification  
**Version:** 1.0  

---

## 1. Purpose & Scope

This specification defines observable behaviors, interfaces, data rules, security expectations, and acceptance criteria for WebControl. Every connected website requires an **explicit, authorized connector**—WebControl never attempts unauthorized external modification.

---

## 2. Functional Requirements

### FR-01: Company & Tenant Management
- The system shall allow authorized administrators to register new companies with name, industry, primary domain, contact details, hosting region, website technology, and connector type.
- Each company record shall maintain an independent publish policy (`approval_required`, `auto_publish`, or `hybrid_by_change_type`).
- Archiving or deleting a company shall require explicit user confirmation and record an audit log entry.

### FR-02: Connector Lifecycle & Verification
- Each website shall store a connector profile specifying adapter type (`wordpress_rest`, `webcontrol_sdk`, `headless_cms`, `git_webhook`), endpoint URL, rotated API key reference, and last verified handshake timestamp.
- Users shall be able to trigger an on-demand connection test and inspect diagnostic feedback.

### FR-03: Availability & Performance Monitoring
- The system shall track `online`, `degraded`, and `offline` states, HTTP status code, response time (ms), uptime percentage, SSL expiry days, and Core Web Vitals (`LCP`, `CLS`, `INP`, `TTFB`).
- Users shall be able to run a single-site check or fleet-wide check and view historical latency trends.

### FR-04: Content, Sections & Live Preview
- Users with edit permission shall modify hero headlines, subheadings, CTAs, banner imagery, and company contact details.
- Users shall add, edit, reorder, toggle visibility, and remove page sections.
- A live preview pane shall reflect unsaved edits immediately before saving a draft or publishing.

### FR-05: Navigation & SEO Management
- Users shall create, reorder, rename, update URLs, and remove header/footer menu items.
- Users shall configure SEO title, meta description, canonical URL, Open Graph image, sitemap status, and robots indexing directive.
- The interface shall render a live search-engine snippet preview and character-count guidance (recommended title 50–60 chars, description 120–160 chars).

### FR-06: Publishing Workflow & Approvals
- Depending on the tenant's policy and actor's RBAC permissions:
  - Content changes without publish permission shall be saved as `pending_approval`.
  - Users with publish permission shall publish changes live immediately or approve pending drafts.
- Publishing shall update the live snapshot timestamp and append an immutable audit record.

### FR-07: Deployments, Backups & Restore
- The system shall allow manual backup snapshot creation containing serialized content, sections, navigation menus, and SEO metadata.
- Restoring a snapshot shall replace active site data with the chosen snapshot and record a restore event in the audit log.
- Deployment triggers shall record build identifier, environment, status, trigger actor, and timestamp.

### FR-08: Security Alerts & Notifications
- Security findings shall classify severity as `critical`, `high`, `medium`, or `low` and transition through `open`, `acknowledged`, and `resolved` states.
- Notifications shall surface unread count, allow filtering, support mark-as-read actions, and link directly to the affected tenant.

### FR-09: RBAC & Audit Logging
- Permissions shall be evaluated per role and tenant assignment (`edit_content`, `publish_live`, `manage_seo`, `manage_backups`, `deploy_code`, `manage_users`, `view_security`).
- The audit log shall support text search, tenant filtering, category filtering, and CSV/JSON export.

---

## 3. Non-Functional Requirements

| ID | Category | Requirement |
| --- | --- | --- |
| **NFR-01** | Performance | Dashboard shell renders interactively within 1.5s; client view switching completes under 150ms. |
| **NFR-02** | Availability | Control plane target uptime >= 99.9% excluding scheduled maintenance windows. |
| **NFR-03** | Security | TLS 1.2+ in transit; encrypted secret storage at rest; zero raw secrets returned to browser responses. |
| **NFR-04** | Accessibility | WCAG 2.1 AA contrast compliance; keyboard-accessible navigation; status always paired with text labels. |
| **NFR-05** | Scalability | Multi-tenant schema and pagination support growth from 10 to 1,000+ connected websites. |
| **NFR-06** | Recoverability | Content restoration completes atomically with an automatic pre-restore backup option. |

---

## 4. Acceptance Criteria

- [ ] Adding a new company immediately appears in fleet counts, navigation selectors, and audit history.
- [ ] Editing Company B's homepage banner and contact details updates the live preview and persists across page reloads.
- [ ] Restoring a prior backup reverts content, sections, menus, and SEO accurately.
- [ ] Switching to a restricted role prevents direct live publishing and routes updates through the approval queue.
- [ ] All five specification documents (`PRD`, `SRS`, `SAD`, `ROADMAP`, `SECURITY`) can be read, edited, copied, and exported as Markdown.
