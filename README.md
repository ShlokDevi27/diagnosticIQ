# DiagnosticIQ

**B2B Diagnostic Reagent Ordering & Management Platform.**

DiagnosticIQ is a multi-tenant MERN application for pathology reagent distributors. Laboratories order reagents that match the instruments installed at their sites, at the price contracted for that customer, with GST calculated on the server. Distributor administrators maintain customers, instruments, compatibility maps, catalogue packs, pricing, and submitted orders.

This repository is an assessment project. Documentation below describes the implemented application.

---

## Table of Contents

- [Project Overview](#project-overview)
- [Key Features](#key-features)
- [Technology Stack](#technology-stack)
- [Application Architecture](#application-architecture)
- [Project Structure](#project-structure)
- [Database Design](#database-design)
- [Core Business Logic](#core-business-logic)
- [API Documentation](#api-documentation)
- [Installation and Setup](#installation-and-setup)
- [Environment Variables](#environment-variables)
- [Application Screenshots](#application-screenshots)
- [Testing](#testing)
- [AI-Assisted Development with Code0](#ai-assisted-development-with-code0)
- [Known Limitations](#known-limitations)
- [Future Enhancements](#future-enhancements)
- [Conclusion](#conclusion)
- [Code0 Development Assessment](#code0-development-assessment)

---

## Project Overview

Diagnostic laboratories buy reagents that must run on the analyzers already installed at each site. A distributor also needs to honour customer-specific commercial terms, apply Indian GST correctly, and keep a reliable order history after catalogue prices change.

DiagnosticIQ connects those concerns in one workflow:

1. A platform operator can create a distributor tenant and its company admin.
2. The company admin records laboratories, billing and shipping addresses, installed instruments, manufacturers, machine models, reagents, packs, compatibility maps, default pack rates, and customer-specific prices.
3. A laboratory user signs in to the customer portal, reviews installed instruments, and sees only orderable packs that are compatible with active instruments at that lab.
4. The catalogue and cart resolve the customer-specific price when one is active for the business date; otherwise they use the default pack rate.
5. Quantity, compatibility, pricing, and GST are revalidated on the server when the laboratory submits the cart.
6. Submitted order lines store a commercial snapshot so later catalogue or price edits do not rewrite historical orders.
7. The distributor reviews submitted orders, adjusts quantities with a recorded reason, and can list notification-outbox rows created at submit time.

The seed workspace models **Northstar Diagnostics** in Gujarat, with laboratories in Gujarat, Maharashtra, and Rajasthan so intra-state and inter-state GST can be demonstrated from real delivery states.

---

## Key Features

Only features present in the current client and server code are listed.

### Customer Portal

| Feature | Implementation |
| --- | --- |
| Customer dashboard | `/portal` shows a greeting, installed instruments, quick links, and recent submitted orders. |
| Installed instrument viewing | `/portal/machines` lists instruments with manufacturer, model, serial number, ownership, status, and compatible reagents. Search and filters are client-side. |
| Instrument-compatible reagent catalogue | `/portal/products` loads packs whose reagents are mapped to active instruments at the signed-in lab. Search, instrument, category, availability, and sort controls are available. |
| Customer-specific pricing | Catalogue, cart, and submit resolve price through `resolvePrice()`: active customer price first, then default pack rate. |
| Cart management | The cart is a draft order. Adding a pack creates or updates a line. Lines can be removed. |
| Minimum order quantity and order multiple validation | Enforced in the catalogue and cart UI, and again in `assertQuantity()` on the server. |
| GST calculation | Cart and order APIs calculate CGST + SGST or IGST from distributor state and delivery state. |
| Order placement | Cart submit requires an idempotency key, revalidates lines, snapshots commercial fields, and assigns an order number such as `DIQ-00001`. |
| Order history and tracking | `/portal/orders` lists submitted orders with search, status, and date filters. Order detail shows snapshot rates, GST, adjustments, and status events. |
| Account management | `/portal/account` shows laboratory profile and GSTIN, and allows updates to login email, mobile, billing address, and shipping address. |

### Admin Portal

| Feature | Implementation |
| --- | --- |
| Admin dashboard | `/admin` shows tenant name, location, customer count, submitted order count, and reagent count. |
| Customer management | Create and edit laboratories, contacts, portal logins, billing and shipping addresses, and active status. |
| Product and reagent management | Create reagents with an initial pack, rate, GST, quantity rules, and one compatible model. Reagent detail supports pack edits, additional packs, default rate updates, activation, and soft delete. |
| Manufacturer and instrument management | Create manufacturers and machine models, and install instruments against a customer with serial number and ownership type. |
| Instrument-reagent compatibility mapping | Map models on reagent detail, or create and delete individual compatibility rows through the API. |
| Customer-specific pricing management | Create, edit, and close contracted pack rates from the Reagents screen. |
| Order management | List submitted orders and open order detail with snapshot quantities, rates, GST, and adjustment history. |
| Order status updates | `POST /api/admin/orders/:id/status` records a new status and status event. Customer submit currently sets status to `confirmed`. The admin order-detail screen currently exposes quantity adjustment; it does not include a status-change form. |
| Notification outbox | `/admin/outbox` lists outbox rows created when customers submit orders. |

### Additional implemented surfaces

| Surface | Implementation |
| --- | --- |
| Shared sign-in | `/login` accepts username, email, or mobile. |
| Platform console | `/platform` lists tenants and can create a tenant with an initial company admin. |

---

## Technology Stack

| Technology | Role in DiagnosticIQ |
| --- | --- |
| React 19 | Builds the customer portal, company admin console, platform console, and login page. |
| Vite 7 | Frontend development server, production build, and `/api` proxy to the Express server. |
| React Router 7 | Client-side routing and role-based route guards in `client/src/App.jsx`. |
| lucide-react | Icons in the customer portal shell. |
| Node.js | Runtime for the API, seed script, and unit tests. `node --watch` is used by the server `dev` script. |
| Express 5 | REST API mounted at `/api`. |
| MongoDB | Document database. Atlas is the intended persistent store. An in-memory replica set is used when `MONGODB_URI` is empty. |
| Mongoose 8 | Schemas, indexes, queries, and transactional order submission. |
| Zod 3 | Request-body validation on API routes. |
| argon2 | Argon2id password hashing. |
| cookie-parser | Reads the `diq_session` cookie. |
| cors | Allows the Vite origin to call the API with credentials. |
| dotenv | Loads `server/.env`. |
| mongodb-memory-server | Local in-memory MongoDB replica set for development without Atlas. Required because order submit uses transactions. |
| concurrently | Starts the API and Vite together from the repository root. |
| Node test runner | Executes `server/src/money.test.js` and `server/src/tax.test.js`. |

The frontend loads Familjen Grotesk, IBM Plex Sans, IBM Plex Sans Condensed, and Newsreader from Google Fonts in `client/index.html`.

---

## Application Architecture

DiagnosticIQ is a classic MERN split: a Vite React client, an Express REST API, domain modules for authentication, pricing, tax, orders, and account updates, and MongoDB accessed through Mongoose.

### Frontend architecture

- `client/src/main.jsx` mounts React with `BrowserRouter`.
- `client/src/App.jsx` loads `/api/auth/session` and routes users to `/login`, `/portal`, `/admin`, or `/platform`.
- `client/src/api.js` calls `/api...` with `credentials: "include"` so the session cookie is sent.
- Vite proxies `/api` to `http://localhost:4000`.
- Customer screens live under `client/src/portal`, `catalogue`, `cart`, `orders`, and `account`.
- Company admin and platform screens are implemented in `AdminApp.jsx` and `PlatformApp.jsx`.

### Backend architecture

- `server/src/index.js` configures CORS, JSON parsing, cookies, and the `/api` router.
- `server/src/routes.js` defines HTTP endpoints and request validation.
- Domain modules:
  - `auth.js` — login, session cookies, role checks
  - `pricing.js` — pack rates and customer-specific prices
  - `tax.js` — GST split and business date
  - `money.js` — decimal-string money and rate arithmetic in paise
  - `orders.js` — draft cart, compatibility, submit, serialization
  - `account.js` — portal account read and update
- `models.js` declares Mongoose schemas.
- `db.js` connects to Atlas or starts an in-memory replica set.
- `seed.js` loads the Northstar demo workspace.

### REST API communication

The browser talks only to `/api`. The API returns JSON. Failed requests include an `error` string. The client never sends trusted totals; cart and order totals are computed on the server.

### Authentication and authorization

- Passwords are stored as Argon2id hashes.
- Successful login creates a random session token, stores a SHA-256 hash, and sets an httpOnly `diq_session` cookie with `SameSite=Lax` and a 12-hour lifetime.
- `requireSession("admin" | "customer" | "platform")` protects role-specific routes.
- Tenant-owned queries include `tenantId` from the session.
- Inactive laboratories cannot sign in or keep a customer session.
- Login accepts username, email, or mobile for platform users and tenant users.

### Database integration

Mongoose models map to MongoDB collections. Tenant-owned documents carry `tenantId`. Soft-deleted business records typically keep `deletedAt` and `isActive: false`. Order submission uses `mongoose.startSession()` and `withTransaction()`, which requires a replica set.

### Business logic and service separation

HTTP routes orchestrate validation and persistence. Pricing, tax, money, cart, and account rules live in dedicated modules so catalogue, cart, and submit share the same calculations.

```mermaid
flowchart LR
  subgraph clients [React Frontend]
    Login[Login]
    Portal[Customer Portal]
    Admin[Admin Portal]
    Platform[Platform Console]
  end

  API[Express REST API /api]
  Auth[Authentication and Authorization]
  Services[Business Logic and Services]
  ODM[Mongoose]
  DB[(MongoDB Atlas)]

  Login --> API
  Portal --> API
  Admin --> API
  Platform --> API
  API --> Auth
  API --> Services
  Services --> ODM
  ODM --> DB
```

```mermaid
flowchart TB
  CustomerUI[Customer Portal]
  AdminUI[Admin Portal]
  Express[Express REST API]
  Pricing[pricing.js]
  Tax[tax.js and money.js]
  Orders[orders.js]
  Account[account.js]
  Auth[auth.js]
  Mongoose[Mongoose models]
  Mongo[(MongoDB)]

  CustomerUI --> Express
  AdminUI --> Express
  Express --> Auth
  Express --> Pricing
  Express --> Tax
  Express --> Orders
  Express --> Account
  Pricing --> Mongoose
  Tax --> Mongoose
  Orders --> Mongoose
  Account --> Mongoose
  Auth --> Mongoose
  Mongoose --> Mongo
```

---

## Project Structure

```text
DiagnosticIQ/
├── .gitignore
├── package.json
├── package-lock.json
├── README.md
├── client/
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── vite.config.js
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── api.js
│       ├── index.css
│       ├── portal.css
│       ├── pages/
│       │   ├── LoginPage.jsx
│       │   ├── PortalApp.jsx
│       │   ├── AdminApp.jsx
│       │   └── PlatformApp.jsx
│       ├── portal/
│       ├── catalogue/
│       ├── cart/
│       ├── orders/
│       └── account/
└── server/
    ├── .env.example
    ├── package.json
    ├── package-lock.json
    └── src/
        ├── index.js
        ├── db.js
        ├── models.js
        ├── routes.js
        ├── auth.js
        ├── pricing.js
        ├── tax.js
        ├── money.js
        ├── orders.js
        ├── account.js
        ├── seed.js
        ├── money.test.js
        └── tax.test.js
```

| Path | Purpose |
| --- | --- |
| `package.json` | Root scripts for install, seed, combined dev servers, tests, and client build. |
| `client/` | React + Vite application. |
| `client/vite.config.js` | Dev server on port 5173 and `/api` proxy to port 4000. |
| `client/src/pages/` | Login and the three authenticated application shells. |
| `client/src/portal/` | Customer home, instruments, sidebar, and shared labels. |
| `client/src/catalogue/` | Reagent catalogue, quantity helpers, and price formatting. |
| `client/src/cart/` | Cart page, line items, and checkout summary. |
| `client/src/orders/` | Customer order list and order detail. |
| `client/src/account/` | Account settings and client-side account validation. |
| `server/` | Express API, Mongoose models, seed data, and unit tests. |
| `server/.env.example` | Template for local environment variables. |
| `server/src/routes.js` | REST route definitions. |
| `server/src/models.js` | MongoDB schemas and indexes. |
| `server/src/seed.js` | Demo tenant, labs, instruments, reagents, and prices. |

`server/.env` is local-only and is ignored by Git. `node_modules/` and `client/dist/` are also ignored.

---

## Database Design

Mongoose uses its default collection names derived from the model names below. Most business collections are tenant-owned.

### Identity and tenancy

| Model | Purpose | Important fields | Relationships |
| --- | --- | --- | --- |
| `Tenant` | Distributor workspace | `legalName`, `state`, `gstin`, `isActive` | Parent of tenant-owned records. `state` is the GST origin. |
| `User` | Company admin or customer login | `username`, `email`, `mobile`, `passwordHash`, `role`, `tenantId` | Belongs to a tenant. Customer users link through `CustomerUser`. |
| `Session` | Tenant session | `userId`, `tokenHash`, `expiresAt` | Belongs to a tenant user. |
| `PlatformUser` | Platform operator login | `username`, `passwordHash` | Independent of tenants. |
| `PlatformSession` | Platform session | `platformUserId`, `tokenHash`, `expiresAt` | Belongs to a platform user. |
| `CustomerUser` | Maps a login to a laboratory | `userId`, `customerId` | Joins `User` to `Customer`. |

### Customer master data

| Model | Purpose | Important fields | Relationships |
| --- | --- | --- | --- |
| `Customer` | Laboratory account | `code`, `legalName`, `customerType`, `gstin`, `isActive` | Owns contacts, branches, addresses, instruments, prices, and orders. |
| `Contact` | Laboratory contact | `role`, `name`, `email`, `mobile` | Belongs to a customer. |
| `Branch` | Billing address | `addressLine`, `city`, `state`, `pincode` | Belongs to a customer. Used as the order branch. |
| `DeliveryAddress` | Shipping address | `addressLine`, `city`, `state`, `pincode` | Belongs to a customer. `state` is the GST destination. |

### Instruments and catalogue

| Model | Purpose | Important fields | Relationships |
| --- | --- | --- | --- |
| `Manufacturer` | Instrument maker | `name` | Parent of `MachineModel`. |
| `MachineModel` | Analyzer model | `manufacturerId`, `name` | Used by installed instruments and compatibility maps. |
| `InstalledMachine` | Instrument at a lab | `customerId`, `machineModelId`, `serialNumber`, `ownershipType` | Ownership is `Outright` or `Reagent Rental`. |
| `ReagentCategory` | Catalogue grouping | `name` | Parent of `Reagent`. |
| `Reagent` | Reagent product | `code`, `productName`, `hsnCode`, `categoryId` | Has packs and compatibility rows. |
| `Pack` | Orderable pack | `packLabel`, `minimumQuantity`, `orderMultiple`, `gstRate`, `isOrderable` | Belongs to a reagent. |
| `PackRate` | Default pack price history | `packId`, `rate`, `effectiveFrom`, `effectiveUntil` | Belongs to a pack. |
| `ReagentCompatibility` | Model-to-reagent map | `machineModelId`, `reagentId` | Determines catalogue eligibility. |
| `CustomerSpecificPrice` | Contracted pack price | `customerId`, `packId`, `rate`, `effectiveFrom`, `effectiveUntil` | Overrides the default pack rate for one customer. |

### Orders and supporting records

| Model | Purpose | Important fields | Relationships |
| --- | --- | --- | --- |
| `Order` | Draft cart or submitted order | `customerId`, `status`, `orderNumber`, `deliveryAddressId` | Draft orders act as carts. |
| `OrderLine` | Cart or order line | `packId`, `quantity`, snapshot fields, tax fields, `snapshottedAt` | Belongs to an order. |
| `OrderLineAdjustment` | Admin quantity change | `previousQuantity`, `newQuantity`, `reason` | Belongs to an order line. |
| `OrderStatusEvent` | Status history | `status`, `reason`, `actorUserId` | Belongs to an order. |
| `OrderSequence` | Per-tenant order numbering | `lastNumber` | One sequence document per tenant. |
| `IdempotencyKey` | Submit replay protection | `key`, `orderId` | Unique per tenant and key. |
| `NotificationOutbox` | Post-submit notification stub | `orderId`, `status` | Created as `pending` on submit. |
| `AuditEvent` | Tenant admin audit trail | `action`, `entityName`, `entityId` | Written by admin mutations. |
| `PlatformAuditEvent` | Platform audit trail | `action`, `entityName` | Written when a tenant is created. |

```mermaid
erDiagram
  TENANT ||--o{ USER : has
  TENANT ||--o{ CUSTOMER : has
  TENANT ||--o{ MANUFACTURER : has
  TENANT ||--o{ REAGENT : has
  USER ||--o| CUSTOMER_USER : maps
  CUSTOMER ||--o{ CUSTOMER_USER : accessed_by
  CUSTOMER ||--o{ CONTACT : has
  CUSTOMER ||--o{ BRANCH : billed_at
  CUSTOMER ||--o{ DELIVERY_ADDRESS : ships_to
  CUSTOMER ||--o{ INSTALLED_MACHINE : owns
  CUSTOMER ||--o{ CUSTOMER_SPECIFIC_PRICE : contracted
  CUSTOMER ||--o{ ORDER : places
  MANUFACTURER ||--o{ MACHINE_MODEL : produces
  MACHINE_MODEL ||--o{ INSTALLED_MACHINE : installed_as
  MACHINE_MODEL ||--o{ REAGENT_COMPATIBILITY : supports
  REAGENT_CATEGORY ||--o{ REAGENT : groups
  REAGENT ||--o{ PACK : sold_as
  REAGENT ||--o{ REAGENT_COMPATIBILITY : mapped_to
  PACK ||--o{ PACK_RATE : priced_by
  PACK ||--o{ CUSTOMER_SPECIFIC_PRICE : contracted_as
  PACK ||--o{ ORDER_LINE : ordered_as
  ORDER ||--o{ ORDER_LINE : contains
  ORDER ||--o{ ORDER_STATUS_EVENT : tracks
  ORDER_LINE ||--o{ ORDER_LINE_ADJUSTMENT : adjusted_by
  INSTALLED_MACHINE ||--o{ ORDER_LINE : referenced_by
```

---

## Core Business Logic

### Instrument compatibility

A laboratory can order a pack only when all of the following are true:

1. The pack and its reagent are active in the tenant.
2. The pack is marked `isOrderable`.
3. The customer has at least one active installed machine whose model is mapped to that reagent in `ReagentCompatibility`.

The catalogue endpoint builds this list from active installed machines. Cart add and order submit call `compatibleMachine()`, which selects the first matching active installed machine and stores that instrument on the order line.

Compatibility is defined at machine-model level, then applied through the instruments installed at the customer.

### Pricing engine

`resolvePrice()` evaluates prices for the current business date in `Asia/Kolkata`:

1. If an active `CustomerSpecificPrice` exists for the customer and pack, that rate is used.
2. Otherwise the active `PackRate` for the pack is used.
3. If neither rate is active, the pack is treated as unpriced and cannot be submitted.

A price row is active when `effectiveFrom` is on or before the business date and `effectiveUntil` is empty or on or after that date.

Admin rate updates close the current active row through the previous calendar day and insert a new row effective today, unless a row already exists for today, in which case that row is updated in place.

Seed data gives City Path Lab, Metro Hospital Lab, Riverdale Diagnostics, and Prime Care Lab contracted prices. Oasis Hospital Lab uses default pack rates.

### Quantity validation

Each pack defines `minimumQuantity` and `orderMultiple`.

- Quantity must be an integer.
- Quantity must be at least `minimumQuantity`.
- Quantity must be divisible by `orderMultiple`.

The catalogue and cart UI apply the same rules before calling the API. The server repeats the check in `assertQuantity()` when a line is added and again when the cart is submitted.

Example from seed data: Lysing Reagent `5 L` requires a minimum of 2 and an order multiple of 2.

### GST calculation

Tax is calculated per line in `calculateLineTax()`:

- Taxable value = unit rate × quantity, using paise arithmetic.
- If distributor state and delivery state match, case-insensitively, GST is split into CGST and SGST at half the pack GST rate.
- If the states differ, the full pack GST rate is charged as IGST.
- Missing state or missing GST rate returns an error and blocks submit.
- A GST rate of `0.00` is valid and produces a zero tax amount.

Cart totals sum line taxable values and tax amounts on the server. Seed examples:

- City Path Lab in Gujarat ordering from Northstar Diagnostics in Gujarat uses CGST + SGST.
- Metro Hospital Lab in Maharashtra uses IGST.

### Order management

1. Adding the first cart line creates a draft `Order` for the customer, using the first active branch and delivery address.
2. The cart view prices and taxes draft lines live.
3. Submit requires a non-empty cart, an idempotency key of at least 8 characters, compatible instruments, valid quantities, resolvable prices, and calculable tax.
4. Inside a MongoDB transaction the API:
   - increments the tenant order sequence
   - writes snapshot fields onto each line
   - sets status to `confirmed`
   - assigns an order number such as `DIQ-00001`
   - records a status event
   - stores the idempotency key
   - creates a pending notification-outbox row
5. Replaying the same idempotency key returns the already submitted order.
6. Customers can list and open their submitted orders.
7. Admins can list submitted orders, open detail, and adjust a submitted line quantity with a reason of at least 3 characters.
8. Admins can post a new status string through `POST /api/admin/orders/:id/status`. Status events are stored for history.

Customer order screens display the current status and the status-event timeline.

### Historical pricing

On submit, each order line stores:

- product name, product code, manufacturer name, pack label
- machine reference
- unit rate, HSN code, GST rate
- CGST, SGST, and IGST rates and amounts
- taxable value and line total
- `snapshottedAt`

Later changes to pack rates or customer prices do not rewrite those snapshot fields. If an admin later adjusts quantity, the original snapshot quantity remains on the line. Serialization uses the latest adjustment as `effectiveQuantity` and recalculates display tax from the snapshot unit rate and GST rate.

---

## API Documentation

All routes are mounted under `/api`. Authenticated routes require the `diq_session` cookie.

Successful JSON responses vary by endpoint. Errors use this shape:

```json
{ "error": "Sign in to continue." }
```

### Health

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | None | Liveness check. Returns `{ "ok": true, "name": "DiagnosticIQ" }`. |

### Authentication APIs

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/auth/session` | Optional cookie | Returns the current session or `null`. |
| `POST` | `/api/auth/login` | None | Signs in with `identifier` and `password` and sets the session cookie. |
| `POST` | `/api/auth/logout` | Optional cookie | Deletes the session and clears the cookie. |

Login request:

```json
{
  "identifier": "citylab",
  "password": "<demo-password-printed-by-seed>"
}
```

Login success example:

```json
{
  "session": {
    "kind": "tenant",
    "userId": "<id>",
    "tenantId": "<id>",
    "username": "citylab",
    "role": "customer",
    "home": "/portal"
  }
}
```

Invalid credentials return `401`. An inactive laboratory returns `403`.

### Admin APIs

All admin routes require a tenant session with `role: "admin"`.

#### Dashboard, customers, and machines

| Method | Endpoint | Purpose | Important parameters |
| --- | --- | --- | --- |
| `GET` | `/api/admin/dashboard` | Tenant overview counts | None |
| `GET` | `/api/admin/customers` | List customers | None |
| `POST` | `/api/admin/customers` | Create customer, billing branch, delivery address, primary contact, and portal login | `code`, `legalName`, `customerType`, contact and address fields, `username`, `password` (min 8) |
| `GET` | `/api/admin/customers/:id` | Customer detail | Path `id` |
| `PATCH` | `/api/admin/customers/:id` | Update code, legal name, type, GSTIN | Optional profile fields |
| `PATCH` | `/api/admin/customers/:id/status` | Activate or deactivate a customer | `isActive` |
| `POST` | `/api/admin/customers/:id/logins` | Add another portal login | `username`, `password`, optional `email`, `mobile` |
| `POST` | `/api/admin/customers/:id/contacts` | Add a contact | `role`, `name` |
| `PATCH` | `/api/admin/customers/:id/contacts/:contactId` | Update a contact | Optional contact fields |
| `DELETE` | `/api/admin/customers/:id/contacts/:contactId` | Soft-delete a contact | Path ids |
| `PATCH` | `/api/admin/customers/:id/billing` | Update billing address | `addressLine`, `city`, `state`, `pincode` |
| `PATCH` | `/api/admin/customers/:id/shipping` | Update shipping address | `addressLine`, `city`, `state`, `pincode` |
| `GET` | `/api/admin/machines` | Manufacturers, models, installed machines, customers | None |
| `POST` | `/api/admin/machines` | Install a machine | `customerId`, `machineModelId`, `ownershipType`, optional `serialNumber` |
| `POST` | `/api/admin/manufacturers` | Create a manufacturer | `name` |
| `POST` | `/api/admin/machine-models` | Create a machine model | `manufacturerId`, `name` |

#### Reagents, compatibility, and pricing

| Method | Endpoint | Purpose | Important parameters |
| --- | --- | --- | --- |
| `GET` | `/api/admin/reagents` | Reagents, packs, rates, models, compatibility | None |
| `POST` | `/api/admin/reagents` | Create reagent, first pack, default rate, and one compatibility row | `code`, `productName`, `categoryName`, `packLabel`, `gstRate`, `rate`, `minimumQuantity`, `orderMultiple`, `machineModelId` |
| `GET` | `/api/admin/reagents/:id` | Reagent detail | Path `id` |
| `PATCH` | `/api/admin/reagents/:id` | Update reagent fields or active flag | Optional `code`, `productName`, `categoryName`, `hsnCode`, `isActive` |
| `DELETE` | `/api/admin/reagents/:id` | Soft-delete reagent and its packs | Path `id` |
| `POST` | `/api/admin/reagents/:id/packs` | Add a pack and default rate | Pack commercial fields |
| `PATCH` | `/api/admin/packs/:id` | Update pack rules, GST, or orderable flag | Optional pack fields |
| `POST` | `/api/admin/packs/:id/rates` | Replace the default pack rate | `rate` |
| `POST` | `/api/admin/compat` | Create a compatibility mapping if missing | `machineModelId`, `reagentId` |
| `DELETE` | `/api/admin/compat/:id` | Delete a compatibility mapping | Path `id` |
| `PUT` | `/api/admin/reagents/:id/compat` | Replace all mappings for a reagent | `machineModelIds` array |
| `GET` | `/api/admin/prices` | List customer-specific prices | None |
| `POST` | `/api/admin/prices` | Create or replace a customer price | `customerId`, `packId`, `rate` |
| `PATCH` | `/api/admin/prices/:id` | Edit a customer price or close it | Optional `rate`, `close` |

#### Orders and outbox

| Method | Endpoint | Purpose | Important parameters |
| --- | --- | --- | --- |
| `GET` | `/api/admin/orders` | List submitted orders | None |
| `GET` | `/api/admin/orders/:id` | Submitted order detail | Path `id` |
| `POST` | `/api/admin/orders/:id/adjust` | Adjust a submitted line quantity | `lineId`, `newQuantity`, `reason` |
| `POST` | `/api/admin/orders/:id/status` | Update order status | `status`, `reason` (min 3) |
| `GET` | `/api/admin/outbox` | List notification-outbox rows | None |

Adjustment request:

```json
{
  "lineId": "<order-line-id>",
  "newQuantity": 4,
  "reason": "Quantity corrected after lab confirmation"
}
```

### Customer Portal APIs

All portal routes require a tenant session with `role: "customer"`. The API resolves the laboratory through `CustomerUser`.

| Method | Endpoint | Purpose | Important parameters |
| --- | --- | --- | --- |
| `GET` | `/api/portal/home` | Lab profile, installed machines, five most recent submitted orders | None |
| `GET` | `/api/portal/machines` | Installed machines with manufacturer, model, and compatible reagents | None |
| `GET` | `/api/portal/catalogue` | Compatible orderable packs with resolved price and preview tax | None |
| `GET` | `/api/portal/cart` | Current draft cart with live prices and GST | None |
| `POST` | `/api/portal/cart` | Add a pack or replace its quantity | `packId`, `quantity` |
| `DELETE` | `/api/portal/cart/:lineId` | Remove a draft line | Path `lineId` |
| `POST` | `/api/portal/cart/submit` | Submit the draft cart | `idempotencyKey` |
| `GET` | `/api/portal/orders` | Submitted order summaries | None |
| `GET` | `/api/portal/orders/:id` | Submitted order detail | Path `id` |
| `GET` | `/api/portal/account` | Laboratory, login, GSTIN, billing, and shipping details | None |
| `PATCH` | `/api/portal/account` | Update email, mobile, billing, and shipping | Optional `email`, `mobile`, `billing`, `shipping` |

Add-to-cart request:

```json
{
  "packId": "<pack-id>",
  "quantity": 2
}
```

Submit request:

```json
{
  "idempotencyKey": "7c9e6679-7425-40de-944b-e07fc1f90ae7"
}
```

### Platform APIs

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/platform/tenants` | Platform session | List tenants. |
| `POST` | `/api/platform/tenants` | Platform session | Create a tenant and its first company admin. |

Validation failures return `400`. Duplicate unique keys return `409`. Unauthenticated access returns `401`. Role mismatches return `403`.

---

## Installation and Setup

### Prerequisites

- Node.js 20 or newer, with npm
- Git
- MongoDB Atlas account for persistent data, or no database for the in-memory development mode
- A modern browser

### Clone the repository

```bash
git clone https://github.com/ShlokDevi27/diagnosticIQ.git
cd diagnosticIQ
```

If the local folder is already named `DiagnosticIQ`, use that directory.

### Install dependencies

From the repository root:

```bash
npm install
npm run install:all
```

`npm install` installs the root `concurrently` helper. `npm run install:all` installs server and client dependencies.

Alternatively:

```bash
npm install --prefix server
npm install --prefix client
```

### Create a MongoDB Atlas database

1. Create an Atlas cluster.
2. Create a database user.
3. Allow network access from the machine that will run the API.
4. Copy the connection string.
5. Use a replica-set capable deployment. Atlas clusters already provide this, and order submission depends on transactions.

### Configure environment variables

Windows PowerShell:

```powershell
copy server\.env.example server\.env
```

macOS or Linux:

```bash
cp server/.env.example server/.env
```

Edit `server/.env` and set `MONGODB_URI` to the Atlas connection string. Leave `MONGODB_URI` empty to use the in-memory replica set.

### Seed demo data

Atlas mode requires an explicit seed:

```bash
npm run seed
```

`npm run seed` resets the target database and reloads the Northstar demo workspace. After seeding, the script prints the local demo usernames. Sign-in accepts username, email, or mobile.

If `MONGODB_URI` is empty, starting the API loads demo data automatically when no tenant exists. That in-memory data is discarded when the server stops.

Demo usernames created by seed:

| Role | Username | Notes |
| --- | --- | --- |
| Platform operator | `platform` | Tenant list and tenant creation |
| Company admin | `northstar.admin` | Northstar Diagnostics workspace |
| Customer | `citylab` | Gujarat lab with contracted prices; intra-state GST |
| Customer | `metrohosp` | Maharashtra lab; inter-state IGST |
| Customer | `riverdale` | Gujarat lab with contracted prices |
| Customer | `primelab` | Maharashtra lab with contracted prices |
| Customer | `oasislab` | Rajasthan lab using default pack rates |

### Start the backend server

```bash
npm run dev --prefix server
```

The API listens on `http://localhost:4000` unless `PORT` is changed. Health check: `http://localhost:4000/api/health`.

### Start the frontend development server

```bash
npm run dev --prefix client
```

### Start both servers together

```bash
npm run dev
```

### Access the application locally

- Application: [http://localhost:5173](http://localhost:5173)
- API: [http://localhost:4000](http://localhost:4000)

Production-style client build:

```bash
npm run build
npm run preview --prefix client
```

The preview server still needs the API to be running, and a production deployment would also need the API origin and cookie settings aligned with the hosted client.

---

## Environment Variables

Configure these in `server/.env`. Use `server/.env.example` as the template. Do not commit real connection strings, passwords, or session material.

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | No | API port. Defaults to `4000`. |
| `CLIENT_ORIGIN` | No | Allowed CORS origin. Defaults to `http://localhost:5173`. |
| `MONGODB_URI` | No | MongoDB connection string. Empty value starts an in-memory replica set. |
| `MONGODB_DB` | No | Database name. Defaults to `diagnosticiq`. |
| `SESSION_SECRET` | Present in the example file | Reserved in `.env.example`. Current session code generates random tokens and stores SHA-256 hashes; it does not read this variable. |
| `COOKIE_SECURE` | No | Set to `true` to mark the session cookie `Secure`. Use `false` for local HTTP. |

Example template, with placeholder values only:

```env
PORT=4000
CLIENT_ORIGIN=http://localhost:5173
MONGODB_URI=
MONGODB_DB=diagnosticiq
SESSION_SECRET=replace-with-a-long-random-string
COOKIE_SECURE=false
```

---

## Application Screenshots

No screenshot image files are committed in this repository. Capture the running application and add images in a new folder such as `docs/screenshots/` if screenshots are required for review. Until those files exist, use the placeholders below rather than linking to missing paths.

### Customer Dashboard

> Screenshot needed: customer home at `/portal` after signing in as a laboratory user.

### Installed Machines

> Screenshot needed: `/portal/machines`, including instrument cards, ownership badges, and compatible reagent counts.

### Reagent Catalogue

> Screenshot needed: `/portal/products`, including filters, pack cards, resolved prices, and quantity controls.

### Shopping Cart

> Screenshot needed: `/portal/cart`, including line quantities, GST breakdown, and amount payable.

### Orders

> Screenshot needed: `/portal/orders` and one order detail page showing status, GST, and activity.

### Account Settings

> Screenshot needed: `/portal/account`, including laboratory profile, GSTIN, and editable contact and address fields.

### Admin Dashboard

> Screenshot needed: `/admin` overview for the company admin.

### Customer and Reagent Management

> Screenshot needed: `/admin/customers` and `/admin/reagents`, including customer-specific prices and compatibility mapping on reagent detail.

---

## Testing

### Automated tests that exist

The repository contains two Node.js unit-test files:

| File | Coverage |
| --- | --- |
| `server/src/money.test.js` | Money parsing and paise formatting, including tax rounding through `taxFromRate()`. |
| `server/src/tax.test.js` | Intra-state CGST + SGST, inter-state IGST, and zero GST as a real rate. |

Run them from the repository root:

```bash
npm test
```

Or from the server package:

```bash
npm test --prefix server
```

There is no frontend test suite and no committed API integration or database test suite.

### Tests executed while preparing this README

`npm test` was executed on 20 December 2026. Result: **4 tests, 4 passed, 0 failed**.

```text
✔ money stays in paise
✔ same state splits GST into CGST and SGST
✔ different state charges IGST
✔ zero GST is a real rate
```

These tests cover helper functions only. They do not exercise login, cart submit, compatibility, or admin workflows.

### Recommended additional testing

The following checks are recommended for assessment review. They are not automated in this repository.

| Area | Recommended approach |
| --- | --- |
| API testing | Sign in through `/api/auth/login`, then call admin and portal routes with the session cookie. Confirm `401` and `403` for missing or wrong-role sessions. |
| Database testing | Seed Atlas, restart the API, and confirm tenants, instruments, prices, and submitted orders persist. Confirm in-memory mode loses data on restart. |
| Customer ordering workflow | Sign in as `citylab`, confirm the catalogue matches installed instruments, add a valid pack, submit, and open the created order. |
| Pricing validation | Compare `citylab` contracted rates with `oasislab` default pack rates for the same pack. |
| GST validation | Place one Gujarat order and one Maharashtra order and confirm CGST + SGST versus IGST. |
| Quantity validation | Attempt a quantity below the minimum and a quantity that breaks the order multiple. |
| Error handling | Submit an empty cart, reuse an idempotency key, and send an invalid account email or pincode. |

---

## AI-Assisted Development with Code0

Code0 was used as an AI assistant while reviewing this repository and preparing this README. No separate Code0 architecture, code-quality, or API-audit reports are committed in the project. The notes below describe the review and documentation work performed for this README, with each finding checked against source files.

### Understanding the existing application architecture

- **Objective:** Identify how the React client, Express API, domain modules, and MongoDB models fit together.
- **How Code0 assisted:** Summarised the request flow from `App.jsx` and `api.js` through `routes.js`, `auth.js`, `orders.js`, `pricing.js`, `tax.js`, and `models.js`.
- **What was independently verified:** File list under `client/src` and `server/src`, Vite proxy settings, session-cookie handling, and tenant-scoped queries.
- **Outcome:** The architecture section and diagrams in this README follow the implemented module split.

### Performing a code quality review

- **Objective:** Identify maintainability and consistency issues that an evaluator should know about.
- **How Code0 assisted:** Inspected module size, duplicated admin UI in `AdminApp.jsx`, and the split between route handlers and domain modules.
- **What was independently verified:** `AdminApp.jsx` contains the company-admin screens in one file; customer portal screens are split into smaller components; money and tax helpers already have unit tests.
- **Outcome:** Quality observations were recorded as current limitations rather than treated as completed refactors.

### Reviewing and documenting REST API endpoints

- **Objective:** Produce an API inventory from the implemented routes.
- **How Code0 assisted:** Extracted method, path, role requirement, and request fields from `server/src/routes.js`.
- **What was independently verified:** Every documented endpoint is declared with `router.get`, `router.post`, `router.patch`, `router.put`, or `router.delete` in `routes.js`. Client calls in `api.js` consumers were checked against those paths.
- **Outcome:** The API documentation lists authentication, admin, portal, and platform routes that exist in the backend.

### Identifying potential validation and security issues

- **Objective:** Record validation and security observations without changing application code.
- **How Code0 assisted:** Traced Zod validation, session checks, quantity rules, GST prerequisites, and environment-variable usage.
- **What was independently verified:** `SESSION_SECRET` is unused by application code; admin status updates accept any non-empty status string; the admin UI does not currently call the status-update route; notification outbox rows are stored and listed, and no mail delivery is implemented.
- **Outcome:** Those observations are listed under Known Limitations.

### Assisting with project documentation

- **Objective:** Replace the short project README with assessment-ready documentation grounded in the codebase.
- **How Code0 assisted:** Organised overview, features, stack, architecture, schema, business rules, setup, and testing notes.
- **What was independently verified:** Scripts in root, client, and server `package.json`; `.env.example`; seed usernames; absence of committed screenshots; unit-test execution.
- **Outcome:** This README is the documentation artifact. Application source code was left unchanged.

---

## Known Limitations

These items describe the current implementation:

- Customer submit sets order status to `confirmed`. A separate pending-approval step is not implemented.
- `POST /api/admin/orders/:id/status` exists, and the admin order-detail screen currently supports quantity adjustment. The admin UI does not include a status-change form.
- Admin status updates accept any non-empty status string. The API does not enforce an allowed status list or transition rules.
- Notification outbox rows are created with status `pending` and can be viewed by an admin. Email or WhatsApp delivery is not implemented.
- Automated tests cover money and GST helpers only.
- `SESSION_SECRET` appears in `.env.example` and is unused by the current session implementation.
- Laboratory users can update email, mobile, and addresses. Password change, legal name, lab code, and GSTIN remain distributor-managed or read-only in the portal.
- Cart lines store the first matching compatible installed machine rather than a customer-selected instrument.
- GST state matching compares trimmed state strings case-insensitively. Alternate spellings are treated as different states.
- `npm run seed` deletes existing demo collections before reloading seed data.
- Some admin create paths rely on later uniqueness or existence checks rather than complete request validation. For example, reagent creation writes the supplied `machineModelId` without a dedicated existence check in that handler.
- The company admin UI is concentrated in `client/src/pages/AdminApp.jsx`.
- No screenshot assets are committed.

---

## Future Enhancements

The following items are possible later improvements. They are not implemented in the current application.

- Advanced analytics for reagent demand, instrument utilisation, and customer ordering patterns
- Email and WhatsApp notifications driven by the existing outbox records
- Inventory integration for pack availability
- Batch and expiry tracking for reagent lots
- ERP integration for invoicing and fulfilment
- Bulk ordering for multi-pack laboratory replenishment
- Advanced reporting for GST, contracted pricing, and order history

---

## Conclusion

DiagnosticIQ is a MERN ordering platform for diagnostic reagent distribution. It isolates each distributor tenant, restricts laboratory catalogues to reagents compatible with installed instruments, applies customer-specific or default pack pricing, validates order quantities, calculates CGST/SGST or IGST on the server, and preserves submitted commercial values as order-line snapshots. Company admins maintain the master data and review submitted orders; laboratory users manage carts, orders, and account contact details through the customer portal. The current codebase is suitable for local evaluation with the documented setup steps, seed workspace, and unit tests for money and GST helpers.

---

## Code0 Development Assessment

Code0 was used as an AI-powered development assistant during the development and review of DiagnosticIQ. It helped analyse the existing codebase, understand the application architecture, identify potential improvements, and review the API structure.

### 1. Code0 Activities

| Activity | How Code0 Helped | Outcome |
|---|---|---|
| **Project Architecture Analysis** | Analysed the frontend, backend, database models, authentication flow, and application architecture. | Provided a clearer understanding of the project structure, role-based access, and major business workflows. |
| **Code Quality Audit** | Reviewed code organization, validation, error handling, security, database operations, and maintainability. | Identified areas for potential improvement, including large source files, validation gaps, error handling, and database efficiency. |
| **API Endpoint Audit** | Reviewed and documented the authentication, administration, and customer portal API endpoints. | Provided an overview of the available APIs and highlighted areas requiring further validation, including order status transitions, duplicate requests, and error consistency. |
| **UI/UX Refinement** | Assisted with improving customer portal screens and component layouts while retaining existing functionality and business logic. | Helped improve the consistency and usability of the customer-facing interface. |

### 2. Key Areas Reviewed

- **Frontend:** React component structure, protected routes, API integration, form validation, and UI states.
- **Backend:** Express routes, middleware, authentication, role-based access, and request validation.
- **Database:** MongoDB collections, Mongoose schemas, and relationships between customers, machines, reagents, pricing, and orders.
- **Business Logic:** Machine-reagent compatibility, customer-specific pricing, minimum order quantities, order multiples, GST calculations, and order management.
- **Security and Reliability:** Session configuration, request validation, ObjectId handling, idempotency, and database consistency.

### 3. Independent Review

Code0's suggestions were treated as review inputs rather than automatically accepted changes. The findings were considered against the application's requirements and existing implementation.

Potential improvements were prioritised based on their relevance to the assignment, particularly business-rule correctness, validation, security, and application reliability. Larger refactoring tasks were kept separate to avoid introducing unnecessary changes close to submission.

### 4. Developer Verification

The developer remains responsible for validating the recommendations and testing the application. The Code0 audits do not, by themselves, establish that every identified issue was reproduced or fixed.

The application's key workflows should be tested independently, including customer authentication, reagent compatibility, pricing resolution, cart validation, GST calculation, order submission, and administrative order management.

### 5. Overall Outcome

Code0 helped accelerate the development and review process by providing architectural insights, identifying potential weaknesses, documenting API functionality, and supporting UI refinement.

It served as a development assistant, while implementation decisions, business-rule validation, and final testing remained under developer control.
