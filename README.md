# Gorakhpur Doctors

Doctor search for Gorakhpur, with profiles, a free signup form for doctors, and visitor reports.

## Run it on this computer
1. `npm install`
2. `npm run setup` (creates the database, first time only)
3. `npm run samples` (optional made-up profiles, run once)
4. `npm run dev`, then open http://localhost:8787

The admin page is http://localhost:8787/admin. Its password is in the file `.dev.vars`. Do not share that file.
Local test data is kept in the folder `.gorakhpur-doctors` in your Windows user folder, because Windows cannot handle very long folder paths.

## Common changes
- Site name: `SITE_NAME` in `wrangler.jsonc`
- Doctor types, areas and search words: `src/data.js`
- Colours: first lines of `public/style.css`

## Online site
Every push to the `main` branch is deployed by Cloudflare Workers Builds once this repository is connected to it.
The online admin password is the secret `ADMIN_PASSWORD` in the Cloudflare Worker settings. Without it, the admin page, visitor counts and forms are off.
When a new file is added in `migrations`, run `npx wrangler d1 migrations apply gorakhpur-doctors --remote` before pushing.

## Before adding real doctors
- Delete the sample profiles (Admin > Doctors) or do not load them online.
- Add real doctors only with their permission, and check registration numbers.
- Use a different admin password online.

## Tests
`npm test`
