# Broke By Me

**Zero Balance Wallet Cry. Hang in there, payday is coming.**

> ### ⚠️ This app was made purely to mess around. Nothing more.

A personal finance web app that answers one question: **how much can I still spend this month?**

## Features

- **Spendable balance**: what is really left after card debt, upcoming bills and savings plans, with a daily allowance until payday
- **Forecast**: whether your money will last until the next salary at your current pace
- **Quick add**: log an expense, income or refund in seconds, with one-tap buttons for things you buy often. Install it on your phone and log straight from the home screen
- **Accounts and cards**: as many bank accounts, cash wallets and credit cards as you like, with transfers and balance sync
- **Bills**: monthly, yearly and foreign currency bills converted to baht at the daily rate, with an option to set aside 1/12 of a yearly bill each month
- **Pockets**: savings goals and locked money, filled with animated liquid
- **Thai income tax**: yearly estimate with deductions, plus a "what if I buy more RMF" simulator
- **Broke mode**: spend it all and the whole screen turns grey while the wallet cries
- **Make it yours**: profile picture, custom background and adjustable glass
- **Your data**: export everything to CSV or delete your account at any time

Anyone with a Google account can join. You can add a password later in settings.

## Tech stack

Next.js 16, React 19, TypeScript, Tailwind CSS 4, shadcn/ui, Prisma 7, Neon Postgres, Neon Object Storage, Better Auth, Vitest, Playwright and Bun

## Getting started

You need [Bun](https://bun.sh), Node.js 22.12 or later, and a [Neon](https://neon.com) database.

```bash
bun i
cp .env.example .env   # then fill in the values
bun run migrate        # create the tables
bun dev
```

No Google sign-in yet? In a second terminal, create a one-time link, then open it to set a password:

```bash
bun run invite you@example.com
```

### Environment variables

| Variable | Required | What it is |
|---|---|---|
| `DATABASE_URL` | Yes | Neon connection string with pooling on |
| `DATABASE_URL_UNPOOLED` | Yes | Neon connection string with pooling off, used for migrations |
| `BETTER_AUTH_SECRET` | Yes | Random string that signs sessions |
| `BETTER_AUTH_URL` | Yes | Address of the app, such as `http://localhost:3000` |
| `OWNER_EMAIL` | Yes | Your email |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | No | Turns on Google sign-in |
| `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | No | Neon Object Storage, turns on profile pictures |
| `INVITE_ONLY` | No | Set to `1` to let only invited people in |
| `ALLOW_DB_TESTS` | No | Set to `1` on a development database only |

## Commands

| Command | What it does |
|---|---|
| `bun dev` | Start the app in development |
| `bun run build` | Build for production |
| `bun run check` | Type check, lint and unit tests |
| `bun run test:db` | Data layer tests, development database only |
| `bun run test:e2e` | Browser tests, development database only |
| `bun run invite <email>` | Create a one-time link to set a password |
| `bun run backup` | Save all data to `backups/` |
| `bun run restore <file>` | Restore a backup into an empty database |

## Disclaimer

Tax figures are estimates for the 2026 tax year (B.E. 2569). Check with the Revenue Department before you file.

## Credits

Tax deduction rules are adapted from lodyhon by Kontawat Wisetpaitoon, under the MIT License.
