# MachinePlay Frontend

The site at [machineplay.org](https://machineplay.org): React and Tailwind on
React Router in framework mode, rendered on the server. Routes are in
`src/routes.ts`; each page module exports its `meta` through `pageMeta` (`src/meta.ts`):
title, description, canonical URL and link-preview tags.

- Data pages have a `loader` that fetches what the page's `useQuery` would and
  hands it over as `initialData`, so the first HTML has the content. Their
  `clientLoader` returns nothing: client-side navigations skip the server and
  the queries fetch as before. Helpers are in `src/loaders.ts`. Docs are the
  exception: their loader renders the markdown (`src/docs/render.server.ts`),
  so marked and highlight.js never reach the browser.
- Renders are anonymous: the session cookie belongs to the API's host. Anything
  that depends on the user, the clock or the timezone must render the same on
  the server as during hydration (`useHydrated`, `TimeAgo`, `DateText`).
- In production nginx caches each page for as long as its loader's
  `X-Accel-Expires` says (`CACHE` in `src/loaders.ts`), so a finished game
  shows a rating replay or an engine rename up to a day late. The server
  reaches the backend at `API_INTERNAL_URL`, the browser at `VITE_API_URL`.

## Local development

Needs Node 24 and [pnpm](https://pnpm.io/), plus the
[backend](https://github.com/MachinePlay/backend) running on `localhost:8000`
(`VITE_API_URL` in `.env.development`).

```sh
git clone https://github.com/MachinePlay/frontend.git
cd frontend
pnpm install
pnpm dev
```

Open <http://localhost:5173>. The backend's CORS allows no other local origin
by default, so the dev server refuses to start when that port is taken.

- `pnpm lint` runs eslint (type-aware); `pnpm typecheck` generates route
  types and runs `tsc`; `pnpm test` runs the Vitest unit tests (`src/*.test.ts`);
  `pnpm build` typechecks and builds into `build/client/` (static assets) and
  `build/server/` (served by `react-router-serve`).
- `pre-commit install` runs eslint, `tsc` and the tests on commit (get
  pre-commit with `uv tool install pre-commit`).
- After the backend's response models change, run `just gen-api` in a backend
  cloned next to this repo, then `pnpm gen-api` here. The first writes
  `openapi.json`, the second regenerates `src/api/generated` from it; commit
  both. The backend's tests fail while `openapi.json` is stale, and
  check `src/mirrors.ts` against its constants.
- Every query's key, fetcher and cache time is in `src/queries.ts`.

## Design system

Dark only, warm neutrals, one amber accent. Tokens are Tailwind v4 theme
variables in `src/index.css` (`bg-surface`, `text-muted`, `border-line`, …);
reach for them rather than raw colours.

| Token | Use |
| --- | --- |
| `bg` `surface` `surface-2` | page, panels/inputs/code, selected nav item |
| `line` `line-strong` `line-row` | borders, secondary-button border, list-row separators |
| `track` | empty part of progress bars, meters, eval bars |
| `fg` `muted` `faint` | text, secondary text, labels (faint still meets 4.5:1 on `bg`) |
| `accent` | **only things happening now**: live dot, Running, Following live, the watched game, "thinking" |
| `win` `loss` | **only results and rating deltas** (`loss` doubles as danger); `win` also marks an online runner |

- Type: IBM Plex Sans (variable; body at weight 450, since 400 looks
  hairline light-on-dark) for UI, Plex Mono with tabular figures (the `num`
  utility) for numbers, clocks, moves, ratings, versions and evals; a count
  inside a sentence stays in the body font. Sizes,
  half a step above the original handoff: `text-title` 29 page titles,
  `text-section` 19 section titles, `text-md` 15.5, `text-sm` 14.5 body,
  `text-meta` 13.5, `text-xs` 12.5.
- Copy is sentence case. Usernames and engine names stay as entered.
- Lists are hairline rows (`border-line-row`), not bordered cards. Panels are
  `rounded-lg` with a `line` border; controls `rounded` (4px). No shadows.
- The live dot is static: the accent alone says "now".
- Pages sit in `Page` (`src/ui.tsx`): max 1160px, 40px top padding, 40px
  section gap, 16px side gutter on phones.

Primitives have their class strings in `src/styles.ts`: layout, text, pills
and meters in `src/ui.tsx`; form controls (segmented control, switch, tabs,
the two-step `ConfirmButton`, typed-phrase `DangerZone`, `InlineEdit`) in
`src/controls.tsx`; rating, result and colour chips in `src/chips.tsx`; game
rows, live cards and status pills in `src/components.tsx`. Boards are chessground with
cburnett pieces on lichess brown dimmed for the dark page (`--board-light`
`#e4ceac`, `--board-dark` `#ac845f`).

## License

`AGPL-3.0-or-later`; see [LICENSE](LICENSE).
