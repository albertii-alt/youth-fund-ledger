This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Environment Variables Setup

Copy `.env.example` to `.env.local` and fill in the following values:

### 1. `NEXT_PUBLIC_SUPABASE_URL`

**Where to find it:** Go to Project Settings (the gear icon ⚙️ on the bottom left sidebar) ➔ Click **Data API** under the Integrations/Configuration section.

**What to copy:** Copy the **Project URL** (it will look like `https://your-project-id.supabase.co`).

---

### 2. `NEXT_PUBLIC_SUPABASE_ANON_KEY`

**Where to find it:** Go to Project Settings ➔ Click **API Keys**. (Alternatively, it can be found right on your main project Home/Connect overview screen).

**What to copy:** Look for the **Publishable / anon public** key.

---

### 3. `SUPABASE_SERVICE_ROLE_KEY`

**Where to find it:** Go to Project Settings ➔ Click **API Keys**.

**What to copy:** Look for the **Secret / service_role** key.

> ⚠️ **Security Warning:** Never prefix this key with `NEXT_PUBLIC`. This is your admin bypass key and exposing it to the client-side browser will compromise your database.

---

### 4. `SESSION_SECRET`

Run this command in your terminal to generate a secure random secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Paste the output as the value for `SESSION_SECRET` in your `.env.local`.

---

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
