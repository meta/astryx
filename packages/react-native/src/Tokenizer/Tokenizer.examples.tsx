// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Text} from '../Text/Text';
import {Tokenizer, type TokenizerProps} from './Tokenizer';
import {TOKENIZER_CONTRACT, type TokenizerItem} from './Tokenizer.contract';
import {TokenizerMenuPreview} from './internal/TokenizerMenuPreview';
import {VStack} from '../VStack/VStack';
import type {TokenizerSearchSource} from './TokenizerSearchSource';

const TEAMS: ReadonlyArray<TokenizerItem> = [
  {id: '1', label: 'Design'},
  {id: '2', label: 'Engineering'},
  {id: '3', label: 'Marketing'},
  {id: '4', label: 'Research'},
  {id: '5', label: 'Sales'},
  {id: '6', label: 'Support'},
  {id: '7', label: 'Finance'},
  {id: '8', label: 'Legal'},
];

/** Twenty-four picked teams: overflow in the field. */
const MANY_TEAMS: ReadonlyArray<TokenizerItem> = [
  ...TEAMS,
  ...[
    'Security',
    'Privacy',
    'Accessibility',
    'Performance',
    'Reliability',
    'Data',
    'Infrastructure',
    'Mobile',
    'Web',
    'Localization',
    'Documentation',
    'Hiring',
    'Onboarding',
    'Billing',
    'Growth',
    'Partnerships',
  ].map((label, index) => ({id: String(9 + index), label})),
];

const LONG_TEAMS: ReadonlyArray<TokenizerItem> = [
  {id: 'l1', label: 'Accessibility and inclusive design review group'},
  {
    id: 'l2',
    label: 'Infrastructure reliability engineering, Europe and Middle East',
  },
];

/** An offline source: matches answer at once, bootstrap offers the first five teams. */
const teamSource: TokenizerSearchSource = {
  search: query =>
    TEAMS.filter(team =>
      team.label.toLowerCase().includes(query.toLowerCase()),
    ),
  bootstrap: () => TEAMS.slice(0, 5),
};

