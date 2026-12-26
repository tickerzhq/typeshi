// The Labs research run, in the Tickerz Cloudflare account. Deploy from this folder: npm ci && npx cf deploy --profile tickerz
import { bindings, defineConfig, triggers } from "cf/config";

export default defineConfig({
  worker: {
    name: "tickerz-labs-research",
    compatibilityDate: "2026-12-17",
    entrypoint: "./research.mjs",
    workersDev: true,
    previewUrls: false,
    observability: { enabled: true },
    env: {
      LOG: bindings.kv({ id: "4dae3e793a53470c862d789722416fc6" }),
      AI: bindings.ai(),
    },
    triggers: [triggers.scheduled({ schedule: "*/2 * * * *" })],
  },
});
