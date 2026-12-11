// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {IconButton} from '../IconButton/IconButton';
import {
  ISSUE_CONFIG,
  LOCKED_TEAM,
  PRIORITY_NOT_LOW,
  STATUS_OPEN,
  TITLE_CRASH,
  WIDE_CONFIG,
} from './internal/samples';
import {PowerSearch, type PowerSearchProps} from './PowerSearch';
import {
  POWER_SEARCH_CONTRACT,
  type PowerSearchFilter,
} from './PowerSearch.contract';

const LONG_TITLE =
  'App crashes on launch after updating to the latest release when the device language is set to Portuguese (Brazil)';
const LONG_URL =
  'https://issues.example.com/projects/mobile/crash-reports/2026-11-07/ios-launch-regression-after-update';
const titleIs = (value: string): PowerSearchFilter => ({
  field: 'title',
  operator: 'contains',
  value: {type: 'string', value},
});
const MANY_FILTERS: ReadonlyArray<PowerSearchFilter> = Array.from(
  {length: 24},
  (_, index) => titleIs(`build ${index + 1}`),
);

export const examples = defineExamples<PowerSearchProps>({
  name: 'PowerSearch',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Value types are the portable ones only: free text (string) and a single choice (enum); core’s number, date, entity, list and nested values, aliases and inline content search are not offered, so maxOperatorMenuItems (value typeahead suggestions) and timezoneID (date formatting) have nothing to act on.',
    },
    {
      kind: 'missing',
      text: 'resultCount takes words (its string arm); core’s number arm (formatted as "N results") has no portable union.',
    },
    {
      kind: 'missing',
      text: 'handleRef, onFocus and onBlur are web-only (an element reference and DOM events).',
    },
    {
      kind: 'platform',
      text: "presentation 'adaptive' (core's default) resolves core's compact coarse-pointer rule from what React Native can see: a compact window (narrower than 768 dp or shorter than 500 dp) until a mouse or trackpad pointer is seen over the field.",
    },
    {
      kind: 'platform',
      text: 'HIG R15 (Sheets: one sheet at a time): the touch flow’s steps — Filters, Add filter, the value step — are pages pushed inside one sheet with Back, instead of core’s sheets stacked above one another; Back, Android back, the VoiceOver escape and a swipe on a later step step back, as a dismissal in core reveals the sheet beneath.',
    },
    {
      kind: 'platform',
      text: 'HIG R18 (Sheets: pair Done with Cancel or Back in the top toolbar): Cancel/Back lead and Done, Add filter or Apply trail the top toolbar; core puts Done beside Clear all in the Filters footer and Cancel beside the confirm action in the value step’s footer, so here the Filters footer holds Clear all alone, the value step has no footer, and Add filter is a trailing (+) under the toolbar.',
    },
    {
      kind: 'platform',
      text: 'HIG R21 and R45: the Clear all and discard confirmations are action sheets whose reading order starts at their title; core’s dialog focuses the safe action first.',
    },
    {
      kind: 'missing',
      text: 'The portable config has no field group, icon or one-tap (`empty`) operator: Add filter lists every field under “General” with a chevron.',
    },
    {
      kind: 'missing',
      text: 'A filter whose field or operator the config no longer has lists with its raw keys, but its value step draws no “This filter is no longer available” state.',
    },
    {
      kind: 'missing',
      text: 'tokenOverflowBehavior "unfocusedInline" and "unfocusedLayer" keep the tokens on one line that scrolls sideways while the field is not focused; no overflow count and no layer.',
    },
    {
      kind: 'missing',
      text: 'No arrow-key highlight or Enter-to-pick in the field list (core’s hardware-keyboard model).',
    },
    {
      kind: 'platform',
      text: 'Without a LayerProvider the panel is drawn in place under the field: no flip, no clamp, no outside-tap dismissal.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['size'],
  examples: [
    {
      id: 'default',
      title: 'Filter bar',
      props: {...seed<PowerSearchProps>('PowerSearch', POWER_SEARCH_CONTRACT)},
      source: [
        '<PowerSearch',
        '  config={ISSUE_CONFIG}',
        '  filters={[',
        '    {',
        '      field: "status",',
        '      operator: "is",',
        '      value: {type: "enum", value: "open"},',
        '    },',
        '  ]}',
        '  onChange={() => …}',
        '/>',
      ].join('\n'),
      render: (props, state) => {
        const [filters, setFilters] = state.useValue(
          'filters',
          props.filters ?? [STATUS_OPEN],
        );
        return (
          <PowerSearch
            {...props}
            config={props.config ?? ISSUE_CONFIG}
            filters={filters ?? []}
            onChange={(next: ReadonlyArray<PowerSearchFilter>) =>
              setFilters(next)
            }
          />
        );
      },
    },
    {
      id: 'end-content',
      title: 'End content and save label',
      description:
        'endContent sits at the end of the row; popoverSaveButtonLabel renames the editor’s save button.',
      props: {
        config: ISSUE_CONFIG,
        filters: [STATUS_OPEN],
        popoverSaveButtonLabel: 'Save filter',
        resultCount: '3 issues',
      },
      source: [
        '<PowerSearch',
        '  config={ISSUE_CONFIG}',
        '  filters={[',
        '    {',
        '      field: "status",',
        '      operator: "is",',
        '      value: {type: "enum", value: "open"},',
        '    },',
        '  ]}',
        '  popoverSaveButtonLabel="Save filter"',
        '  resultCount="3 issues"',
        '  onChange={() => …}',
        '  endContent={',
        '    <IconButton',
        '      label="Saved searches"',
        '      icon="funnel"',
        '      variant="ghost"',
        '      size="sm"',
        '    />',
        '  }',
        '/>',
      ].join('\n'),
      render: (props, state) => {
        const [filters, setFilters] = state.useValue(
          'filters',
          props.filters ?? [],
        );
        return (
          <PowerSearch
            {...props}
            config={props.config ?? ISSUE_CONFIG}
            filters={filters ?? []}
            onChange={(next: ReadonlyArray<PowerSearchFilter>) =>
              setFilters(next)
            }
            endContent={
              <IconButton
                label="Saved searches"
                icon="funnel"
                variant="ghost"
                size="sm"
              />
            }
          />
        );
      },
    },
    {
      id: 'touch-sheet',
      title: 'Touch sheet and anchored popover',
      description:
        'A tap opens the filters in a sheet; Done applies the changes.',
      props: {
        config: ISSUE_CONFIG,
        filters: [STATUS_OPEN, PRIORITY_NOT_LOW],
        resultCount: '8 issues',
        presentation: 'bottom-sheet',
      },
      source: [
        '<PowerSearch',
        '  config={ISSUE_CONFIG}',
        '  filters={[',
        '    {',
        '      field: "status",',
        '      operator: "is",',
        '      value: {type: "enum", value: "open"},',
        '    },',
        '    {',
        '      field: "priority",',
        '      operator: "is_not",',
        '      value: {type: "enum", value: "low"},',
        '    },',
        '  ]}',
        '  resultCount="8 issues"',
        '  presentation="bottom-sheet"',
        '  onChange={() => …}',
        '/>',
      ].join('\n'),
      render: (props, state) => {
        const [filters, setFilters] = state.useValue(
          'filters',
          props.filters ?? [],
        );
        return (
          <PowerSearch
            {...props}
            config={props.config ?? ISSUE_CONFIG}
            filters={filters ?? []}
            onChange={(next: ReadonlyArray<PowerSearchFilter>) =>
              setFilters(next)
            }
          />
        );
      },
    },
  ],
  stories: [
    {id: 'empty', label: 'No filters', props: {filters: []}},
    {
      id: 'several',
      label: 'Several filters',
      props: {
        config: ISSUE_CONFIG,
        filters: [STATUS_OPEN, TITLE_CRASH, PRIORITY_NOT_LOW],
      },
    },
    {
      id: 'label-shown',
      label: 'Visible label',
      props: {isLabelHidden: false, label: 'Filter issues'},
    },
    {id: 'start-icon', label: 'Search icon', props: {startIcon: 'search'}},
    {
      id: 'result-count',
      label: 'Result count',
      props: {resultCount: '12 issues'},
    },
    {
      id: 'no-clear',
      label: 'No clear button',
      props: {hasClear: false, presentation: 'popover'},
    },
    {id: 'read-only', label: 'Read-only', props: {isReadOnly: true}},
    {
      id: 'disabled',
      label: 'Disabled',
      props: {
        isDisabled: true,
        disabledMessage: 'Filters are locked for this view',
      },
    },
    {
      id: 'error',
      label: 'Error',
      props: {status: {type: 'error', message: 'Too many filters'}},
    },
    {
      id: 'warning-detached',
      label: 'Warning, detached message',
      props: {
        status: {type: 'warning', message: 'Slow query'},
        statusVariant: 'detached',
      },
    },
    {
      id: 'inline-overflow',
      label: 'Tokens on one scrolling line',
      props: {
        config: ISSUE_CONFIG,
        filters: [STATUS_OPEN, TITLE_CRASH, PRIORITY_NOT_LOW],
        tokenOverflowBehavior: 'unfocusedInline',
        presentation: 'popover',
      },
    },
    {
      id: 'short-tokens',
      label: 'Tokens cut at 20 characters',
      props: {config: ISSUE_CONFIG, filters: [TITLE_CRASH], maxTokenLength: 20},
    },
    {
      id: 'auto-focus',
      label: 'Autofocus',
      props: {hasAutoFocus: true, presentation: 'popover'},
    },
    {
      id: 'touch-sheet-sheet-empty',
      label: 'Sheet, no filters',
      example: 'touch-sheet',
      props: {filters: []},
    },
    {
      id: 'touch-sheet-sheet-read-only',
      label: 'Sheet, read-only',
      example: 'touch-sheet',
      props: {isReadOnly: true},
    },
    {
      id: 'touch-sheet-sheet-read-only-filter',
      label: 'Sheet with a filter that can’t be removed',
      example: 'touch-sheet',
      props: {config: WIDE_CONFIG, filters: [LOCKED_TEAM, STATUS_OPEN]},
    },
    {
      id: 'touch-sheet-popover',
      label: 'Anchored popover',
      example: 'touch-sheet',
      props: {presentation: 'popover'},
    },
    // Edge cases.
    {
      id: 'long-value',
      label: 'Long value, shown in full',
      props: {
        filters: [titleIs(LONG_TITLE)],
        maxTokenLength: 200,
        presentation: 'popover',
      },
    },
    {
      id: 'long-value-cut',
      label: 'Long value, cut at the default length',
      props: {filters: [titleIs(LONG_TITLE)], presentation: 'popover'},
    },
    {
      id: 'long-value-sheet',
      label: 'Long value in the sheet trigger',
      example: 'touch-sheet',
      props: {filters: [titleIs(LONG_TITLE), STATUS_OPEN], maxTokenLength: 200},
    },
    {
      id: 'unbroken-url',
      label: 'Unbroken URL value',
      props: {
        filters: [titleIs(LONG_URL)],
        maxTokenLength: 200,
        presentation: 'popover',
      },
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic values',
      props: {
        filters: [
          titleIs('启动后立即崩溃'),
          titleIs('تعطل التطبيق عند التشغيل'),
          STATUS_OPEN,
        ],
        presentation: 'popover',
      },
    },
    {
      id: 'many-filters',
      label: '24 filters',
      props: {filters: MANY_FILTERS, presentation: 'popover'},
    },
    {
      id: 'many-filters-sheet',
      label: '24 filters in the sheet trigger',
      example: 'touch-sheet',
      props: {filters: MANY_FILTERS},
    },
    {
      id: 'many-filters-inline',
      label: '24 filters on one scrolling line',
      props: {
        filters: MANY_FILTERS,
        tokenOverflowBehavior: 'unfocusedInline',
        presentation: 'popover',
      },
    },
    {
      id: 'layer-overflow',
      label: 'Tokens on one line (layer overflow)',
      props: {
        filters: [STATUS_OPEN, TITLE_CRASH, PRIORITY_NOT_LOW],
        tokenOverflowBehavior: 'unfocusedLayer',
        presentation: 'popover',
      },
    },
    {
      id: 'long-label',
      label: 'Long visible label',
      props: {
        isLabelHidden: false,
        label:
          'Filter the issues reported against the mobile app during the current release cycle',
      },
    },
    {
      id: 'long-placeholder',
      label: 'Long placeholder, no filters',
      props: {
        filters: [],
        placeholder:
          'Filter by status, title, priority or anything else you remember about the issue',
      },
    },
    {
      id: 'long-result-count',
      label: 'Long result count',
      props: {
        resultCount:
          '1,284,392 issues across 14 projects and 3 archived workspaces',
      },
    },
    {
      id: 'zero-results',
      label: 'No results',
      props: {
        filters: [STATUS_OPEN, TITLE_CRASH],
        resultCount: 'No issues',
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
            'This combination of filters matches too many issues to load at once; remove a filter or narrow the title search.',
        },
      },
    },
    {
      id: 'success',
      label: 'Success message',
      props: {status: {type: 'success', message: 'Filters saved to this view'}},
    },
    {
      id: 'disabled-error',
      label: 'Disabled with an error',
      props: {
        isDisabled: true,
        disabledMessage: 'Filters are locked for this view',
        status: {type: 'error', message: 'Too many filters'},
      },
    },
    {
      id: 'read-only-several',
      label: 'Read-only, several filters',
      props: {
        filters: [STATUS_OPEN, TITLE_CRASH, PRIORITY_NOT_LOW],
        isReadOnly: true,
        presentation: 'popover',
      },
    },
    {
      id: 'small-everything',
      label: 'Small, with icon, label and result count',
      props: {
        size: 'sm',
        startIcon: 'search',
        isLabelHidden: false,
        label: 'Filter issues',
        resultCount: '12 issues',
      },
    },
    {
      id: 'large-everything',
      label: 'Large, with icon, label and result count',
      props: {
        size: 'lg',
        startIcon: 'search',
        isLabelHidden: false,
        label: 'Filter issues',
        resultCount: '12 issues',
      },
    },
    {
      id: 'unknown-field',
      label: 'Filter on a field the config no longer has',
      props: {
        filters: [
          {
            field: 'severity',
            operator: 'is',
            value: {type: 'string', value: 'S2'},
          },
          STATUS_OPEN,
        ],
        presentation: 'popover',
      },
    },
    {
      id: 'no-fields',
      label: 'Config without fields',
      props: {config: {name: 'NoFields', fields: []}, filters: []},
    },
  ],
});
