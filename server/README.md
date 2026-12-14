# Cloudflare Worker Save API

The Worker stores one JSON save per six-digit code in the `saves/` directory of the configured GitHub repository using the GitHub Contents API.

Required Worker secret:

- `GITHUB_TOKEN`: fine-grained GitHub token with Contents read/write access to the target repository only.

Configured in `wrangler.toml`:

- `GITHUB_OWNER`
- `GITHUB_REPO`
- `GITHUB_BRANCH`

Deploy:

```bash
npx wrangler login
npx wrangler secret put GITHUB_TOKEN
npx wrangler deploy
```

Endpoints:

- `GET /api/health`
- `POST /api/create` with `{ "save": { ... } }`
- `GET /api/save/:sixDigitCode`
- `PUT /api/save/:sixDigitCode` with `{ "save": { ... } }`

Do not expose the GitHub token in client code. Use a private repository and configure Cloudflare rate limiting for `/api/*`.
