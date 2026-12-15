# GPP Inventory Setup

## Services used

- **Neon** hosts the PostgreSQL database. Create a project at [neon.com](https://neon.com), open **Connect**, and copy both the pooled and direct connection strings. The pooled URL is for application requests; the direct URL is for Prisma migrations.
- **Prisma** defines the database schema and generates the type-safe client. The schema is in `prisma/schema.prisma`.
- **Hexclave** handles employee sign-in and account provisioning. The config enables Authentication, Emails, and Analytics, allows email/password sign-in, and rejects public sign-up.
- **UploadThing** stores product photos. Create an app at [uploadthing.com](https://uploadthing.com) and copy its token.

## Neon walkthrough

You need a Neon account. Neon hosts PostgreSQL; Prisma is the code tool that creates and updates tables in that database. The schema in this project describes the tables, but **no tables appear in Neon until you connect a project and run the migration below**.

1. Go to [neon.com](https://neon.com), sign in or create an account, then create a project named `GPP Inventory`. Choose a region near you and keep the default database settings.
2. Open the project and click **Connect**. Select the project, branch, database, and role shown in that dialog. Copy both connection strings: choose the pooled connection (the hostname contains `-pooler`) for `DATABASE_URL`, and the direct/unpooled connection (no `-pooler`) for `DATABASE_URL_UNPOOLED`.
3. In VS Code, copy `.env.example` to `.env`. In PowerShell, run `Copy-Item .env.example .env`. Open `.env` and replace the two database placeholders with the matching strings from Neon. Keep the quotes and `sslmode=require`. Never share these connection strings or commit `.env` to GitHub.
4. Before changing an existing database, create a Neon branch or database backup and confirm `.env` points to the intended project, branch, and database. The checked-in normalization migration backfills products into variants, seeds the product types/categories, retains sales and movement snapshots, and then removes the old flat product columns. Do not apply it to a production database until you have reviewed the migration and verified the backup.
5. In a terminal opened at the project folder, generate the Prisma client and apply only the checked-in migrations:

	```powershell
	npm install
	npm run db:generate
	npm run db:deploy
	```

	Prisma uses `DATABASE_URL_UNPOOLED` to apply migrations. `db:generate` creates the Prisma client code used by the app; `db:deploy` applies the migrations committed in `prisma/migrations` and does not create a new migration.
6. Return to the Neon project console and open **Tables**. Make sure you are viewing the same branch and database. You should see `Product`, `ProductVariant`, `ProductType`, `Category`, `SaleItem`, `StockMovement`, `ReorderAlert`, and Prisma's `_prisma_migrations` table. You can also run `npm run db:studio` in this project to open Prisma Studio in your browser and inspect the tables and rows.

If a migration reports a connection error, check that both full URLs are copied correctly and belong to the same Neon project/database. The app uses the pooled URL; Prisma migrations use the direct URL. Never use `prisma migrate reset` on a database with inventory data. For local schema development, create a new migration with `npm run db:migrate -- --name <description>` only after reviewing the schema and generated SQL.

## Hexclave local development

For localhost development against the hosted Hexclave project, set `NEXT_PUBLIC_HEXCLAVE_PROJECT_ID` and `HEXCLAVE_SECRET_SERVER_KEY` in `.env`, then run `npm run dev`. This keeps employee listing and sign-in connected to the same hosted user directory.

To use an isolated local Hexclave project instead, run `npm run dev:local`. The CLI creates/loads a separate project from `hexclave.config.ts` and injects its own project ID and server key. Its users are separate from the hosted Hexclave dashboard, so hosted accounts will not appear in that mode.

```powershell
npm run dev:local
```

Set `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` (at least 12 characters), and `BOOTSTRAP_ADMIN_NAME` in `.env`, then run this in a second terminal to create the first local administrator:

```powershell
npm run admin:bootstrap
```

The development CLI supplies the Hexclave credentials to the bootstrap script. Use the same local Hexclave project while running `npm run dev`.

There is no default admin login. Set `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` (at least 12 characters), and `BOOTSTRAP_ADMIN_NAME` in `.env`, then run `npm run admin:bootstrap` once. Those values become the first local admin's email, password, and display name. After signing in, use **User Management** to create employee accounts and assign roles.

## Hexclave hosted project

For deployment, add the hosted project ID to `NEXT_PUBLIC_HEXCLAVE_PROJECT_ID` and its server key to `HEXCLAVE_SECRET_SERVER_KEY` in the deployment environment. Never expose the server key with a `NEXT_PUBLIC_` prefix. Use `npm run admin:bootstrap:cloud` only when those hosted-project keys are configured. Ensure public sign-up is rejected in the hosted project before launch.

## Vercel deployment

In the Vercel project, open **Settings → Environment Variables** and add `DATABASE_URL` with the pooled Neon connection string (the hostname contains `-pooler`). Add it for the **Production** environment; add Preview or Development too if those deployments need persistent inventory. These credentials must remain server-side—do not use a `NEXT_PUBLIC_` prefix.

Before deploying, run `npm run db:deploy` from this project with `DATABASE_URL_UNPOOLED` in `.env` set to the direct connection string for the same Neon database. This applies the checked-in migrations without resetting existing data. Then redeploy the Vercel project so its server functions receive `DATABASE_URL`. The product form remains disabled until that variable is available in the deployed environment.

Add a long random `CRON_SECRET` to the production environment. The checked-in
`vercel.json` schedules `GET /api/inventory/adjust-min-max` at 00:00 UTC on the
first day of every month. Vercel supplies the secret as a bearer token. If the
project is deployed outside Vercel, configure an external scheduler to call the
same endpoint with `Authorization: Bearer <CRON_SECRET>` at the same cadence.
The endpoint returns `401` when the secret is missing or incorrect.

## UploadThing

Create an UploadThing app and copy its token into `UPLOADTHING_TOKEN` in `.env` for local development or into the deployment environment. Restart the development server after changing `.env`. The app exposes an authenticated endpoint at `/api/uploadthing` for one product image up to 4 MB. In **Products → Add Product** (or when editing a product), upload the image and then save the form; the uploaded image URL is stored with the product. The Settings page reports whether the token is configured; it does not verify the token against UploadThing.

## Employee access levels

- **System admin:** Dashboard, all inventory and reporting pages, and User Management. Can create employee accounts, change roles/status, and reset staff or manager passwords.
- **Manager:** Dashboard and all inventory, sales, stock, reorder, and report pages. Can manage products and stock; cannot manage employee accounts.
- **Staff:** Dashboard operational metrics, read-only inventory, sales creation, stock movements, reorder alerts, and settings. Cannot manage products, make stock adjustments, view reports, or manage employee accounts.

The navigation hides unavailable pages, and server-side checks also protect restricted routes, product and stock mutations, and account-management actions.

## Two-factor authentication

Signed-in users can optionally enable a TOTP authenticator in **Settings → Access and security**. Hexclave stores and enforces the authenticator factor; its secret is not stored in the inventory database. The application does not implement a local password store or a separate encryption key for MFA secrets.

## Login rate limiting

The login form delegates credential verification directly to Hexclave from the browser. A rate limiter implemented only in this application would be bypassable by calling Hexclave directly, so the app does not claim to enforce an IP-based 5-attempt/15-minute limit. Configure brute-force/rate limits in the Hexclave project or place authentication behind a provider-supported server-side proxy before relying on an IP-based lockout.

## Application security controls

- Server Actions use Next.js origin checks; the UploadThing route uses its signed upload protocol and checks the signed-in user's active status and role before accepting product images.
- Response headers set a CSP restricting framing, plugins, base URLs, and form targets, plus `X-Frame-Options`, `X-Content-Type-Options`, and `Referrer-Policy`. HSTS is sent only in production. The CSP deliberately does not guess Hexclave or UploadThing script/connect allowlists; deployers should verify those provider origins before adding stricter resource directives.
- Authentication credentials and TOTP secrets are handled by Hexclave, not stored in the inventory database. Do not add a local password table or expose the Hexclave server key to browser code.
- The current Hexclave browser sign-in flow stores provider-managed session tokens in JavaScript-readable cookies. The SDK sets `Secure` on HTTPS and `SameSite=Lax`, but does not set `HttpOnly`; changing those cookies to `HttpOnly` would break this client-side flow. Meeting a strict `HttpOnly` requirement needs a provider-supported server-side sign-in/token-store flow, which this integration does not currently expose.
- `package.json` pins patched `effect` and `@effect/platform` transitive versions to clear advisories without downgrading the current UploadThing and Prisma integrations.
- Text inputs are length/shape validated on the server and rendered as ordinary React text, which is escaped by React. Preserve legitimate punctuation rather than stripping characters such as `<`, `&`, or apostrophes from stored business data.

## Start the app

```powershell
npm run dev
```

Open the URL printed by the Hexclave dev command (usually [http://localhost:3000](http://localhost:3000)). Neon is required for persistent inventory; until Hexclave is configured, protected inventory routes require setup and employee authentication is unavailable.

## Service guides

- [Neon: Connect Prisma to Neon](https://neon.com/docs/guides/prisma)
- [Neon: Create a Postgres project](https://neon.com/docs/get-started/signing-up)
- [Prisma ORM](https://www.prisma.io/docs/orm)
- [Hexclave: Next.js setup](https://docs.hexclave.com/guides/getting-started/setup)
- [Hexclave: Authentication](https://docs.hexclave.com/guides/apps/authentication/guide)
- [UploadThing documentation](https://docs.uploadthing.com/)