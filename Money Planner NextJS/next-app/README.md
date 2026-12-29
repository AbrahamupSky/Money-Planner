# Money Planner

A budget planner and money dashboard built with Next.js (App Router, TypeScript, plain CSS).
It starts empty: the first visit asks for your pay, payday and bank balance, then a checklist
on the Overview walks you through adding bills, budgets, goals and debts.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start   # production
```

## Pages

- **Overview**: safe to spend until payday (balance − unpaid bills − debt payments − goal money), per day, and a 60-day projected balance with its lowest point.
- **Spending**: every payment by day, filters per budget, and your pace against your usual (shown once there is a pay period of history).
- **Budgets**: where each pay goes and what is left in each budget. Move money between budgets.
- **Bills**: what is due this pay period; tick to mark paid (it comes off your balance).
- **Goals**: the date each goal is reached and how much sooner a little extra gets you there.
- **Debts**: debt-free date and interest, highest-interest-first or smallest-balance-first, with an extra-payment slider.
- **Reports**: last 6 months in and out, budgets against the same days last month, CSV export.

Quick add (top of every page) understands sentences like `coffee 4.50`, `lunch $12 yesterday` or `+200 refund`.
It picks the budget whose name or keywords appear in the text.

## Data

Everything is saved in the browser's localStorage under `money-planner:v1`. Nothing is sent anywhere.
Pay is added automatically on each payday the next time you open the app.
Settings → "Erase everything" starts over.

## Code map

- `lib/model.ts`: all the money logic (pay schedule, safe to spend, projection, debt simulation, CSV)
- `lib/quick.ts`: quick-add sentence parsing
- `lib/store.tsx`: state + localStorage
- `components/`: frame (header, nav, quick add), dialogs, charts (SVG, no chart library)
- `app/*/page.tsx`: one file per page
