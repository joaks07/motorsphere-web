# Contributing to Motorsphere

Thanks for taking a look. Fixes to data, code, translations and documentation are all welcome. You can write issues and pull requests in English or Spanish.

New here? Start with the [good first issues](https://github.com/joaks07/motorsphere-web/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22). Comment on one before you start, so two people don't do the same work. For a larger change, open an issue first and we can agree on the approach.

## Set up

You need Node.js 22.12 or later.

```bash
git clone https://github.com/joaks07/motorsphere-web.git
cd motorsphere-web
npm ci
npm run dev      # http://localhost:5173
```

No environment variables are needed: accounts, news and payments stay switched off without them. If you need one of those parts, copy `.env.example` to `.env.local`. Never commit that file.

## Where things are

| Folder | Contents |
|---|---|
| `src/app` | Screens and components (React, Vite) |
| `src/data` | Calendars, standings, profiles and game rules |
| `src/i18n/locales` | Interface text in six languages |
| `scripts` | Data updates, data checks and static pages |
| `api` | Server functions |
| `supabase` | Database migrations |

Comments and most names in the code are in Spanish. Follow the style of the file you are editing; comments in English are fine too.

## Rules for data

Wrong results are the worst kind of bug here, so data changes have a few extra rules:

- **Cite a source.** Link the page that proves the change in your pull request: an official site or a Wikipedia season article.
- **Don't edit `*.auto.js` by hand.** Scripts generate those files and will overwrite your change. Fix the script or its source instead.
- **Leave out what you can't verify.** An empty field is better than a guess.
- **Be gentle with sources.** Scripts must make requests one at a time, with pauses, and stop when a site asks them to.
- **Don't add images** unless their licence allows it and the author is credited in the app.

## Before you open a pull request

```bash
npm test
npm run build    # also checks that no secrets or personal data are included
npm run lint
```

- Tests and build must pass. There is no automatic check on pull requests yet, so please run them yourself.
- `npm run lint` already reports some older errors. Don't add new ones.
- If you fix a bug, add a test that fails without your fix.
- Text shown to users must be added to all six files in `src/i18n/locales`. If you don't speak a language, say so in the pull request.
- Keep each pull request to one change, and add a screenshot if it changes the interface.

The website is deployed from a separate repository, so a merged change can take some time to appear online.

## Licence

By contributing, you agree that your contribution is released under the project's licence, [AGPL-3.0-or-later](LICENSE).
