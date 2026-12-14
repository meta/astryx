// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useMediaQuery',
  displayName: 'useMediaQuery',
  keywords: [
    'responsive',
    'breakpoint',
    'media',
    'mobile',
    'desktop',
    'screen',
    'matchmedia',
  ],
  params: [
    {
      name: 'query',
      type: 'string',
      description: 'CSS media query string to evaluate.',
      required: true,
    },
    {
      name: 'serverDefault',
      type: 'boolean',
      description:
        'Value returned on the server, during hydration, and where `window.matchMedia` is missing. Pass a server-side hint (for example from client hints) to avoid a layout flash.',
      required: false,
      default: 'false',
    },
  ],
  returns: [
    {
      name: 'matches',
      type: 'boolean',
      description:
        'Whether the media query currently matches. Returns `serverDefault` on the server and during hydration.',
    },
  ],
  usage: {
    description:
      'SSR-safe media query hook that subscribes to window.matchMedia changes. Returns whether the given media query matches. On the server and during hydration it returns `serverDefault` (false by default); a client-only mount reads the real match on its first render. Where `window.matchMedia` is missing, it returns `serverDefault` and never throws.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Use for responsive layout switching based on viewport width, color scheme, or motion preferences.',
      },
      {
        guidance: true,
        description:
          'Prefer Astryx responsive tokens and component props over manual breakpoint logic when possible.',
      },
      {
        guidance: true,
        description:
          "Ask `(prefers-reduced-motion: reduce)` through this hook. Under a theme with `reducedMotion: 'always'`, and every theme nested in one, it matches with the person's setting off, on the server too, and `(prefers-reduced-motion: no-preference)` does not.",
      },
      {
        guidance: false,
        description:
          'Rely on it for server-rendered content that must match on first paint; the server cannot read the media query, so the hook returns `serverDefault` until hydration ends.',
      },
    ],
  },
  relatedComponents: [],
  relatedHooks: ['useImageMode'],
  importPath: '@astryxdesign/core/hooks',
  category: 'media',
};

/** @type {import('@astryxdesign/cli/authoring').HookTranslationDoc} */
export const docsDense = {
  description:
    'SSR-safe media query hook subscribing to window.matchMedia changes. Returns whether given media query matches. Returns `serverDefault` (false by default) on server + during hydration; client-only mount reads real match on first render.',
  paramDescriptions: {
    query: 'CSS media query string to evaluate.',
    serverDefault:
      'value returned on server, during hydration + where window.matchMedia missing. Default false.',
  },
  returnDescriptions: {
    matches:
      'whether media query currently matches. `serverDefault` on server + during hydration.',
  },
  usage: {
    description:
      'SSR-safe media query hook subscribing to window.matchMedia changes. Returns whether given media query matches. Returns `serverDefault` (false by default) on server + during hydration; client-only mount reads real match on first render. Where `window.matchMedia` is missing, returns `serverDefault` and never throws.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Use for responsive layout switching based on viewport width, color scheme, or motion preferences.',
      },
      {
        guidance: true,
        description:
          'Prefer Astryx responsive tokens + component props over manual breakpoint logic when possible.',
      },
      {
        guidance: true,
        description:
          "Ask `(prefers-reduced-motion: reduce)` here. Under a theme with `reducedMotion: 'always'` (or nested in one) it matches with setting off, on server too; `no-preference` does not.",
      },
      {
        guidance: false,
        description:
          'Rely on it for server-rendered content that must match on first paint; hook returns `serverDefault` until hydration ends.',
      },
    ],
  },
};
