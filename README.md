# Finals Squad

A shared study board for final exams. Someone creates a group and gets a link like
`https://your-site.vercel.app/g/k7m2pq9x`. Everyone who opens that link sees the same
calendar, sticky-note to-dos, daily winners and hall of fame. Everything is saved, so the
same link keeps working every day.

## Files

- `index.html` is the whole website (landing page and group board).
- `api/group.js` is the serverless function that saves and loads group data.
- `vercel.json` makes `/g/<code>` links open the site.

## Deploy on Vercel (about 5 minutes)

1. Put this folder in a GitHub repo (or run `npx vercel` inside the folder).
2. In Vercel, go to **Add New → Project**, import the repo and press **Deploy**. No build settings are needed.
3. Open the project, go to **Storage → Create Database → Upstash (Redis)**, create the free
   database and **connect it to this project**. This adds the `KV_REST_API_URL` and
   `KV_REST_API_TOKEN` environment variables automatically. Variables named
   `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` work too.
4. Go to **Deployments → ⋯ → Redeploy** so the site picks up the database.
5. Open your site, press **Create group link** and send the link to your group.

## How it behaves

- The board opens on today's date. Past days stay saved, and you can move between days with ‹ ›.
- The winner of a day has the most to-dos checked off. Ties go to the highest percentage done,
  then to whoever finished first. Pressing **End session & crown winner** locks the result in.
  If nobody presses it, the leader is crowned automatically once the day ends.
- Open pages refresh every 5 seconds, so everyone sees each other's progress live.
- Each browser remembers which character is yours, per group.

## Privacy note

Anyone who has a group link can view and edit that group, so share it only with your group.
Codes are random, 8 characters long, and can't be guessed in practice.
# Finals-Squad
