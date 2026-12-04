# Order Tracker

## Requirements
- Node.js 24
- Git

## Setup
1. Install the packages:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and set:
   - `ADMIN_PASSWORD`: the password for the admin sign-in
   - `SESSION_SECRET`: random text, 32 characters or more
   - `APP_URL`: the address of the site (`http://localhost:3000` on your computer)
3. Create or update the database:
   ```bash
   npm run db:migrate
   ```

## Run (development)
```bash
npm run dev
```
- Admin: http://localhost:3000/admin
- Live board: http://localhost:3000/live
- Master screens: add a master on the admin Masters page, then open that master's link and enter the PIN.

## Run (production)
```bash
npm run build
npm run start
```
Stop the development server before building. Server setup is in `docs/10-deployment-guide.md`.

## After pulling new code
Stop the server, then:
```bash
git pull
npm install
npm run db:migrate
npm run dev
```

## Checks
```bash
npx tsc --noEmit
npm run lint
npm test
```
Run `npx tsc --noEmit` after `npm run dev` has run at least once.
