# Zero-Knowledge Share Link Setup (Free Cloudflare Worker)

JPOS Studio encrypts every shared proposal in the browser (`AES-GCM` 256-bit) and puts the decryption key only in the URL `#k=` fragment. The Cloudflare Worker stores only ciphertext and anonymous `{ tab, seconds }` view counters (auto-expired in 14 days).

## 3-Step Free Deployment
1. Create the KV namespace inside `worker/`:
   ```bash
   cd worker && npx wrangler kv namespace create JPOS_SHARES
   ```
   Copy the returned `id` into `worker/wrangler.toml`.
2. Deploy the Worker:
   ```bash
   npx wrangler deploy
   ```
3. Set `VITE_SHARE_API_URL` in your GitHub Actions / Cloudflare Pages environment (or local `.env`) to your Worker URL (e.g. `https://jpos-share-api.<subdomain>.workers.dev`) and rebuild.

If `VITE_SHARE_API_URL` is unset, JPOS Studio runs 100% offline with zero errors.
