// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {IconButton} from '../IconButton/IconButton';
import {syntaxThemes} from '../theme/generated/syntaxPresets';
import {VStack} from '../VStack/VStack';
import {CodeBlock, type CodeBlockProps} from './CodeBlock';
import {CODE_BLOCK_CONTRACT} from './CodeBlock.contract';

const SAMPLE =
  'import {Button} from \'./ui\';\n\nexport function App() {\n  return <Button label="Hello" variant="primary" />;\n}';

const DIFF = [
  '--- a/greet.ts',
  '+++ b/greet.ts',
  '@@ -1,3 +1,3 @@',
  ' export function greet(name: string) {',
  "-  return 'Hello ' + name;",
  '+  return `Hello, ${name}!`;',
  ' }',
].join('\n');

const LONG_LINE =
  "export const config = {retries: 3, timeoutMs: 15000, endpoint: 'https://api.example.com/v2/projects/astryx/reviews', headers: {accept: 'application/json'}};";

const UNBROKEN = 'sha256-' + 'a3f9c27e41b08d55'.repeat(8);

const MANY_LINES = Array.from(
  {length: 200},
  (_, index) => `console.log('line ${index + 1}');`,
).join('\n');

const NON_LATIN =
  "// 保存用户的设置\nconst greeting = '你好，世界';\n// تحية\nconst arabic = 'مرحبا بالعالم';";

const LONG = Array.from(
  {length: 14},
  (_, index) =>
    `const step${index + 1} = compute(${index + 1}); // line ${index + 1}`,
).join('\n');

