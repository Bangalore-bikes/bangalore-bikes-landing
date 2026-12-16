# [Bangalore Bikes](https://bangalorebikes.com/)

The website for the [r/BangaloreBikes](https://www.reddit.com/r/bangalorebikes/) community in Bengaluru: where to ride, how to keep a bike running, ride safety, the community handbook, and a place for riders to publish and discuss.

## What is on the site

| Area | Path | Notes |
| --- | --- | --- |
| Home | `/` | Hero, quick links, ride picker (distance, month, type), community highlights |
| Destinations | `/destinations`, `/destinations/archive`, `/destinations/[slug]` | Searchable directory of places saved on three public Google Maps lists, plus the community's 109-record 2010 worksheet archive |
| Handbook | `/wiki`, `/wiki/[slug]` | Source-attributed guides with full-text search |
| Rides | `/rides` | Organizer-confirmed rides with calendar export |
| Maintenance | `/maintenance` | Garages and care notes |
| Rider posts | `/posts`, `/posts/[slug]` | Member-written posts, moderated, with comments |
| Accounts | `/signup`, `/login`, `/write`, `/drafts`, `/account/security` | Email and password, optional authenticator app |
| Moderation | `/moderation`, `/admin` | Post review and managed content admin |
| Machine-readable | `/llms.txt`, `/md/*`, `/sitemap.xml`, `/rss.xml` | Markdown mirrors are `noindex` and canonical to the HTML page |

The directory stores places in the `destinations` table (coordinates and a straight-line distance from central Bengaluru); a pin gets its own page only when the community record has written copy about it. The `/destinations/archive` figures are 2010 source values, not current route advice. Pages say so.

## Run it locally

Node 22.18 or newer and [Bun](https://bun.sh/) 1.3 or newer. Dependencies are locked in `bun.lock`, the same as CI. `npm install` fails on a peer dependency conflict.

```bash
bun install --frozen-lockfile
npm run dev        # http://localhost:3000
```

Without database variables the site still runs. Accounts, rider posts and comments need the database; static content does not.

## Checks

```bash
npm run typecheck
npm run lint
npm test                 # unit tests, including comments, auth and SEO
npm run validate:content
npm run build
npm run test:seo         # inspects the build output, so build first
npx playwright install chromium
npm run test:e2e         # uses the built app, an isolated database, and no email delivery
```

Pull requests and pushes to `main` run these, both builds, and Chrome smoke checks. See [automated checks](./docs/automated-checks.md).

## Where content lives

- Handbook guides: `src/data/wiki-guides.json`. The 2010 worksheet archive: `src/data/wiki-destinations.json`, imported by `scripts/import-wiki-destinations.mjs` (a manual step, never a build dependency).
- Place directory: the `destinations` table, managed with `npm run places:import` / `npm run places:export` (`scripts/destinations.mjs`). The importer accepts a Maps share link or list id, and nothing is written into the repository.
- Resources, rides and articles: `src/data/resources.json`, `rides.json`, `articles.json`. No component edits needed. See [content maintenance](./docs/content-maintenance.md) and [ride publishing](./docs/rides.md).
- Rider posts, accounts and comments: the database, managed through the site. See [community publishing](./docs/community-blogging.md).

## Accounts, posts and comments

### Bring over a WhatsApp announcement

Keep day-to-day planning in the relevant ride subgroup. Once an organizer
confirms the details, open the subgroup or announcement chat in WhatsApp and
choose **Export chat → Without media**. Extract the text file if WhatsApp
provides a ZIP. On the site, go to **Write a post → Import from WhatsApp**.
Choose the messages, remove private links or contact details in the review
step, then add the edited text to the draft and save it.

The export file is read on your device. The normal editor sends the reviewed
excerpt for Markdown preview. Posts follow the usual publishing rules.
For a listing on **Rides** with a calendar download, the organizer still needs
to provide a confirmed date, meeting point, destination, distance, organizer,
and a public r/BangaloreBikes discussion link. The post importer does not
create that listing or keep WhatsApp in sync.

Anyone can sign up, confirm their email and write in Markdown. First posts are reviewed; trusted authors publish immediately. Signed-in riders can comment on published posts (plain text, 1000 characters, 10 per hour). Authors can delete their own comments and moderators can delete any. Details and the trust rules are in [community publishing](./docs/community-blogging.md).

## Motion and design

The theme is dark with an amber accent. Motion is deliberately small: a staggered hero entrance, count-up stats, scroll reveals and card lift. All of it is disabled for readers who prefer reduced motion, and content is visible without JavaScript. Components live in `src/components/motion`.

## Configuration

Production needs these server-side variables (never `NEXT_PUBLIC_` for secrets): `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `AUTH_ENCRYPTION_KEY`, `BREVO_SMTP_LOGIN`, `BREVO_SMTP_KEY`, `MAIL_FROM`, `ADMIN_EMAILS` and `NEXT_PUBLIC_SITE_URL`. `MAIL_FROM` must be a verified Brevo sender on a domain you own; Gmail addresses are dropped by receiving servers. The step-by-step setup, database migration and verification checklist is the [activation guide](./docs/activation-guide.md).

## Hosting

[bangalorebikes.vercel.app](https://bangalorebikes.vercel.app/) is the live deployment. A Netlify project also builds previews. See [full-stack design](./docs/full-stack-design.md) and [community features](./docs/community-features.md).

## Contributing

Check the [issues](https://github.com/Bangalore-bikes/bangalore-bikes-landing/issues) for something unassigned. `main` is protected: open a pull request and wait for checks.
