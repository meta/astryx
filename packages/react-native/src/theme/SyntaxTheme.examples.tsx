// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {syntaxThemes} from './generated/syntaxPresets';
import {CodeSample} from './internal/CodeSample';
import {SyntaxTheme, type SyntaxThemeProps} from './SyntaxTheme';
import {SYNTAX_THEME_CONTRACT} from './SyntaxTheme.contract';
import {EXAMPLE_CUSTOM_SYNTAX_THEME} from './SyntaxTheme.styles';
import type {SyntaxTokenKey} from './syntaxTypes';

// The code preview stands in for CodeBlock, which ships in a later batch.
const LINE: ReadonlyArray<readonly [SyntaxTokenKey, string]> = [
  ['keyword', 'const '],
  ['variable', 'status'],
  ['operator', ' = '],
  ['variable', 'response'],
  ['punctuation', '.'],
  ['property', 'ok'],
  ['operator', ' ? '],
  ['string', "'success'"],
  ['operator', ' : '],
  ['string', "'error'"],
  ['punctuation', ';'],
  ['comment', ' // status.ts'],
];

const LONG_LINE: ReadonlyArray<readonly [SyntaxTokenKey, string]> = [
  ['keyword', 'const '],
  ['variable', 'summary'],
  ['operator', ' = '],
  ['function', 'formatSummary'],
  ['punctuation', '('],
  ['variable', 'response'],
  ['punctuation', '.'],
  ['property', 'items'],
  ['punctuation', ', '],
  ['punctuation', '{'],
  ['property', 'locale'],
  ['punctuation', ': '],
  ['string', "'en-US'"],
  ['punctuation', ', '],
  ['property', 'maximumFractionDigits'],
  ['punctuation', ': '],
  ['number', '2'],
  ['punctuation', ', '],
  ['property', 'includeArchivedProjects'],
  ['punctuation', ': '],
  ['constant', 'false'],
  ['punctuation', '});'],
  ['comment', ' // every project the person can see, newest first'],
];
const LONG_WORD: ReadonlyArray<readonly [SyntaxTokenKey, string]> = [
  ['keyword', 'const '],
  ['variable', 'url'],
  ['operator', ' = '],
  [
    'string',
    "'https://example.com/api/v2/organizations/design-systems/projects/archived/settings/notifications'",
  ],
  ['punctuation', ';'],
];
const NON_LATIN: ReadonlyArray<readonly [SyntaxTokenKey, string]> = [
  ['keyword', 'const '],
  ['variable', 'greeting'],
  ['operator', ' = '],
  ['string', "'你好，世界'"],
  ['operator', ' + '],
  ['string', "' مرحبا بالعالم'"],
  ['punctuation', ';'],
];

