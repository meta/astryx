// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Icon} from '../Icon/Icon';
import {Badge} from '../Badge/Badge';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {RadioList} from './RadioList';
import {RadioListItem, type RadioListItemProps} from './RadioListItem';
import {RADIO_LIST_ITEM_CONTRACT} from './RadioListItem.contract';

/** The playground wrapper (core: a RadioList with value "option-1" and label "Radio list"), plus a second option. */
function InList(props: Partial<RadioListItemProps>): React.JSX.Element {
  const [value, setValue] = React.useState('option-1');
  return (
    <RadioList label="Radio list" value={value} onChange={setValue}>
      <RadioListItem
        {...props}
        value={props.value ?? 'option-1'}
        label={props.label ?? 'Option'}
      />
      <RadioListItem value="option-2" label="Another option" />
    </RadioList>
  );
}

export const examples = defineExamples<RadioListItemProps>({
  name: 'RadioListItem',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'label is plain words: core’s rich ReactNode label (with links or buttons inside) and aria-label are web-only; put a Badge or price in endContent.',
    },
    {
      kind: 'missing',
      text: 'The row is one element, so a control inside startContent or endContent is not reached separately by VoiceOver or TalkBack (touch still reaches it).',
    },
    {
      kind: 'platform',
      text: 'Outside a RadioList an option is drawn unchosen and does nothing.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Option in a radio list',
      props: {
        ...seed<RadioListItemProps>('RadioListItem', RADIO_LIST_ITEM_CONTRACT),
      },
      source: [
        '<RadioList',
        '  label="Radio list"',
        '  value="option-1"',
        '  onChange={setValue}',
        '>',
        '  <RadioListItem value="option-1" label="Option" />',
        '  <RadioListItem value="option-2" label="Another option" />',
        '</RadioList>',
      ].join('\n'),
      render: props => <InList {...props} />,
    },
  ],
  stories: [
    {id: 'unchosen', label: 'Not chosen', props: {value: 'option-3'}},
    {
      id: 'description',
      label: 'Description',
      props: {description: 'Secondary words below the label'},
    },
    {
      id: 'start-content',
      label: 'Start icon',
      props: {startContent: <Icon icon="info" />},
    },
    {
      id: 'end-content',
      label: 'End badge',
      props: {endContent: <Badge label="New" />},
    },
    {
      id: 'first-line',
      label: 'Long label, aligned to the first line',
      props: {
        align: 'first-line',
        label:
          'An option whose label is long enough to wrap onto a second line on a phone',
      },
    },
    {
      id: 'start',
      label: 'Aligned to the top',
      props: {align: 'start', description: 'Aligned to the top of the text'},
    },
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    // Edge cases.
    {
      id: 'long-label',
      label: 'Long label, centred',
      props: {
        label:
          'Send me a summary of every comment, mention and status change on the projects I follow, once a day',
      },
    },
    {
      id: 'long-description',
      label: 'Long description',
      props: {
        description:
          'We bundle the day’s activity into a single message at 9 AM in your time zone, and skip the message on days with nothing new to report.',
      },
    },
    {
      id: 'unbroken-label',
      label: 'Unbroken label',
      props: {
        label:
          'notifications-digest-daily-summary-for-all-followed-projects-and-teams',
      },
    },
    {
      id: 'non-latin',
      label: 'Chinese label',
      props: {label: '每日摘要', description: '每天早上九点发送'},
    },
    {
      id: 'arabic',
      label: 'Arabic label',
      props: {label: 'ملخص يومي', description: 'يُرسل كل صباح في التاسعة'},
    },
    {
      id: 'disabled-unchosen',
      label: 'Disabled, not chosen',
      props: {isDisabled: true, value: 'option-3'},
    },
    {
      id: 'disabled-description',
      label: 'Disabled with a description and badge',
      props: {
        isDisabled: true,
        description: 'Available on the Team plan',
        endContent: <Badge label="Team" />,
      },
    },
    {
      id: 'everything',
      label: 'Icon, badge, long label and description',
      props: {
        startContent: <Icon icon="info" />,
        endContent: <Badge label="Recommended" />,
        label: 'Weekly digest of every project you follow, sorted by activity',
        description: 'Sent on Monday mornings',
        align: 'first-line',
      },
    },
    {id: 'empty-label', label: 'Empty label', props: {label: ''}},
  ],
});
