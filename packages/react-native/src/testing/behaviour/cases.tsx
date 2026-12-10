// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The first behaviour contract cases: navigation, back, presentation and insets, each pinning a bug that shipped (its
 * `guards`). Written once against the public API (./fixtures.tsx) and run on the Simulator; see
 * platform/src/testing/behaviour/types.ts for the driver and the host steps.
 */
import React from 'react';
import {Dimensions, Text} from 'react-native';
import {
  BehaviourProbe,
  record,
} from '../../../platform/src/testing/behaviour/runtime';
import {recordFrames} from '../../../platform/src/testing/frameRecorder';
import type {FrameRect} from '../../../platform/src/testing/frameRecorder';
import type {
  BehaviourCase,
  ContractDriver,
  HostWindow,
  Rect,
} from '../../../platform/src/testing/behaviour/types';
import {PresentationHostView} from '../../../platform/src/core';
import {
  ContractApp,
  DrawnApp,
  LATE_LIST_MS,
  LargeTitleApp,
  contractURL,
  selectedTab,
  stackNames,
} from './fixtures';
import type {ContractAppProps, TabList} from './fixtures';

// ---- Helpers ---------------------------------------------------------------------------------------------------------

/** Router-level cases pin the router's state protocol (`protocol:AstryxRouter`, its `RouterStateRevision` in contracts.json). */
const ROUTER: BehaviourCase['contract'] = {
  name: 'AstryxRouter',
  kind: 'protocol',
  revision: 1,
};

/** Transitions settle within this (wall time). */
const SETTLE_MS = 700;

