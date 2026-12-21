> Status: BACKUP SNAPSHOT, saved Dec 10, 2026 unless README says otherwise. Not live canonical.

# Super Muse

![Backend Login Space](assets/hero.svg)


Backup snapshot of the Muse space `backend-login`, saved **Dec 10, 2026**.

This is a backup snapshot in case the space is lost. It is **not** the live space.
Open `index.html` to view the space as a static page.

- Space slug: `backend-login`
- Snapshot date: Dec 10, 2026
- Repo: `backend-login-space` on MuseAiBot

## Contents

- `index.html` (from space `client/dist/index.html`)
- `package.json` (from space `package.json`)
- `DATA-PLAN.md` (from space `DATA-PLAN.md`)
- `space.json` (from space `space.json`)
- `assets/` (from space `client/dist/assets/`)
- `src/client/` (from space `client/src/`)
- `src/server/` (from space `server/src/`)
- `drizzle/` (from space `drizzle/`)

## Note

This space is a TypeScript space (React client + server actions).
The built client is at the root (`index.html` + `assets/`); the client and
server source live under `src/` and the Drizzle migrations under `drizzle/`.
The live backend (server actions + database) needs the Muse runtime;
the static snapshot here preserves the client and the source. No app
database file is included in this snapshot.

Super Muse backend login space (TypeScript: React client + server actions). Snapshot of the built client plus source.
