// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Host services seam (platform/hostServices): the React Native core defaults, a provider that fills some services and
 * inherits the rest, and the library's own uses (an `href` with no LinkProvider opens through the host's `links`; a
 * failed open is reported through the host's logger). Render-model facts with core modules mocked.
 */
import React from 'react';
import {Linking, Pressable, Share} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {useOpenURL} from '../internal/link';
import {
  DEFAULT_HOST_SERVICES,
  HostServicesProvider,
  mergeHostServices,
  useHostServices,
  type HostServices,
} from './hostServices';

afterEach(() => jest.restoreAllMocks());

function Read({onRead}: {onRead: (services: HostServices) => void}) {
  onRead(useHostServices());
  return null;
}

describe('host services defaults', () => {
  it('open links through Linking (false when nothing handles it), share through Share, and never reject', async () => {
    jest
      .spyOn(Linking, 'openURL')
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('no app'));
    await expect(
      DEFAULT_HOST_SERVICES.links.open('https://example.com'),
    ).resolves.toBe(true);
    await expect(DEFAULT_HOST_SERVICES.links.open('weird://x')).resolves.toBe(
      false,
    );
    jest.spyOn(Linking, 'canOpenURL').mockRejectedValueOnce(new Error('no'));
    await expect(
      DEFAULT_HOST_SERVICES.links.canOpen('weird://x'),
    ).resolves.toBe(false);
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValueOnce({
        action: Share.sharedAction,
        activityType: undefined,
      })
      .mockResolvedValueOnce({
        action: Share.dismissedAction,
        activityType: undefined,
      })
      .mockRejectedValueOnce(new Error('x'));
    await expect(
      DEFAULT_HOST_SERVICES.share.share({message: 'Hi', title: 'T'}),
    ).resolves.toBe('shared');
    expect(share).toHaveBeenLastCalledWith({message: 'Hi', title: 'T'});
    await expect(
      DEFAULT_HOST_SERVICES.share.share({url: 'https://a.b'}),
    ).resolves.toBe('dismissed');
    await expect(
      DEFAULT_HOST_SERVICES.share.share({message: 'x'}),
    ).resolves.toBe('unavailable');
  });

  it('never throw either: React Native validates an empty URL and empty share content synchronously', async () => {
    jest.spyOn(Linking, 'openURL').mockImplementation(() => {
      throw new Error('Invalid URL: cannot be empty');
    });
    jest.spyOn(Linking, 'canOpenURL').mockImplementation(() => {
      throw new Error('Invalid URL: cannot be empty');
    });
    jest.spyOn(Share, 'share').mockImplementation(() => {
      throw new Error('At least one of URL and message is required');
    });
    await expect(DEFAULT_HOST_SERVICES.links.open('')).resolves.toBe(false);
    await expect(DEFAULT_HOST_SERVICES.links.canOpen('')).resolves.toBe(false);
    await expect(DEFAULT_HOST_SERVICES.share.share({})).resolves.toBe(
      'unavailable',
    );
  });

  it('log warnings and errors to the console in development, and drop debug messages', () => {
    const debug = jest.spyOn(console, 'debug').mockImplementation(() => {});
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const {logger} = DEFAULT_HOST_SERVICES;
    logger.debug('list', 'measured', {rows: 3});
    logger.warn('list', 'no key');
    logger.error('list', 'failed', {code: 1});
    expect(debug).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith('[list] no key');
    expect(error).toHaveBeenCalledWith('[list] failed', {code: 1});
  });

  it('answer flag fallbacks, drop analytics, and mark without throwing where performance is missing', () => {
    expect(DEFAULT_HOST_SERVICES.flags.getBool('any', true)).toBe(true);
    expect(DEFAULT_HOST_SERVICES.flags.getString('any', 'x')).toBe('x');
    expect(() =>
      DEFAULT_HOST_SERVICES.analytics.event('e', {a: 1}),
    ).not.toThrow();
    expect(() => DEFAULT_HOST_SERVICES.performance.mark('m')).not.toThrow();
    expect(() =>
      DEFAULT_HOST_SERVICES.performance.measure('m', 'never-marked'),
    ).not.toThrow();
  });
});

describe('HostServicesProvider', () => {
  it('fills the services it names, inherits the rest from above, and reads the defaults with no provider', () => {
    let read!: HostServices;
    const flags = {getBool: () => true, getString: () => 'on'};
    const analytics = {event: jest.fn()};
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <HostServicesProvider services={{flags}}>
          <HostServicesProvider services={{analytics}}>
            <Read onRead={services => (read = services)} />
          </HostServicesProvider>
        </HostServicesProvider>,
      );
    });
    expect(read.flags).toBe(flags);
    expect(read.analytics).toBe(analytics);
    expect(read.links).toBe(DEFAULT_HOST_SERVICES.links);
    act(() => tree.unmount());
    act(() => {
      tree = renderer.create(<Read onRead={services => (read = services)} />);
    });
    expect(read).toBe(DEFAULT_HOST_SERVICES);
    expect(mergeHostServices(DEFAULT_HOST_SERVICES, undefined)).toBe(
      DEFAULT_HOST_SERVICES,
    );
    act(() => tree.unmount());
  });

  it('routes an href with no LinkProvider through the host links, and reports a failed open through the host logger', async () => {
    const open = jest.fn((url: string) =>
      Promise.resolve(url.startsWith('app:')),
    );
    const logger = {debug: jest.fn(), warn: jest.fn(), error: jest.fn()};
    let openURL!: (href: string) => void;
    function Opener() {
      openURL = useOpenURL();
      return <Pressable />;
    }
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <HostServicesProvider
          services={{
            links: {open, canOpen: () => Promise.resolve(true)},
            logger,
          }}>
          <Opener />
        </HostServicesProvider>,
      );
    });
    await act(async () => openURL('app://ok'));
    await act(async () => openURL('https://nobody'));
    expect(open.mock.calls.map(call => call[0])).toEqual([
      'app://ok',
      'https://nobody',
    ]);
    expect(logger.warn).toHaveBeenCalledTimes(1);
    expect(logger.warn).toHaveBeenCalledWith(
      'astryx/link',
      'Could not open https://nobody: nothing handled it',
    );
    act(() => tree.unmount());
  });

  it('reports a host links service that breaks its contract (rejects or throws) instead of leaving it unhandled', async () => {
    const logger = {debug: jest.fn(), warn: jest.fn(), error: jest.fn()};
    const open = jest
      .fn<Promise<boolean>, [string]>()
      .mockImplementationOnce(() => Promise.reject(new Error('router down')))
      .mockImplementationOnce(() => {
        throw new Error('not ready');
      });
    let openURL!: (href: string) => void;
    function Opener() {
      openURL = useOpenURL();
      return null;
    }
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <HostServicesProvider
          services={{
            links: {open, canOpen: () => Promise.resolve(true)},
            logger,
          }}>
          <Opener />
        </HostServicesProvider>,
      );
    });
    await act(async () => openURL('app://a'));
    await act(async () => openURL('app://b'));
    expect(logger.warn.mock.calls).toEqual([
      ['astryx/link', 'Could not open app://a: router down'],
      ['astryx/link', 'Could not open app://b: not ready'],
    ]);
    act(() => tree.unmount());
  });
});
