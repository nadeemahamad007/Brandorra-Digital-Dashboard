# Brandorra API foundation

This is a separate backend service scaffold. It does not replace or modify the existing React + Vite UI.

## Prerequisites
- Node.js LTS
- PostgreSQL running locally
- The existing `brandorra_db` database

## Configure
1. Open a terminal in this `server` folder.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Set `DB_PASSWORD` to your local PostgreSQL password. Keep `.env` private; do not commit or share it.
5. Confirm `DB_NAME=brandorra_db`, `DB_HOST=localhost`, and `DB_PORT=5432` match your PostgreSQL setup.

## Run
- Development: `npm run dev`
- Production-style local run: `npm start`

## Verify
- `GET http://localhost:4000/api/health` checks that the API process is running.
- `GET http://localhost:4000/api/health/db` checks the PostgreSQL connection and reports the connected database name.

## Current scope and limitations
This scaffold only provides health checks and PostgreSQL connectivity verification. It deliberately does not create users, write records, implement login, expose database tables, or enforce business permissions yet. Those should be implemented after the current database schema and password-hashing strategy are documented and verified.
