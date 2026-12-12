// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for WebContent (rn-library.md section 4). No runtime.
import type {NativeWebViewProps} from '../../platform/src/web/types';
import type {WebContentProps} from './WebContent';

// The events are the platform's own types (strictFunctionTypes both ways; the library README's claim).
type Handlers = Required<
  Pick<
    NativeWebViewProps,
    'onLoad' | 'onError' | 'onMessage' | 'onOpenExternal'
  >
>;
declare const platformHandlers: Handlers;
export const fromPlatform: WebContentProps = {
  label: 'x',
  html: '',
  ...platformHandlers,
};
declare const libraryProps: Required<WebContentProps>;
export const toPlatform: Handlers = {
  onLoad: libraryProps.onLoad,
  onError: libraryProps.onError,
  onMessage: libraryProps.onMessage,
  onOpenExternal: libraryProps.onOpenExternal,
};

export const accepted: WebContentProps[] = [
  {label: 'Release notes', html: '<h1>Notes</h1>'},
  {
    label: 'Terms',
    html: '<a href="/privacy">Privacy</a>',
    baseUrl: 'https://example.com',
    grantsOrigin: true,
  },
  {
    label: 'Help',
    url: 'https://example.com/help',
    height: 'fill',
    allowedOrigins: ['https://example.com'],
    onMessage: (_event: {data: string}) => undefined,
    onLoad: (_event: {url: string; title: string}) => undefined,
    onError: (_failure: {reason: string; message: string; url: string}) =>
      undefined,
    onOpenExternal: (_event: {url: string}) => undefined,
    id: 'help',
    isHidden: false,
  },
];

export const rejected: WebContentProps[] = [
  // prettier-ignore
  // @ts-expect-error label (the content's name) is required
  {html: '<p>x</p>'},
  // prettier-ignore
  // @ts-expect-error height is auto or fill
  {label: 'x', html: '', height: 300},
  // prettier-ignore
  // @ts-expect-error onMessage takes one event object with the page's string, not a native event
  {label: 'x', html: '', onMessage: (_event: {nativeEvent: unknown}) => undefined},
  // prettier-ignore
  // @ts-expect-error the events are one object each, not a bare string
  {label: 'x', html: '', onOpenExternal: (_url: string) => undefined},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', html: '', style: {}},
];
