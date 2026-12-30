# Tractor (升级 / Shengji)

A single-player version of the Chinese card game Tractor built with Next.js (App Router) and TypeScript.
You play with your partner (opposite) against two opponents. All three other players are bots.

## Run

    npm install
    npm run dev          # development
    npm run build        # static export to ./out (next.config.ts uses output: 'export')
    npm start            # serve the exported ./out folder (run `npm run build` first)
    npm run sim          # bot-only simulation that checks every move is legal
    npm run i18n:check   # every language file must have the same keys as English

## Languages

English (`/`), Simplified Chinese (`/zh-Hans-CN`) and Traditional Chinese (`/zh-Hant-TW`).
Same approach as the United Supermarket project: the locale is the first URL segment, English has no prefix,
`useT()` reads `i18n/messages/<locale>.json` with dot keys and `{placeholders}`, the choice is remembered in the
`USER_LOCALE` cookie. The game state lives in `components/GameProvider.tsx` (mounted in the root layout, so a language
switch never touches it) and is saved to `localStorage`, so a reload or a later visit continues the same game.

To add a language: add it to `locales` and `localeLabels` in `lib/types.ts`, create `i18n/messages/<locale>.json`,
register it in `i18n/messages.ts`, then run `npm run i18n:check`.

The engine (`lib/`) never produces display text; it returns codes and numbers that the UI translates.

## Structure

- `lib/cards.ts`  deck, trump ordering, points
- `lib/rules.ts`  single / pair / tractor detection, follow-suit rules, trick winner
- `lib/game.ts`   round flow, scoring and level-up
- `lib/ai.ts`     bot logic (trump choice, kitty, lead, follow)
- `components/`   React UI (styled with Tailwind CSS v4; theme colors live in `app/globals.css`)

## Simplifications

- The banker names the trump suit instead of declaring during the deal.
- Throws (leading several cards at once) are not supported.
- Game ends when a team passes the Ace.
