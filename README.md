# 👑 itsfinalism

**A game to handle finalism with your friends.**

Finals season is a boss fight, and it's easier as a team. itsfinalism turns studying into a daily game for your group: everyone draws a character, pins their to-dos on a shared sketch board, and checks them off. At the end of every day, one person takes the crown.

---

## 🎮 How to play

### 1. Start a squad
One person opens the site and presses **Create group link**. The group is called **CS Seniors** unless you rename it. You get a private link like this one:

```
https://itsfinalism.vercel.app/g/k7m2pq9x
```

Drop it in the group chat. That link *is* your squad, and it works every day until finals are over.

### 2. Make your character
Each player presses **Make your character** and picks:

| Option | Choices |
|---|---|
| Name | Whatever your friends call you |
| Skin | 6 tones |
| Hair | Short, long, bun, curly, hijab, none |
| Hair / scarf colour | 10 colours |
| Shirt | 10 colours |
| Face | Smile, grin, focused, wow |
| Accessories | Glasses, headphones, cap (wear any mix) |

Can't decide? Hit **Surprise me** for a random look.

### 3. Add your finals
In your character card, add each exam: course, date and time. Your face shows up on those days in the **shared calendar**, and the **Coming up** list counts down to the next exam ("in 3 days", "tomorrow"…).

### 4. Plan your day
Open the **sketch board**. Your column is at the front. Write today's to-dos, and each one becomes a sticky note.

> 📝 Small, clear tasks score better than one giant "study everything" note.

### 5. Check things off
Tap the box on a sticky note when it's done. Your progress bar fills up, and everyone in the squad sees it live (the page refreshes every few seconds).

You can only tick **your own** notes. No checking things off for your friends 👀

### 6. Crown the winner 👑
Whoever is ahead wears the crown on the board all day. When the session ends, press **End session & crown winner** to lock it in with a little celebration.

Forgot to press it? No problem: the leader is crowned automatically at midnight. **Every day has a winner.**

---

## 🏆 Scoring rules

The crown goes to the player with:

1. **The most tasks checked off** that day
2. If tied, **the highest % of their list done**
3. If still tied, **whoever finished their last task first**

So a list of 5 with everything done beats a list of 20 with 3 done. Plan honestly, finish strong.

---

## 📈 Achievements

| Where | What you see |
|---|---|
| Your column | Crowns won and all-time tasks done |
| Hall of fame | Everyone ranked by crowns. The top player wears one |
| Daily winners | Who won each day, with their score |
| ‹ › arrows | Go back to any past day and see who won it |

Nothing resets. Come back tomorrow with the same link and your whole history is still there.

---

## ❓ FAQ

**I opened the link on a new phone and it doesn't know me.**
Press **I'm already in** and tap your character.

**Can I edit my exams or look later?**
Yes, press **Edit me** at the top.

**Can I be in more than one squad?**
Yes. Each group has its own link, and the home page lists the groups you've opened.

**Is it private?**
Anyone with your group's link can see and edit it, so share it only with your squad. Links are random 8-character codes that can't be guessed.

---

## 🛠 For the person deploying it

The project is three files and needs no build step:

```
index.html          page layout for every screen (home, group)
style.css           the look: colours, sketch borders, layouts
js/main.js          router: /  → home · /g/<code> → group
js/core.js          shared: helpers, character drawing, character studio
js/landing.js       home page
js/group.js         group board: calendar, sticky notes, crowns
api/_lib/redis.js   shared database helper (not a route)
api/group.js        group data
api/config.js       public settings for the page (is the human check on?)
api/_lib/guard.js   rate limits + the human check
dev-server.js       run everything offline: node dev-server.js
vercel.json         makes /g/<code> links work (and runs the server in Frankfurt)
```

**Deploy on Vercel:**

1. Push this folder to GitHub (or run `npx vercel` inside it).
2. In Vercel, go to **Add New → Project**, import it, name it `itsfinalism` and press **Deploy**.
3. In the project, go to **Storage → Create Database → Upstash (Redis)** and pick the free plan. Connect it to the project. This adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` for you.
4. Go to **Deployments → ⋯ → Redeploy**.
5. Open the site, create your squad, and send the link. 🎉

**Optional, recommended once the link is public — the "are you human?" check (free):**

1. Go to **dash.cloudflare.com → Turnstile → Add widget**. Name it `itsfinalism`, add the hostname `itsfinalism.vercel.app`, and choose **Managed** mode.
2. Copy the **Site key** and the **Secret key**.
3. In Vercel go to **Settings → Environment Variables** and add `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`.
4. Redeploy. From now on, people do a quick check before creating a group.

Until you add the keys, the check stays off and everything works as before.

**Built-in limits (anti-spam):** 600 saves per minute per group · 60 new groups per hour per network. Limits per network are loose on purpose, because a whole campus can share one network address; the human check is what stops bots.

**Try it offline:** run `node dev-server.js` and open http://localhost:3000. It uses a pretend database, so nothing touches your real groups.

## 📈 Growing to 100k+ people

The code is built to scale: every request does a small, fixed amount of work, each saved item is its own record so friends never overwrite each other, and limits stop spam. What has to grow with you is the **hosting**.

Measured per person (my tests):

| | Per hour | Database commands / sec |
|---|---|---|
| Group page open | ~120 website calls · ~120 database commands | 0.03 |

| Step | When | What to do |
|---|---|---|
| 1 | Done | `vercel.json` runs the server in Frankfurt (`fra1`), next to the Upstash database. |
| 2 | Now | Turn on the human check (Turnstile keys, above). |
| 3 | When Upstash says you passed the free 500K commands | Upgrade Upstash to a **fixed plan** (no per-command charge). Pick by bandwidth: ~180 KB per person-hour in a session. |
| 4 | When Vercel shows you near the Hobby limits, or the project becomes commercial | Move to **Vercel Pro** and set a **spend limit** so a viral day can't surprise you. |
| 5 | Above ~50k people online **at the same moment** | Move group updates to a live-push service (e.g. Cloudflare Durable Objects) so pages stop asking every 30 s. |

Check your usage weekly in **Upstash → COMMANDS** and **Vercel → Usage**, and upgrade only when you get close to a limit.

---

*Good luck on your finals. May the crown be yours.* 👑
