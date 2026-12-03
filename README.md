# SpeedMove Logistics

https://www.instagram.com/speedmovelogistics_ltd/ VISIT THIS INSTAGRAM PAGE AND COLLECT INFO ...I WANT US TO BUIKDN A WEBSITE FOR IT

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/368b5679-9bd4-4218-ab31-db28c959fdb2).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## ERP app (`erp/`)

The `erp/` subdirectory holds the Speedmove ERP (customers, quotes,
invoices, receipts, accounts, documents) — a separate Vite + React app
with its own Cloudflare Worker + D1 backend, deployed independently at
https://speedmove-erp.hamisi-911-ltd.workers.dev. It lives in this repo
alongside the marketing site so both projects are tracked together, but
it builds and deploys on its own:

```sh
cd erp
npm i
npm run build
npx wrangler deploy --config wrangler.frontend.toml
```

The marketing site's header/footer link to the ERP app via the
"Client/Staff Login" button.
