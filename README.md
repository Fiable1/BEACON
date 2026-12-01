# BEACON Tech Rwanda — Digital Platform

A production-oriented organisational website and content platform for **BEACON Tech Rwanda**, built as two cleanly separated applications:

| Application | Stack | Location |
| --- | --- | --- |
| Public website + admin dashboard | Next.js 15 (App Router), React 19, Tailwind CSS, Zod, React Hook Form | `frontend/` |
| API and business logic | NestJS 11, Prisma 6, PostgreSQL, Redis, BullMQ | `backend/` |
| Infrastructure | Docker, Docker Compose, GitHub Actions | repository root |

The public design, typography, palette and content structure are based on the supplied BEACON reference (`BEACON Tech Rwanda.html`). Placeholder content from the reference (sample jobs, unfinished project descriptions, unverified email/phone) is deliberately **not published**; it is seeded as draft content for an administrator to verify.

## Quick start (local development)

Requirements: Node.js 22+, PostgreSQL 15+, npm 10+.

```bash
# 1. Environment
cp .env.example .env

# 2. Install
npm run install:all

# 3. Database
createdb beacon
npm run db:migrate
npm run db:seed

# 4. Run both applications
npm run dev
```

- Website: <http://localhost:3000>
- Admin: <http://localhost:3000/admin>
- API: <http://localhost:4000/api/v1>
- Swagger: <http://localhost:4000/api/docs>

The seed creates a super administrator only when `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` are set (required in production, optional in development). No default password is hardcoded.

## Docker

```bash
cp .env.example .env
docker compose up --build
```

This starts PostgreSQL, Redis, MinIO (S3-compatible media storage), runs migrations and seeds, then starts the API and website.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Database schema](docs/DATABASE.md)
- [Security](docs/SECURITY.md)
- [SEO](docs/SEO.md)
- [Testing](docs/TESTING.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Remaining configuration](docs/CONFIGURATION.md)
- [API overview](docs/API.md)

## Current content status

BEACON's verified contact email, phone/WhatsApp, opening hours, team profiles, project details and job vacancies were **not supplied**. The platform therefore:

- keeps the known six service categories published with capability-led copy;
- publishes the known office location from the reference (Norrsken House Kigali);
- records enquiry and application submissions in PostgreSQL (never a fake success);
- marks unverified contact channels as unconfirmed in the UI and admin;
- stores the reference's sample jobs and unfinished projects as **drafts**, never as public facts.

See [CONFIGURATION.md](docs/CONFIGURATION.md) for exactly what BEACON must supply before launch.

© 2026 BEACON Tech Rwanda. All rights reserved.
