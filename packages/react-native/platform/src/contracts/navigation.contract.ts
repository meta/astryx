// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The navigation hosts' contract (`/host`): each probe is a boolean, and the views are there exactly when the probe says
 * so — a stack host with `Host` and `Screen`, a tabs host with `Host`, `Screen` and `Accessory`.
 */
import type {NavigationHostsApi} from '../navigation/types';
import {jestHarness} from './types';
import type {ContractHarness} from './types';
import {expectComponent} from './shared';

export function describeContract(
  api: NavigationHostsApi,
  harness: ContractHarness = jestHarness(),
): void {
  const {test, expect} = harness;

  test('stack host: the views are there exactly when the probe says so', () => {
    const available = api.isStackHostAvailable();
    expect(typeof available).toBe('boolean');
    const views = api.stackHostViews();
    expect(views !== null).toBe(available);
    if (views === null) {
      return;
    }
    expectComponent(harness, views.Host);
    expectComponent(harness, views.Screen);
  });

  test('tabs host: the views are there exactly when the probe says so', () => {
    const available = api.isTabsHostAvailable();
    expect(typeof available).toBe('boolean');
    const views = api.tabsHostViews();
    expect(views !== null).toBe(available);
    if (views === null) {
      return;
    }
    expectComponent(harness, views.Host);
    expectComponent(harness, views.Screen);
    expectComponent(harness, views.Accessory);
  });
}
