// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Icon} from '../Icon/Icon';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {CommandPalette, type CommandPaletteProps} from './CommandPalette';
import {COMMAND_PALETTE_CONTRACT} from './CommandPalette.contract';
import {CommandPaletteFooter} from './CommandPaletteFooter';
import {CommandPaletteInput} from './CommandPaletteInput';
import type {SearchableItem, SearchSource} from '../internal/searchSource';
import {
  commandSource,
  manyFilesSource,
  searchOnlySource,
} from './internal/samples';

/** A source answering at once from a fixed list, for the Storybook's edge cases. */
function staticSource(items: ReadonlyArray<SearchableItem>): SearchSource {
  return {
    search: query =>
      items.filter(item =>
        item.label.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    bootstrap: () => items,
  };
}

const LONG_ITEMS: ReadonlyArray<SearchableItem> = [
  {
    id: 'long',
    label:
      'Export every invoice from the last fiscal year as a single spreadsheet, grouped by customer and region',
    auxiliaryData: {
      group:
        'Billing and invoices for the European and Middle Eastern accounts',
      description:
        'Includes refunds, credit notes and partial payments; large exports are emailed to you when they are ready.',
    },
  },
  {
    id: 'url',
    label:
      'https://example.com/workspaces/finance-europe/reports/2026-q3/revenue-by-region.json',
    auxiliaryData: {group: 'Links'},
  },
  {
    id: 'word',
    label:
      'Donaudampfschifffahrtsgesellschaftskapitänswitwenrentenauszahlungsstelle',
    auxiliaryData: {group: 'Links'},
  },
];

const MIXED_ITEMS: ReadonlyArray<SearchableItem> = [
  {
    id: 'zh-home',
    label: '前往仪表板',
    auxiliaryData: {group: '导航', description: '一目了然地查看你的项目'},
  },
  {id: 'zh-settings', label: '打开设置', auxiliaryData: {group: '导航'}},
  {
    id: 'ar-new',
    label: 'إنشاء ملف',
    auxiliaryData: {group: 'إجراءات', description: 'مستند فارغ'},
  },
];

const MANY_GROUPS: ReadonlyArray<SearchableItem> = Array.from(
  {length: 36},
  (_, index) => ({
    id: `item-${index + 1}`,
    label: `Command ${index + 1}`,
    auxiliaryData: {group: `Group ${Math.floor(index / 3) + 1}`},
  }),
);

// Seeded from the manifest: isOpen and isInline (core's playground preview). The modal examples open the real palette
// from a trigger: a bottom sheet on a phone, a centred dialog on a wider window.
export const examples = defineExamples<CommandPaletteProps>({
  name: 'CommandPalette',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'Items are SearchableItem records ({id, label, auxiliaryData?}); core’s generic item type T has no portable form.',
    },
    {
      kind: 'missing',
      text: 'renderItem is web-only (a render function): result rows show the label and auxiliaryData.description.',
    },
    {
      kind: 'missing',
      text: 'width and maxHeight are web-only (number | string unions): the dialog is capped at core’s defaults (640 × 480 dp) and 75 % of the window; the phone sheet is 92 % of the window.',
    },
    {
      kind: 'missing',
      text: 'No arrow-key highlight or hardware Escape: React Native 0.88 core reports neither from a TextInput. The first result is highlighted, Enter (submit) selects it and a hovering pointer moves the highlight; Android back, the VoiceOver escape gesture, a scrim tap or a swipe down on the sheet handle close the palette.',
    },
    {
      kind: 'missing',
      text: 'React Native has no listbox, option or aria-activedescendant: results are a list of buttons (selected in picker mode) and the highlight is not announced.',
    },
    {
      kind: 'missing',
      text: 'Screen-reader focus is left to the system Modal and the query field’s autofocus, and is not returned to an opener (the palette holds no trigger ref); not measured.',
    },
    {
      kind: 'platform',
      text: 'The sheet and dialog rise above the on-screen keyboard from React Native Keyboard events; whether an Android Modal window also resizes is not measured.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Inline preview',
      description:
        'isInline draws the palette in place, with no Modal; results group by auxiliaryData.group.',
      props: {
        ...seed<CommandPaletteProps>(
          'CommandPalette',
          COMMAND_PALETTE_CONTRACT,
        ),
        searchSource: commandSource,
      },
      render: (props, state) => {
        const [isOpen, setOpen] = state.useValue(
          'isOpen',
          props.isOpen ?? true,
        );
        const [value, setValue] = state.useValue('value', props.value);
        return (
          <CommandPalette
            {...props}
            isOpen={isOpen ?? true}
            onOpenChange={setOpen}
            searchSource={props.searchSource ?? commandSource}
            {...(value !== undefined ? {value} : null)}
            onValueChange={setValue}
          />
        );
      },
    },
    {
      id: 'modal',
      title: 'Open from a trigger',
      description:
        'A bottom sheet on a phone, a centred dialog on a wider window.',
      props: {isOpen: false, searchSource: commandSource},
      source: [
        '<VStack',
        '  gap={2}',
        '>',
        '  <Button label="Commands" onClick={() => …} />',
        '  <Text type="supporting" color="secondary">',
        '    No command run yet',
        '  </Text>',
        '  <CommandPalette',
        '    isOpen={false}',
        '    searchSource={{search: () => …, bootstrap: () => …}}',
        '    onOpenChange={setIsOpen}',
        '    onValueChange={setValue}',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: (props, state) => {
        const [isOpen, setOpen] = state.useValue(
          'isOpen',
          props.isOpen ?? false,
        );
        const [value, setValue] = state.useValue('value', undefined);
        return (
          <VStack gap={2}>
            <Button label="Commands" onClick={() => setOpen(true)} />
            <Text type="supporting" color="secondary">
              {value !== undefined
                ? `Last command: ${value}`
                : 'No command run yet'}
            </Text>
            <CommandPalette
              {...props}
              isOpen={isOpen ?? false}
              onOpenChange={setOpen}
              searchSource={props.searchSource ?? commandSource}
              onValueChange={setValue}
            />
          </VStack>
        );
      },
    },
    {
      id: 'many-results',
      title: 'Five hundred results',
      description:
        'The modal palette bounds its list, so FlatList draws only the rows near the screen.',
      props: {
        isOpen: false,
        searchSource: manyFilesSource,
        label: 'Go to file',
      },
      source: [
        '<VStack',
        '  gap={2}',
        '>',
        '  <Button',
        '    label="Go to file"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '  <CommandPalette',
        '    isOpen={false}',
        '    searchSource={{search: () => …, bootstrap: () => …}}',
        '    label="Go to file"',
        '    onOpenChange={setIsOpen}',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: (props, state) => {
        const [isOpen, setOpen] = state.useValue(
          'isOpen',
          props.isOpen ?? false,
        );
        return (
          <VStack gap={2}>
            <Button
              label="Go to file"
              variant="secondary"
              onClick={() => setOpen(true)}
            />
            <CommandPalette
              {...props}
              isOpen={isOpen ?? false}
              onOpenChange={setOpen}
              searchSource={props.searchSource ?? manyFilesSource}
            />
          </VStack>
        );
      },
    },
    {
      id: 'search-only',
      title: 'No bootstrap results',
      description:
        'Without bootstrap(), the empty words show until the person types.',
      props: {
        isOpen: true,
        isInline: true,
        searchSource: searchOnlySource,
        emptyBootstrapText: 'Type a command name',
        emptySearchText: 'No matching command',
      },
      render: (props, state) => {
        const [isOpen, setOpen] = state.useValue(
          'isOpen',
          props.isOpen ?? true,
        );
        return (
          <CommandPalette
            {...props}
            isOpen={isOpen ?? true}
            onOpenChange={setOpen}
            searchSource={props.searchSource ?? searchOnlySource}
          />
        );
      },
    },
    {
      id: 'custom-slots',
      title: 'Custom input and footer',
      description: 'Your own input (words and a trailing icon) and footer.',
      props: {
        isOpen: true,
        isInline: true,
        searchSource: commandSource,
        label: 'Actions',
      },
      source: [
        '<CommandPalette',
        '  isOpen',
        '  isInline',
        '  searchSource={{search: () => …, bootstrap: () => …}}',
        '  label="Actions"',
        '  onOpenChange={setIsOpen}',
        '  input={',
        '    <CommandPaletteInput',
        '      label="Search actions"',
        '      placeholder="Run an action…"',
        '      endContent={',
        '        <Icon',
        '          icon="microphone"',
        '          color="secondary"',
        '          label="Voice search"',
        '        />',
        '      }',
        '    />',
        '  }',
        '  footer={',
        '    <CommandPaletteFooter>',
        '      Recent actions first',
        '    </CommandPaletteFooter>',
        '  }',
        '/>',
      ].join('\n'),
      render: (props, state) => {
        const [isOpen, setOpen] = state.useValue(
          'isOpen',
          props.isOpen ?? true,
        );
        return (
          <CommandPalette
            {...props}
            isOpen={isOpen ?? true}
            onOpenChange={setOpen}
            searchSource={props.searchSource ?? commandSource}
            input={
              <CommandPaletteInput
                label="Search actions"
                placeholder="Run an action…"
                endContent={
                  <Icon
                    icon="microphone"
                    color="secondary"
                    label="Voice search"
                  />
                }
              />
            }
            footer={
              <CommandPaletteFooter>Recent actions first</CommandPaletteFooter>
            }
          />
        );
      },
    },
  ],
  stories: [
    {
      id: 'picker-value',
      label: 'Picker with a chosen value',
      props: {value: 'settings'},
    },
    {
      id: 'modal-open',
      label: 'Opened from a trigger',
      example: 'modal',
      props: {isOpen: true},
    },
    {
      id: 'many-results-open',
      label: 'Five hundred results, open',
      example: 'many-results',
      props: {isOpen: true},
    },
    {
      id: 'no-results',
      label: 'No results at all',
      props: {
        searchSource: staticSource([]),
        emptyBootstrapText: 'No commands yet',
        emptySearchText: 'No matching command',
      },
    },
    {
      id: 'one-result',
      label: 'One result',
      props: {
        searchSource: staticSource([{id: 'home', label: 'Go to Dashboard'}]),
      },
    },
    {
      id: 'ungrouped',
      label: 'Results with no groups',
      props: {
        searchSource: staticSource([
          {id: 'a', label: 'Go to Dashboard'},
          {id: 'b', label: 'Open Settings'},
          {id: 'c', label: 'Create File'},
        ]),
      },
    },
    {
      id: 'long-items',
      label: 'Long labels, groups and descriptions',
      props: {searchSource: staticSource(LONG_ITEMS)},
    },
    {
      id: 'long-items-value',
      label: 'Long labels, one chosen',
      props: {searchSource: staticSource(LONG_ITEMS), value: 'long'},
    },
    {
      id: 'mixed-scripts',
      label: 'Chinese and Arabic',
      props: {searchSource: staticSource(MIXED_ITEMS), label: '命令'},
    },
    {
      id: 'many-groups',
      label: 'Twelve groups',
      props: {searchSource: staticSource(MANY_GROUPS)},
    },
    {
      id: 'value-not-listed',
      label: 'Chosen value not in the results',
      props: {value: 'archived-command'},
    },
    {
      id: 'long-label',
      label: 'Long palette name',
      props: {
        label:
          'Search every command, file, teammate and setting in this workspace',
      },
    },
    {
      id: 'search-only-long-words',
      label: 'Long empty words before typing',
      example: 'search-only',
      props: {
        emptyBootstrapText:
          'Type the name of a command, a file or a teammate to see matching results from every workspace you belong to',
      },
    },
    {
      id: 'custom-slots-picker',
      label: 'Custom input and footer, value chosen',
      example: 'custom-slots',
      props: {value: 'invite'},
    },
    {id: 'no-footer', label: 'Empty footer', props: {footer: null}},
    {
      id: 'modal-long-items',
      label: 'Long labels, opened from a trigger',
      example: 'modal',
      props: {isOpen: true, searchSource: staticSource(LONG_ITEMS)},
    },
  ],
});
