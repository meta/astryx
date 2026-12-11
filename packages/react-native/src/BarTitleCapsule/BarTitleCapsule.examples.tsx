// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Avatar} from '../Avatar/Avatar';
import {defineExamples} from '../examples/defineExamples';
import {AppHeader} from '../AppHeader/AppHeader';
import {
  ChromeScrollProvider,
  useChromeScrollSource,
} from '../platform/chromeScroll';
import {VStack} from '../VStack/VStack';
import {BarTitleCapsule, type BarTitleCapsuleProps} from './BarTitleCapsule';

const noop = () => undefined;

/** The capsule as an inline AppHeader's title (Messages' thread: Back, the contact, a call button), on its own scroll source (never a host page's ChromeScrollProvider around it). */
function InHeader(props: Partial<BarTitleCapsuleProps>): React.JSX.Element {
  const {source: scroll} = useChromeScrollSource();
  const label = props.label ?? 'Ada Park';
  // The picture is the first person's (a group title lists several), so its initials are theirs.
  const person = label.split(/,|·/)[0]!.trim();
  return (
    <ChromeScrollProvider source={scroll}>
      <VStack gap={2}>
        <AppHeader
          title={label}
          variant="inline"
          placement="inline"
          scrollEdge="none"
          leading={[
            {id: 'back', label: 'Messages', icon: 'chevronLeft', onClick: noop},
          ]}
          trailing={[
            {id: 'call', label: 'Video call', icon: 'video', onClick: noop},
          ]}
          titleContent={
            <BarTitleCapsule
              {...props}
              label={label}
              leading={<Avatar name={person} size="xsm" />}
            />
          }
        />
      </VStack>
    </ChromeScrollProvider>
  );
}

export const examples = defineExamples<BarTitleCapsuleProps>({
  name: 'BarTitleCapsule',
  catalog: 'library-addition',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Core has no bar title capsule; the contract is this library’s own (core IconButton’s vocabulary).',
    },
    {
      kind: 'missing',
      text: 'The glass and its press response are the platform’s on iOS 26 with the engine’s GlassView; elsewhere it is the library’s chrome material. Messages’ capsule growing out of the avatar as the conversation opens is not drawn (no morph from the list row).',
    },
    {
      kind: 'missing',
      text: 'It does not place itself: in an AppHeader’s `titleContent` it takes the title’s place and width; elsewhere the bar that holds it gives it room.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Contact title (Messages)',
      description:
        'An avatar and a name in a glass capsule; a press opens the contact.',
      props: {
        label: 'Ada Park',
        accessibilityHint: 'Shows contact details',
        onClick: noop,
      },
      source: [
        '<BarTitleCapsule',
        '  label="Ada Park"',
        '  leading={<Avatar name="Ada Park" size="xsm" />}',
        '  accessibilityHint="Shows contact details"',
        '  onPress={openContact}',
        '/>',
      ].join('\n'),
      render: props => (
        <BarTitleCapsule
          {...props}
          label={props.label ?? 'Ada Park'}
          leading={
            <Avatar
              name={(props.label ?? 'Ada Park').split(/,|·/)[0]!.trim()}
              size="xsm"
            />
          }
        />
      ),
    },
    {
      id: 'in-header',
      title: 'In an AppHeader',
      description:
        'As the inline AppHeader’s title, between a Back button and a call button.',
      props: {label: 'Ada Park', onClick: noop},
      render: props => <InHeader {...props} />,
    },
  ],
  stories: [
    {
      id: 'words-only',
      label: 'Words only, no press',
      render: () => <BarTitleCapsule label="Family" />,
    },
    {
      id: 'long-name',
      label: 'Long name (truncated)',
      props: {
        label: 'Ada Park, Ben Ortiz, Chen Wei, Dana Kowalski and 4 others',
      },
    },
    {
      id: 'in-header-long',
      label: 'In an AppHeader, long name (truncated inside the capsule)',
      example: 'in-header',
      props: {
        label: 'Ada Park, Ben Ortiz, Chen Wei, Dana Kowalski and 4 others',
      },
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic names',
      props: {label: '陈伟 · أحمد'},
    },
    {id: 'hidden', label: 'Hidden', props: {isHidden: true}},
  ],
});
