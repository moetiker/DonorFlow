<div align="center">

<img src="app/icon.svg" width="84" alt="DonorFlow" />

# DonorFlow

[![CI](https://github.com/moetiker/DonorFlow/actions/workflows/ci.yml/badge.svg)](https://github.com/moetiker/DonorFlow/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/moetiker/DonorFlow)](https://github.com/moetiker/DonorFlow/releases/latest)

**Donation management for clubs and associations.**

Track your patrons, set fiscal-year goals, watch the money come in live, and email every member a personalized donor letter in one click. Self-hosted, four languages.

`Next.js 16` · `TypeScript` · `Prisma + SQLite` · `NextAuth` · `React-Bootstrap` · `next-intl`

<img src="screenshots/login.png" width="560" alt="Sign in" />

</div>

## Screenshots

|  |  |
|:--:|:--:|
| **Dashboard** | **Performance report** (PDF export) |
| ![Dashboard](screenshots/dashboard.png) | ![Reports](screenshots/reports.png) |
| **Public status link** (mobile, no login) | **Donor mailing** |
| ![Status link](screenshots/status-link.png) | ![Mailing](screenshots/mailing.png) |
| **Groups**: copy the status link, export the address list as CSV, Excel or PDF; dissolved groups keep their history | **Members** |
| ![Groups](screenshots/groups.png) | ![Members](screenshots/members.png) |
| **Patrons**: one patron can support several members and groups | |
| ![Patrons](screenshots/sponsors.png) | |

The personalized email each member receives:

<div align="center"><img src="screenshots/email.png" width="340" alt="Donor email" /></div>

## What it does

- **Members and patrons**: organize members in groups (families, sections); a patron can support several members and groups at once
- **Donations and targets**: monetary and in-kind donations, each credited to exactly one member or group; one target per member per fiscal year; group target = sum of its members' targets
- **Groups over time**: dissolve a group and its donations stay in the reports; a club pool group takes over patrons left without a recipient
- **Reports**: live dashboard and per-member/group performance with **PDF export**
- **Status links**: public, tokenized, mobile-first progress pages per member and group
- **Member mailing**: email selected members the season's letter (PDF) with their status and address list, or a reminder with the current figures; throttled and resumable
- **Four languages**: German, English, French, Italian, auto-detected, locale-aware formatting
- **Self-hosted**: SQLite, no external services

## Quick Start

```bash
cp .env.example .env                              # set NEXTAUTH_SECRET
pnpm install
pnpm db:push
DATABASE_URL="file:./dev.db" pnpm db:seed         # demo data, login demo / demo1234
pnpm dev                                          # http://localhost:7526
```

The seed fills the database with an invented club and replaces whatever it holds. It refuses a `DATABASE_URL` that contains `prod`.

## Deployment

Reproducible Podman build, tar archive, SSH to a systemd user service. Templates in [`deploy/`](deploy/).

```bash
cp deploy/deploy-config.example.sh deploy/deploy-config.production.sh
# edit with your server details, then:
./deploy.sh production
```

It deploys the checked-out release tag (it refuses any other commit), builds Linux binaries in a container, uploads and backs up the previous release, preserves the database/`.env`/logs, syncs the schema, and restarts the service.

## Login with OpenID Connect

Optional. Users log in through an OpenID Connect provider such as Authelia instead of with a password. Set these variables in `.env` and restart:

| Variable | Value |
| --- | --- |
| `OIDC_ISSUER` | address of the provider, e.g. `https://auth.example.org` |
| `OIDC_CLIENT_ID` | client id registered at the provider |
| `OIDC_CLIENT_SECRET` | secret of this client |
| `OIDC_NAME` | label of the login button, default `OpenID Connect` |

Register DonorFlow at the provider with the callback address `<NEXTAUTH_URL>/api/auth/callback/oidc`, the authorization code flow, PKCE (`S256`), the scopes `openid profile` and client authentication `client_secret_basic`.

Only people listed under "Users" get in; a provider account alone gives no access. At the first login the `preferred_username` of the provider must equal the DonorFlow username exactly. From then on the user is found by the provider's permanent id. Members must not be able to change their own username at the provider.

Before you enable it, check that every username under "Users" belongs to the same person at the provider, and rename or delete the others: whoever has that username at the provider gets the user.

To end somebody's access, delete them under "Users"; blocking them at the provider does not end an open session. Changing a username ends the sessions of this user and removes the connection. If the provider gives somebody a new id, or `OIDC_ISSUER` changes, change the username and change it back.

The login page then offers only the provider. While the provider is down, users with a password log in at `<NEXTAUTH_URL>/login/emergency`; no page links there. The address is not a secret and gives no protection, so give a password only to the people who need it, and a strong one. Other users need no password. Remove a password under "Users" by opening the user. The last user with a password cannot be deleted, and the last password cannot be removed.

## Database Model

```mermaid
erDiagram
    Group ||--o{ Member : "has"
    Member ||--o{ MemberTarget : "sets"
    FiscalYear ||--o{ MemberTarget : "for"
    Sponsor ||--|{ SponsorAssignment : "supports"
    Member ||--o{ SponsorAssignment : "recipient"
    Group ||--o{ SponsorAssignment : "recipient"
    Sponsor ||--o{ Donation : "gives"
    FiscalYear ||--o{ Donation : "in"
    Member ||--o{ Donation : "credited to"
    Group ||--o{ Donation : "credited to"
    FiscalYear ||--o| DonorLetter : "letter"
```

A sponsor has one or more assignments, each to a member **or** a group. Every donation is credited to exactly one member or group. Targets are per member per fiscal year, and there is one donor letter per fiscal year. A group with `dissolvedAt` set is dissolved: it has no members, and its donations stay credited to it. One group may be flagged `isClubPool`; a sponsor whose last recipient is deleted is assigned to it. `User`, `Setting` and `MailJob` stand alone; `MailJob` records a fiscal year id as a plain column, not a foreign key.

---

<div align="center">Created by <a href="mailto:manuel@oetiker.ch">Manuel Oetiker</a> · MIT License</div>
