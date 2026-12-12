// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Kbd} from '../Kbd/Kbd';
import {
  CommandPaletteInput,
  type CommandPaletteInputProps,
} from './CommandPaletteInput';
import {COMMAND_PALETTE_INPUT_CONTRACT} from './CommandPaletteInput.contract';

export const examples = defineExamples<CommandPaletteInputProps>({
  name: 'CommandPaletteInput',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'No arrow-key or Escape handling: React Native 0.88 core reports neither from a TextInput; inside a palette Enter (submit) selects the highlighted result.',
    },
    {
      kind: 'platform',
      text: 'The combobox has no relation to its results (React Native has no aria-controls or aria-activedescendant).',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Search field',
      description:
        'Standalone it is a search field named “Search commands”; the placeholder is never its name.',
      props: {
        ...seed<CommandPaletteInputProps>(
          'CommandPaletteInput',
          COMMAND_PALETTE_INPUT_CONTRACT,
        ),
      },
      source: [
        '<CommandPaletteInput',
        '  placeholder="Search commands, files, or actions..."',
        '  hasAutoFocus={false}',
        '  value=""',
        '  onValueChange={setValue}',
        '/>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? '');
        return (
          <CommandPaletteInput
            {...props}
            value={value ?? ''}
            onValueChange={setValue}
          />
        );
      },
    },
    {
      id: 'end-content',
      title: 'Trailing shortcut and label',
      description:
        'endContent sits at the trailing edge; label names what can be searched.',
      props: {
        label: 'Search files',
        placeholder: 'Find a file…',
        hasAutoFocus: false,
      },
      source: [
        '<CommandPaletteInput',
        '  label="Search files"',
        '  placeholder="Find a file…"',
        '  hasAutoFocus={false}',
        '  value=""',
        '  onValueChange={setValue}',
        '  endContent={<Kbd keys="mod+p" />}',
        '/>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', '');
        return (
          <CommandPaletteInput
            {...props}
            value={value ?? ''}
            onValueChange={setValue}
            endContent={<Kbd keys="mod+p" />}
          />
        );
      },
    },
  ],
  stories: [
    {id: 'with-value', label: 'With a query', props: {value: 'settings'}},
    {
      id: 'auto-focus',
      label: 'Focuses when shown',
      props: {hasAutoFocus: true},
    },
    {
      id: 'long-value',
      label: 'Long query',
      props: {
        value:
          'export every invoice from the last fiscal year grouped by customer and region',
      },
    },
    {
      id: 'long-placeholder',
      label: 'Long placeholder',
      props: {
        placeholder:
          'Search commands, files, teammates, settings and recent activity across every workspace…',
      },
    },
    {
      id: 'long-word',
      label: 'A long unbroken query',
      props: {
        value:
          'https://example.com/workspaces/finance-europe/reports/2026-q3/revenue.json',
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Chinese and Arabic',
      props: {placeholder: '搜索命令', value: 'إعدادات'},
    },
    {id: 'no-placeholder', label: 'No placeholder', props: {placeholder: ''}},
    {
      id: 'long-label',
      label: 'Long field name',
      props: {
        label:
          'Search every command, file, teammate and setting in this workspace',
      },
    },
    {
      id: 'end-content-long-value',
      label: 'Trailing shortcut with a long query',
      example: 'end-content',
      props: {
        value:
          'quarterly revenue by region and customer segment for the European accounts',
      },
    },
    {
      id: 'end-content-value',
      label: 'Trailing shortcut with a query',
      example: 'end-content',
      props: {value: 'report.ts'},
    },
  ],
});
