# @astryxdesign/core

Core UI components, theme system, and utilities for the Astryx design system. For project setup, see [Quick Start](#quick-start) below.

> **Setup is install, then `init`.** Add the CLI at Core's version and run `init` once, before you write UI:
>
> ```bash
> npm install -D -E @astryxdesign/cli@<core version>   # or: pnpm add -D -E / yarn add -D -E / bun add -d --exact
> npx @astryxdesign/cli init                           # asks no questions
> ```
>
> Use the version of `@astryxdesign/core` you have. Keep `-E` when `package.json` pins Core exactly, as the starters do; leave it out when Core has a `^` or `~` range.
>
> `init` prints the getting-started steps (styles, theme) and saves the Astryx guide to your `AGENTS.md`/`CLAUDE.md`: components, templates, and design tokens, so any agent working in the project builds with Astryx instead of guessing. Read it before you write UI. Always use the scoped name: the unscoped `astryx` resolves to an unrelated npm package until `@astryxdesign/cli` is a dependency. See [Astryx CLI](#astryx-cli).

> **Building with an AI agent?** Ask the Astryx CLI before you write code. These commands work with or without the install above:
>
> ```bash
> npx @astryxdesign/cli build "<what you are building>"   # the template, blocks and components to start from
> npx @astryxdesign/cli component <Name>                  # one component's props, variants and examples
> npx @astryxdesign/cli doctor --built .                  # checks the setup and the code you wrote
> ```
>
> The `.doc.mjs` files in this package are only part of what the CLI knows: it also has page templates, blocks and checks that no source file shows.

## Component Docs

Look up any component's full API (props, variants, examples, best practices, and theming) via the Astryx CLI:

```bash
npx @astryxdesign/cli init                   # one-time: writes the component guide into AGENTS.md / CLAUDE.md
npx @astryxdesign/cli component Button        # full docs for a component
npx @astryxdesign/cli component --list        # list all components
```

> Use the scoped `@astryxdesign/cli`: it runs with or without installing, while the unscoped `astryx` resolves to an unrelated npm package until the CLI is a dependency.

## Page Layouts

Building a full page? Start with a template rather than composing from scratch.
Templates are content-only; they compose `Layout` with header, content, and
panel slots into common page patterns (dashboards, settings, forms, detail pages).
Wrap them in your own app chrome (`AppShell`, `TopNav`, `SideNav`) to add
global navigation.

Requires `@astryxdesign/cli` at Core's version: `npm install -D -E @astryxdesign/cli@<core version>` (leave out `-E` when Core has a `^` or `~` range).

```bash
astryx template --list              # browse all page and block templates
astryx template dashboard           # emit full page source
astryx template settings --skeleton # layout skeleton with spatial annotations
```

## Astryx CLI

The CLI (`@astryxdesign/cli`) provides additional tooling:

```bash
astryx --help                       # full listing of all commands
astryx component Button             # full docs + related block templates
astryx docs                         # reference docs (principles, tokens, theming, styling)
astryx docs theme                   # theming guide (Theme, defineTheme, light/dark)
astryx docs tokens                  # spacing, color, radius, typography token reference
astryx init                         # initialize Astryx in your project
astryx theme build src/theme.ts     # build theme CSS for production
astryx swizzle Button               # eject component source for customization
astryx upgrade --from <old version> --apply  # run codemods to migrate between versions
astryx discover                     # discover external Astryx packages
astryx gap-report                   # report a missing capability
```

> Run these as `npx @astryxdesign/cli …`, or `pnpm exec astryx …` (or your package manager's equivalent) once the CLI is installed.

## Related Packages

| Package                                                                                           | Description                                                   |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| [`@astryxdesign/cli`](https://github.com/meta/astryx/tree/main/packages/cli)                      | CLI tooling: component docs, templates, scaffolding, codemods |
| [`@astryxdesign/theme-neutral`](https://github.com/meta/astryx/tree/main/packages/themes/neutral) | Muted, minimal theme (Lucide icons)                           |

## Resources

- [Component Storybook](https://astryx.atmeta.com/storybook/)
- [GitHub Repository](https://github.com/meta/astryx)

---

## Quick Start

Astryx requires **React 19** or later (`react` and `react-dom` >= 19.0.0 are peer dependencies).

Install Astryx, a theme, and the CLI, then run `init` once:

```bash
npm install @astryxdesign/core @astryxdesign/theme-neutral @stylexjs/stylex
npm install -D @astryxdesign/cli
npx @astryxdesign/cli init   # prints the getting-started steps; saves the Astryx guide to AGENTS.md
```

Then pick your setup below based on your framework and styling approach. The setup you pick wires the theme, so it replaces the theme step `init` prints.

The Next.js and Vite setups below wire the theme by hand: your stylesheet imports the theme's `theme.css` and `fonts.css`. If you add the theme with `astryx theme add` instead, its generated `astryx-themes` module already imports both, so leave them out of your stylesheet; two imports register each font face twice. A toolchain that cannot import CSS from a JavaScript module still loads them itself.

### Next.js (simplest)

The fastest way to get started. No build plugins, no PostCSS, no Babel config — Astryx ships pre-built CSS and JS, so you import four stylesheets (order matters) and wrap your app in a theme provider.

**`src/app/globals.css`**

```css
@import '@astryxdesign/theme-neutral/fonts.css';
@import '@astryxdesign/core/reset.css';
@import '@astryxdesign/core/astryx.css';
@import '@astryxdesign/theme-neutral/theme.css';
```

The import order maps to the layer cascade: `reset.css` (`@layer reset`) → `astryx.css` component styles (`@layer astryx-base`) → `theme.css` token overrides (`@layer astryx-theme`). `reset.css` carries what Astryx colors and theming need, and it also sets the page's color scheme on `html`, which the browser's default text color, form controls and Astryx's color tokens follow. With `data-theme="light"` or `"dark"` on `html` the page uses that scheme; a root `<Theme>` whose `mode` is `light` or `dark` writes it, and `system` mode removes it. With no `data-theme`, the page today follows the reader's operating-system light or dark setting. If your app runs its own light and dark mode, pass its current mode to the root `<Theme>` and, when server-rendering, write `data-theme` into `<html>` too. A `color-scheme` rule on `html` in your own stylesheet overrides `data-theme`, so use it only if the app never uses a `light` or `dark` Astryx mode. This applies to every setup below. `fonts.css` loads the theme's fonts: `@font-face` rules for font files the theme package ships, so the page requests nothing outside your app. Without it the page falls back to the system font stack.

**`src/app/providers.tsx`**

```tsx
'use client';

import Link from 'next/link';
import {Theme} from '@astryxdesign/core/theme';
import {LinkProvider} from '@astryxdesign/core/Link';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';

export function Providers({children}: {children: React.ReactNode}) {
  return (
    <Theme theme={neutralTheme}>
      <LinkProvider component={Link}>{children}</LinkProvider>
    </Theme>
  );
}
```

**`src/app/layout.tsx`**

```tsx
import './globals.css';
import {Providers} from './providers';

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
```

### Next.js + Tailwind

No build plugins needed; Astryx ships pre-built CSS that works alongside Tailwind.

This `globals.css` is the whole file for a new app. For an app that already uses Tailwind, keep its own `@import "tailwindcss"` and put the `@layer` line above it, as `astryx docs styling-libraries/tailwind` shows under "Add Astryx to an app that already uses Tailwind". A `@layer` line below the Tailwind import silently inverts the cascade.

**`src/app/globals.css`**

```css
@layer reset, theme, base, astryx-base, astryx-theme, components, utilities;

@import '@astryxdesign/theme-neutral/fonts.css';
@import 'tailwindcss/theme.css' layer(theme);
@import 'tailwindcss/preflight.css' layer(base);
@import '@astryxdesign/core/reset.css';
@import '@astryxdesign/core/astryx.css';
@import '@astryxdesign/theme-neutral/theme.css';
@import '@astryxdesign/core/tailwind-theme.css';
@import 'tailwindcss/utilities.css' layer(utilities);
```

The `tailwind-theme.css` import maps system tokens to Tailwind utilities via `@theme reference inline`, so the mappings generate utilities without redeclaring the tokens at runtime:

```tsx
// Without the bridge — verbose:
<div className="rounded-[var(--radius-container)] bg-[var(--color-background-surface)] text-[var(--color-text-primary)]">

// With the bridge — just works:
<div className="rounded-lg bg-surface text-primary">
```

Some useful mappings:

| Tailwind class                                               | Astryx token                                                     |
| ------------------------------------------------------------ | ---------------------------------------------------------------- |
| `text-primary` / `text-secondary`                            | `--color-text-primary` / `--color-text-secondary`                |
| `bg-surface` / `bg-card` / `bg-body`                         | `--color-background-surface` / `card` / `body`                   |
| `border-border` / `border-strong`                            | `--color-border` / `--color-border-emphasized`                   |
| `bg-info` / `bg-success` / `bg-warning` / `bg-error`         | Strong status fills (`--color-<status>`)                         |
| `text-on-info` / `bg-info-muted` / `text-on-info-muted`      | Strong-fill content, pale fill, pale-fill content                |
| `text-success` / `text-warning` / `text-error` / `text-info` | Status text on the page (`--color-text-*`; also `text-status-*`) |
| `border-success` / `border-warning` / `border-error`         | Status borders (`--color-border-*`)                              |
| `bg-blue-subtle` / `border-blue-ring` / `text-blue-vivid`    | Hue palette (×10 hues)                                           |
| `rounded-sm` / `rounded-md` / `rounded-lg`                   | `--radius-inner` / `element` / `container`                       |
| `shadow-sm` / `shadow-md` / `shadow-lg`                      | `--shadow-low` / `med` / `high`                                  |

Spacing references `var(--spacing-1)` as the base unit, so `p-4` = 16px, matching Astryx's `--spacing-4`. Arbitrary values still work as an escape hatch: `bg-[var(--color-background-surface)]`.

**`src/app/providers.tsx`**

```tsx
'use client';

import Link from 'next/link';
import {Theme} from '@astryxdesign/core/theme';
import {LinkProvider} from '@astryxdesign/core/Link';
import {neutralTheme} from '@astryxdesign/theme-neutral/built';

export function Providers({children}: {children: React.ReactNode}) {
  return (
    <Theme theme={neutralTheme}>
      <LinkProvider component={Link}>{children}</LinkProvider>
    </Theme>
  );
}
```

**`src/app/layout.tsx`**

```tsx
import './globals.css';
import {Providers} from './providers';

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
```

That's it. Start using components:

```tsx
import {Button} from '@astryxdesign/core/Button';

export default function Page() {
  return <Button label="Hello Astryx" variant="primary" />;
}
```

### Next.js + StyleX

Use the pre-built dist alongside StyleX for your own styles. Your own
`stylex.create()` calls need the StyleX compiler; without it they throw
"Unexpected 'stylex.create' call at runtime". The
[`example-nextjs-stylex`](https://github.com/meta/astryx/tree/main/apps/example-nextjs-stylex)
app is the complete setup.

```bash
npm install @astryxdesign/core @astryxdesign/theme-neutral @stylexjs/stylex
npm install -D @stylexjs/babel-plugin @stylexjs/postcss-plugin
```

**`babel.config.js`**

```js
module.exports = {
  presets: ['next/babel'],
  plugins: [
    [
      '@stylexjs/babel-plugin',
      {
        dev: process.env.NODE_ENV !== 'production',
        runtimeInjection: false,
        unstable_moduleResolution: {type: 'commonJS'},
      },
    ],
  ],
};
```

**`postcss.config.js`**

```js
const babelConfig = require('./babel.config');

module.exports = {
  plugins: {
    '@stylexjs/postcss-plugin': {
      include: ['src/**/*.{js,jsx,ts,tsx}'],
      babelConfig: {
        babelrc: false,
        parserOpts: {plugins: ['typescript', 'jsx']},
        plugins: babelConfig.plugins,
      },
      // Astryx's layers come first, so your StyleX styles win over them.
      useCSSLayers: {before: ['reset', 'astryx-base', 'astryx-theme']},
    },
  },
};
```

**`src/app/globals.css`**

```css
@import '@astryxdesign/theme-neutral/fonts.css';
@import '@astryxdesign/core/reset.css';
@import '@astryxdesign/core/astryx.css';
@import '@astryxdesign/theme-neutral/theme.css';

@stylex;
```

Providers and layout are the same as the Tailwind example (use `@astryxdesign/theme-neutral/built`).

### Vite

```bash
npm install @astryxdesign/core @astryxdesign/theme-neutral @stylexjs/stylex
```

Same CSS imports and providers as above. No build plugins needed; Astryx ships pre-built.

### No build step (CDN)

For prototypes, embeds, or pages without a bundler, load the components straight
from a public CDN as ES modules. React 19 removed its UMD builds ("To load React
19 with a script tag, we recommend using an ESM-based CDN such as esm.sh"), so an
import map is the way in — there is no `window.React` left for a global bundle to
bind to.

The CLI writes this page for you, pinned to the version you have installed and
annotated (the copy below leaves out its comments, preconnect hints and loading
message):

```bash
npx @astryxdesign/cli template --cdn   # writes cdn.template.html
```

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <link
      rel="stylesheet"
      href="https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&display=swap" />
    <link
      rel="stylesheet"
      href="https://cdn.jsdelivr.net/npm/@astryxdesign/core@0.7.22/src/reset.css" />
    <link
      rel="stylesheet"
      href="https://cdn.jsdelivr.net/npm/@astryxdesign/core@0.7.22/dist/astryx.css" />
    <link
      rel="stylesheet"
      href="https://cdn.jsdelivr.net/npm/@astryxdesign/theme-neutral@0.7.22/dist/theme.css" />
    <script type="importmap">
      {
        "imports": {
          "react": "https://esm.sh/react@19.2.0",
          "react/jsx-runtime": "https://esm.sh/react@19.2.0/jsx-runtime",
          "react-dom": "https://esm.sh/react-dom@19.2.0",
          "react-dom/client": "https://esm.sh/react-dom@19.2.0/client",
          "htm": "https://esm.sh/htm@3.1.1",
          "@astryxdesign/core": "https://esm.sh/@astryxdesign/core@0.7.22?external=react,react-dom",
          "@astryxdesign/theme-neutral": "https://esm.sh/@astryxdesign/theme-neutral@0.7.22?external=react,react-dom"
        }
      }
    </script>
    <style>
      body {
        font-family: var(--font-family-body);
      }
    </style>
  </head>
  <body>
    <div id="root"></div>
    <script type="module">
      import * as React from 'react';
      import {createRoot} from 'react-dom/client';
      import htm from 'htm';
      import {
        Theme,
        Card,
        Stack,
        Heading,
        Text,
        Button,
      } from '@astryxdesign/core';
      import {neutralTheme} from '@astryxdesign/theme-neutral';

      const h = htm.bind(React.createElement);

      createRoot(document.getElementById('root')).render(h`
        <${Theme} theme=${neutralTheme} mode="system">
          <${Stack} padding=${6} align="start">
            <${Card} maxWidth=${480} elevation="low">
              <${Stack} gap=${3} align="start">
                <${Heading} level=${1}>Hello from a CDN</${Heading}>
                <${Text}>No bundler, no install, no build step.</${Text}>
                <${Button} variant="primary" label="Try me" />
              </${Stack}>
            </${Card}>
          </${Stack}>
        </${Theme}>
      `);
    </script>
  </body>
</html>
```

Six details carry the whole recipe:

- **`<Theme theme={neutralTheme}>` around the tree.** Theme CSS is scoped to
  the `data-astryx-theme` attribute that `Theme` sets, so without it the page
  renders with the built-in defaults instead of the theme you just loaded.
  Passing the theme object also makes `mode` work: `"system"` follows the OS.
  The attribute alone only scopes the stylesheet; it cannot switch modes.
- **`?external=react,react-dom`.** Without it esm.sh bundles its own React and
  every hook throws `Cannot read properties of null (reading 'useState')`.
- **`react/jsx-runtime` in the import map.** The published bundle imports it;
  omit the entry and the page dies with `Failed to resolve module specifier`.
- **A font on `body`.** Nothing in the three stylesheets sets a document font:
  the theme styles prose elements and each component styles itself, and `Button`
  is `font: inherit`. Without that one declaration its label renders in the
  browser's default serif.
- **The webfont itself.** The theme _names_ Figtree; it never loads it. Without
  the Google Fonts link every viewer silently gets the next family in the stack.
- **No JSX.** Nothing is compiling this file. `htm` gives JSX-shaped markup
  from a tagged template; call `React.createElement` directly to drop it.

> Pin every version. Unversioned CDN URLs resolve to the latest release and are
> cached aggressively (0.7.22 above is a real pin; `astryx template --cdn` writes
> yours). The raw ESM entry (`dist/index.js`) uses bare `react` imports and will
> not run from a plain `<script src>` — the import map is what makes those
> specifiers resolvable.
