// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Text} from '../Text/Text';
import {SampleFrame} from './internal/samples';
import {Layout} from './Layout';
import {LayoutContent} from './LayoutContent';
import {LayoutPanel, type LayoutPanelProps} from './LayoutPanel';
import {LAYOUT_PANEL_CONTRACT} from './LayoutPanel.contract';
import {HStack} from '../HStack/HStack';
import {ResizeHandle} from '../Resizable/ResizeHandle';
import {percent, useResizable} from '../Resizable/useResizable';
import {pixel} from '../Table/Table';

/** A panel the handle resizes: 40% of the measured frame (at least 160 dp), collapsible below 80 dp. */
function ResizablePanelSample(
  props: Partial<LayoutPanelProps>,
): React.JSX.Element {
  const [width, setWidth] = React.useState<number | undefined>(undefined);
  const panel = useResizable({
    defaultSize: percent(40, {min: pixel(160)}),
    minSize: 120,
    maxSize: 480,
    collapsible: true,
    collapsedSize: 80,
    ...(width !== undefined ? {containerSize: width} : null),
  });
  return (
    <View onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      <HStack>
        <LayoutPanel
          {...props}
          resizable={panel}
          isScrollable={false}
          label="Navigation">
          <Text>Inbox</Text>
          <Text>Archive</Text>
        </LayoutPanel>
        <ResizeHandle
          direction="horizontal"
          resizable={panel.props}
          label="Resize navigation"
        />
        <Text>Content</Text>
      </HStack>
    </View>
  );
}

const MANY_FILTERS = Array.from(
  {length: 40},
  (_, index) => `Filter ${index + 1}`,
);
const content = (
  <LayoutContent>
    <Text color="secondary">Main content area</Text>
  </LayoutContent>
);

export const examples = defineExamples<LayoutPanelProps>({
  name: 'LayoutPanel',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'resizable takes useResizable (dp sizes, or percent() of a measured containerSize); core’s percentage minSize/maxSize, shrinkOrder and autoSaveId are not offered (ResizeHandle’s gaps).',
    },
    {
      kind: 'platform',
      text: 'role is web-only and React Native has no landmark roles: label is read first as screen-reader-only text, not as a landmark name.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Start panel with a divider',
      props: seed<LayoutPanelProps>('LayoutPanel', LAYOUT_PANEL_CONTRACT),
      source: [
        '<Layout',
        '  start={',
        '    <LayoutPanel hasDivider width={200}>',
        '      Panel Content',
        '    </LayoutPanel>',
        '  }',
        '  content={',
        '    <LayoutContent>',
        '      <Text color="secondary">Main content area</Text>',
        '    </LayoutContent>',
        '  }',
        '/>',
      ].join('\n'),
      render: props => (
        <SampleFrame height="short">
          <Layout start={<LayoutPanel {...props} />} content={content} />
        </SampleFrame>
      ),
    },
    {
      id: 'end-panel',
      title: 'Inspector at the end',
      description: 'The divider moves to the edge that faces the content.',
      props: {hasDivider: true, width: 144, label: 'Inspector'},
      source: [
        '<Layout',
        '  end={',
        '    <LayoutPanel hasDivider width={144} label="Inspector">',
        '      <Text>Properties</Text>',
        '    </LayoutPanel>',
        '  }',
        '  content={',
        '    <LayoutContent>',
        '      <Text color="secondary">Main content area</Text>',
        '    </LayoutContent>',
        '  }',
        '/>',
      ].join('\n'),
      render: props => (
        <SampleFrame height="short">
          <Layout
            end={
              <LayoutPanel {...props}>
                <Text>Properties</Text>
              </LayoutPanel>
            }
            content={content}
          />
        </SampleFrame>
      ),
    },
  ],
  stories: [
    {
      id: 'resizable',
      label: 'Resizable with a ResizeHandle (useResizable, 40% of the frame)',
      render: props => <ResizablePanelSample {...props} />,
    },
    {id: 'no-divider', label: 'No divider', props: {hasDivider: false}},
    {
      id: 'not-scrollable',
      label: 'Not scrollable',
      props: {isScrollable: false},
    },
    {id: 'padding-2', label: 'Small padding', props: {padding: 2}},
    {
      id: 'labelled',
      label: 'With a screen-reader label',
      props: {label: 'Filters'},
    },
    {id: 'no-padding', label: 'No padding', props: {padding: 0}},
    {id: 'narrowest', label: 'Very narrow (48)', props: {width: 48}},
    {id: 'widest', label: 'Wider than the screen (420)', props: {width: 420}},
    {
      id: 'long-text',
      label: 'Long text, wraps',
      props: {
        children:
          'Filters for every project, owner, label and status in the workspace',
      },
    },
    {
      id: 'unbroken',
      label: 'One long unbroken word',
      props: {children: 'https://example.com/filters/saved/my-open-projects'},
    },
    {
      id: 'non-latin',
      label: 'Non-Latin text',
      props: {children: 'المرشحات · 筛选'},
    },
    {
      id: 'empty',
      label: 'No content',
      render: ({children: _children, ...props}) => (
        <SampleFrame height="short">
          <Layout start={<LayoutPanel {...props} />} content={content} />
        </SampleFrame>
      ),
    },
    {
      id: 'many-rows',
      label: 'Forty rows, scrolling',
      render: ({children: _children, ...props}) => (
        <SampleFrame height="short">
          <Layout
            start={
              <LayoutPanel {...props}>
                {MANY_FILTERS.map(filter => (
                  <Text key={filter}>{filter}</Text>
                ))}
              </LayoutPanel>
            }
            content={content}
          />
        </SampleFrame>
      ),
    },
    {
      id: 'end-panel-no-divider',
      label: 'Inspector at the end, no divider',
      example: 'end-panel',
      props: {hasDivider: false},
    },
    {
      id: 'end-panel-narrow',
      label: 'Inspector at the end, very narrow',
      example: 'end-panel',
      props: {width: 48},
    },
  ],
});
