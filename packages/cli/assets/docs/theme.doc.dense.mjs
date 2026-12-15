// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ReferenceTranslationDoc} */

export const docsDense = {
  description: 'use + create themes: see use-a-theme and author-a-theme.',
  sections: [
    {
      section: 'Make or change a theme',
      title: 'Make or change a theme',
      content: [
        {
          type: 'prose',
          text: 'make/change a theme in its theme file, never page code: extend an installed one (`extends` in `defineTheme`); new one: `{@command theme template <path>}` writes an annotated file; `{@command theme build <file>}` after every edit. Steps: {@link generic:author-a-theme}.',
        },
      ],
    },
    {
      section: 'Look after each change',
      title: 'Look after each change',
      content: [
        {
          type: 'prose',
          text: 'after each change: rebuild, look in both color modes, states you did not write too; not done until you have looked. `{@command doctor}` checks every setting of an added local theme shows as written.',
        },
      ],
    },
    {
      section: 'A denser or roomier app',
      title: 'A denser or roomier app',
      content: [
        {
          type: 'prose',
          text: 'denser/roomier app = theme change, not page code: spacing + control-height tokens (`--spacing-*`, `--size-element-*` in `tokens`) or container `padding` in `components`; rebuild, look again. See {@link generic:layout-spacing}.',
        },
      ],
    },
    {
      section: 'One kind of part',
      title: 'One kind of part',
      content: [
        {
          type: 'prose',
          text: "one kind of part (sidebar, its selected item, form gaps) = theme change, not props/styles on one page: style it in the theme's `components` (`base`, `variant:<value>`, `:hover`), rebuild. `{@command component <Name> --detail full}` lists its public CSS vars.",
        },
      ],
    },
    {
      section: 'No app yet',
      title: 'No app yet',
      content: [
        {
          type: 'prose',
          text: 'a theme shows only inside an app: make a React app, `{@command init}`, `{@command template <name> <path>}`, wrap the page in the theme. Use: use-a-theme; create/customize: author-a-theme.',
        },
      ],
    },
    {
      section: 'Share a theme with other teams',
      title: 'Share a theme with other teams',
      content: [
        {
          type: 'prose',
          text: 'publish a theme for other teams: ship it in a package (theme in its themes folder, built with {@command theme build}, published like any package); another team installs it, runs {@command theme add <name> --package <package>}. {@link generic:add-a-theme}.',
        },
      ],
    },
    {
      section: 'Wrap your app in a theme',
      title: 'Quick start',
      content: [
        {
          type: 'prose',
          text: "Install a theme, wrap in `<Theme>` (`import {Theme} from '@astryxdesign/core/theme'`). {@link generic:use-a-theme} for full guide.",
        },
      ],
    },
    {
      section: 'Create a custom theme',
      title: 'Custom themes',
      content: [
        {
          type: 'prose',
          text: '`defineTheme` + token overrides + component overrides. {@link generic:author-a-theme} for full guide.',
        },
        null,
        {
          type: 'prose',
          text: "new palette: `astryx theme palette generate palette.config.json --out palette.generated.ts` → review + commit module and receipt → `import {palette} from './palette.generated';` → map semantic tokens to stable stops such as `palette.neutral.light[100]` / `palette.neutral.dark[15]`. regeneration updates mapped roles; generation does not rewrite the theme.",
        },
      ],
    },
    {
      section: 'Icon sizes',
      title: 'Icon sizes',
      content: [
        {
          type: 'prose',
          text: "theme sets each Icon size's glyph dimension: `width` + `height` on `components.icon['size:sm']` (or xsm/md/lg); semantic names + SVG components alike. px or rem only: a semantic icon takes its font size from the dimension, so em also grows its box. unstyled: xsm/sm/md/lg = 12/16/20/24px at 16px root, scale w/ root font size (rem keeps it). size names are fixed.",
        },
        null,
      ],
    },
    {
      section: 'Dark mode',
      title: 'Dark mode',
      content: [
        {
          type: 'prose',
          text: "[light, dark] tuples, mode='system'. A one-mode theme exports `colorModes`; wire `mode={themeModes[defaultThemeSlug] ?? 'system'}`. {@link generic:use-a-theme} for full guide.",
        },
      ],
    },
    {
      section: 'Integration themes',
      title: 'Integration themes',
      content: [
        {
          type: 'prose',
          text: 'Install integration. `astryx theme add` imports, and `theme eject` forks source. {@link generic:use-a-theme} for full guide.',
        },
      ],
    },
  ],
};
