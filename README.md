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
index.html      the page layout (home page + squad board)
style.css       the look: colours, sketch borders, layout
script.js       the game: characters, calendar, to-dos, crowns, saving
api/group.js    saves and loads squad data
vercel.json     makes /g/<code> links work
```

**Deploy on Vercel:**

1. Push this folder to GitHub (or run `npx vercel` inside it).
2. In Vercel, go to **Add New → Project**, import it, name it `itsfinalism` and press **Deploy**.
3. In the project, go to **Storage → Create Database → Upstash (Redis)** and pick the free plan. Connect it to the project. This adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` for you.
4. Go to **Deployments → ⋯ → Redeploy**.
5. Open the site, create your squad, and send the link. 🎉

---

*Good luck on your finals. May the crown be yours.* 👑
