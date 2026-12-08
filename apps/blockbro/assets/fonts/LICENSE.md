# Fonts

| File | What |
| --- | --- |
| `fredoka_regular.woff2` | Fredoka, weight 400, latin subset |
| `fredoka_semibold.woff2` | Fredoka, weight 600, latin subset |
| `fredoka_bold.woff2` | Fredoka, weight 700, latin subset |
| `OFL.txt` | The font's copyright notice and licence |

- **Font:** Fredoka, by The Fredoka Project Authors (<https://github.com/hafontia/Fredoka-One>).
- **Licence:** SIL Open Font License 1.1 ([OFL.txt](OFL.txt)). The font may be used, bundled with
  the game and redistributed with it; it may not be sold on its own, and a modified version may not
  use the name Fredoka.
- **Source:** the [`@fontsource/fredoka`](https://www.npmjs.com/package/@fontsource/fredoka) npm
  package (version pinned in `pnpm-lock.yaml`), files `files/fredoka-latin-{400,600,700}-normal.woff2`
  and `LICENSE`, unmodified and renamed. The website uses the same package.
- **Checked:** 2026-12-07.

Do not edit these files by hand. `pnpm --filter @blockbro/brand generate` copies them from the
package, and a test in `packages/brand` fails when they differ from it. The font is credited on the
website's credits page.
