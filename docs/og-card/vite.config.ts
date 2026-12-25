import { fileURLToPath } from 'node:url'

// The social card, drawn by the game's own code. To remake public/og.png:
//   pnpm exec vite docs/og-card
// then take a 1200×630 screenshot of the page it serves.
export default {
  resolve: { alias: { '~': fileURLToPath(new URL('../../app', import.meta.url)) } }
}
