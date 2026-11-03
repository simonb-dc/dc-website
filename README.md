# Dave Clark website

Proof of concept for rebuilding the Dave Clark website in code, using the Figma
designs as the reference and Claude for development.

Live preview: deployed automatically by Vercel from the `main` branch.
Every pull request gets its own preview link.

See `CLAUDE.md` for the project brief, design rules and working rules.

## Running it locally

Needs Node 22.23.4 or later (see `.nvmrc`).

```bash
npm ci
npm run dev
```

Then open http://localhost:4321/services/. `npm run build` makes the production
site in `dist/`, which is what Vercel deploys.
