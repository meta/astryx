// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  name: 'make-astryx-match-your-brand',
  title: 'Make Astryx match your brand',
  category: 'guide',
  description:
    'Use themes to give each product its own look and feel while reusing the same Astryx components.',
  keywords: [
    'branding',
    'custom theme',
    'brand colors',
    'white label',
    'defineTheme',
    'component overrides',
    'dark mode',
  ],
  sections: [
    {
      id: 'design-once-use-everywhere',
      title: 'Design once, use everywhere',
      content: [
        {
          type: 'prose',
          text: 'Let’s say a designer asks you to round the corners of the **Save** button on a billing form. Should **Reset** have the same corners? What about the buttons on the profile page?',
        },
        {
          type: 'prose',
          text: 'If rounded buttons are part of your brand, you would only need to make that choice once in your [theme](https://astryx.atmeta.com/docs/theme#wrap-your-app-in-a-theme).',
        },
        {
          type: 'prose',
          text: 'Here we have a billing form that uses **Neutral**, a built-in Astryx theme. **Reset** and **Save** have the same height and corner radius. Use the sun or moon button to see how **Save** stands out in both light and dark mode.',
        },
        {
          type: 'prose',
          text: 'In light mode, **Save** is nearly black against a white card. In dark mode, it’s white against a dark card. In both modes, the stronger contrast draws your eye to the primary action.',
        },
      ],
    },
    {
      id: 'adjust-fonts-shapes-and-spacing',
      title: 'Adjust fonts, shapes and spacing',
      content: [
        {
          type: 'prose',
          text: 'We built three custom themes on top of Neutral for this guide: Editorial Ink (**Ink**), Soft Studio (**Studio**) and Ops Console (**Ops**). They’re examples, not built-in Astryx themes.',
        },
        {
          type: 'prose',
          text: 'Here, all three use Neutral’s colors. **Ink** pairs a serif heading with square buttons. **Studio** rounds the buttons into pills. **Ops** uses a monospace heading and less padding inside the card.',
        },
        {
          type: 'prose',
          text: 'Before you try the code in your app, follow [Styling overview](https://astryx.atmeta.com/docs/styling-overview) to load the Astryx base styles.',
        },
        {
          type: 'prose',
          text: 'How far should a change reach? If you want rounder corners across the app, change the theme’s `radius` scale. If you just want pill-shaped buttons, leave the scale untouched. Here’s the whole change:',
        },
        {
          type: 'code',
          lang: 'ts',
          label: 'Round the buttons and leave cards and text fields alone',
          code: `import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';

export const roundButtonsTheme = defineTheme({
  name: 'round-buttons',
  // Keep Neutral’s defaults for everything except button corners.
  extends: neutralTheme,
  components: {
    // The pill shape stays the same when the radius scale changes.
    button: {base: {borderRadius: 'var(--radius-full)'}},
  },
});`,
        },
        {
          type: 'prose',
          text: 'Defining `borderRadius` on `button.base` gives every button in the theme a pill shape without changing the shape of cards or text fields.',
        },
      ],
    },
    {
      id: 'pair-colors-for-light-and-dark',
      title: 'Pair colors for light and dark',
      content: [
        {
          type: 'prose',
          text: 'This example keeps the Neutral theme’s fonts, shapes and spacing so you can compare the three color palettes.',
        },
        {
          type: 'prose',
          text: 'Choose **Studio** and select **Show color values**. Use the sun or moon button to switch between light and dark mode. Compare the **Button** and **Label** swatches.',
        },
        {
          type: 'prose',
          text: 'In dark mode, the page gets darker but the button gets lighter. If Soft Studio kept the white label from light mode, its contrast against the lavender button would be just 2.9:1. Switching the label to dark purple brings it up to 6.4:1, above the 4.5:1 minimum for normal text.',
        },
        {
          type: 'prose',
          text: 'When you change your brand color, choose the label color at the same time. In Astryx, `--color-accent` controls the button fill and `--color-on-accent` controls the label.',
        },
        {
          type: 'prose',
          text: 'Here’s how to apply just those two colors from Soft Studio to the Neutral theme. Each pair lists the light mode value first and the dark mode value second:',
        },
        {
          type: 'code',
          lang: 'ts',
          label: 'Pair the accent fill and label color for both modes',
          code: `import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';

export const studioAccentTheme = defineTheme({
  name: 'studio-accent',
  extends: neutralTheme,
  tokens: {
    // The lighter fill in dark mode needs a darker label.
    '--color-accent': ['#5B3CC4', '#9B85FF'],
    '--color-on-accent': ['#FFFFFF', '#140E26'],
  },
});`,
        },
      ],
    },
    {
      id: 'apply-a-theme-to-the-form',
      title: 'Apply a theme to the form',
      content: [
        {
          type: 'prose',
          text: 'Soft Studio gives **Reset** and **Save** the same pill shape, but only **Save** gets the violet fill. The **Email receipts** switch uses that same violet when it’s on.',
        },
        {
          type: 'prose',
          text: 'Change theme to **Ops**. The **Save** button and the **Email receipts** switch change from violet to teal, while **Reset** stays muted.',
        },
        {
          type: 'prose',
          text: 'Use a token like `--color-accent` to share a color across controls. Use a component override like `components.button.base` to change the shape of every button. For local styling, change just one instance: `gap={2}` on this form’s `HStack` controls the space between **Reset** and **Save**.',
        },
        {
          type: 'prose',
          text: 'To apply Soft Studio only to the form, wrap it in `<Theme>`. `mode="system"` follows the device’s light or dark preference. The next section shows how to generate `astryx-themes.ts`.',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'Wrap a section in the built Soft Studio theme',
          code: `import type {ReactNode} from 'react';
import {Theme} from '@astryxdesign/core/theme';
import {themes} from './astryx-themes';

export function BrandedSection({children}: {children: ReactNode}) {
  return (
    <Theme theme={themes['soft-studio']} mode="system">
      {children}
    </Theme>
  );
}`,
        },
        {
          type: 'prose',
          text: 'Try your own accent color in [Soft Studio](#use-it-in-your-app). In both light and dark mode, does **Save** stand out from **Reset**? Can you read the **Save** label and tell when **Email receipts** is on?',
        },
      ],
    },
    {
      id: 'use-it-in-your-app',
      title: 'Use it in your app',
      content: [
        {
          type: 'prose',
          text: 'Want the same pill-shaped buttons on the profile page, too? Make Soft Studio your app’s default theme. You can keep the shape and swap violet for your brand color.',
        },
        {
          type: 'prose',
          text: 'In your [Astryx project](https://astryx.atmeta.com/docs/getting-started), create the folder `src/themes/soft-studio/` and add two files:',
        },
        {
          type: 'list',
          style: 'unordered',
          items: [
            '`softStudioTheme.ts` defines the colors, shapes and spacing.',
            '`softStudioTheme.doc.mjs` tells the Astryx CLI how to find the theme.',
          ],
        },
        {
          type: 'code',
          lang: 'ts',
          label: 'File 1 of 2: src/themes/soft-studio/softStudioTheme.ts',
          code: `import {defineTheme} from '@astryxdesign/core/theme';
import {neutralTheme} from '@astryxdesign/theme-neutral';

export const softStudioTheme = defineTheme({
  name: 'soft-studio',
  extends: neutralTheme,
  // Round cards and fields together. Buttons use a fixed pill shape.
  radius: {base: 4, multiplier: 1.5},
  components: {
    card: {
      base: {
        borderRadius: 'var(--radius-container)',
        padding: 'var(--spacing-6)',
      },
    },
    button: {
      base: {
        borderRadius: 'var(--radius-full)',
      },
    },
  },
  tokens: {
    // Each [light, dark] pair resolves automatically with color mode.
    '--color-background-body': ['#F8F5FF', '#14101E'],
    '--color-background-surface': ['#FFFDFB', '#1E182B'],
    '--color-background-card': ['#FFFFFF', '#211B30'],
    '--color-background-muted': ['#F1ECFE', '#2B2340'],
    '--color-text-primary': ['#1E1436', '#F4F0FF'],
    '--color-text-secondary': ['#5A4D78', '#B8AED4'],
    '--color-accent': ['#5B3CC4', '#9B85FF'],
    '--color-on-accent': ['#FFFFFF', '#140E26'],
    '--color-border': ['#DCD3F5', '#3D3259'],
  },
});`,
        },
        {
          type: 'prose',
          text: 'Save `softStudioTheme.doc.mjs` next to `softStudioTheme.ts`. Include the `ThemeDoc` comment on the first line. The CLI requires it to recognize the theme.',
        },
        {
          type: 'code',
          lang: 'js',
          label: 'File 2 of 2: src/themes/soft-studio/softStudioTheme.doc.mjs',
          code: `/** @type {import('@astryxdesign/cli/authoring').ThemeDoc} */
export default {
  type: 'theme',
  name: 'soft-studio',
  displayName: 'Soft Studio',
  description: 'Rounded cards and buttons with a violet accent.',
  maintained: false,
};`,
        },
        {
          type: 'code',
          lang: 'bash',
          label: 'From the project root, make Soft Studio the default theme',
          code: `{@command theme build src/themes/soft-studio/softStudioTheme.ts}
{@command theme add soft-studio}
{@command theme use soft-studio}`,
        },
        {
          type: 'prose',
          text: 'In a TypeScript project, the CLI generates `src/astryx-themes.ts` with imports for the built themes and their CSS. If your app already uses `themes[defaultThemeSlug]`, reload it to see Soft Studio. Otherwise, wrap your app in `<Theme>` at the root:',
        },
        {
          type: 'code',
          lang: 'tsx',
          label: 'App root',
          code: `import type {ReactNode} from 'react';
import {Theme} from '@astryxdesign/core/theme';
import {themes, defaultThemeSlug} from './astryx-themes';

export function App({children}: {children: ReactNode}) {
  return (
    <Theme theme={themes[defaultThemeSlug]} mode="system">
      {children}
    </Theme>
  );
}`,
        },
        {
          type: 'prose',
          text: 'Make your design changes in `softStudioTheme.ts`. Start with `--color-accent` for the button fill and `--color-on-accent` for its label. To change the shape, edit `components.button.base.borderRadius`.',
        },
        {
          type: 'prose',
          text: 'For more ways to customize your theme, see [Theming](https://astryx.atmeta.com/docs/theme#custom-themes). Rebuild the theme after each change. If you commit the generated files, use `--check` in CI to catch stale output without rewriting it:',
        },
        {
          type: 'code',
          lang: 'bash',
          label: 'Check that the built theme matches the source',
          code: '{@command theme build src/themes/soft-studio/softStudioTheme.ts --check}',
        },
        {
          type: 'prose',
          text: 'Review the whole page in both light and dark mode:',
        },
        {
          type: 'list',
          style: 'unordered',
          items: [
            'Check that the **Save** label has at least 4.5:1 contrast against the button fill at rest, on hover and while pressed.',
            'Tab through the form. Can you see the focus ring on each control against the card?',
            'Toggle **Email receipts**. Can you tell when it’s on and when it’s off?',
          ],
        },
      ],
    },
  ],
};
