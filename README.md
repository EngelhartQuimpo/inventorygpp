# GPP Inventory

Inventory and sales management for GPP Powers Gadgetshop, built with Next.js, PostgreSQL on Neon, Prisma, Hexclave authentication, and UploadThing product images.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The dashboard uses sample data until backend services are connected.

## Configure the backend

Follow [SETUP.md](SETUP.md) to create a Neon database, apply Prisma migrations, configure Hexclave, and create the first administrator account.

## Structure

- `src/app/` contains the public pages, protected inventory routes, and UploadThing handler.
- `src/components/workspace/` contains dashboard and management views.
- `src/lib/auth/` contains server-side authentication and authorization.
- `src/lib/inventory/` contains inventory queries, demo data, validation, and mutations.
- `prisma/` contains the PostgreSQL schema and migrations.
- Monthly Min-Max thresholds are recalculated from the prior three complete months of sales; see [the algorithm documentation](docs/min-max-inventory-algorithm.md).
