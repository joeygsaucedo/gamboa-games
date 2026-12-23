# The Gamboa Games 🎄

Party scoreboard: players with photos, points, teams, and a live TV view.

- `/` – admin (add players, award points, split teams). Works great on a phone.
- `/#tv` – the scoreboard for the TV (press the Fullscreen button, bottom-right).

## Hosting (Vercel)
1. Import this repo in Vercel (no build settings needed).
2. Storage → create an **Upstash Redis** database and connect it to the project
   (adds `KV_REST_API_URL` / `KV_REST_API_TOKEN`).
3. Optional: add an `ADMIN_PIN` environment variable so only people with the PIN can change scores.
4. Redeploy.

Without Redis the page falls back to saving in a single browser only.

## Local
`npm run dev` → http://127.0.0.1:3000 (in-memory storage).
