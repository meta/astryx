// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {VStack} from '../VStack/VStack';
import {ResultsPreview} from './internal/ResultsPreview';
import {delayedPeopleSource, PEOPLE, peopleSource} from './internal/samples';
import {Typeahead, type TypeaheadProps} from './Typeahead';
import {BottomSheet} from '../BottomSheet/BottomSheet';
import {Button} from '../Button/Button';
import type {ExampleState} from '../examples/types';

const remoteSource = delayedPeopleSource(600);

/** A Typeahead in a modal bottom sheet; `hasAutoFocus` opens the sheet with the field focused (the open story). */
function TypeaheadInSheet({
  props,
  state,
}: {
  props: Partial<TypeaheadProps>;
  state: ExampleState<TypeaheadProps>;
}): React.JSX.Element {
  const [value, setValue] = state.useValue('value', props.value ?? null);
  const [isOpen, setIsOpen] = React.useState(props.hasAutoFocus === true);
  return (
    <>
      <Button label="Assign owner" onClick={() => setIsOpen(true)} />
      <BottomSheet
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        label="Assign owner">
        <Typeahead
          {...props}
          label={props.label ?? 'Owner'}
          searchSource={props.searchSource ?? peopleSource}
          value={value ?? null}
          onChange={setValue}
        />
      </BottomSheet>
    </>
  );
}