export const examples = defineExamples<CodeBlockProps>({
  name: 'CodeBlock',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'Copy button only with a clipboard engine: React Native core has no clipboard API (its Clipboard module is extracted and deprecated) and the library adds no dependency, so hasCopyButton draws a button (and onCopy is called) only under an AstryxCapabilitiesProvider whose clipboard engine is available (the Astryx platform package); otherwise nothing is drawn.',
    },
    {
      kind: 'missing',
      text: "Highlighting comes from this library's own lexer for the built-in language names, an approximation of core's tokenizers; another name renders as plain text under its own label (core's language objects and the tokenizer prop are web-only).",
    },
    {
      kind: 'missing',
      text: 'Without isWrapped the line-number gutter scrolls sideways with the code instead of staying pinned.',
    },
    {
      kind: 'platform',
      text: "An unset width is `fill` (core: `fit-content`) when container is `section` or isWrapped is set, so an embedded block and its header rule span the panel it sits in; a `card` block without isWrapped keeps core's default, and an explicit width always wins.",
    },
    {
      kind: 'platform',
      text: "Lines mount in chunks near what is in view only inside a chrome scroll source (the screen's, which the router's screen hosts provide, or an app scroller's through useChromeScrollSource), its own maxHeight scroller, or with scrollable; elsewhere every line mounts. A screen reader does not change this.",
    },
    {
      kind: 'platform',
      text: 'The code is one adjustable accessibility element (language and line count; the value is one page and its place, 40 lines or 4,000 characters whichever comes first, a long line in character windows, paged with increment / decrement, with "First lines" / "Last lines" actions): a screen reader reads it a page at a time, not line by line as its own elements (core sets no per-line semantics either).',
    },
  ],
  nativeAdditions: ['scrollProps'],
  platforms: ['ios', 'android'],
  grid: ['size', 'container'],
  examples: [
    {
      id: 'default',
      title: 'Code block',
      props: {
        ...seed<CodeBlockProps>('CodeBlock', CODE_BLOCK_CONTRACT),
        code: SAMPLE,
      },
      render: props => <CodeBlock {...props} code={props.code ?? SAMPLE} />,
    },
    {
      id: 'file',
      title: 'A file with a title',
      description:
        'Title and language label in the header; line numbers and a highlighted line.',
      props: {
        code: SAMPLE,
        language: 'tsx',
        title: 'App.tsx',
        hasLineNumbers: true,
        highlightLines: [4],
        width: 'fill',
      },
      render: props => <CodeBlock {...props} code={props.code ?? SAMPLE} />,
    },
    {
      id: 'diff',
      title: 'Unified diff',
      description: 'Added and removed rows, each glyph in its own column.',
      props: {code: DIFF, language: 'ts', isDiff: true, width: 'fill'},
      render: props => <CodeBlock {...props} code={props.code ?? DIFF} />,
    },
    {
      id: 'end-content',
      title: 'Your own controls',
      description:
        'In the header when there is one; beside the first line when there is none.',
      props: {code: 'npm run verify', language: 'bash'},
      source: [
        '<VStack',
        '  gap={3}',
        '>',
        '  <CodeBlock',
        '    code="npm run verify"',
        '    language="bash"',
        '    endContent={',
        '      <IconButton',
        '        icon="externalLink"',
        '        label="Run in terminal"',
        '        variant="ghost"',
        '        size="sm"',
        '      />',
        '    }',
        '  />',
        '  <CodeBlock',
        '    code="npm run verify"',
        '    language="bash"',
        '    hasLanguageLabel={false}',
        '    endContent={',
        '      <IconButton',
        '        icon="externalLink"',
        '        label="Run in terminal"',
        '        variant="ghost"',
        '        size="sm"',
        '      />',
        '    }',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={3}>
          <CodeBlock
            {...props}
            code={props.code ?? ''}
            endContent={
              <IconButton
                icon="externalLink"
                label="Run in terminal"
                variant="ghost"
                size="sm"
              />
            }
          />
          <CodeBlock
            {...props}
            code={props.code ?? ''}
            hasLanguageLabel={false}
            endContent={
              <IconButton
                icon="externalLink"
                label="Run in terminal"
                variant="ghost"
                size="sm"
              />
            }
          />
        </VStack>
      ),
    },
    {
      id: 'collapsible',
      title: 'Collapsible past a threshold',
      description:
        'The header toggles the body once the code reaches collapsibleThreshold lines.',
      props: {
        code: LONG,
        language: 'js',
        title: 'steps.js',
        isCollapsible: true,
        maxHeight: 160,
        width: 'fill',
      },
      render: props => <CodeBlock {...props} code={props.code ?? LONG} />,
    },
    {
      id: 'syntax-theme',
      title: 'Per-instance syntax theme',
      description:
        'syntaxTheme is shorthand for wrapping the block in SyntaxTheme.',
      props: {
        code: SAMPLE,
        language: 'tsx',
        syntaxTheme: syntaxThemes.dracula,
        width: 'fill',
      },
      render: props => <CodeBlock {...props} code={props.code ?? SAMPLE} />,
    },
  ],
  stories: [
    {
      id: 'line-numbers',
      label: 'Line numbers',
      props: {hasLineNumbers: true, highlightLines: [4]},
    },
    {id: 'wrapped', label: 'Wrapped', props: {isWrapped: true, width: 'fill'}},
    {
      id: 'no-language-label',
      label: 'No language label',
      props: {hasLanguageLabel: false},
    },
    {
      id: 'line-numbers-wrapped',
      label: 'Line numbers, wrapped',
      props: {
        code: LONG_LINE,
        hasLineNumbers: true,
        isWrapped: true,
        width: 'fill',
      },
    },
    {
      id: 'long-line',
      label: 'One long line, scrolls sideways',
      props: {code: LONG_LINE, width: 'fill'},
    },
    {
      id: 'long-line-wrapped',
      label: 'One long line, wrapped',
      props: {code: LONG_LINE, isWrapped: true, width: 'fill'},
    },
    {
      id: 'unbroken-token-wrapped',
      label: 'An unbroken token, wrapped',
      props: {code: UNBROKEN, language: 'txt', isWrapped: true, width: 'fill'},
    },
    {id: 'empty', label: 'Empty code', props: {code: ''}},
    {
      id: 'single-line',
      label: 'A single short line',
      props: {code: 'git status', language: 'sh'},
    },
    {
      id: 'many-lines-max-height',
      label: '200 lines under a 240-point maximum height',
      props: {
        code: MANY_LINES,
        language: 'js',
        maxHeight: 240,
        hasLineNumbers: true,
        width: 'fill',
      },
    },
    {
      id: 'unknown-language',
      label: 'A language without highlighting',
      props: {
        code: 'IDENTIFICATION DIVISION.\nPROGRAM-ID. HELLO.',
        language: 'cobol',
      },
    },
    {
      id: 'diff-line-numbers',
      label: 'Diff with line numbers',
      props: {
        code: DIFF,
        language: 'ts',
        isDiff: true,
        hasLineNumbers: true,
        width: 'fill',
      },
    },
    {
      id: 'long-title',
      label: 'Long title',
      props: {
        title:
          'packages/react-native/src/CodeBlock/internal/highlighting/tokenizers/typescript.ts',
        width: 'fill',
      },
    },
    {
      id: 'non-latin-text',
      label: 'Chinese and Arabic in strings and comments',
      props: {code: NON_LATIN, language: 'js', width: 'fill'},
    },
    {
      id: 'many-highlights',
      label: 'Most lines highlighted',
      props: {
        code: LONG,
        language: 'js',
        hasLineNumbers: true,
        highlightLines: [1, 2, 3, 5, 6, 7, 9, 10, 11, 13],
        width: 'fill',
      },
    },
    {
      id: 'small-section',
      label: 'Small, in a section',
      props: {size: 'sm', container: 'section'},
    },
    {
      id: 'small-card-title',
      label: 'Small, in a card, with a title',
      props: {size: 'sm', container: 'card', title: 'App.tsx'},
    },
    {
      id: 'collapsible-low-threshold',
      label: 'Collapsible from three lines',
      props: {
        code: SAMPLE,
        language: 'tsx',
        isCollapsible: true,
        collapsibleThreshold: 3,
        width: 'fill',
      },
    },
    {
      id: 'first-line-number',
      label: 'Numbered from line 120',
      props: {
        code: SAMPLE,
        language: 'tsx',
        hasLineNumbers: true,
        firstLineNumber: 120,
        highlightLines: [121],
        width: 'fill',
      },
    },
    {
      id: 'scroll-container',
      label: 'The scroller itself, 200 lines',
      props: {
        code: MANY_LINES,
        language: 'js',
        title: 'log.js',
        hasLineNumbers: true,
        isWrapped: true,
        scrollable: true,
        scrollProps: {contentContainerStyle: {paddingBottom: 16}},
      },
      render: props => (
        <View style={{height: 320}}>
          <CodeBlock {...props} code={props.code ?? MANY_LINES} />
        </View>
      ),
    },
    {
      id: 'copy-button',
      label: 'Copy button (drawn only with a clipboard engine)',
      props: {hasCopyButton: true, onCopy: () => undefined},
    },
    {
      id: 'many-controls',
      label: 'Four of your own controls',
      props: {title: 'App.tsx', width: 'fill'},
      render: props => (
        <CodeBlock
          {...props}
          code={props.code ?? SAMPLE}
          endContent={[
            <IconButton
              key="run"
              icon="play"
              label="Run"
              size="sm"
              variant="ghost"
              onClick={() => undefined}
            />,
            <IconButton
              key="share"
              icon="share"
              label="Share"
              size="sm"
              variant="ghost"
              onClick={() => undefined}
            />,
            <IconButton
              key="download"
              icon="download"
              label="Download"
              size="sm"
              variant="ghost"
              onClick={() => undefined}
            />,
            <IconButton
              key="settings"
              icon="settings"
              label="Settings"
              size="sm"
              variant="ghost"
              onClick={() => undefined}
            />,
          ]}
        />
      ),
    },
  ],
});