function check(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

const near = (a: number, b: number, tolerance = 1): boolean =>
  Math.abs(a - b) <= tolerance;
const show = (rect: Rect | null): string =>
  rect
    ? `{x ${rect.x}, y ${rect.y}, w ${rect.width}, h ${rect.height}}`
    : 'null';

const root = (d: ContractDriver): unknown => d.navigation().getRootState();
const names = (d: ContractDriver, tab: keyof TabList): string[] =>
  stackNames(root(d), tab);
const current = (d: ContractDriver): string | undefined =>
  d.navigation().getCurrentRoute()?.name;

async function mountApp(
  d: ContractDriver,
  props: ContractAppProps = {},
): Promise<void> {
  await d.mount(<ContractApp {...props} />);
  await d.waitFor(() => d.probe('screen-Feed') !== undefined, {
    message: 'the Feed screen mounted',
  });
  await d.wait(SETTLE_MS);
}

async function focused(d: ContractDriver, name: string): Promise<void> {
  await d.waitFor(() => current(d) === name, {
    message: `the focused route became ${name} (is ${String(current(d))})`,
  });
  await d.wait(SETTLE_MS);
}

async function stackIs(
  d: ContractDriver,
  tab: keyof TabList,
  expected: readonly string[],
): Promise<void> {
  await d.waitFor(() => names(d, tab).join('/') === expected.join('/'), {
    message: `${tab}'s stack became [${expected.join(', ')}] (is [${names(d, tab).join(', ')}])`,
  });
}

async function open(
  d: ContractDriver,
  action: string,
  route: string,
): Promise<void> {
  await d.press(`go-${action}`);
  await focused(d, route);
}

/** A rejection's message ('' when the promise resolved). */
async function rejection(work: Promise<unknown>): Promise<string> {
  try {
    await work;
    return '';
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

type ScreenValue = {
  route: string;
  params: unknown;
  insets: {top: number; right: number; bottom: number; left: number};
};

// ---- Navigation -------------------------------------------------------------------------------------------------------

const navigation: BehaviourCase[] = [
  {
    id: 'nav.push-pop',
    title:
      'A push adds one card with a back button; a JS pop removes it and unmounts its screen',
    contract: ROUTER,
    guards:
      'L6 router basics: push → onWillShow/onDidShow, pop → onScreenDismissed after the transition',
    async run(d) {
      await mountApp(d);
      await open(d, 'open-article', 'Article');
      d.expect(names(d, 'Home')).toEqual(['Feed', 'Article']);
      d.expect((await d.bars()).backButton).toBe(true);
      await open(d, 'pop', 'Feed');
      d.expect(names(d, 'Home')).toEqual(['Feed']);
      await d.waitFor(() => d.probe('screen-Article') === undefined, {
        message: 'the popped Article screen unmounted',
      });
    },
  },
  {
    id: 'nav.tab-switch-keeps-stack',
    title: "Switching tabs keeps each tab's own stack",
    contract: ROUTER,
    guards: 'F2 back-after-tab-switch',
    async run(d) {
      await mountApp(d);
      await open(d, 'open-article', 'Article');
      await d.press('tab-Search');
      await focused(d, 'Query');
      await open(d, 'open-result', 'Result');
      await d.press('tab-Home');
      await focused(d, 'Article');
      d.expect(names(d, 'Home')).toEqual(['Feed', 'Article']);
      await d.press('tab-Search');
      await focused(d, 'Result');
      d.expect(names(d, 'Search')).toEqual(['Query', 'Result']);
    },
  },
  {
    id: 'nav.reselect-pops-to-root',
    title: "Re-selecting the selected tab pops that tab's stack to its root",
    contract: {name: 'AstryxTabsHost', revision: 1},
    guards: 'F2 reselect (navhost reselect_pop)',
    async run(d) {
      await mountApp(d);
      await open(d, 'open-article', 'Article');
      await open(d, 'open-comments', 'Comments');
      await d.press('tab-Home');
      await stackIs(d, 'Home', ['Feed']);
      await focused(d, 'Feed');
    },
  },
  {
    id: 'nav.deep-link-into-other-tab',
    title:
      'A link into an unselected tab opens over its initial screen; back walks that stack; the other tab is untouched',
    contract: ROUTER,
    guards: 'F2 deep link: never a stale or reset tab',
    async run(d) {
      await mountApp(d);
      await open(d, 'open-article', 'Article');
      await d.openURL(contractURL('search/result/abc'));
      await focused(d, 'Result');
      d.expect(selectedTab(root(d))).toBe('Search');
      d.expect(names(d, 'Search')).toEqual(['Query', 'Result']);
      d.expect(d.probe<ScreenValue>('screen-Result')?.params).toEqual({
        q: 'abc',
      });
      d.expect(names(d, 'Home')).toEqual(['Feed', 'Article']);
      await d.back();
      await focused(d, 'Query');
      await d.press('tab-Home');
      await focused(d, 'Article');
      d.expect(names(d, 'Home')).toEqual(['Feed', 'Article']);
    },
  },
  {
    id: 'nav.deep-link-pops-to-existing',
    title:
      'A link to a screen already in the stack pops back to it instead of pushing a duplicate',
    contract: ROUTER,
    guards: 'linking-pop (L6 linking fix; F2 447f4237c)',
    async run(d) {
      await mountApp(d);
      await open(d, 'open-article', 'Article');
      await open(d, 'open-comments', 'Comments');
      await d.openURL(contractURL('home/article/1'));
      await stackIs(d, 'Home', ['Feed', 'Article']);
      await focused(d, 'Article');
      d.expect(d.probe<ScreenValue>('screen-Article')?.params).toEqual({
        id: '1',
      });
    },
  },
  {
    id: 'nav.bad-deep-link-falls-back',
    title:
      'A link the config cannot parse opens nothing: launch falls back to the initial state, later links still work',
    contract: ROUTER,
    guards:
      'audit 5 #2 (bcd817bc4 "a bad deep link never hangs or crashes launch")',
    async run(d) {
      await mountApp(d, {initialURL: contractURL('home/article/%E0%A4%A')});
      d.expect(names(d, 'Home')).toEqual(['Feed']);
      await d.openURL(contractURL('home/article/%E0%A4%A'));
      await d.wait(SETTLE_MS);
      check(
        d.probe('screen-Feed') !== undefined,
        'the app stayed up after a bad link (the Feed probe is gone)',
      );
      d.expect(names(d, 'Home')).toEqual(['Feed']);
      await d.openURL(contractURL('home/article/7'));
      await focused(d, 'Article');
      d.expect(d.probe<ScreenValue>('screen-Article')?.params).toEqual({
        id: '7',
      });
    },
  },
  {
    id: 'nav.prevent-remove-blocks-back',
    title:
      'usePreventRemove holds the screen against the back button and the back swipe, and reports the attempt',
    contract: ROUTER,
    guards:
      'usePreventRemove (backAction / onBackPrevented; audit 5 #4 cbca496d8)',
    async run(d) {
      await mountApp(d);
      await open(d, 'open-draft', 'Draft');
      await d.back();
      await d.wait(SETTLE_MS);
      d.expect(current(d)).toBe('Draft');
      d.expect(d.events('prevented').length).toBeGreaterThanOrEqual(1);
      await d.edgeSwipe('leading');
      await d.wait(SETTLE_MS);
      d.expect(current(d)).toBe('Draft');
      d.expect(names(d, 'Home')).toEqual(['Feed', 'Draft']);
    },
  },
  {
    id: 'nav.prevent-remove-permits-back',
    title: 'Once the guard is released, back pops the screen with no refusal',
    contract: ROUTER,
    guards:
      'usePreventRemove release (a stale guard must not keep blocking; audit 5 #4)',
    async run(d) {
      await mountApp(d);
      await open(d, 'open-draft', 'Draft');
      await d.press('go-release-guard');
      await d.waitFor(
        () =>
          (
            d.probe<ScreenValue>('screen-Draft')?.params as
              {isGuarded?: boolean} | undefined
          )?.isGuarded === false,
        {message: 'the guard released'},
      );
      await d.wait(SETTLE_MS);
      await d.back();
      await focused(d, 'Feed');
      d.expect(names(d, 'Home')).toEqual(['Feed']);
      d.expect(d.events('prevented')).toEqual([]);
    },
  },
];

// ---- Back --------------------------------------------------------------------------------------------------------------

const back: BehaviourCase[] = [
  {
    id: 'back.native-back-pops-one',
    title: 'The native back button pops exactly one screen',
    contract: {name: 'AstryxStackHost', revision: 1},
    guards: 'one onNativePop per back (nav-stack-push-pop)',
    async run(d) {
      await mountApp(d);
      await open(d, 'open-article', 'Article');
      await open(d, 'open-comments', 'Comments');
      await d.back();
      await focused(d, 'Article');
      await d.wait(SETTLE_MS);
      d.expect(names(d, 'Home')).toEqual(['Feed', 'Article']);
    },
  },
  {
    id: 'back.root-has-no-back',
    title:
      "No stack root shows a Back button: a tab's stack root, another tab's root, a stack-less tab",
    contract: {name: 'AstryxStackScreen', revision: 1},
    guards:
      'f0ca89e25 / 760932feb (UIKit 26 showed a dead Back on every tab root: backAction on a root)',
    async run(d) {
      await mountApp(d);
      d.expect((await d.bars()).backButton).toBe(false);
      d.expect(await rejection(d.back())).toContain('no-back');
      await d.press('tab-Search');
      await focused(d, 'Query');
      d.expect((await d.bars()).backButton).toBe(false);
      await d.press('tab-Inbox');
      await focused(d, 'Inbox');
      d.expect((await d.bars()).backButton).toBe(false);
      await d.press('tab-Home');
      await focused(d, 'Feed');
      await open(d, 'open-article', 'Article');
      d.expect((await d.bars()).backButton).toBe(true);
    },
  },
  ...(['ltr', 'rtl'] as const).map((direction): BehaviourCase => ({
    id:
      direction === 'ltr'
        ? 'back.pager-page1-swipe-pops-legacy'
        : 'back.pager-page1-swipe-pops-rtl',
    title: `A back swipe on a pager's first page pops the screen (legacy isBackSwipeAllowed, ${direction === 'ltr' ? 'left to right' : 'right to left'})`,
    contract: {name: 'AstryxGestureOwnerView', revision: 1},
    // The full-width content back swipe exists from iOS 26 (below it only the edge pan pops; fullScreenGestureEnabled).
    minimumOS: {ios: 26},
    guards:
      direction === 'ltr'
        ? 'F1 G3 (legacy boolean pager: page 1 hands the back swipe to the stack; e933e6613)'
        : 'F1 b51e5100a (Fabric mirrors right-to-left scroll views; page 1 is the leading edge)',
    ...(direction === 'rtl' ? {layoutDirection: 'rtl' as const} : null),
    async run(d) {
      await mountApp(d);
      await open(d, 'open-pager', 'PagerPage');
      d.expect(d.probe('pager')).toBe(1);
      await d.swipe('pager', 'back');
      await focused(d, 'Feed');
      d.expect(names(d, 'Home')).toEqual(['Feed']);
    },
  })),
];

// ---- Presentation ------------------------------------------------------------------------------------------------------

async function frameOf(d: ContractDriver, testID: string): Promise<Rect> {
  const native = await d.host<Rect | null>({do: 'nativeFrame', testID});
  check(native !== null, `the host found no view ${testID}`);
  return native!;
}

/** The held sheet: the presentation host itself, `canDismiss` false, recording every attempt's reason. */
function HeldSheet(): React.JSX.Element {
  const {width, height} = Dimensions.get('window');
  return (
    <PresentationHostView
      kind="pageSheet"
      isPresented
      isModal
      canDismiss={false}
      estimatedSize={{width, height}}
      onPresented={() => record('presented', true)}
      onDismissAttempt={event =>
        record('dismissAttempt', event.reason ?? 'swipe')
      }
      onUserDismiss={event => record('userDismiss', event.reason)}
      onDismissed={() => record('dismissed', true)}>
      <BehaviourProbe testID="held-sheet" style={{flex: 1}}>
        <Text accessibilityRole="header">Held</Text>
      </BehaviourProbe>
    </PresentationHostView>
  );
}

const presentation: BehaviourCase[] = [
  {
    id: 'presentation.full-screen-covers-window',
    title:
      'A fullScreenModal pushed from inside a tab covers the whole window, tab bar included',
    contract: {name: 'AstryxPresentationHost', revision: 1},
    guards:
      'full-screen kinds presented as sheets (presentation revision 1); the tab bar must not stay hittable',
    async run(d) {
      await mountApp(d);
      d.expect((await d.bars()).tabBarHittable).toBe(true);
      await open(d, 'open-fullscreen', 'FullScreen');
      const win: HostWindow = await d.window();
      const frame = await frameOf(d, 'screen-FullScreen');
      check(
        near(frame.x, 0) &&
          near(frame.y, 0) &&
          near(frame.width, win.width) &&
          near(frame.height, win.height),
        `the full-screen modal covers the window ${win.width}x${win.height}: its frame is ${show(frame)}`,
      );
      d.expect((await d.bars()).tabBarHittable).toBe(false);
      await open(d, 'close', 'Feed');
      d.expect((await d.bars()).tabBarHittable).toBe(true);
    },
  },
  {
    id: 'presentation.page-and-form-sheet',
    title:
      "A page sheet and a detent sheet (large and medium) are cards below the top; their content reads the window's inset only on the edges the sheet reaches",
    contract: {name: 'AstryxPresentationHost', revision: 1},
    guards:
      'L1c presentation kinds (modal → pageSheet, formSheet → sheet); sheet content insets from the presentation, never the presenter (fabd68a3 fix/sheet-header-overlay: top 0, a side or the bottom only where the frame reaches the window edge)',
    async run(d) {
      await mountApp(d);
      const win = await d.window();
      // Every sheet is measured before the case judges, so one run reports each sheet's frame and insets.
      const problems: string[] = [];
      for (const [action, name] of [
        ['open-pagesheet', 'PageSheet'],
        ['open-formsheet', 'FormSheet'],
        ['open-formsheet-medium', 'FormSheetMedium'],
      ] as const) {
        await open(d, action, name);
        const frame = await frameOf(d, `screen-${name}`);
        if (!(
          frame.y > 0 &&
          frame.y + frame.height <= win.height + 1 &&
          frame.height < win.height
        ))
          problems.push(
            `${name} is not a card below the top of the ${win.width}x${win.height} window: its frame is ${show(frame)}`,
          );
        const reaches = {
          bottom: frame.y + frame.height >= win.height - 1,
          left: frame.x <= 1,
          right: frame.x + frame.width >= win.width - 1,
        };
        const expected = {
          top: 0,
          bottom: reaches.bottom ? win.insets.bottom : 0,
          left: reaches.left ? win.insets.left : 0,
          right: reaches.right ? win.insets.right : 0,
        };
        const insets = d.probe<ScreenValue>(`screen-${name}`)?.insets;
        if (
          insets === undefined ||
          !(['top', 'right', 'bottom', 'left'] as const).every(edge =>
            near(insets[edge], expected[edge], 0.5),
          )
        )
          problems.push(
            `${name} (frame ${show(frame)}) reads insets ${JSON.stringify(insets)}, expected ${JSON.stringify(expected)}`,
          );
        await open(d, 'close', 'Feed');
      }
      check(problems.length === 0, problems.join('; '));
    },
  },
  {
    id: 'presentation.modal-in-tab-covers-tab-bar',
    title:
      "A modal route inside a tab covers the tab bar while presented and leaves the tab's stack as it was",
    contract: {name: 'AstryxPresentationHost', revision: 1},
    guards:
      'a modal presented from a tab must block the tab bar (Duo script l9/duo-modal-app-tabs covers Duo only)',
    async run(d) {
      await mountApp(d);
      await open(d, 'open-pagesheet', 'PageSheet');
      d.expect((await d.bars()).tabBarHittable).toBe(false);
      await open(d, 'close', 'Feed');
      d.expect((await d.bars()).tabBarHittable).toBe(true);
      d.expect(names(d, 'Home')).toEqual(['Feed']);
      d.expect(selectedTab(root(d))).toBe('Home');
    },
  },
  {
    id: 'presentation.dismiss-attempt-reason',
    title:
      'A held sheet (canDismiss false) resists a swipe and the accessibility escape, reporting each attempt with its reason',
    contract: {name: 'AstryxPresentationHost', revision: 1},
    guards:
      'onDismissAttempt reason swipe/escape (native host revision 2; presentation-rev2-escape-page-sheet, native-sheet-resist)',
    async run(d) {
      await d.mount(<HeldSheet />);
      await d.waitFor(() => d.events('presented').length > 0, {
        message: 'the held sheet presented',
      });
      await d.wait(SETTLE_MS);
      await d.host({do: 'swipeDown', testID: 'held-sheet'});
      await d.waitFor(() => d.events('dismissAttempt').includes('swipe'), {
        message: 'a swipe attempt was reported',
      });
      await d.host({do: 'accessibilityEscape'});
      await d.waitFor(() => d.events('dismissAttempt').includes('escape'), {
        message: 'an escape attempt was reported',
      });
      await d.wait(SETTLE_MS);
      d.expect(d.events('userDismiss')).toEqual([]);
      d.expect(d.events('dismissed')).toEqual([]);
    },
  },
];

// ---- Insets ------------------------------------------------------------------------------------------------------------

/** The screen's usable area (its native frame less the insets it reads) avoids the window's side insets. */
async function checkSideInsets(d: ContractDriver): Promise<void> {
  const win = await d.window();
  check(
    win.insets.left + win.insets.right > 0,
    `the device has side insets here (window insets ${JSON.stringify(win.insets)})`,
  );
  const frame = await frameOf(d, 'screen-Feed');
  const insets = d.probe<ScreenValue>('screen-Feed')!.insets;
  const left = frame.x + insets.left;
  const right = frame.x + frame.width - insets.right;
  check(
    left >= win.insets.left - 1,
    `content starts at x ${left}, inside the left inset ${win.insets.left} (frame ${show(frame)}, screen insets ${JSON.stringify(insets)})`,
  );
  check(
    right <= win.width - win.insets.right + 1,
    `content ends at x ${right}, inside the right inset (window ${win.width}, inset ${win.insets.right})`,
  );
  const contentWidth = d.probe<number>('content-width');
  check(
    contentWidth !== undefined && near(contentWidth, right - left),
    `useContentWidth ${String(contentWidth)} equals the usable width ${right - left}`,
  );
}

const insets: BehaviourCase[] = [
  {
    id: 'insets.drawn-header-top-inset',
    title:
      "Under the drawn fallback's large-title header, useScreenInsets().top includes the header, so content padded by it takes taps",
    contract: ROUTER,
    guards:
      'drawn header top inset (the inset stayed at the status bar, buttons sat under the drawn header fix)',
    async run(d) {
      await d.mount(<DrawnApp />);
      await d.waitFor(() => d.probe('screen-Feed') !== undefined, {
        message: 'the Feed screen mounted',
      });
      await d.wait(SETTLE_MS);
      const win = await d.window();
      const top = d.probe<ScreenValue>('screen-Feed')!.insets.top;
      check(
        top > win.insets.top + 20,
        `useScreenInsets().top ${top} includes the drawn header (the window's top inset is ${win.insets.top})`,
      );
      await open(d, 'open-article', 'Article');
    },
  },
  {
    id: 'insets.opaque-bar-content-below',
    title:
      'Below an opaque bar the content starts at the bar’s bottom and useScreenInsets().top is 0',
    contract: {name: 'AstryxStackScreen', revision: 1},
    guards:
      'L1a opaque-bar layout + topBarBottom (revision 4: 9eedb6e26; F2 ef9bbfffc)',
    async run(d) {
      await mountApp(d);
      await open(d, 'open-opaque', 'OpaqueBar');
      const bars = await d.bars();
      check(bars.navBar !== null, 'the opaque screen shows a navigation bar');
      const barBottom = bars.navBar!.y + bars.navBar!.height;
      const top = await frameOf(d, 'opaque-content-top');
      check(
        near(top.y, barBottom),
        `the content's first row is at y ${top.y}, the bar's bottom at ${barBottom}`,
      );
      d.expect(d.probe<ScreenValue>('screen-OpaqueBar')?.insets.top).toBe(0);
    },
  },
  {
    id: 'insets.measure-in-window-matches-native',
    title:
      'measureInWindow inside an opaque-bar screen and inside a sheet equals the native frame',
    contract: {name: 'AstryxStackScreen', revision: 1},
    guards:
      'the shadow-node origin bug (79e83db8c: measures inside an opaque-bar screen or a sheet were short by the bar / the sheet origin)',
    async run(d) {
      await mountApp(d);
      for (const [action, route, target] of [
        ['open-opaque', 'OpaqueBar', 'opaque-measure-target'],
        ['open-formsheet', 'FormSheet', 'FormSheet-measure-target'],
      ] as const) {
        await open(d, action, route);
        const {window, native} = await d.frame(target);
        check(
          window !== null && native !== null,
          `${target}: both frames read (window ${show(window)}, native ${show(native)})`,
        );
        check(
          near(window!.x, native!.x) &&
            near(window!.y, native!.y) &&
            near(window!.width, native!.width) &&
            near(window!.height, native!.height),
          `${target}: measureInWindow ${show(window)} equals the native frame ${show(native)}`,
        );
        if (route === 'OpaqueBar') await d.back();
        else await d.press('go-close');
        await focused(d, 'Feed');
      }
    },
  },
  {
    id: 'insets.side-insets-landscape-notch',
    title:
      "In landscape on a notched iPhone the screen's content avoids the side insets and useContentWidth is the usable width",
    contract: {name: 'AstryxStackScreen', revision: 1},
    guards: 'safeAreaEdges left/right + useContentWidth (side insets)',
    device: 'iphone-17-pro',
    orientation: 'landscape',
    async run(d) {
      await mountApp(d);
      await checkSideInsets(d);
    },
  },
  {
    id: 'insets.side-insets-duo-column',
    title:
      "On iPhone Duo's inner screen held sideways the screen's content avoids the vertical bar's column and useContentWidth is the usable width",
    contract: {name: 'AstryxStackScreen', revision: 1},
    guards:
      'Duo vertical bar column (DUO_VERTICAL_BARS: the inner screen sideways moves the bars to a side column) + useContentWidth (content width)',
    device: 'iphone-duo-inner',
    orientation: 'landscape',
    async run(d) {
      await mountApp(d);
      await checkSideInsets(d);
    },
  },
];

// ---- Large-title arrival ----------------------------------------------------------------------------------------------

/**
 * The first-show large title (L1a afbab4993 + 7307758e; AstryxStackScreen revision 5, iOS): tonight's Home and Chat
 * arrived with their first frame overscrolled under the header search row (the large title stretched and clipped, the
 * list low) until the person scrolled. At rest the bar shows the large title expanded, the router's search row sits at
 * the bar's bottom and the first row right under it; a late check proves nothing moves after the settle.
 */
const FIRST_SHOW: BehaviourCase['contract'] = {
  name: 'AstryxStackScreen',
  revision: 1,
};
const FIRST_SHOW_GUARD =
  'tonight’s Home/Chat first frame overscrolled under the header search row (L1a afbab4993, 7307758e; AstryxStackScreen r5)';
/** An expanded large-title bar is the compact bar plus the title row (44 + 52 pt on iPhone); a collapsed one is 44–54. */
const EXPANDED_BAR_MIN = 80;
/** How long a late look waits after the settle: past the screen's delayed first-show checks. */
const LATE_LOOK_MS = 1200;

type ArrivalGeometry = {bar: Rect; search: Rect; row: Rect};

/** The bar, the focused screen's header search row and the screen's first row, as the host lays them out now. */
async function arrivalGeometry(
  d: ContractDriver,
  rowID: string,
): Promise<ArrivalGeometry> {
  const key = d.navigation().getCurrentRoute()?.key;
  check(key !== undefined, 'a focused route');
  const bars = await d.bars();
  check(bars.navBar !== null, 'the screen shows a navigation bar');
  return {
    bar: bars.navBar!,
    search: await frameOf(d, `astryx-header-search:${key}`),
    row: await frameOf(d, rowID),
  };
}

/** Asserts the arrival rest: the large title expanded, the search row at the bar's bottom, the first row right under it. */
async function atRest(
  d: ContractDriver,
  rowID: string,
  when: string,
): Promise<ArrivalGeometry> {
  const g = await arrivalGeometry(d, rowID);
  const barBottom = g.bar.y + g.bar.height;
  check(
    g.bar.height >= EXPANDED_BAR_MIN,
    `${when}: the large title is expanded (bar ${show(g.bar)}, at least ${EXPANDED_BAR_MIN} pt tall)`,
  );
  check(
    near(g.search.y, barBottom),
    `${when}: the search row sits at the bar's bottom ${barBottom} (row ${show(g.search)})`,
  );
  check(
    near(g.row.y, g.search.y + g.search.height),
    `${when}: the first row starts right under the search row at ${g.search.y + g.search.height}, not overscrolled (row ${show(g.row)})`,
  );
  return g;
}

/** At rest after the settle, and still there (to the half point) a late look later: no late jump. */
async function arrivesAtRest(
  d: ContractDriver,
  rowID: string,
): Promise<ArrivalGeometry> {
  await d.wait(SETTLE_MS);
  const settled = await atRest(d, rowID, 'the first settled frame');
  await d.wait(LATE_LOOK_MS);
  const late = await atRest(d, rowID, 'a late look');
  check(
    near(late.row.y, settled.row.y, 0.5) &&
      near(late.bar.height, settled.bar.height, 0.5),
    `no late jump: the first row moved from ${show(settled.row)} to ${show(late.row)}, the bar from ${show(settled.bar)} to ${show(late.bar)}`,
  );
  return late;
}

const largeTitle: BehaviourCase[] = [
  {
    id: 'nav.large-title-first-arrival',
    title:
      "A stack's first screen under a large title and the header search row arrives at rest, expanded, and stays",
    contract: FIRST_SHOW,
    guards: FIRST_SHOW_GUARD,
    async run(d) {
      await d.mount(<LargeTitleApp />);
      await d.waitFor(() => d.probe('screen-Arrival') !== undefined, {
        message: 'the Arrival screen mounted',
      });
      await arrivesAtRest(d, 'arrival-row-0');
    },
  },
  {
    id: 'nav.large-title-first-arrival-late-list',
    title:
      'The same with a virtualized SectionList whose scroll view registers after the screen appeared',
    contract: FIRST_SHOW,
    guards: `${FIRST_SHOW_GUARD}: a re-registered scroll view keeps the screen's decision (7307758e)`,
    async run(d) {
      await d.mount(<LargeTitleApp root="late-list" />);
      await d.waitFor(
        () => d.probe<{ready: boolean}>('screen-ArrivalList')?.ready === true,
        {timeoutMs: LATE_LIST_MS + 5000, message: 'the late list mounted'},
      );
      await arrivesAtRest(d, 'list-row-0');
    },
  },
  {
    id: 'nav.large-title-pushed-arrival',
    title:
      'A pushed screen under a large title and the header search row arrives at rest too (unchanged by the first-show fix)',
    contract: FIRST_SHOW,
    guards: `${FIRST_SHOW_GUARD}: pushed screens already arrived at rest; the fix is bounded to a stack's first screen`,
    async run(d) {
      await d.mount(<LargeTitleApp />);
      await d.waitFor(() => d.probe('screen-Arrival') !== undefined, {
        message: 'the Arrival screen mounted',
      });
      await d.wait(SETTLE_MS);
      await open(d, 'open-pushed', 'Pushed');
      await arrivesAtRest(d, 'pushed-row-0');
      d.expect((await d.bars()).backButton).toBe(true);
    },
  },
  {
    id: 'nav.large-title-arrival-scrolled',
    title:
      'A person who scrolls while the first screen arrives keeps their place (no late jump), and the top is the same rest',
    contract: FIRST_SHOW,
    guards: `${FIRST_SHOW_GUARD}: the person's first pan ends the nudge and the settle (7307758e)`,
    async run(d) {
      await d.mount(<LargeTitleApp />);
      await d.waitFor(() => d.probe('screen-Arrival') !== undefined, {
        message: 'the Arrival screen mounted',
      });
      // During arrival: no settle wait before the pan.
      await d.scroll('arrival-scroll', 240);
      await d.wait(SETTLE_MS);
      const scrolled = await arrivalGeometry(d, 'arrival-row-0');
      check(
        scrolled.row.y < scrolled.bar.y + scrolled.bar.height,
        `the pan moved the content up under the bar (row ${show(scrolled.row)}, bar ${show(scrolled.bar)})`,
      );
      await d.wait(LATE_LOOK_MS);
      const late = await arrivalGeometry(d, 'arrival-row-0');
      check(
        near(late.row.y, scrolled.row.y, 0.5),
        `no late jump after the pan: the first row moved from ${show(scrolled.row)} to ${show(late.row)}`,
      );
      // Back past the top: the content bounces to the same rest the arrival shows (the large title re-expands once the
      // pan has crossed the top; a slow bounce gets its time).
      await d.scroll('arrival-scroll', -900);
      await d.waitFor(
        async () => ((await d.bars()).navBar?.height ?? 0) >= EXPANDED_BAR_MIN,
        {
          message: `the large title re-expanded (bar at least ${EXPANDED_BAR_MIN} pt)`,
        },
      );
      await arrivesAtRest(d, 'arrival-row-0');
    },
  },
];

// ---- The header search row's anchor ----------------------------------------------------------------------------------

/**
 * The router's header search row sits flush at the native bar's live bottom (AstryxStackScreen revision 7, iOS:
 * `onBarEdge`, L6's bar-edge seam): through the large title's collapse, UIKit's snap and the expand on the way back,
 * under every text size. Build 52 (iOS 26.2 cloud sweep): the bar holds expanded for ~55 pt of travel, then snaps
 * 168 → 116, and the offset-based row left gaps and sat raised after a return to the top.
 */
const BAR_EDGE: BehaviourCase['contract'] = {
  name: 'AstryxStackScreen',
  revision: 1,
};
const ANCHOR_GUARD =
  'build 54 guard; build 52 cloud sweep (iOS 26.2): the header search row drifted from the bar’s bottom through the collapse and UIKit’s snap, and stayed raised after scrolling back to the top (L6 bar-edge seam 410629f87; AstryxStackScreen r7 onBarEdge)';
/** One settled step of the sweep: a person's pan of this many points (beyond the pan's touch slop of ~10–16 pt). */
const SWEEP_STEP = 30;
/** Steps after the title collapsed, to cover the compact bar too. */
const SWEEP_TAIL = 2;
/** A collapsed (compact) bar on iPhone is 44–54 pt tall; anything taller still holds the large title. */
const COMPACT_BAR_MAX = 60;

async function rowAndBar(d: ContractDriver): Promise<{bar: Rect; row: Rect}> {
  const key = d.navigation().getCurrentRoute()?.key;
  check(key !== undefined, 'a focused route');
  const bars = await d.bars();
  check(bars.navBar !== null, 'the screen shows a navigation bar');
  return {
    bar: bars.navBar!,
    row: await frameOf(d, `astryx-header-search:${key}`),
  };
}

/** The row's top is the bar's live bottom (±1 pt): no gap where content could show between them, no overlap. */
function flush(where: string, bar: Rect, row: Rect): void {
  const bottom = bar.y + bar.height;
  check(
    near(row.y, bottom),
    `${where}: the search row ${show(row)} sits at the bar's bottom ${bottom} (bar ${show(bar)})`,
  );
}

/**
 * Settled pans from rest until the title has collapsed (and a little past it), the row flush after every one. With
 * `minFontScale`, the run first proves its launch text size took effect (a runner that ignored it would rerun the
 * default sweep and pass for nothing).
 */
/** The longest pan the sweep doubles to after snap-backs (a step bound). */
const SWEEP_STEP_MAX = 240;
/** How many drawn frames the row may trail the bar by during motion (build 55's accepted event-driven follow; 0 once same-frame). */
const TRAIL_FRAMES = 1;
/** Frames the recorder may miss the search row on while the bar shows (a frame captured mid-mount); more fails snap-frames. */
const ROW_MISSING_FRAMES_MAX = 3;

/** Rounded to 0.01 pt, for readable report series. */
const round2 = (value: number): number => Math.round(value * 100) / 100;

async function sweep(d: ContractDriver, minFontScale?: number): Promise<void> {
  await d.mount(<LargeTitleApp searchHides={false} />);
  await d.waitFor(() => d.probe('screen-Arrival') !== undefined, {
    message: 'the Arrival screen mounted',
  });
  if (minFontScale !== undefined) {
    const fontScale = d.probe<{fontScale: number}>('screen-Arrival')!.fontScale;
    check(
      fontScale >= minFontScale,
      `the launch text size took effect: font scale ${fontScale}, at least ${minFontScale} (the runner applies contentSizeCategory)`,
    );
  }
  await d.wait(SETTLE_MS);
  const rest = await rowAndBar(d);
  check(
    rest.bar.height >= EXPANDED_BAR_MIN,
    `at rest the large title is expanded (bar ${show(rest.bar)})`,
  );
  flush('at rest', rest.bar, rest.row);
  // A classic (pre-26) large title snaps open or closed when a pan settles between the two, so a short pan can land back
  // where it started (the content offset unchanged): then the next pan is twice as long, up to SWEEP_STEP_MAX (the
  // settled states are checked either way; no version guard). iOS 26's expanded hold moves the offset, so it never doubles.
  let tail = 0;
  let dy = SWEEP_STEP;
  let panned = 0;
  let before = (await d.scrollOffset('arrival-scroll')).y;
  for (let step = 1; step <= 24 && tail <= SWEEP_TAIL; step += 1) {
    await d.scroll('arrival-scroll', dy);
    panned += dy;
    await d.wait(SETTLE_MS);
    const now = await rowAndBar(d);
    flush(
      `after step ${step} (${panned} pt of pans, this one ${dy} pt)`,
      now.bar,
      now.row,
    );
    const offset = (await d.scrollOffset('arrival-scroll')).y;
    if (now.bar.height <= COMPACT_BAR_MAX) tail += 1;
    else if (Math.abs(offset - before) <= 1)
      dy = Math.min(dy * 2, SWEEP_STEP_MAX);
    before = offset;
  }
  check(
    tail > 0,
    `the sweep reached the compact bar within 24 steps (${panned} pt of pans from ${SWEEP_STEP} pt, doubling after a snap back)`,
  );
}

const anchor: BehaviourCase[] = [
  {
    id: 'nav.search-row-anchor-sweep',
    title:
      "The header search row sits flush at the bar's live bottom at every settled step of the large title's collapse",
    contract: BAR_EDGE,
    guards: ANCHOR_GUARD,
    timeoutMs: 60000,
    run: d => sweep(d),
  },
  {
    id: 'nav.search-row-anchor-ax',
    title:
      'The same at the largest accessibility text size (a taller large title)',
    contract: BAR_EDGE,
    guards: `${ANCHOR_GUARD}: the offset arithmetic missed the large title's real travel under Dynamic Type`,
    contentSizeCategory: 'AX-XXXL',
    timeoutMs: 60000,
    // AX-XXXL body text is 53 pt against Large's 17 (font scale ≈ 3.1); 2 leaves room for a runner's rounding.
    run: d => sweep(d, 2),
  },
  {
    id: 'nav.search-row-anchor-snap',
    title:
      'A pan released mid-collapse lets UIKit snap the bar to one of its two heights, with the row flush at the final edge',
    contract: BAR_EDGE,
    guards: `${ANCHOR_GUARD}: UIKit's snap (Simulator)`,
    async run(d) {
      await d.mount(<LargeTitleApp searchHides={false} />);
      await d.waitFor(() => d.probe('screen-Arrival') !== undefined, {
        message: 'the Arrival screen mounted',
      });
      await d.wait(SETTLE_MS);
      const rest = await rowAndBar(d);
      // Inside the snap zone: past the pan's slop, short of the ~55 pt the bar holds before it snaps.
      for (const dy of [45, 80]) {
        await d.scroll('arrival-scroll', dy);
        await d.wait(SETTLE_MS);
        const now = await rowAndBar(d);
        const expanded = near(now.bar.height, rest.bar.height);
        check(
          expanded || now.bar.height <= COMPACT_BAR_MAX,
          `after a ${dy} pt pan the bar rests expanded (${rest.bar.height}) or compact (≤ ${COMPACT_BAR_MAX}), never between: bar ${show(now.bar)}`,
        );
        flush(`after the ${dy} pt pan's snap`, now.bar, now.row);
        await d.scroll('arrival-scroll', -600);
        await d.waitFor(
          async () =>
            near((await d.bars()).navBar?.height ?? 0, rest.bar.height),
          {message: 'the bar expanded again'},
        );
      }
    },
  },
  {
    id: 'nav.search-row-anchor-snap-frames',
    title:
      "Through a released pan and UIKit's snap, the search row follows the bar's live bottom on every drawn frame (at most one frame behind) and rests flush",
    contract: BAR_EDGE,
    // Known gap (accepted): the follow is event-driven, so during motion the row may trail the bar by one frame
    // (iOS 27 Simulator: exactly one, ending flush). Same-frame follow is later work;
    // then drop TRAIL_FRAMES to 0.
    guards: `${ANCHOR_GUARD}: between settled steps (the frame recorder, Debug builds; a runner without it fails as unsupported)`,
    timeoutMs: 60000,
    async run(d) {
      await d.mount(<LargeTitleApp searchHides={false} />);
      await d.waitFor(() => d.probe('screen-Arrival') !== undefined, {
        message: 'the Arrival screen mounted',
      });
      await d.wait(SETTLE_MS);
      const key = d.navigation().getCurrentRoute()?.key;
      check(key !== undefined, 'a focused route');
      const rowID = `astryx-header-search:${key}`;
      // Each snap-zone pan starts from the expanded bar (the 45 pt one snaps it closed), so -600 pt reopens it between them.
      for (const dy of [45, -600, 80, -600]) {
        const offsetBefore = (await d.scrollOffset('arrival-scroll')).y;
        const samples = await recordFrames(
          [rowID],
          () => d.scroll('arrival-scroll', dy),
          {settleMs: SETTLE_MS},
        );
        const offsetAfter = (await d.scrollOffset('arrival-scroll')).y;
        // The pan happened (a driver that fails to pan must not pass with every frame at rest).
        check(
          Math.abs(offsetAfter - offsetBefore) >= 5,
          `the ${dy} pt pan moved the content (offset ${offsetBefore} → ${offsetAfter})`,
        );
        // The series, for the report: where the bar's bottom and the row's top went over the pan.
        const edges = samples.flatMap(sample => {
          const row = sample.frames[rowID];
          return sample.navBar && row
            ? [
                {
                  t: Math.round(sample.t),
                  barBottom: round2(sample.navBar.y + sample.navBar.height),
                  rowTop: round2(row.y),
                },
              ]
            : [];
        });
        record('snapFrames', {
          dy,
          offsetBefore,
          offsetAfter,
          samples: samples.length,
          first: edges[0] ?? null,
          last: edges[edges.length - 1] ?? null,
          changes: edges.filter(
            (edge, i) =>
              i === 0 ||
              edge.barBottom !== edges[i - 1]!.barBottom ||
              edge.rowTop !== edges[i - 1]!.rowTop,
          ),
        });
        let compared = 0;
        let rowMissing = 0;
        // The bar's bottom on the last TRAIL_FRAMES + 1 drawn frames (this one last): during motion the row may match any.
        const recentBottoms: number[] = [];
        let last: {bar: FrameRect; row: FrameRect; t: number} | null = null;
        for (const sample of samples) {
          if (sample.navBar === null) {
            recentBottoms.length = 0;
            continue;
          }
          const bottom = sample.navBar.y + sample.navBar.height;
          recentBottoms.push(bottom);
          if (recentBottoms.length > TRAIL_FRAMES + 1) recentBottoms.shift();
          const row = sample.frames[rowID];
          // With searchHides={false} the row never leaves mid-pan: a frame without it counts against the case.
          if (row === null || row === undefined) {
            rowMissing += 1;
            continue;
          }
          const t = Math.round(sample.t);
          if (compared === 0)
            flush(
              `at the start of the ${dy} pt pan (${t} ms)`,
              sample.navBar,
              row,
            );
          else
            check(
              recentBottoms.some(edge => near(row.y, edge)),
              `${t} ms into the ${dy} pt pan: the search row ${show(row)} is at the bar's bottom ${bottom} or, at most ${TRAIL_FRAMES} frame behind, at ${recentBottoms.slice(0, -1).join(', ') || 'none'} (bar ${show(sample.navBar)})`,
            );
          last = {bar: sample.navBar, row, t};
          compared += 1;
        }
        // At rest: strictly flush.
        check(
          last !== null,
          `the ${dy} pt pan ended with the bar and the row on screen`,
        );
        flush(
          `at rest after the ${dy} pt pan (${last!.t} ms)`,
          last!.bar,
          last!.row,
        );
        check(
          compared >= 10,
          `the ${dy} pt pan was compared frame by frame (${compared} frames with the bar and the row, of ${samples.length} samples)`,
        );
        check(
          rowMissing <= ROW_MISSING_FRAMES_MAX,
          `the search row stayed on screen through the ${dy} pt pan (missing on ${rowMissing} frames with the bar showing)`,
        );
      }
    },
  },
  {
    id: 'nav.search-row-anchor-return',
    title:
      'Scrolled well past the collapse and back to the top, the title re-expands and the row is back at rest',
    contract: BAR_EDGE,
    guards: `${ANCHOR_GUARD}: the row stayed raised after scrolling back to the top`,
    async run(d) {
      await d.mount(<LargeTitleApp />);
      await d.waitFor(() => d.probe('screen-Arrival') !== undefined, {
        message: 'the Arrival screen mounted',
      });
      await d.wait(SETTLE_MS);
      await d.scroll('arrival-scroll', 600);
      await d.wait(SETTLE_MS);
      // Only the bar here: with hideWhenScrolling the search row may be hidden under it (or gone) while collapsed.
      const away = (await d.bars()).navBar;
      check(
        away !== null && away.height <= COMPACT_BAR_MAX,
        `600 pt of pan collapsed the title (bar ${show(away)})`,
      );
      await d.scroll('arrival-scroll', -1500);
      await d.waitFor(
        async () => ((await d.bars()).navBar?.height ?? 0) >= EXPANDED_BAR_MIN,
        {
          message: `the large title re-expanded (bar at least ${EXPANDED_BAR_MIN} pt)`,
        },
      );
      await arrivesAtRest(d, 'arrival-row-0');
    },
  },
];

export const BEHAVIOUR_CASES: readonly BehaviourCase[] = [
  ...navigation,
  ...back,
  ...presentation,
  ...insets,
  ...largeTitle,
  ...anchor,
];