export const examples = defineExamples<TypeaheadProps>({
  name: 'Typeahead',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'Items are SearchableItem records ({id, label, auxiliaryData?}); core’s generic item type T has no portable form.',
    },
    {
      kind: 'missing',
      text: 'The selected item shows as the input’s text (editing it clears the selection); core shows a selected-value token.',
    },
    {
      kind: 'missing',
      text: 'renderItem and width are web-only: rows show the item label and auxiliaryData.description.',
    },
    {
      kind: 'missing',
      text: 'No arrow-key highlight or Enter-to-pick (core’s hardware-keyboard model); the touch keyboard props of TextInput are not offered.',
    },
    {
      kind: 'missing',
      text: 'disabledMessage shows on a long press of the field and is the accessibility hint; core shows it on hover/keyboard focus.',
    },
    {
      kind: 'platform',
      text: 'Without a LayerProvider the panel is drawn in place under the field and closes only on a pick, clearing or Android back.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['size'],
  examples: [
    {
      id: 'default',
      title: 'Typeahead',
      props: {
        label: 'Owner',
        searchSource: peopleSource,
        value: null,
        placeholder: 'Search people',
        debounceMs: 0,
      },
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? null);
        return (
          <Typeahead
            {...props}
            label={props.label ?? 'Owner'}
            searchSource={props.searchSource ?? peopleSource}
            value={value ?? null}
            onChange={setValue}
          />
        );
      },
    },
    {
      id: 'open',
      title: 'Entries on focus',
      description:
        'hasEntriesOnFocus: a focused field lists entries before any typing.',
      props: {
        label: 'Owner',
        searchSource: peopleSource,
        value: null,
        placeholder: 'Search people',
        hasEntriesOnFocus: true,
        debounceMs: 0,
      },
      source: [
        '// ResultsPreview is the doc site’s drawing of the open results panel; in an app it floats under the field while it is open.',
        '<VStack>',
        '  <Typeahead',
        '    label="Owner"',
        '    searchSource={{search: () => …, bootstrap: () => …}}',
        '    value={null}',
        '    placeholder="Search people"',
        '    hasEntriesOnFocus',
        '    debounceMs={0}',
        '    onChange={setValue}',
        '  />',
        '  <ResultsPreview',
        '    label="Owner"',
        '    items={[',
        '      {',
        '        id: "ada",',
        '        label: "Ada Lovelace",',
        '        auxiliaryData: {group: "Engineering", description: "Analyst"},',
        '      },',
        '      {',
        '        id: "alan",',
        '        label: "Alan Turing",',
        '        auxiliaryData: {group: "Engineering", description: "Cryptanalyst"},',
        '      },',
        '      {',
        '        id: "grace",',
        '        label: "Grace Hopper",',
        '        auxiliaryData: {',
        '          group: "Engineering",',
        '          description: "Compiler pioneer",',
        '        },',
        '      },',
        '    ]}',
        '    value={null}',
        '    onPick={setValue}',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? null);
        return (
          <VStack>
            <Typeahead
              {...props}
              label={props.label ?? 'Owner'}
              searchSource={props.searchSource ?? peopleSource}
              value={value ?? null}
              onChange={setValue}
            />
            <ResultsPreview
              label={props.label ?? 'Owner'}
              items={PEOPLE.slice(0, 3)}
              value={value ?? null}
              onPick={setValue}
            />
          </VStack>
        );
      },
    },
    {
      id: 'remote',
      title: 'Remote search',
      description:
        'The source shows local matches through context.update, then its full answer after a delay; the field shows a spinner meanwhile.',
      props: {
        label: 'Assignee',
        searchSource: remoteSource,
        value: null,
        minQueryLength: 2,
        emptySearchText: 'Nobody by that name',
      },
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', props.value ?? null);
        return (
          <Typeahead
            {...props}
            label={props.label ?? 'Assignee'}
            searchSource={props.searchSource ?? remoteSource}
            value={value ?? null}
            onChange={setValue}
          />
        );
      },
    },
    {
      id: 'sizes',
      title: 'Sizes',
      props: {},
      source: [
        '<VStack',
        '  gap={3}',
        '>',
        '  <Typeahead',
        '    searchSource={{search: () => …, bootstrap: () => …}}',
        '    value={null}',
        '    onChange={setValue}',
        '    debounceMs={0}',
        '    size="sm"',
        '    label="Small"',
        '  />',
        '  <Typeahead',
        '    searchSource={{search: () => …, bootstrap: () => …}}',
        '    value={null}',
        '    onChange={setValue}',
        '    debounceMs={0}',
        '    size="md"',
        '    label="Medium"',
        '  />',
        '  <Typeahead',
        '    searchSource={{search: () => …, bootstrap: () => …}}',
        '    value={null}',
        '    onChange={setValue}',
        '    debounceMs={0}',
        '    size="lg"',
        '    label="Large"',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: (props, state) => {
        const [value, setValue] = state.useValue('value', null);
        const shared = {
          searchSource: peopleSource,
          value: value ?? null,
          onChange: setValue,
          debounceMs: 0,
        };
        return (
          <VStack gap={3}>
            <Typeahead {...props} {...shared} size="sm" label="Small" />
            <Typeahead {...props} {...shared} size="md" label="Medium" />
            <Typeahead {...props} {...shared} size="lg" label="Large" />
          </VStack>
        );
      },
    },
    {
      id: 'in-bottom-sheet',
      title: 'In a bottom sheet',
      description:
        'The results float over the sheet’s content, under the field.',
      props: {
        label: 'Owner',
        searchSource: peopleSource,
        value: null,
        placeholder: 'Search people',
        hasEntriesOnFocus: true,
        debounceMs: 0,
      },
      source: [
        '<>',
        '  <Button',
        '    label="Assign owner"',
        '    onClick={() => …}',
        '  />',
        '  <BottomSheet',
        '    isOpen={false}',
        '    onOpenChange={setIsOpen}',
        '    label="Assign owner"',
        '  >',
        '    <Typeahead',
        '      label="Owner"',
        '      searchSource={{search: () => …, bootstrap: () => …}}',
        '      value={null}',
        '      placeholder="Search people"',
        '      hasEntriesOnFocus',
        '      debounceMs={0}',
        '      onChange={setValue}',
        '    />',
        '  </BottomSheet>',
        '</>',
      ].join('\n'),
      render: (props, state) => (
        <TypeaheadInSheet props={props} state={state} />
      ),
    },
  ],
  stories: [
    // The sheet open with its field focused (hasAutoFocus): the results panel shows inside the sheet.
    {
      id: 'in-bottom-sheet-open',
      label: 'In a bottom sheet, open',
      example: 'in-bottom-sheet',
      props: {hasAutoFocus: true},
    },
    {
      id: 'selected',
      label: 'A person picked',
      props: {value: PEOPLE[0] ?? null},
    },
    {
      id: 'entries-on-focus',
      label: 'Suggestions on focus',
      props: {hasEntriesOnFocus: true},
    },
    {
      id: 'description',
      label: 'With a description',
      props: {description: 'Who answers questions about this project'},
    },
    {id: 'required', label: 'Required', props: {isRequired: true}},
    {id: 'optional', label: 'Optional', props: {isOptional: true}},
    {id: 'label-hidden', label: 'Hidden label', props: {isLabelHidden: true}},
    {
      id: 'label-tooltip',
      label: 'Label tooltip',
      props: {labelTooltip: 'Only people in your organization'},
    },
    {
      id: 'no-clear',
      label: 'A person picked, no clear button',
      props: {value: PEOPLE[1] ?? null, hasClear: false},
    },
    {id: 'start-icon', label: 'Start icon', props: {startIcon: 'search'}},
    {
      id: 'disabled',
      label: 'Disabled with a reason',
      props: {
        isDisabled: true,
        value: PEOPLE[2] ?? null,
        disabledMessage: 'Set by your admin',
      },
    },
    {
      id: 'error',
      label: 'Error message',
      props: {status: {type: 'error', message: 'Pick an owner'}},
    },
    {
      id: 'warning-detached',
      label: 'Warning, detached message',
      props: {
        status: {type: 'warning', message: 'Owner is out of office'},
        statusVariant: 'detached',
        value: PEOPLE[3] ?? null,
      },
    },
    {
      id: 'success-tooltip',
      label: 'Success, message in a tooltip',
      props: {
        status: {type: 'success', message: 'Owner confirmed'},
        statusVariant: 'tooltip',
        value: PEOPLE[4] ?? null,
      },
    },
    {id: 'auto-focus', label: 'Focused on mount', props: {hasAutoFocus: true}},
    {
      id: 'disabled-empty',
      label: 'Disabled and empty',
      props: {isDisabled: true},
    },
    {
      id: 'error-disabled',
      label: 'Disabled with an error message',
      props: {
        isDisabled: true,
        value: PEOPLE[0] ?? null,
        status: {type: 'error', message: 'This owner left the company'},
      },
    },
    {
      id: 'start-icon-picked',
      label: 'Start icon and a person picked',
      props: {startIcon: 'person', value: PEOPLE[0] ?? null},
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'The person who answers questions about this project and approves access requests',
      },
    },
    {
      id: 'long-placeholder',
      label: 'Long placeholder',
      props: {
        placeholder:
          'Search people by name, team, office location, manager or the projects they work on',
      },
    },
    {
      id: 'long-picked',
      label: 'Long picked name',
      props: {
        value: {
          id: 'long',
          label:
            'María José Carreño Quiñones de la Torre y Fernández-Villaverde',
        },
      },
    },
    {
      id: 'long-word',
      label: 'Long unbroken picked value',
      props: {
        value: {
          id: 'url',
          label: 'https://people.example.com/directory/ada-lovelace/profile',
        },
      },
    },
    {
      id: 'long-description',
      label: 'Long description',
      props: {
        description:
          'The owner answers questions about this project, approves every access request and is paged when the project’s checks fail outside working hours',
      },
    },
    {
      id: 'long-error',
      label: 'Long error message',
      props: {
        status: {
          type: 'error',
          message:
            'Pick an owner who is a full-time employee in the same organization as this project and who has completed the data handling training this year',
        },
      },
    },
    {
      id: 'chinese',
      label: 'Chinese',
      props: {
        label: '负责人',
        placeholder: '搜索人员',
        value: {id: 'li', label: '李小龍'},
      },
    },
    {
      id: 'arabic',
      label: 'Arabic',
      props: {
        label: 'المالك',
        placeholder: 'ابحث عن الأشخاص',
        value: {id: 'ar', label: 'مرحبا بالعالم'},
      },
    },
    {
      id: 'required-error-tooltip',
      label: 'Required, label tooltip and an error',
      props: {
        isRequired: true,
        labelTooltip: 'Only people in your organization',
        status: {type: 'error', message: 'Pick an owner'},
      },
    },
    {
      id: 'open-picked',
      label: 'Open results with a person picked',
      example: 'open',
      props: {value: PEOPLE[1] ?? null},
    },
  ],
});
