// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {AspectRatio} from '../AspectRatio/AspectRatio';
import {defineExamples} from '../examples/defineExamples';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {WebView, type WebViewProps} from './WebView';

const PAGE = [
  '<style>body{font-family:system-ui,-apple-system,sans-serif;margin:16px}</style>',
  '<h2>Release notes</h2>',
  ...Array.from(
    {length: 12},
    (_, index) =>
      `<p>Change ${index + 1}: a fix or an improvement, in a line or two of text.</p>`,
  ),
].join('');

function EventsSample(props: Partial<WebViewProps>): React.JSX.Element {
  const [events, setEvents] = React.useState<string[]>([]);
  const note = (line: string) =>
    setEvents(current => [...current.slice(-3), line]);
  return (
    <VStack gap={2}>
      <AspectRatio ratio={4 / 3}>
        <WebView
          label="Release notes"
          html={PAGE}
          {...props}
          onLoad={page => note(`load ${page.title || '(untitled)'}`)}
          onContentHeight={event => note(`height ${Math.round(event.height)}`)}
        />
      </AspectRatio>
      <Text type="supporting" color="secondary">
        {events.join(' · ') || ' '}
      </Text>
    </VStack>
  );
}

export const examples = defineExamples<WebViewProps>({
  name: 'WebView',
  catalog: 'library-addition',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'Core has no web view; the contract is this library’s own. WebContent is the inline-document pattern on top of it.',
    },
    {
      kind: 'platform',
      text: 'The web view comes from a capability engine (the platform package: WKWebView on iOS, WebView on Android). Without one it shows the page’s text for `html` and an Open in browser button for `url`.',
    },
    {
      kind: 'missing',
      text: 'No navigation chrome, downloads, file uploads or permission prompts. Android draws in software by default; `layerTypeAndroid="hardware"` opts into the GPU.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'A page that scrolls in its box',
      description:
        'It fills the space its parent gives and the page scrolls inside it.',
      props: {},
      source: [
        '<AspectRatio ratio={4 / 3}>',
        '  <WebView label="Release notes" html={PAGE} />',
        '</AspectRatio>',
      ].join('\n'),
      render: props => (
        <AspectRatio ratio={4 / 3}>
          <WebView label="Release notes" html={PAGE} {...props} />
        </AspectRatio>
      ),
    },
    {
      id: 'events',
      title: 'The page’s events',
      description:
        'Load, height and the other events reach the app as the page loads.',
      props: {},
      source: [
        '<AspectRatio ratio={4 / 3}>',
        '  <WebView',
        '    label="Release notes"',
        '    html={PAGE}',
        '    onLoad={page => note(page.title)}',
        '    onContentHeight={({height}) => note(height)}',
        '  />',
        '</AspectRatio>',
      ].join('\n'),
      render: props => <EventsSample {...props} />,
    },
  ],
  stories: [
    {
      id: 'url',
      label: 'A web address instead of HTML',
      render: props => (
        <AspectRatio ratio={4 / 3}>
          <WebView
            {...props}
            label="Lisbon on Wikipedia"
            url="https://en.wikipedia.org/wiki/Lisbon"
          />
        </AspectRatio>
      ),
    },
    {
      id: 'no-scroll',
      label: 'Scrolling turned off',
      props: {isScrollEnabled: false},
    },
    {
      id: 'empty-page',
      label: 'An empty page',
      props: {label: 'Empty page', html: '<style>body{margin:16px}</style>'},
    },
    {
      id: 'long-word',
      label: 'A long unbroken URL in the text',
      props: {
        label: 'Links',
        html: '<p>https://example.com/releases/2025/notes/version-14/accessibility-and-performance-improvements</p>',
      },
    },
    {
      id: 'chinese',
      label: 'Chinese page',
      props: {
        label: '发布说明',
        html: '<h2>发布说明</h2><p>修复了若干问题并改进了性能。</p>',
      },
    },
    {
      id: 'arabic',
      label: 'Arabic page, right to left',
      props: {
        label: 'ملاحظات الإصدار',
        html: '<div dir="rtl"><h2>مرحبا بالعالم</h2><p>إصلاحات وتحسينات في الأداء.</p></div>',
      },
    },
    {
      id: 'square',
      label: 'Square box',
      render: props => (
        <AspectRatio ratio={1}>
          <WebView label="Release notes" html={PAGE} {...props} />
        </AspectRatio>
      ),
    },
    {
      id: 'short-box',
      label: 'Very short box',
      render: props => (
        <AspectRatio ratio={4}>
          <WebView label="Release notes" html={PAGE} {...props} />
        </AspectRatio>
      ),
    },
  ],
});
