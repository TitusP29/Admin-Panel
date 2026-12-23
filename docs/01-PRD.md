# 01. Product Requirements Document (PRD) — WebControl

**Product Name:** WebControl – Centralized Website Management System  
**Version:** 1.0 Baseline Specification  
**Architecture Model:** Multi-tenant SaaS Control Plane  
**Status:** Active Blueprint  

---

## 1. Executive Summary

WebControl is a centralized multi-tenant platform that allows agencies, holding groups, and IT operations teams to monitor, edit, secure, deploy, and back up multiple independent company websites from one unified admin dashboard.

Rather than signing into separate CMS installations, hosting panels, uptime monitors, and deployment pipelines for each client (for example, `construction.co.za`, `restaurant.co.za`, and `clothing.co.za`), operators connect each website through an authorized connector adapter and manage every digital property from a single control plane.

---

## 2. Problem Statement

Managing dozens or hundreds of client websites across heterogeneous stacks introduces operational risk:
- **Fragmented tooling:** Content changes live in WordPress or custom repos, uptime lives in separate alert tools, SSL tracking sits in spreadsheets, and backups are inconsistent.
- **Delayed incident response:** Outages, SSL expirations, and security regressions are frequently discovered by end users before internal teams notice.
- **Lack of governance:** Without tenant isolation, role-based access control (RBAC), and approval workflows, an editor updating one brand can accidentally disrupt production.
- **No unified audit trail:** Teams cannot trace who changed a homepage banner, SEO tag, or menu link, or reliably roll back to a verified prior snapshot.

---

## 3. Target Users & Personas

| Persona | Scope | Primary Goals |
| --- | --- | --- |
| **Super Administrator** | All companies & platform settings | Onboard tenants, configure connectors, manage users, approve production releases, audit security. |
| **Operations Employee** | Assigned client companies | Monitor uptime and Core Web Vitals, run health checks, respond to alerts, execute deployments and backups. |
| **Content Editor** | Assigned client websites | Edit copy, swap hero banners, manage sections, update navigation menus, edit SEO metadata, submit drafts for review. |
| **Client Viewer / Approver** | Single company tenant | Inspect site status, preview drafts, review change history, and request or approve brand updates. |

---

## 4. Product Scope & Core Capabilities

1. **Multi-Company Registry:** Create, edit, archive, and switch between an unlimited number of isolated company tenants.
2. **Authorized Website Connectors:** Register each site using a supported integration strategy (WordPress REST Connector, Custom React/Next.js SDK, Node.js/Express Agent, Headless CMS API, or Git + CI/CD Webhook).
3. **Uptime & Availability Monitoring:** Track online, degraded, and offline states with HTTP status codes, regional latency, and automated downtime detection.
4. **Performance & Core Web Vitals:** Monitor TTFB, LCP, INP, CLS, and full page load times across 24h, 7d, and 30d windows.
5. **Pages & Content Management:** Update homepage hero banners, headlines, contact information, and page copy with live side-by-side preview before publishing.
6. **Modular Sections Builder:** Add, edit, reorder, hide, or remove structured page sections (Hero, Services Grid, Featured Story, Testimonials, Gallery, Contact Strip, Newsletter).
7. **Navigation & Menu Management:** Edit primary header and footer navigation structures with internal/external URLs and display order.
8. **SEO & Metadata Controls:** Configure meta titles, descriptions, canonical URLs, Open Graph previews, sitemap inclusion, and robots directives with real-time search result previews.
9. **Security Monitoring & Alerts:** Track SSL certificate expiration, header hardening (CSP, HSTS), dependency vulnerabilities, failed login spikes, and connector drift.
10. **Role-Based Access Control (RBAC):** Assign granular permissions per role and scope team members or clients to specific company tenants.
11. **Activity & Change History:** Maintain a searchable, exportable audit ledger recording actor, role, tenant, category, timestamp, and change summary.
12. **Deployments & Release Workflow:** Support draft saving, approval requests, live publishing, and automated deployment triggers where the target stack supports builds.
13. **Backups & One-Click Restore:** Create manual or scheduled snapshots of site content, sections, navigation, and SEO state, with instant rollback restoration.
14. **Notification Center:** Deliver actionable notifications for outages, SSL warnings, security findings, and pending publish approvals.

---

## 5. Multi-Tenant Isolation Principle

Every company represents an isolated tenant boundary (`tenantId`). Credentials, webhook secrets, website content, backups, user assignments, monitoring telemetry, and audit logs are strictly partitioned by `tenantId` so client users never see or affect another company's properties.

---

## 6. Success Metrics

- Mean Time to Detect (MTTD) website downtime under 60 seconds.
- Routine content/contact update published across a connected site in under 2 minutes.
- Zero unauthorized cross-tenant data access incidents.
- 100% of production changes attributed to an authenticated actor with rollback capability.
