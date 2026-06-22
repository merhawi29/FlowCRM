# FlowCRM — Production Architecture

> Multi-tenant B2B CRM SaaS built with Next.js (App Router), TypeScript, PostgreSQL, Prisma, Auth.js, TailwindCSS, and shadcn/ui.

---

## Table of Contents

1. [Guiding Principles](#1-guiding-principles)
2. [Folder Structure](#2-complete-folder-structure)
3. [Database Architecture](#3-database-architecture)
4. [Prisma Schema Design](#4-prisma-schema-design-conceptual)
5. [Authentication Architecture](#5-authentication-architecture)
6. [Multi-Tenant Architecture](#6-multi-tenant-architecture)
7. [User Roles and Permissions](#7-user-roles-and-permissions)
8. [Cross-Cutting Production Concerns](#8-cross-cutting-production-concerns)
9. [Recommended Build Order](#9-recommended-build-order)

---

## 1. Guiding Principles

| Principle | Decision |
|-----------|----------|
| Tenancy model | **Shared database, shared schema** with `organizationId` on every tenant-owned row |
| Tenant isolation | Application-enforced via Prisma middleware + server-only data access |
| Auth | **Auth.js v5** with database sessions + OAuth |
| Data access | **No direct Prisma from Client Components** — server actions, route handlers, or RSC loaders only |
| Permissions | **RBAC** at org level; optional fine-grained permissions for enterprise |
| CRM domain | Contacts, Companies, Deals, Pipeline, Activities, Tasks — extensible via custom fields |

This is the standard pattern for CRM SaaS (HubSpot, Pipedrive, Close) at early-to-mid scale: one Postgres cluster, horizontal app scaling, tenant scoping in every query.

---

## 2. Complete Folder Structure

```
flow-crm/
├── prisma/
│   ├── schema.prisma              # Single source of truth for DB
│   ├── migrations/                # Versioned SQL migrations
│   └── seed.ts                    # Dev seed: org, users, sample CRM data
│
├── src/                           # Optional: keep app/ at root OR use src/
│   ├── app/                       # Next.js App Router (recommended: move app here)
│   │   ├── (marketing)/           # Public marketing site
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx
│   │   │   ├── pricing/
│   │   │   └── features/
│   │   │
│   │   ├── (auth)/                # Unauthenticated auth flows
│   │   │   ├── layout.tsx
│   │   │   ├── login/
│   │   │   ├── register/
│   │   │   ├── forgot-password/
│   │   │   ├── reset-password/
│   │   │   └── verify-email/
│   │   │
│   │   ├── (onboarding)/          # Post-signup org setup
│   │   │   ├── create-organization/
│   │   │   └── invite-team/
│   │   │
│   │   ├── (platform)/            # Platform admin (super-admin only)
│   │   │   └── admin/
│   │   │       ├── organizations/
│   │   │       ├── users/
│   │   │       └── audit-logs/
│   │   │
│   │   ├── (dashboard)/           # Authenticated CRM shell
│   │   │   ├── layout.tsx         # Sidebar, org switcher, user menu
│   │   │   ├── page.tsx           # Dashboard / KPIs
│   │   │   ├── contacts/
│   │   │   │   ├── page.tsx
│   │   │   │   ├── new/
│   │   │   │   └── [contactId]/
│   │   │   ├── companies/
│   │   │   ├── deals/
│   │   │   │   └── pipeline/      # Kanban view
│   │   │   ├── activities/
│   │   │   ├── tasks/
│   │   │   ├── reports/
│   │   │   └── settings/
│   │   │       ├── organization/
│   │   │       ├── team/
│   │   │       ├── roles/
│   │   │       ├── pipeline/
│   │   │       ├── custom-fields/
│   │   │       ├── integrations/
│   │   │       └── billing/
│   │   │
│   │   ├── api/
│   │   │   ├── auth/[...nextauth]/route.ts
│   │   │   ├── webhooks/
│   │   │   │   ├── stripe/
│   │   │   │   └── inbound-email/
│   │   │   ├── health/
│   │   │   └── cron/              # Vercel cron / external scheduler
│   │   │
│   │   ├── layout.tsx             # Root layout (fonts, providers)
│   │   ├── globals.css
│   │   └── not-found.tsx
│   │
│   ├── components/
│   │   ├── ui/                    # shadcn/ui primitives (button, dialog, etc.)
│   │   ├── layout/                # Sidebar, header, org-switcher
│   │   ├── auth/                  # Login form, OAuth buttons
│   │   ├── crm/                   # ContactCard, DealKanban, ActivityTimeline
│   │   ├── forms/                 # Reusable form fields wired to RHF + Zod
│   │   └── providers/             # SessionProvider, ThemeProvider, QueryClient
│   │
│   ├── lib/
│   │   ├── auth/
│   │   │   ├── auth.config.ts     # Auth.js edge-safe config
│   │   │   ├── auth.ts            # Full Auth.js instance + providers
│   │   │   ├── session.ts         # getSession(), requireAuth()
│   │   │   └── permissions.ts     # can(user, action, resource)
│   │   ├── db/
│   │   │   ├── prisma.ts            # Singleton Prisma client
│   │   │   └── tenant-scope.ts    # withTenant(orgId) wrapper
│   │   ├── validations/           # Zod schemas per domain
│   │   ├── constants/             # Roles, pipeline defaults, enums
│   │   ├── utils/                 # cn(), formatters, slug helpers
│   │   └── email/                 # Resend/Postmark templates
│   │
│   ├── server/
│   │   ├── actions/               # Server Actions (mutations)
│   │   │   ├── contacts.ts
│   │   │   ├── companies.ts
│   │   │   ├── deals.ts
│   │   │   └── organizations.ts
│   │   ├── services/              # Business logic (testable, no HTTP)
│   │   │   ├── contact.service.ts
│   │   │   ├── deal.service.ts
│   │   │   └── activity.service.ts
│   │   ├── repositories/          # Optional: thin Prisma query layer
│   │   └── middleware/            # Prisma tenant extension
│   │
│   ├── hooks/                     # useDebounce, useOrg, usePermissions
│   ├── types/                     # Shared TS types (inferred from Prisma + app)
│   └── config/
│       ├── site.ts                # App name, URLs
│       └── navigation.ts          # Sidebar nav by role
│
├── public/
│   ├── images/
│   └── icons/
│
├── tests/
│   ├── unit/
│   ├── integration/               # Prisma + services against test DB
│   └── e2e/                       # Playwright
│
├── docs/
│   └── ARCHITECTURE.md              # This file
│
├── .env.example
├── .env.local                     # Never committed
├── components.json                # shadcn/ui config
├── middleware.ts                  # Auth redirect, subdomain routing (optional)
├── next.config.ts
├── tailwind.config.ts             # If not fully CSS-based (v4)
├── tsconfig.json
└── package.json
```

### Why this layout works

- **Route groups** `(marketing)`, `(auth)`, `(dashboard)` separate concerns without affecting URLs.
- **`lib/` vs `server/`**: `lib` is importable utilities; `server/` is explicitly server-only business logic.
- **Services + actions**: actions handle auth/validation/revalidation; services hold domain rules (e.g. deal stage transitions).
- **shadcn in `components/ui/`**: owned code, not a black-box dependency.

---

## 3. Database Architecture

### 3.1 Entity Domains

```mermaid
erDiagram
    Organization ||--o{ Membership : has
    User ||--o{ Membership : belongs
    Organization ||--o{ Company : owns
    Organization ||--o{ Contact : owns
    Organization ||--o{ Deal : owns
    Organization ||--o{ Pipeline : owns
    Pipeline ||--o{ PipelineStage : has
    Deal }o--|| PipelineStage : in
    Deal }o--o| Company : for
    Deal }o--o| Contact : primary
    Contact }o--o| Company : works_at
    Organization ||--o{ Activity : owns
    Activity }o--o| Contact : about
    Activity }o--o| Deal : about
    Organization ||--o{ Task : owns
    User ||--o{ Task : assigned
    Organization ||--o{ Tag : owns
    Organization ||--o{ CustomFieldDefinition : defines
    Organization ||--o{ Subscription : has
```

### 3.2 Core Tables (Logical)

| Domain | Tables | Purpose |
|--------|--------|---------|
| **Identity** | `User`, `Account`, `Session`, `VerificationToken` | Auth.js standard + app user profile |
| **Tenancy** | `Organization`, `Membership`, `Invitation` | Multi-tenant boundary + team |
| **CRM Core** | `Company`, `Contact`, `Deal`, `Pipeline`, `PipelineStage` | Sales pipeline |
| **Engagement** | `Activity`, `Task`, `Note` | Calls, emails, meetings, follow-ups |
| **Metadata** | `Tag`, `EntityTag`, `CustomFieldDefinition`, `CustomFieldValue` | Flexibility without schema churn |
| **SaaS** | `Subscription`, `Plan`, `UsageRecord` | Billing & limits |
| **Platform** | `AuditLog`, `ApiKey` (future) | Compliance & integrations |

### 3.3 Indexing Strategy

Every tenant-scoped table gets:

- **Composite index**: `(organizationId, createdAt DESC)` for list views
- **Search indexes**: `(organizationId, email)`, `(organizationId, name)` on Contact/Company
- **FK indexes**: all foreign keys indexed
- **Soft delete** (optional): `(organizationId, deletedAt)` partial index where `deletedAt IS NULL`

### 3.4 Data Integrity Rules

- `organizationId` is **NOT NULL** on all CRM entities.
- **Cascade**: deleting an Organization soft-deletes or hard-deletes all child data (configurable; soft-delete preferred for recovery).
- **Deal** must belong to a `PipelineStage` in the same organization's pipeline.
- **Membership** is unique per `(userId, organizationId)`.

---

## 4. Prisma Schema Design (Conceptual)

No `.prisma` file yet — this is the model blueprint Auth.js and tenancy will implement.

### 4.1 Auth.js Models

Standard Auth.js adapter tables:

- **User** — `id`, `name`, `email` (unique), `emailVerified`, `image`, `passwordHash` (credentials), `platformRole`
- **Account** — OAuth provider linkage
- **Session** — database sessions with `sessionToken`, `userId`, `expires`
- **VerificationToken** — email verification / magic links

### 4.2 Tenancy Models

**Organization**

- `id`, `name`, `slug` (unique, for URLs/subdomains), `logo`, `settings` (JSON), `createdAt`, `updatedAt`, `deletedAt`

**Membership**

- `id`, `userId`, `organizationId`, `role` (enum), `status` (active/invited/suspended), `joinedAt`
- Unique: `[userId, organizationId]`

**Invitation**

- `email`, `organizationId`, `role`, `token`, `expiresAt`, `invitedById`

### 4.3 CRM Models

**Company** — B2B account

- `organizationId`, `name`, `domain`, `industry`, `size`, `ownerId` (User), address fields, `customFields` relation

**Contact** — person

- `organizationId`, `firstName`, `lastName`, `email`, `phone`, `title`, `companyId?`, `ownerId`, `source`, `lifecycleStage`

**Pipeline / PipelineStage**

- Default pipeline per org on creation; stages: Lead → Qualified → Proposal → Won/Lost
- `order`, `probability`, `isWon`, `isLost`

**Deal**

- `organizationId`, `title`, `value` (Decimal), `currency`, `stageId`, `companyId?`, `contactId?`, `ownerId`, `expectedCloseDate`, `wonAt`, `lostAt`, `lostReason`

**Activity**

- `type` (call, email, meeting, note), `subject`, `body`, `occurredAt`, polymorphic links to Contact/Deal/Company

**Task**

- `title`, `dueAt`, `status`, `priority`, `assigneeId`, links to CRM entities

### 4.4 SaaS Models

**Plan** — name, limits (seats, contacts, deals), Stripe price IDs

**Subscription** — `organizationId`, `planId`, `status`, `stripeCustomerId`, `stripeSubscriptionId`, `currentPeriodEnd`

### 4.5 Cross-Cutting

**AuditLog** — `organizationId`, `userId`, `action`, `entityType`, `entityId`, `metadata` (JSON), `ipAddress`, `createdAt`

**CustomFieldDefinition** — `entityType`, `fieldKey`, `fieldType`, `options` (JSON), `required`

**CustomFieldValue** — `definitionId`, `entityId`, `value` (JSON)

### 4.6 Prisma Extensions (Runtime, Not Schema)

- **Tenant extension**: auto-inject `where: { organizationId }` on reads/writes for scoped models.
- **Soft-delete extension**: filter `deletedAt: null` by default.
- **Audit extension**: log mutations on sensitive models.

---

## 5. Authentication Architecture

### 5.1 Auth.js v5 Flow

```mermaid
sequenceDiagram
    participant Browser
    participant Middleware
    participant AuthJS
    participant DB
    participant Dashboard

    Browser->>Middleware: GET /contacts
    Middleware->>AuthJS: getToken / session
    alt No session
        Middleware->>Browser: Redirect /login
    else Valid session
        Middleware->>Dashboard: Allow + pass session
        Dashboard->>DB: Query with organizationId from session
    end
```

### 5.2 Providers

| Provider | Use case |
|----------|----------|
| **Credentials** | Email + password (bcrypt/argon2) |
| **Google / Microsoft** | B2B SSO — primary for CRM users |
| **Email magic link** | Passwordless option |

### 5.3 Session Strategy

**Database sessions** (recommended for CRM):

- Revocable sessions (logout everywhere, security incidents)
- Session stores `activeOrganizationId` for multi-org users
- Cookie: `httpOnly`, `secure`, `sameSite=lax`

Session payload (conceptual):

```json
{
  "user": { "id", "email", "name", "image", "platformRole" },
  "activeOrganizationId": "string",
  "membership": { "role", "organizationId" }
}
```

### 5.4 Auth Layers

| Layer | Responsibility |
|-------|----------------|
| **`middleware.ts`** | Protect `/dashboard/*`; redirect unauthenticated users; optional subdomain → org resolution |
| **`requireAuth()`** | Server helper: throws/redirects if no session |
| **`requireOrg()`** | Ensures `activeOrganizationId` exists and user has active membership |
| **`requirePermission()`** | Checks RBAC before mutations |
| **Server Actions** | Always call `requireOrg()` + permission check first |

### 5.5 Security Checklist

- Email verification before full access
- Rate limiting on login/register (Upstash Redis or middleware)
- Password reset with single-use tokens
- CSRF: built into Server Actions; API routes use tokens where needed
- Invite flow: signed tokens, expiry, email match on accept

### 5.6 Organization Context

Users can belong to multiple organizations:

1. **Org switcher** in dashboard updates session `activeOrganizationId`
2. All CRM queries scoped to that ID
3. Invitations create `Membership` with `status: invited` → `active` on accept

---

## 6. Multi-Tenant Architecture

### 6.1 Tenancy Model: Shared Schema + `organizationId`

**Pros**: Simple ops, one migration path, cost-efficient, standard for CRM SaaS.

**Cons**: Must never leak data across tenants — enforced in code, tested heavily.

### 6.2 Tenant Resolution

| Method | When |
|--------|------|
| **Session `activeOrganizationId`** | Default — user picks org in UI |
| **Subdomain** `acme.flowcrm.com` | Optional — map subdomain → Organization.slug in middleware |
| **Custom domain** | Enterprise tier — DNS + middleware lookup |

Recommended v1: **session-based only**. Add subdomains in v2.

### 6.3 Isolation Enforcement (Defense in Depth)

```mermaid
flowchart TD
    A[Request] --> B[requireOrg - session check]
    B --> C[Permission check]
    C --> D[Service layer]
    D --> E[Prisma tenant extension]
    E --> F[PostgreSQL]

    G[Integration tests] --> E
    H[Audit log on cross-tenant attempt] --> E
```

1. **Never accept `organizationId` from client** without verifying membership.
2. **Prisma middleware/extension** adds `organizationId` to every `findMany`, `update`, `delete`.
3. **Repository pattern** (optional): all queries go through `contactRepo.forOrg(orgId)`.
4. **E2E tests**: user A cannot read user B's contacts (different orgs).

### 6.4 Onboarding Flow

1. Register → create `User`
2. Create Organization → create `Membership(role: OWNER)`
3. Seed default Pipeline + stages
4. Optional: invite team via `Invitation` emails
5. Redirect to dashboard

### 6.5 SaaS Limits (Per Plan)

Enforce in service layer before create:

- Max seats (memberships)
- Max contacts / deals
- Feature flags: custom fields, API access, reports

Store limits on `Plan`; check `Subscription.status === active`.

---

## 7. User Roles and Permissions

### 7.1 Two Role Planes

| Plane | Roles | Scope |
|-------|-------|-------|
| **Platform** | `SUPER_ADMIN`, `SUPPORT` | All organizations (internal staff only) |
| **Organization** | `OWNER`, `ADMIN`, `MANAGER`, `MEMBER`, `READ_ONLY` | Single tenant |

`User.platformRole` is null for normal customers.

### 7.2 Organization Role Matrix

| Permission | Owner | Admin | Manager | Member | Read Only |
|------------|:-----:|:-----:|:-------:|:------:|:---------:|
| Billing & plan | ✓ | — | — | — | — |
| Delete organization | ✓ | — | — | — | — |
| Manage team & invites | ✓ | ✓ | — | — | — |
| Manage roles | ✓ | ✓ | — | — | — |
| Org settings | ✓ | ✓ | — | — | — |
| Pipeline config | ✓ | ✓ | ✓ | — | — |
| Create/edit all records | ✓ | ✓ | ✓ | ✓* | — |
| Delete records | ✓ | ✓ | ✓ | ✓* | — |
| View all records | ✓ | ✓ | ✓ | ✓ | ✓ |
| Export data | ✓ | ✓ | ✓ | — | — |
| View reports | ✓ | ✓ | ✓ | ✓ | ✓ |

\* **Member**: create/edit/delete **own** records (`ownerId === userId`) unless record is shared.

### 7.3 Permission Model (Implementation)

**Phase 1 — Role enum + helper**

```
can(session, 'contact:delete', { ownerId })
```

Map roles → permission sets in `lib/auth/permissions.ts`. Fast to ship, easy to reason about.

**Phase 2 — Granular (enterprise)**

- `Role` + `Permission` tables per organization
- Custom roles: "Sales Rep", "SDR" with checkboxes
- Not needed for MVP

### 7.4 Record-Level Access (CRM-Specific)

| Pattern | Rule |
|---------|------|
| **Owner-based** | `ownerId` on Contact, Deal, Company — Members edit own only |
| **Team visibility** | Managers+ see all in org |
| **Private notes** | `Activity.isPrivate` — visible to author + Managers+ |

### 7.5 UI Enforcement

- Hide nav items / buttons based on `usePermissions()` hook (derived from session, not trusted alone)
- **Always re-check on server** — UI is UX only

---

## 8. Cross-Cutting Production Concerns

| Concern | Approach |
|---------|----------|
| **Validation** | Zod at Server Action boundary |
| **Forms** | react-hook-form + shadcn Form |
| **Data fetching** | RSC for lists; React Query optional for optimistic UI |
| **File uploads** | S3/R2 for avatars, attachments; `Attachment` model linked to Activity |
| **Email** | Resend — invites, password reset, activity digests |
| **Billing** | Stripe Checkout + Customer Portal; webhooks update `Subscription` |
| **Observability** | Sentry errors; structured logs with `organizationId`, `userId` |
| **Background jobs** | Inngest or Trigger.dev — reminders, email sync, report generation |

---

## 9. Recommended Build Order

1. Prisma schema + migrations + seed
2. Auth.js (register, login, session, middleware)
3. Organization + Membership + onboarding
4. RBAC helpers + settings/team pages
5. CRM core: Companies → Contacts → Pipeline → Deals
6. Activities + Tasks
7. Dashboard + reports
8. Stripe billing + plan limits
9. Audit log + hardening

---

## Summary

FlowCRM is a **session-scoped, organization-isolated CRM** on a single PostgreSQL database. Auth.js owns identity; **Membership** owns tenancy; **Prisma tenant scoping** is the safety net on every query. Roles split **platform vs organization**, with a clear matrix for MVP and a path to custom roles later.
