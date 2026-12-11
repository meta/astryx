// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import type {WebViewHandle} from '../WebView/WebView';
import {WebContent, type WebContentProps} from './WebContent';

const FONT =
  '<style>body{font-family:system-ui,-apple-system,sans-serif}</style>';

const ARTIFACT = [
  FONT,
  '<h1>Trip budget</h1>',
  '<p>Three nights in Lisbon for two, flights booked.</p>',
  '<ul><li>Stay — 540</li><li>Food — 300</li><li>Trams and trains — 60</li></ul>',
  '<p><a href="https://en.wikipedia.org/wiki/Lisbon">About Lisbon</a></p>',
].join('');

const CHANNEL = [
  FONT,
  '<p id="said">Waiting for the app…</p>',
  '<button onclick="window.astryx.postMessage(\'Hello from the page\')">Send to the app</button>',
  '<script>window.addEventListener("message", e => { document.getElementById("said").textContent = e.data; });</script>',
].join('');

function ChannelSample({
  height,
}: {
  height?: WebContentProps['height'];
}): React.JSX.Element {
  const content = React.useRef<WebViewHandle>(null);
  const [heard, setHeard] = React.useState('');
  return (
    <VStack gap={3}>
      <WebContent
        label="Message demo"
        html={CHANNEL}
        {...(height !== undefined ? {height} : null)}
        ref={content}
        onMessage={event => setHeard(event.data)}
      />
      <Button
        label="Send to the page"
        variant="secondary"
        onClick={() => content.current?.postMessage('Hello from the app')}
      />
      {heard !== '' ? <Text color="secondary">{heard}</Text> : null}
    </VStack>
  );
}

export const examples = defineExamples<WebContentProps>({
  name: 'WebContent',
  catalog: 'library-addition',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'Core has no web content component; the contract is this library’s own. It is the inline-document pattern on WebView, the primitive.',
    },
    {
      kind: 'platform',
      text: 'The web view comes from a capability engine (the platform package: WKWebView on iOS, WebView on Android). Without one (Jest, web, an app without the package) WebContent shows the page’s text for `html` and an Open in browser button for `url`.',
    },
    {
      kind: 'missing',
      text: 'Android: the page’s `prefers-color-scheme` follows the app’s theme rather than the Astryx mode (the root’s CSS `color-scheme` does follow it); on a WebView older than AndroidX WebKit’s document-start scripts, messages from frames cannot be told from the page’s own.',
    },
    {
      kind: 'missing',
      text: 'No navigation chrome (back, forward, address), no downloads, no file uploads, no permission prompts (camera, location): links to other origins open in the system browser.',
    },
    {
      kind: 'platform',
      text: 'Android draws the page in software by default: WebView’s GPU drawing crashed inside a screen transition on the emulator. `layerTypeAndroid="hardware"` opts into the GPU (WebGL, hardware video, smooth scrolling).',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'An HTML artifact',
      description:
        'The page grows to its own height inside the screen’s scroll view; its link opens in the browser.',
      props: {label: 'Trip budget', html: ARTIFACT},
      render: props => (
        <WebContent label="Trip budget" html={ARTIFACT} {...props} />
      ),
    },
    {
      id: 'messages',
      title: 'Messages between the app and the page',
      description:
        'The page calls window.astryx.postMessage; the app’s postMessage arrives as a message event.',
      props: {},
      source: [
        '<VStack gap={3}>',
        '  <WebContent',
        '    label="Message demo"',
        '    html={CHANNEL}',
        '    ref={content}',
        '    onMessage={({data}) => setHeard(data)}',
        '  />',
        '  <Button',
        '    label="Send to the page"',
        '    variant="secondary"',
        '    onClick={() => content.current?.postMessage("Hello from the app")}',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <ChannelSample
          {...(props.height !== undefined ? {height: props.height} : null)}
        />
      ),
    },
  ],
  stories: [
    {
      id: 'url',
      label: 'A web address instead of HTML',
      render: props => (
        <WebContent
          {...props}
          label="Lisbon on Wikipedia"
          url="https://en.wikipedia.org/wiki/Lisbon"
        />
      ),
    },
    {
      id: 'fill',
      label: 'Fills its parent instead of growing',
      props: {height: 'fill'},
    },
    {
      id: 'empty-page',
      label: 'An empty page',
      props: {label: 'Empty page', html: FONT},
    },
    {
      id: 'one-line',
      label: 'One short line',
      props: {label: 'Note', html: `${FONT}<p>Booked.</p>`},
    },
    {
      id: 'long-document',
      label: 'A long document (80 paragraphs)',
      props: {
        label: 'Trip journal',
        html: `${FONT}<h1>Trip journal</h1>${Array.from({length: 80}, (_, index) => `<p>Day ${index + 1}: walked the old town, ate pastéis de nata and took the tram up the hill.</p>`).join('')}`,
      },
    },
    {
      id: 'long-word',
      label: 'A long unbroken URL in the text',
      props: {
        label: 'Links',
        html: `${FONT}<p>https://example.com/trips/lisbon/2025/itinerary/day-three/restaurants-and-cafes-near-the-castle</p>`,
      },
    },
    {
      id: 'chinese',
      label: 'Chinese page',
      props: {
        label: '旅行预算',
        html: `${FONT}<h1>旅行预算</h1><p>两人在里斯本住三晚，机票已订。</p><ul><li>住宿 — 540</li><li>餐饮 — 300</li></ul>`,
      },
    },
    {
      id: 'arabic',
      label: 'Arabic page, right to left',
      props: {
        label: 'ميزانية الرحلة',
        html: `${FONT}<div dir="rtl"><h1>مرحبا بالعالم</h1><p>ثلاث ليالٍ في لشبونة لشخصين، والرحلات محجوزة.</p></div>`,
      },
    },
    {
      id: 'missing-image',
      label: 'An image that cannot load',
      props: {
        label: 'Photo',
        html: `${FONT}<p>The castle at dusk:</p><img src="https://images.example.invalid/castle.jpg" alt="The castle at dusk" width="300" height="200">`,
      },
    },
    {
      id: 'wide-table',
      label: 'A table wider than the screen',
      props: {
        label: 'Budget table',
        html: `${FONT}<table border="1"><tr>${Array.from({length: 12}, (_, index) => `<th>Month ${index + 1}</th>`).join('')}</tr><tr>${Array.from({length: 12}, () => '<td>1,240.00</td>').join('')}</tr></table>`,
      },
    },
  ],
});
