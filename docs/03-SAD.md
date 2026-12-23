# 03. System Architecture Document (SAD) — WebControl

**System:** WebControl – Centralized Website Management System  
**Architecture Pattern:** Modular Multi-Tenant Control Plane + Pluggable Connector Adapters  
**Version:** 1.0  

---

## 1. High-Level Architecture

```text
[ Admin & Client Browsers ]
            |
     HTTPS / WSS (TLS)
            |
[ WebControl Frontend (React + TypeScript + Tailwind CSS) ]
            |
     REST API / Socket.IO
            |
[ Control Plane API (Node.js + Express + TypeScript) ]
   |         |          |           |            |
[Auth/RBAC] [CMS Engine] [Monitor] [Backups]  [Connector Hub]
   |         |          |           |            |
[Database] [Audit Log] [Alerting] [S3/Blob]      +--> WordPress REST Plugin
                                                 +--> Custom React/Next.js SDK
                                                 +--> Node.js/Express Agent
                                                 +--> Headless CMS API
                                                 +--> Git + CI/CD Webhook
```

---

## 2. Proposed Production Technology Stack

| Layer | Technology | Rationale |
| --- | --- | --- |
| **Frontend** | React + TypeScript + Vite | Fast component-driven workspace with strict typing. |
| **Styling** | Tailwind CSS | Consistent design tokens, dual light/dark themes, responsive grid. |
| **Backend API** | Node.js + Express + TypeScript | Unified TypeScript contract between client, API, and connectors. |
| **Primary Database** | MongoDB (or PostgreSQL / Firestore per org standard) | Flexible document model ideal for nested page sections, menus, and version snapshots. |
| **Authentication** | JWT Access Tokens + Rotating Refresh Tokens (HttpOnly) | Stateless verification with revocable long-lived sessions. |
| **Real-Time Events** | Socket.IO / Server-Sent Events | Live uptime transitions, deployment logs, and alert pushes. |
| **Monitoring Workers** | Scheduled HTTP/TLS/Lighthouse Probers | Decoupled health checks with regional latency collection. |
| **Media & Backup Storage** | S3-Compatible Object Storage / Cloudinary | Durable immutable storage for media assets and compressed snapshots. |
| **Deployment** | Vercel (Frontend) + Render / Cloud Run (API & Workers) | Independent horizontal scaling for UI and background workers. |

---

## 3. Website Connector Architecture (Critical Design Decision)

A central dashboard **cannot** arbitrarily modify third-party websites. Every managed site connects through a standardized **Connector Interface**:

```ts
export interface SiteConnectorAdapter {
  type: 'wordpress_rest' | 'webcontrol_sdk' | 'headless_cms' | 'git_webhook';
  verifyConnection(config: ConnectorConfig): Promise<HealthCheckResult>;
  pullSnapshot(config: ConnectorConfig): Promise<SiteSnapshot>;
  pushContent(config: ConnectorConfig, payload: PublishedSitePayload): Promise<PublishResult>;
  triggerDeploy?(config: ConnectorConfig, ref: string): Promise<DeployResult>;
}
```

### Supported Integration Patterns
1. **WordPress Connector Plugin:** Authenticates with scoped Application Passwords or signed JWT plugin bridge; maps sections and SEO fields to custom blocks and Yoast/RankMath metadata.
2. **WebControl React/Next.js SDK:** Lightweight signed webhook + JSON content manifest fetched at ISR/runtime, allowing zero-redeploy content and banner updates.
3. **Node.js / Express Agent:** Middleware package mounted inside custom backend websites with HMAC signature verification and local cache invalidation.
4. **Headless CMS Adapter:** Proxies structured content writes to Sanity, Strapi, or Contentful APIs.
5. **Git + CI/CD Deployment Webhook:** Commits structured JSON/Markdown changes to a dedicated branch or opens a Pull Request, triggering Vercel/Netlify/Render builds.

---

## 4. Core Data Model (Tenant-Partitioned)

- **tenants (`Company`):** `id`, `name`, `industry`, `domain`, `status`, `publishPolicy`, `connectorConfig`, `createdAt`.
- **site_states:** `tenantId`, `pages`, `sections[]`, `menus`, `seo`, `pendingDraft`, `publishedAt`, `version`.
- **monitoring_checks:** `tenantId`, `status`, `httpCode`, `responseTimeMs`, `lcpMs`, `cls`, `inpMs`, `ttfbMs`, `sslDaysRemaining`, `checkedAt`.
- **security_alerts:** `tenantId`, `severity`, `category`, `title`, `description`, `state`, `detectedAt`, `resolvedAt`.
- **backups:** `id`, `tenantId`, `label`, `triggerType`, `snapshotPayload`, `sizeKb`, `createdBy`, `createdAt`.
- **deployments:** `id`, `tenantId`, `commitRef`, `environment`, `status`, `triggeredBy`, `durationSec`, `createdAt`.
- **users & memberships:** `userId`, `role`, `tenantIds[]`, `permissions[]`, `status`.
- **audit_logs:** `id`, `tenantId`, `actorId`, `actorRole`, `category`, `action`, `summary`, `timestamp`.

---

## 5. Scalability & Multi-Tenancy Strategy

- **Row/Document Isolation:** Every query enforces a server-side `tenantId` predicate derived from the verified session.
- **Secret Separation:** Raw connector tokens reside in a dedicated secrets vault (KMS/Secret Manager), referenced by key ID inside tenant records.
- **Queue-Driven Deployments & Probes:** Outbound webhooks and synthetic checks run via background workers with exponential backoff and dead-letter queues.