export const examples = defineExamples<TokenizerProps>({
  name: 'Tokenizer',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: "Items are portable {id, label} records: core's generic item type T (and its auxiliaryData) is not offered; keep item details in the app, keyed by id (type override).",
    },
    {
      kind: 'missing',
      text: 'renderToken and renderItem are web-only (render functions): tokens are always Token and menu rows always Item, in the sheet field as in the inline field.',
    },
    {
      kind: 'missing',
      text: 'emptySearchText takes words only; a link or create row inside it stays on the web. In the sheet the words are the compact empty state’s title, as core.',
    },
    {
      kind: 'missing',
      text: 'No arrow-key navigation in the menu and no keyboard focus moving between tokens (handleRef focusFirstToken/focusLastToken/selectAll is web-only); Return picks the first row.',
    },
    {
      kind: 'missing',
      text: "tokenOverflowBehavior (popover presentation): both 'unfocusedInline' and 'unfocusedLayer' keep the tokens on one line with a “+N more” count while the field is not focused and show them all in place when it is; core's floating layer of tokens is not drawn.",
    },
    {
      kind: 'platform',
      text: "presentation 'adaptive' (core's default) resolves core's compact coarse-pointer rule from what React Native can see: a compact window (narrower than 768 dp or shorter than 500 dp) until a mouse or trackpad pointer is seen over the field.",
    },
    {
      kind: 'platform',
      text: 'HIG R18 (Sheets: pair Done with Cancel in the top toolbar): the sheet keeps Cancel leading and Save trailing in its top toolbar; core has no Cancel and pins Save beside Clear all in its footer, so the pinned footer here holds Clear all alone.',
    },
    {
      kind: 'platform',
      text: 'HIG R21 and R45: the Clear all and discard confirmations are action sheets over the sheet whose reading order starts at their title; core’s dialog focuses the safe action first.',
    },
    {
      kind: 'missing',
      text: 'Long result lists render every row at once (maxMenuItems already caps them): core’s 50-row windows and its “n of total” list positions (React Native has no set size or position for a row) are not drawn.',
    },
    {
      kind: 'missing',
      text: 'onFocus/onBlur are web-only (DOM events); htmlName, handleRef and width are web-only.',
    },
    {
      kind: 'missing',
      text: 'disabledMessage shows on a long press of the field box and is the trigger’s or input’s accessibility hint; core shows it on hover and keyboard focus.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['size'],
  examples: [
    {
      id: 'default',
      title: 'Teams',
      props: {
        ...seed<TokenizerProps>('Tokenizer', TOKENIZER_CONTRACT),
        searchSource: teamSource,
      },
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? []);
        return (
          <Tokenizer
            {...props}
            label={props.label ?? 'Tags'}
            searchSource={props.searchSource ?? teamSource}
            value={value ?? []}
            onChange={items => setValue(items)}
          />
        );
      },
    },
    {
      id: 'create',
      title: 'Free-text tags',
      description:
        'hasCreate offers “Create …” for typed words no team matches; entries show on focus before typing.',
      // hasEntriesOnFocus belongs to the inline combobox (core: no surface in the sheet), so this example keeps the popover.
      props: {
        label: 'Labels',
        placeholder: 'Add a label',
        hasCreate: true,
        hasEntriesOnFocus: true,
        debounceMs: 0,
        searchSource: teamSource,
        value: [],
        presentation: 'popover',
      },
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? []);
        return (
          <Tokenizer
            {...props}
            label={props.label ?? 'Labels'}
            searchSource={props.searchSource ?? teamSource}
            value={value ?? []}
            onChange={items => setValue(items)}
          />
        );
      },
    },
    {
      id: 'open',
      title: 'The anchored menu, open',
      description: 'The teams not yet picked, under the field.',
      props: {
        label: 'Teams',
        placeholder: 'Add a team',
        hasEntriesOnFocus: true,
        debounceMs: 0,
        searchSource: teamSource,
        value: TEAMS.slice(0, 2),
        presentation: 'popover',
      },
      source: [
        '// TokenizerMenuPreview is the doc site’s drawing of the open menu; in an app it floats under the field while it is open.',
        '<VStack>',
        '  <Tokenizer',
        '    label="Teams"',
        '    placeholder="Add a team"',
        '    hasEntriesOnFocus',
        '    debounceMs={0}',
        '    searchSource={{search: () => …, bootstrap: () => …}}',
        '    value={[',
        '      {id: "1", label: "Design"},',
        '      {id: "2", label: "Engineering"},',
        '    ]}',
        '    presentation="popover"',
        '    onChange={() => …}',
        '  />',
        '  <TokenizerMenuPreview',
        '    label="Teams"',
        '    rows={[',
        '      {id: "3", label: "Marketing"},',
        '      {id: "4", label: "Research"},',
        '      {id: "5", label: "Sales"},',
        '      {id: "6", label: "Support"},',
        '    ]}',
        '    onPick={() => …}',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? []);
        const picked = value ?? [];
        const rows = TEAMS.filter(
          team => !picked.some(item => item.id === team.id),
        ).slice(0, 4);
        return (
          <VStack>
            <Tokenizer
              {...props}
              label={props.label ?? 'Teams'}
              searchSource={props.searchSource ?? teamSource}
              value={picked}
              onChange={items => setValue(items)}
            />
            <TokenizerMenuPreview
              label={props.label ?? 'Teams'}
              rows={rows}
              onPick={item => setValue([...picked, item])}
            />
          </VStack>
        );
      },
    },
    {
      id: 'presentations',
      title: 'Touch sheet and anchored menu',
      description:
        'A tap opens a tall sheet that edits a draft; Save commits it once.',
      props: {
        label: 'Reviewers',
        placeholder: 'Search teams',
        hasCreate: true,
        debounceMs: 0,
        searchSource: teamSource,
        value: TEAMS.slice(0, 4),
        presentation: 'bottom-sheet',
      },
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? []);
        return (
          <Tokenizer
            {...props}
            label={props.label ?? 'Reviewers'}
            searchSource={props.searchSource ?? teamSource}
            value={value ?? []}
            onChange={items => setValue(items)}
          />
        );
      },
    },
  ],
  stories: [
    {id: 'empty', label: 'Empty', props: {value: []}},
    {
      id: 'description',
      label: 'With a description',
      props: {description: 'Teams that can see this project'},
    },
    {
      id: 'clear-all',
      label: 'Clear all',
      props: {hasClear: true, presentation: 'popover'},
    },
    {
      id: 'sheet-end-content',
      label: 'Trailing content, sheet field',
      props: {
        endContent: <Text color="secondary">2/5</Text>,
        presentation: 'bottom-sheet',
      },
    },
    {id: 'start-icon', label: 'Start icon', props: {startIcon: 'search'}},
    {
      id: 'end-content',
      label: 'Trailing content, inline field',
      props: {
        endContent: <Text color="secondary">2/5</Text>,
        presentation: 'popover',
      },
    },
    {id: 'max-entries', label: 'At most two entries', props: {maxEntries: 2}},
    {id: 'required', label: 'Required', props: {isRequired: true}},
    {id: 'optional', label: 'Optional', props: {isOptional: true}},
    {id: 'label-hidden', label: 'Hidden label', props: {isLabelHidden: true}},
    {
      id: 'label-tooltip',
      label: 'Label tooltip',
      props: {labelTooltip: 'Members of these teams get access'},
    },
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'disabled-with-reason',
      label: 'Disabled with a reason',
      props: {
        isDisabled: true,
        disabledMessage: 'Only owners can change access',
      },
    },
    {
      id: 'error',
      label: 'Error message',
      props: {status: {type: 'error', message: 'Add at least three teams'}},
    },
    {
      id: 'detached-warning',
      label: 'Warning, detached message',
      props: {
        statusVariant: 'detached',
        status: {type: 'warning', message: 'Sales sees billing'},
      },
    },
    {
      id: 'tooltip-success',
      label: 'Success, message in a tooltip',
      props: {
        statusVariant: 'tooltip',
        status: {type: 'success', message: 'Saved'},
      },
    },
    {
      id: 'one-line',
      label: 'One line with a “+N more” count',
      props: {
        tokenOverflowBehavior: 'unfocusedInline',
        value: TEAMS.slice(0, 7),
        presentation: 'popover',
      },
    },
    {
      id: 'auto-focus',
      label: 'Focused on mount',
      props: {hasAutoFocus: true, presentation: 'popover'},
    },
    {
      id: 'presentations-sheet-empty',
      label: 'Sheet, empty',
      example: 'presentations',
      props: {value: []},
    },
    {
      id: 'presentations-sheet-max-entries',
      label: 'Sheet, at most two entries',
      example: 'presentations',
      props: {label: 'Owners', maxEntries: 2, value: TEAMS.slice(0, 2)},
    },
    {
      id: 'presentations-popover',
      label: 'Anchored menu field',
      example: 'presentations',
      props: {presentation: 'popover'},
    },
    {
      id: 'many-values-sheet',
      label: 'Twenty-four tokens, sheet field',
      props: {value: MANY_TEAMS, presentation: 'bottom-sheet'},
    },
    {
      id: 'many-values-inline',
      label: 'Twenty-four tokens, inline field',
      props: {value: MANY_TEAMS, presentation: 'popover'},
    },
    {
      id: 'many-values-one-line',
      label: 'Twenty-four tokens on one line',
      props: {
        value: MANY_TEAMS,
        presentation: 'popover',
        tokenOverflowBehavior: 'unfocusedInline',
      },
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Teams that can see, comment on and change the access settings of this project',
      },
    },
    {
      id: 'long-placeholder',
      label: 'Long placeholder, empty',
      props: {
        value: [],
        placeholder:
          'Search for teams by name, function, office location or the people who lead them',
      },
    },
    {
      id: 'long-description',
      label: 'Long description',
      props: {
        description:
          'Every member of the teams you add here can see the project, comment on its pages and invite other people from their own team',
      },
    },
    {id: 'long-tokens', label: 'Long token labels', props: {value: LONG_TEAMS}},
    {
      id: 'long-tokens-inline',
      label: 'Long token labels, inline field',
      props: {value: LONG_TEAMS, presentation: 'popover'},
    },
    {
      id: 'long-url-token',
      label: 'Long unbroken URL token',
      props: {
        value: [
          {
            id: 'url',
            label:
              'https://example.com/organizations/design-systems/teams/accessibility-reviewers',
          },
        ],
        presentation: 'popover',
      },
    },
    {
      id: 'long-error',
      label: 'Long error message',
      props: {
        status: {
          type: 'error',
          message:
            'Add at least three teams, including one from Legal and one from Security, before this project can be shared outside the company',
        },
      },
    },
    {
      id: 'chinese',
      label: 'Chinese label and tokens',
      props: {
        label: '团队',
        value: [
          {id: 'c1', label: '设计'},
          {id: 'c2', label: '工程'},
          {id: 'c3', label: '市场营销'},
        ],
      },
    },
    {
      id: 'arabic',
      label: 'Arabic label and tokens',
      props: {
        label: 'الفرق',
        value: [
          {id: 'a1', label: 'التصميم'},
          {id: 'a2', label: 'الهندسة'},
          {id: 'a3', label: 'مرحبا بالعالم'},
        ],
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Mixed scripts',
      props: {
        value: [
          {id: 'm1', label: 'Design 设计'},
          {id: 'm2', label: 'Sales المبيعات'},
          {id: 'm3', label: 'Research'},
        ],
        presentation: 'popover',
      },
    },
    {
      id: 'disabled-error',
      label: 'Disabled with an error message',
      props: {
        isDisabled: true,
        status: {type: 'error', message: 'Add at least three teams'},
      },
    },
    {
      id: 'disabled-empty',
      label: 'Disabled and empty',
      props: {isDisabled: true, value: []},
    },
    {
      id: 'max-entries-full-inline',
      label: 'At most two entries, full, inline field',
      props: {maxEntries: 2, value: TEAMS.slice(0, 2), presentation: 'popover'},
    },
    {
      id: 'everything',
      label: 'Icon, trailing content, clear all and a long label',
      props: {
        label: 'Teams that can see, comment on and change this project',
        startIcon: 'users',
        endContent: <Text color="secondary">4/10</Text>,
        hasClear: true,
        isRequired: true,
        labelTooltip: 'Members of these teams get access',
        value: TEAMS.slice(0, 4),
        presentation: 'popover',
      },
    },
    {
      id: 'open-all-picked',
      label: 'Open menu, every team picked',
      example: 'open',
      props: {value: TEAMS},
    },
    {
      id: 'open-nothing-picked',
      label: 'Open menu, nothing picked',
      example: 'open',
      props: {value: []},
    },
  ],
});
