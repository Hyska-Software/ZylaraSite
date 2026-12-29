---
title: Account and single sign-on
description: Sign in with Google, Microsoft, GitHub or your organization provider, read your plan, license and devices, and download test builds.
---

The Zylara website has two private areas: the site account and the ZylaraAI console. The
documentation, the download page and the landing page stay open to everyone — no e-mail, no cookie
and no wall.

## How the sign-in works

For the site account, Zylara does not create a password and does not keep a user record. The site
delegates the whole authentication to an identity provider and only keeps a session cookie in your
browser.

1. You pick a provider on the sign-in page.
2. The provider authenticates you and returns your verified e-mail.
3. The site sets an encrypted session cookie in this browser.
4. The account page reads that cookie; nothing about you is stored on our side.

The e-mail the provider returns is what links the session to your plan. If the plan was bought with
another address, the account page will show no license: it is the same person, but not the same
identity.

## Providers

| Provider | What it needs |
| --- | --- |
| Google | `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` in the deployment. |
| GitHub | `AUTH_GITHUB_ID` and `AUTH_GITHUB_SECRET` in the deployment. |
| Microsoft | `AUTH_MICROSOFT_ENTRA_ID`, `AUTH_MICROSOFT_ENTRA_SECRET` and the tenant id. |
| Your IdP | `AUTH_SSO_ISSUER`, `AUTH_SSO_CLIENT_ID` and `AUTH_SSO_CLIENT_SECRET`. |

A provider only becomes a button when both halves are configured. When no provider is configured,
the sign-in page offers the ZylaraAI account sign-in (Google or e-mail and password); if the
ZylaraAI console is not available either, it explains what is missing instead of showing a button
that cannot work.

## What the account page shows

- **Profile**: the name, the e-mail and the provider that came from the identity provider.
- **Plan and license**: plan name, status, seats and renewal date.
- **Devices**: machines that signed in with this account, as the app reports them.
- **Test builds**: pre-releases available to this account, with the size of each file.

This data comes from the account service, not from the cookie. When the service is not configured in
this deployment, the page says so — it never fills the space with sample data.

## ZylaraAI account and console

The ZylaraAI provider has its own account, separate from the site SSO above. It is managed by the
`zylara-api` service and you sign in with Google or with e-mail and password.

- **Console**: `/profile`, `/billing`, `/team`, `/api-keys`, `/usage` and `/analytics` show profile, credits, credit packs, billing portal, team management, API keys, usage history and detailed usage analytics by period, model, provider and API key for the ZylaraAI provider.
- **Profile**: on `/profile` (or through the menu that opens from the header avatar) you change your name, change or set a password, change the e-mail when the account has a password, end active sessions and delete the account. The profile picture cannot be changed yet; the avatar uses the initials of the name or e-mail.
- **Additional verification**: changing the password, changing the e-mail and deleting the account ask for the current password; Google-only accounts receive a 6-digit code by e-mail. Deletion is permanent, revokes API keys and sessions and removes access.
- **Credits**: 1,000 credits cover US$ 0.93 of model usage at the API list price (1 credit = US$ 0.00093 of cost). Buy one-time packs (US$ 10 → 8,000 credits; US$ 25 → 20,500; US$ 50 → 41,500; US$ 100 → 83,000), monthly plans or annual plans with the same monthly quota through Stripe Checkout. Annual plans pay 12 months upfront with a 10% discount (US$ 108, US$ 270, US$ 540 or US$ 1,080 per year) and still credit the quota month by month; credits never expire.
- **Business plan**: US$ 149/month (or US$ 1,608/year, equivalent to US$ 134/month) grants 120,000 credits per month shared by up to 10 people. The owner adds existing verified accounts in `/team`, sets each member's monthly credit limit and chooses which models the team can use. Active members consume the shared pool with their own API keys; member access requires an active Business subscription, while credits already granted remain with the owner. Annual Business also credits 120,000 credits per month, month by month.
- **API keys**: the full `zyl_sk_…` key is shown only when you create it or rotate its secret. Choose its lifetime when creating or editing (10, 20, 30, 60, 90, 180 or 365 days, a custom date, or never); keys without a chosen lifetime default to 365 days. Expired keys stop authenticating and cannot be reactivated, disabled keys show as disabled, and active keys can be renamed, have their expiry changed, or have their secret rotated (which invalidates the previous secret immediately). You can create one in the console or directly in **Settings → ZylaraAI** in the app.
- **Session**: the console uses an HttpOnly session cookie on the ZylaraAI API domain; signing out on the console or in the app revokes it independently of the site SSO session.

The ZylaraAI console needs the site to be configured with `ZYLARA_API_URL`. When it is not
configured, the console pages explain what is missing instead of showing sample data.

## Sessions

A site session lasts up to 30 days and is renewed while you use the site. Signing out deletes the cookie
in this browser only: other browsers and devices keep their own sessions until they expire.

## Test builds

Test builds are pre-releases signed with the same keys as the stable version. They are meant for
people who report bugs before a release, and they live in the account page. Each download goes
through a route that checks the session before handing the file over.

## If the sign-in fails

- **The provider refused the sign-in**: your organization may restrict who is allowed; ask the
  identity administrator.
- **The e-mail is already linked to another provider**: sign in again with the provider you used
  first.
- **The session expired**: protected pages send you back to the sign-in page with the destination
  preserved.

Next: [Search and AI answers](/docs/ai-search).