export const examples = defineExamples<SyntaxThemeProps>({
  name: 'SyntaxTheme',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'GitHub Light preset',
      props: {
        ...seed<SyntaxThemeProps>('SyntaxTheme', SYNTAX_THEME_CONTRACT),
        theme: syntaxThemes.githubLight,
      },
      source: [
        '// CodeSample is the doc site’s line of code coloured by syntax role, not a library component.',
        '<SyntaxTheme',
        '  theme={{',
        '    name: "github-light",',
        '    tokens: {',
        '      "added-marker": "#24292fff",',
        '      attribute: "#0550aeff",',
        '      background: "#ffffffff",',
        '      comment: "#6e7781ff",',
        '      constant: "#0550aeff",',
        '      "diff-header": "#00000000",',
        '      function: "#8250dfff",',
        '      keyword: "#cf222eff",',
        '      number: "#0550aeff",',
        '      operator: "#cf222eff",',
        '      property: "#0550aeff",',
        '      punctuation: "#24292fff",',
        '      "removed-marker": "#24292fff",',
        '      string: "#0a3069ff",',
        '      tag: "#116329ff",',
        '      type: "#953800ff",',
        '      variable: "#24292fff",',
        '    },',
        '  }}',
        '>',
        '  <CodeSample',
        '    parts={[',
        '      ["keyword", "const "],',
        '      ["variable", "status"],',
        '      ["operator", " = "],',
        '      ["variable", "response"],',
        '      ["punctuation", "."],',
        '      ["property", "ok"],',
        '      ["operator", " ? "],',
        '      ["string", "\'success\'"],',
        '      ["operator", " : "],',
        '      ["string", "\'error\'"],',
        '      ["punctuation", ";"],',
        '      ["comment", " // status.ts"],',
        '    ]}',
        '  />',
        '</SyntaxTheme>',
      ].join('\n'),
      render: props => (
        <SyntaxTheme {...props} theme={props.theme ?? syntaxThemes.githubLight}>
          <CodeSample parts={LINE} />
        </SyntaxTheme>
      ),
    },
    {
      id: 'theme-colours',
      title: 'Theme syntax colours beside a preset',
      description:
        'Without a SyntaxTheme, code reads the theme’s own syntax colours.',
      props: {theme: syntaxThemes.dracula},
      source: [
        '// CodeSample is the doc site’s line of code coloured by syntax role, not a library component.',
        '<>',
        '  <CodeSample',
        '    parts={[',
        '      ["keyword", "const "],',
        '      ["variable", "status"],',
        '      ["operator", " = "],',
        '      ["variable", "response"],',
        '      ["punctuation", "."],',
        '      ["property", "ok"],',
        '      ["operator", " ? "],',
        '      ["string", "\'success\'"],',
        '      ["operator", " : "],',
        '      ["string", "\'error\'"],',
        '      ["punctuation", ";"],',
        '      ["comment", " // status.ts"],',
        '    ]}',
        '  />',
        '  <SyntaxTheme',
        '    theme={{',
        '      name: "dracula",',
        '      tokens: {',
        '        "added-marker": "#f8f8f2ff",',
        '        attribute: "#50fa7bff",',
        '        background: "#282a36ff",',
        '        comment: "#6272a4ff",',
        '        constant: "#bd93f9ff",',
        '        "diff-header": "#00000000",',
        '        function: "#50fa7bff",',
        '        keyword: "#ff79c6ff",',
        '        number: "#bd93f9ff",',
        '        operator: "#ff79c6ff",',
        '        property: "#66d9efff",',
        '        punctuation: "#f8f8f2ff",',
        '        "removed-marker": "#f8f8f2ff",',
        '        string: "#f1fa8cff",',
        '        tag: "#ff79c6ff",',
        '        type: "#8be9fdff",',
        '        variable: "#f8f8f2ff",',
        '      },',
        '    }}',
        '  >',
        '    <CodeSample',
        '      parts={[',
        '        ["keyword", "const "],',
        '        ["variable", "status"],',
        '        ["operator", " = "],',
        '        ["variable", "response"],',
        '        ["punctuation", "."],',
        '        ["property", "ok"],',
        '        ["operator", " ? "],',
        '        ["string", "\'success\'"],',
        '        ["operator", " : "],',
        '        ["string", "\'error\'"],',
        '        ["punctuation", ";"],',
        '        ["comment", " // status.ts"],',
        '      ]}',
        '    />',
        '  </SyntaxTheme>',
        '</>',
      ].join('\n'),
      render: props => (
        <View>
          <CodeSample parts={LINE} />
          <SyntaxTheme {...props} theme={props.theme ?? syntaxThemes.dracula}>
            <CodeSample parts={LINE} />
          </SyntaxTheme>
        </View>
      ),
    },
    {
      id: 'custom-light-dark',
      title: 'Custom theme with light/dark pairs',
      props: {theme: EXAMPLE_CUSTOM_SYNTAX_THEME},
      source: [
        '// CodeSample is the doc site’s line of code coloured by syntax role, not a library component.',
        '<SyntaxTheme',
        '  theme={{',
        '    name: "example-custom",',
        '    tokens: {',
        '      keyword: ["#7a2e8eff", "#e0a8f0ff"],',
        '      string: ["#1f6f3aff", "#9fe0b0ff"],',
        '      comment: ["#6b6b6bff", "#a0a0a0ff"],',
        '      number: ["#9a4a00ff", "#ffc08aff"],',
        '      function: ["#0b4f9cff", "#9cc8ffff"],',
        '      type: ["#7a2e8eff", "#e0a8f0ff"],',
        '      variable: ["#1b1b1bff", "#f1f1f1ff"],',
        '      operator: ["#6b6b6bff", "#a0a0a0ff"],',
        '      constant: ["#9a4a00ff", "#ffc08aff"],',
        '      tag: ["#9c1020ff", "#ffb0a8ff"],',
        '      attribute: ["#6a5000ff", "#f0d070ff"],',
        '      property: ["#005e52ff", "#90d8c8ff"],',
        '      punctuation: ["#6b6b6bff", "#a0a0a0ff"],',
        '      background: ["#ffffffff", "#141414ff"],',
        '    },',
        '  }}',
        '>',
        '  <CodeSample',
        '    parts={[',
        '      ["keyword", "const "],',
        '      ["variable", "status"],',
        '      ["operator", " = "],',
        '      ["variable", "response"],',
        '      ["punctuation", "."],',
        '      ["property", "ok"],',
        '      ["operator", " ? "],',
        '      ["string", "\'success\'"],',
        '      ["operator", " : "],',
        '      ["string", "\'error\'"],',
        '      ["punctuation", ";"],',
        '      ["comment", " // status.ts"],',
        '    ]}',
        '  />',
        '</SyntaxTheme>',
      ].join('\n'),
      render: props => (
        <SyntaxTheme
          {...props}
          theme={props.theme ?? EXAMPLE_CUSTOM_SYNTAX_THEME}>
          <CodeSample parts={LINE} />
        </SyntaxTheme>
      ),
    },
  ],
  stories: [
    {
      id: 'one-dark-pro',
      label: 'One Dark Pro preset',
      props: {theme: syntaxThemes.oneDarkPro},
    },
    {
      id: 'one-light',
      label: 'One Light preset',
      props: {theme: syntaxThemes.oneLight},
    },
    {
      id: 'github-dark',
      label: 'GitHub Dark preset',
      props: {theme: syntaxThemes.githubDark},
    },
    {
      id: 'dracula',
      label: 'Dracula preset',
      props: {theme: syntaxThemes.dracula},
    },
    {
      id: 'monokai',
      label: 'Monokai preset',
      props: {theme: syntaxThemes.monokai},
    },
    {id: 'nord', label: 'Nord preset', props: {theme: syntaxThemes.nord}},
    {
      id: 'solarized-light',
      label: 'Solarized Light preset',
      props: {theme: syntaxThemes.solarizedLight},
    },
    {
      id: 'tokyo-night',
      label: 'Tokyo Night preset',
      props: {theme: syntaxThemes.tokyoNight},
    },
    {
      id: 'tokyo-night-light',
      label: 'Tokyo Night Light preset',
      props: {theme: syntaxThemes.tokyoNightLight},
    },
    {
      id: 'catppuccin-latte',
      label: 'Catppuccin Latte preset',
      props: {theme: syntaxThemes.catppuccinLatte},
    },
    {
      id: 'catppuccin-mocha',
      label: 'Catppuccin Mocha preset',
      props: {theme: syntaxThemes.catppuccinMocha},
    },
    {
      id: 'long-line',
      label: 'A long line of code',
      render: props => (
        <SyntaxTheme {...props} theme={props.theme ?? syntaxThemes.githubLight}>
          <CodeSample parts={LONG_LINE} />
        </SyntaxTheme>
      ),
    },
    {
      id: 'long-word',
      label: 'A long unbroken string',
      render: props => (
        <SyntaxTheme {...props} theme={props.theme ?? syntaxThemes.githubLight}>
          <CodeSample parts={LONG_WORD} />
        </SyntaxTheme>
      ),
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic strings',
      render: props => (
        <SyntaxTheme {...props} theme={props.theme ?? syntaxThemes.githubLight}>
          <CodeSample parts={NON_LATIN} />
        </SyntaxTheme>
      ),
    },
    {
      id: 'comment-only',
      label: 'A comment only',
      render: props => (
        <SyntaxTheme {...props} theme={props.theme ?? syntaxThemes.githubLight}>
          <CodeSample parts={[['comment', '// nothing to run here']]} />
        </SyntaxTheme>
      ),
    },
    {
      id: 'nested',
      label: 'A preset inside another preset',
      render: props => (
        <SyntaxTheme {...props} theme={props.theme ?? syntaxThemes.githubLight}>
          <View>
            <CodeSample parts={LINE} />
            <SyntaxTheme theme={syntaxThemes.oneDarkPro}>
              <CodeSample parts={LINE} />
            </SyntaxTheme>
          </View>
        </SyntaxTheme>
      ),
    },
  ],
});
