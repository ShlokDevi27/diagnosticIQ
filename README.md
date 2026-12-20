# DiagnosticIQ

MERN customer order portal for pathology reagent distributors. Labs order reagents that match their installed machines, at that customer's price, with GST calculated on the server.

This is a college assessment project. It is a separate application from any other workspace.

## Stack

- MongoDB (Atlas, or an in-memory replica set when `MONGODB_URI` is empty)
- Express
- React (Vite)
- Node.js
- Session cookies (httpOnly). No JWT.

## Run locally

```bash
npm run install:all
copy server\.env.example server\.env
npm run seed
npm run dev
```

- API: http://localhost:4000
- App: http://localhost:5173

Put your Atlas connection string in `server/.env` as `MONGODB_URI`, then run `npm run seed`. If `MONGODB_URI` is empty, the API starts an in-memory replica set and loads demo data automatically. That data disappears when the server stops.

## Demo logins

| Role | Identifier | Password |
| --- | --- | --- |
| Platform Super Admin | `platform` | `DiagnosticIQ!2026` |
| Company Admin | `northstar.admin` | `DiagnosticIQ!2026` |
| Customer (City Path Lab, Gujarat) | `citylab` | `DiagnosticIQ!2026` |
| Customer (Metro Hospital, Maharashtra) | `metrohosp` | `DiagnosticIQ!2026` |
| Customer (Riverdale Diagnostics, Gujarat) | `riverdale` | `DiagnosticIQ!2026` |
| Customer (Prime Care Lab, Maharashtra) | `primelab` | `DiagnosticIQ!2026` |
| Customer (Oasis Hospital Lab, Rajasthan) | `oasislab` | `DiagnosticIQ!2026` |

City, Metro, Riverdale, and Prime have contracted customer prices. Oasis uses the default pack rates.

Login accepts username, email, or mobile.

## What the prototype covers

- Tenant-isolated distributor workspace
- Company admin masters: customers, machines, reagents, packs, prices
- Customer catalogue filtered by installed machine compatibility
- Cart, GST (CGST/SGST or IGST), transactional submit, immutable snapshots
- Admin order review and quantity adjustments
- Platform tenant list

Prices and GST use decimal strings. The server ignores totals sent by the browser.
