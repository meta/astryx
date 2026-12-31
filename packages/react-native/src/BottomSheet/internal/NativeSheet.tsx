// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The native path of BottomSheet: the content in the platform's own sheet through a PresentationHostProvider host
 * (kind `sheet`; iOS: UIKit's UISheetPresentationController, from the platform package). Not exported.
 * The host draws the container — material (iOS 26 glass on partial heights), radius, grabber, dimming, spring,
 * interactive dismissal and rubber band, scroll-to-expand, keyboard avoidance, the card effect behind a full-height
 * sheet — so nothing here paints a surface. This file owns the content: SurfaceContent's
 * theme text, the name as a heading over the grabber strip, Close (internal/close: drawn for a header-less `info`
 * sheet unless hasCloseButton={false}, trailing in the grabber's strip; otherwise only while a screen reader runs, and
 * for `form` only then), the VoiceOver escape, and a ScrollView (none with the library-internal `bodyLayout="fixed"`:
 * content that scrolls itself, such as a windowed grid, fills the body). Keyboard: UIKit moves the sheet —
 * a `hug` sheet (fit detent) is lifted whole above the keyboard, a `capped`/snap sheet grows to the large detent, a
 * `tall` one stays — so only a sheet whose bottom stays at the window's bottom lets its ScrollView inset for the
 * keyboard (`automaticallyAdjustKeyboardInsets`). On a lifted `hug` sheet that inset was computed before the lift and
 * scrolled the fields out of the visible part (QA-4). Stops: `tall` is the platform's full height, `capped` the drawn budget, `hug` the measured content (the
 * host waits for the first measurement), snap points the same fractions as the drawn sheet (internal/detents).
 * Purpose: only `info` swipes away; `form` and `required` resist the swipe (the host's rubber band); the host's dismiss
 * attempt goes to `onDismissAttempt` (library addition). Library additions too: `header` pinned above the body, `footer`
 * pinned below it in a KeyboardAccessoryView — at rest above the bottom safe-area inset, above the keyboard while one
 * shows (UIKit does not move a tall or grown sheet, so its footer would sit behind the keyboard; a hug sheet UIKit lifts
 * adds nothing: the sheet provides the overlap mode, platform/keyboard), following an interactive dismissal natively
 * through the platform's keyboard dock; the footer's chrome report is inert (a sheet's footer is never the screen's) —
 * `detentIndex` as the host's selected stop (tallest first; the host re-applies a change) and its stop reports as
 * `onDetentChange`. Stacking: a native sheet joins the open-sheet stack; a covered one keeps its own detent
 * (it does not go to the large detent; UIKit dims it, steps a large one back, and tucks a partial one
 * out of view, even under a shorter sheet — iOS 27 simulator). A no-scrim sheet
 * is undimmed and leaves the page interactive. The host stays mounted until it reports the sheet gone.
 * Render-model facts; the platform behaviour is the host's simulator evidence (platform package README).
 */
import {useDismissalWindow} from './dismissalWindow';
import React from 'react';
import {ScrollView, View, useWindowDimensions} from 'react-native';
import type {HostInstance, LayoutChangeEvent} from 'react-native';
import type {RNBaseProps} from '../../contract/base';
import {DIALOG_CONTAINER_INSET} from '../../Dialog/Dialog.styles';
import {SurfaceContent} from '../../Dialog/internal/SurfaceContent';
import {LayerProvider} from '../../Layer/LayerProvider';
import {
  AnchorSettleContext,
  useAnchorSettleSource,
} from '../../internal/anchorSettle';
import {
  PresentedLayerContext,
  useLayerToastConfig,
} from '../../Layer/internal/context';
import {baseTargetProps} from '../../internal/base';
import {KeyboardAccessoryView} from '../../KeyboardAccessoryView/KeyboardAccessoryView';
import {
  ChromeInsetReportProvider,
  useWindowInsetsSnapshot,
  WindowInsetsRestore,
} from '../../platform/insets';
import {
  KeyboardOverlapModeProvider,
  nativeSheetKeyboardOverlapMode,
} from '../../platform/keyboard';
import type {PresentationHost} from '../../platform/presentationHost';
import {useScreenReaderEnabled} from '../../platform/useSystemSettings';
import {spaceValue} from '../../Stack/Stack.styles';
import {useAstryx} from '../../theme/useAstryx';
import type {BottomSheetCoreProps} from '../BottomSheet.contract';
import type {SheetBodyLayout} from '../BottomSheet.shared';
import {
  SHEET_HEIGHT_FRACTION,
  useBottomSheetStyles,
} from '../BottomSheet.styles';
import {drawsCloseButton, escapeAction} from './close';
import {concentricInset} from '../../platform/floatingInsets';
import {
  closeClearance,
  NATIVE_SHEET_CORNER,
  SheetCloseButton,
  useSheetCloseSize,
} from './closeButton';
import {firstSnapStop, nativeStops} from './detents';
import {
  useSheetKey,
  reportAligned,
  reportReplacerEntered,
  useHoldsRetained,
  useSheetReplace,
  useSheetStack,
} from './stack';
import {
  ASTRYX_PERFORMANCE_METRICS,
  beginMeasure,
  endMeasure,
} from '../../platform/performance/marks';
import type {PendingMeasure} from '../../platform/performance/marks';
import {
  SheetOwnTitleContext,
  SheetTitleReportContext,
} from '../../internal/sheetTitle';
import {useAccessibilityFocus} from '../../internal/a11y';
import {OverMaterialContext} from '../../internal/overMaterial';
import {PageScrollCleared} from '../../internal/pageScrollCleared';
import {SheetTopReportContext} from '../../internal/sheetTopReport';
import {useDismissedReport} from '../../internal/dismissedReport';
import {SheetFooterRow} from './footerRow';

/** The gap UIKit keeps between a floating (partial-height) sheet and the window's bottom, in points. */
const NATIVE_SHEET_FLOATING_GAP = 8;

export function NativeBottomSheet({
  host,
  isOpen,
  onOpenChange,
  purpose = 'info',
  label,
  children,
  padding,
  height = 'capped',
  snapPoints,
  hasScrim = true,
  header,
  footer,
  detentIndex,
  onDetentChange,
  onDismissAttempt,
  onDismissed,
  closeButton,
  id,
  bodyLayout = 'scroll',
}: BottomSheetCoreProps &
  RNBaseProps & {
    host: PresentationHost;
    bodyLayout?: SheetBodyLayout;
  }): React.JSX.Element | null {
  const styles = useBottomSheetStyles();
  const a = useAstryx();
  const closeSize = useSheetCloseSize();
  const window = useWindowDimensions();
  // The window's insets: the sheet spans the window even inside a screen that pads its sides natively (restored below).
  const windowInsets = useWindowInsetsSnapshot();
  const insets = windowInsets.insets;
  // The sheet's own layers place a toast raised inside it where the app's provider would (edge, how many).
  const appToast = useLayerToastConfig();
  const sheetToast = React.useMemo(
    () => ({position: appToast.position, maxVisible: appToast.maxVisible}),
    [appToast.position, appToast.maxVisible],
  );
  const isScreenReader = useScreenReaderEnabled();
  const open = isOpen === true;
  // Native sheets join the open-sheet stack too (the replace handoff and focus); a covered one keeps its detent.
  const key = useSheetKey('astryx-native-sheet');
  // Replace handoff (internal/stack): a sheet replaced in the same update stays presented beneath its replacer (the
  // host presents the replacer from it, then fades it out: `retained`), until the replacer closes (both leave in one
  // motion) or the sheet opens again (Back: it comes forward as the replacer goes). A replacer holds its own
  // presentation until the stack has released the sheets it retains, so both leave in the same update.
  const {retained} = useSheetReplace(key, open, hasScrim);
  const isRetained = retained !== null;
  const holdsRetained = useHoldsRetained(key);
  const isHeld = open || isRetained || holdsRetained;
  useSheetStack(key, hasScrim && isHeld);
  // Performance marks (platform/performance): the open request, measured to the host's `onPresented`.
  const opening = React.useRef<PendingMeasure | null>(null);
  const wasOpen = React.useRef(false);
  if (open && !wasOpen.current) {
    opening.current = beginMeasure(ASTRYX_PERFORMANCE_METRICS.sheetOpen, {
      component: 'BottomSheet',
      presentation: 'native',
    });
  }
  wasOpen.current = open;
  // Settle notices for anchored surfaces inside (internal/anchorSettle): entered at onPresented, again at a stop change.
  const anchorSettle = useAnchorSettleSource();
  const setEntered = anchorSettle.setEntered;
  React.useEffect(() => {
    if (!open) {
      setEntered(false);
    }
  }, [open, setEntered]);
  // UIKit moves a covered sheet itself (tucks or steps back); there is no alignment of our own.
  React.useEffect(() => {
    if (
      retained !== null &&
      retained.phase === 'covered' &&
      !retained.isAligned
    ) {
      reportAligned(key);
    }
  }, [retained, key]);

  const requestClose = React.useCallback(
    () => onOpenChange?.(false),
    [onOpenChange],
  );
  const onEscape = escapeAction(
    purpose,
    requestClose,
    onDismissAttempt,
    'escape',
  );

  // Mounted while open and until the host reports the sheet gone (its exit runs in the host).
  const [shown, setShown] = React.useState(false);
  // onDismissed: once per presentation, after it is closed and the host reports it gone (internal/dismissedReport): a
  // presentation starts at the host's onPresented; a swipe or escape takes it away (onUserDismiss, then its gone report).
  const dismissedReport = useDismissedReport(onDismissed);
  const isSheetClosed = !open && !isRetained;
  const sheetClosed = React.useRef(isSheetClosed);
  sheetClosed.current = isSheetClosed;
  // A picker asked for as this sheet closes waits until UIKit reports it dismissed (gap gap-art-sheet-then-picker).
  useDismissalWindow(isHeld, shown || isHeld);
  const [fitHeight, setFitHeight] = React.useState(0);
  // What the host is asked to show (a hug sheet waits for its content's height); its fall to false starts a leave.
  const isHostPresented = isHeld && (height !== 'hug' || fitHeight > 0);
  const hostPresented = React.useRef(isHostPresented);
  hostPresented.current = isHostPresented;
  const wasHostPresented = React.useRef(isHostPresented);
  // The opener's page keeps its field above this sheet and scrolls back as it leaves (internal/sheetReveal).
  const reportTop = React.useContext(SheetTopReportContext);
  // A layout effect: the leave is registered before the host's own report of the same commit.
  React.useLayoutEffect(() => {
    if (wasHostPresented.current && !isHostPresented) {
      dismissedReport.leaving(sheetClosed.current, true);
      reportTop?.(null);
    }
    wasHostPresented.current = isHostPresented;
  }, [isHostPresented, dismissedReport, reportTop]);
  const budget = Math.min(
    window.height - insets.top,
    window.height * SHEET_HEIGHT_FRACTION[height],
  );
  const {tallest, heights} = nativeStops({
    height,
    budget,
    fitHeight,
    snapPoints,
    windowHeight: window.height,
  });
  // Every stop is its own detent (the tallest the system large one for `tall`, each snap point a custom detent with its
  // own identifier and resolver height; ios/presentation). It opens at detentIndex, or at the first snap point when none
  // is given (M2: it always opened at the tallest stop).
  // The stop the sheet rests at (the host reports the person's moves); it opens at selectedIndex.
  const [stop, setStop] = React.useState(0);
  const selectedIndex =
    detentIndex === undefined || !Number.isFinite(detentIndex)
      ? firstSnapStop(heights, snapPoints, window.height)
      : Math.min(
          Math.max(0, Math.round(detentIndex)),
          Math.max(0, heights.length - 1),
        );
  React.useEffect(() => {
    // The stop it opens at, and a new detentIndex.
    if (open) {
      setStop(selectedIndex);
    }
  }, [open, selectedIndex]);
  // The fit height is the content's own height, not the root's laid-out height: the root sits in the presented view,
  // whose height follows the detent, so measuring the root would feed the detent back into itself (on the simulator a
  // third stacked sheet shrank 10 pt per round). Chrome (strip, Close row) = root height − scroll viewport height;
  // fit = chrome + the scroll content's height, neither of which depends on the presented view.
  const measures = React.useRef({root: 0, viewport: 0, content: 0});
  const remeasure = React.useCallback(() => {
    const {root, viewport, content} = measures.current;
    if (root <= 0 || content <= 0) {
      return;
    }
    const measured = Math.round(root - viewport + content);
    setFitHeight(previous => (previous === measured ? previous : measured));
  }, []);
  const onRootLayout = React.useCallback(
    (event: LayoutChangeEvent) => {
      measures.current.root = event.nativeEvent.layout.height;
      remeasure();
    },
    [remeasure],
  );
  const onViewportLayout = React.useCallback(
    (event: LayoutChangeEvent) => {
      measures.current.viewport = event.nativeEvent.layout.height;
      remeasure();
    },
    [remeasure],
  );
  const onContentSize = React.useCallback(
    (_width: number, contentHeight: number) => {
      measures.current.content = contentHeight;
      remeasure();
    },
    [remeasure],
  );
  // The name heading goes when the content draws its own visible title (a bottom-sheet DropdownMenu): one heading. Its
  // content's visible title (reported below) takes screen-reader focus once the sheet is presented: UIKit would
  // otherwise pick the first element, Close, and VoiceOver would never say the sheet's name.
  // The opener keeps its field above the sheet (internal/sheetReveal). The sheet's content lays out in the presented
  // view, so a measure inside it reads that view's own frame, not the window: the top comes from the stop's height (the
  // detent is the panel's height, measured from the window's bottom) and the gap UIKit keeps under a floating sheet.
  // Reported once UIKit has presented the sheet, and again when it moves to another stop.
  const reportPanelTop = (index: number) => {
    const visible = heights[index] ?? heights[0];
    if (reportTop === null || visible === undefined || visible <= 0) {
      return;
    }
    reportTop(window.height - visible - NATIVE_SHEET_FLOATING_GAP);
  };
  const ownsTitle = React.useContext(SheetOwnTitleContext);
  const ownedTitle = React.useRef<HostInstance | null>(null);
  const reportTitle = React.useCallback((node: HostInstance | null) => {
    ownedTitle.current = node;
  }, []);
  useAccessibilityFocus(() => ownedTitle.current, ownsTitle && shown && open);
  if (!isHeld && !shown) {
    return null;
  }

  const Host = host.component;
  const base = baseTargetProps({...(id !== undefined ? {id} : null)});
  const contentPadding =
    padding !== undefined
      ? {padding: spaceValue(a, padding)}
      : styles.body.padding;
  // `closeButton="own"`: the header or content has its own Close; a second one would be read twice (rules R19).
  let closeMode = closeButton;
  closeMode ??= 'auto';
  const hasClose =
    closeMode !== 'own' &&
    (purpose === 'info' || (purpose === 'form' && isScreenReader));
  let drawsOwnClose: boolean | undefined = closeMode !== 'hidden';
  const isCloseDrawn =
    isScreenReader || drawsCloseButton(purpose, header, drawsOwnClose);
  // Concentric with UIKit's corner (internal/closeButton): the large detent's radius at a `large` sheet's tallest stop,
  // the floating sheet's at a partial stop.
  const closeInset = concentricInset(
    tallest === 'large' && stop === 0
      ? NATIVE_SHEET_CORNER.large
      : NATIVE_SHEET_CORNER.floating,
    a.tokens.space.s3,
    closeSize,
  );
  const hasName = label !== undefined && label !== '' && !ownsTitle;
  const hasFooter = footer !== undefined && footer !== null && footer !== false;
  const fits = height === 'hug';
  return (
    <WindowInsetsRestore value={windowInsets}>
      <Host
        kind="sheet"
        isPresented={isHostPresented}
        isModal={hasScrim}
        canDismiss={purpose === 'info'}
        // The grabber shows only when the sheet is resizable (rules R17): with one detent UIKit's grabber tap dismissed it (QA-8).
        sheet={{
          tallest,
          heights,
          fitHeight,
          selectedIndex,
          hasGrabber: heights.length > 1,
          ...(retained?.isEntered === true ? {isRetained: true} : null),
        }}
        colorScheme={a.mode}
        estimatedSize={{width: window.width, height: heights[0] ?? budget}}
        {...(id !== undefined ? {testID: `${id}-host`} : null)}
        onPresented={() => {
          dismissedReport.presented();
          // Closed before UIKit finished presenting it: it leaves at once (its gone report follows).
          if (!hostPresented.current) {
            dismissedReport.leaving(sheetClosed.current, true);
          }
          setShown(true);
          reportReplacerEntered(key);
          endMeasure(opening.current);
          opening.current = null;
          // Anchored surfaces inside measured their trigger while UIKit slid the sheet up: measure again now.
          anchorSettle.setEntered(true);
          reportPanelTop(selectedIndex);
        }}
        {...(onDismissAttempt
          ? {
              onDismissAttempt: (event: {reason?: 'swipe' | 'escape'}) =>
                onDismissAttempt({
                  reason: event.reason === 'escape' ? 'escape' : 'swipe',
                }),
            }
          : null)}
        onStopChange={({index}) => {
          setStop(index);
          onDetentChange?.(index);
          anchorSettle.notify();
          reportPanelTop(index);
        }}
        onUserDismiss={() => {
          dismissedReport.takenAway();
          if (!isRetained) {
            requestClose();
          }
        }}
        onDismissed={() => {
          // A late report from the previous presentation after a quick reopen leaves the reopened sheet's host mounted.
          if (!hostPresented.current) {
            setShown(false);
          }
          dismissedReport.gone();
        }}>
        <View
          {...base}
          role={purpose === 'required' ? 'alertdialog' : 'dialog'}
          accessibilityLabel={label}
          accessibilityViewIsModal={hasScrim && !isRetained}
          {...(isRetained
            ? {
                importantForAccessibility: 'no-hide-descendants' as const,
                accessibilityElementsHidden: true,
              }
            : null)}
          {...(onEscape ? {onAccessibilityEscape: onEscape} : null)}
          {...(fits ? {onLayout: onRootLayout} : null)}
          style={[fits ? {maxHeight: budget} : styles.native.fill, base.style]}>
          {/* The sheet hosts its own layers: the platform presents it above the app's LayerProvider, so a picker, menu or
              tooltip opened inside it (a Typeahead's results, a Selector's list) would otherwise draw behind the sheet. */}
          {/* While open it is the topmost layer: a toast raised on the page under it shows here. Nothing in it scrolls
              the page under it (PageScrollCleared). */}
          <PresentedLayerContext.Provider value={open && !isRetained}>
            <AnchorSettleContext.Provider value={anchorSettle.source}>
              <PageScrollCleared>
                <LayerProvider toast={sheetToast}>
                  <OverMaterialContext.Provider value>
                    <SurfaceContent
                      inset={padding ?? DIALOG_CONTAINER_INSET}
                      surface={styles.panel.cover.backgroundColor}>
                      {/* The grabber strip: the system draws the grabber; the sheet's name is a heading over it. */}
                      <View
                        style={styles.native.strip}
                        {...(hasName
                          ? {
                              accessible: true,
                              accessibilityRole: 'header' as const,
                              accessibilityLabel: label,
                            }
                          : {accessible: false})}
                        {...(id !== undefined ? {testID: `${id}-name`} : null)}
                      />
                      {hasClose ? (
                        <SheetCloseButton
                          onPress={requestClose}
                          inset={closeInset}
                          isDrawn={isCloseDrawn}
                          {...(id !== undefined
                            ? {testID: `${id}-close`}
                            : null)}
                        />
                      ) : null}
                      {hasClose && isCloseDrawn ? (
                        <View
                          style={{
                            height: closeClearance(
                              closeInset,
                              styles.native.strip.height,
                              padding !== undefined
                                ? spaceValue(a, padding)
                                : a.tokens.space.s4,
                              closeSize,
                            ),
                          }}
                        />
                      ) : null}
                      {header !== undefined && header !== null ? (
                        <View
                          style={
                            padding !== undefined
                              ? {
                                  paddingHorizontal: spaceValue(a, padding),
                                  paddingTop: spaceValue(a, padding),
                                }
                              : styles.body.header
                          }
                          {...(id !== undefined
                            ? {testID: `${id}-header`}
                            : null)}>
                          {header}
                        </View>
                      ) : null}
                      {bodyLayout === 'fixed' && !fits ? (
                        // Content that scrolls itself (a windowed list): no ScrollView around it, a body filling the sheet.
                        <View
                          style={[
                            styles.body.fill,
                            contentPadding,
                            {
                              paddingBottom:
                                (padding !== undefined
                                  ? spaceValue(a, padding)
                                  : a.tokens.space.s4) +
                                (hasFooter ? 0 : insets.bottom),
                            },
                          ]}
                          collapsable={false}>
                          <SheetOwnTitleContext.Provider value={false}>
                            <SheetTitleReportContext.Provider
                              value={ownsTitle ? reportTitle : null}>
                              {children}
                            </SheetTitleReportContext.Provider>
                          </SheetOwnTitleContext.Provider>
                        </View>
                      ) : (
                        <ScrollView
                          style={fits ? styles.body.hug : styles.body.fill}
                          automaticallyAdjustKeyboardInsets={!fits}
                          keyboardShouldPersistTaps="handled"
                          {...(fits
                            ? {
                                onLayout: onViewportLayout,
                                onContentSizeChange: onContentSize,
                              }
                            : null)}
                          contentContainerStyle={[
                            contentPadding,
                            !fits && styles.body.grow,
                            {
                              paddingBottom:
                                (padding !== undefined
                                  ? spaceValue(a, padding)
                                  : a.tokens.space.s4) +
                                (hasFooter ? 0 : insets.bottom),
                            },
                          ]}>
                          <SheetOwnTitleContext.Provider value={false}>
                            <SheetTitleReportContext.Provider
                              value={ownsTitle ? reportTitle : null}>
                              {children}
                            </SheetTitleReportContext.Provider>
                          </SheetOwnTitleContext.Provider>
                        </ScrollView>
                      )}
                      {hasFooter ? (
                        // The footer rides the keyboard: the accessory pads by the keyboard's overlap (the sheet's mode: an iPhone
                        // sheet UIKit does not lift counts the keyboard's height; a lifted hug sheet nothing) or, at rest, the bottom
                        // inset; the footer keeps its own spacing. Its chrome report has no sink: a sheet's footer is not the screen's.
                        <ChromeInsetReportProvider report={null}>
                          <KeyboardOverlapModeProvider
                            mode={nativeSheetKeyboardOverlapMode(fits)}>
                            <KeyboardAccessoryView
                              {...(id !== undefined
                                ? {id: `${id}-footer-dock`}
                                : null)}>
                              <View
                                style={[
                                  styles.body.footer,
                                  {paddingBottom: a.tokens.space.s3},
                                ]}
                                {...(id !== undefined
                                  ? {testID: `${id}-footer`}
                                  : null)}>
                                <SheetFooterRow>{footer}</SheetFooterRow>
                              </View>
                            </KeyboardAccessoryView>
                          </KeyboardOverlapModeProvider>
                        </ChromeInsetReportProvider>
                      ) : null}
                    </SurfaceContent>
                  </OverMaterialContext.Provider>
                </LayerProvider>
              </PageScrollCleared>
            </AnchorSettleContext.Provider>
          </PresentedLayerContext.Provider>
        </View>
      </Host>
    </WindowInsetsRestore>
  );
}
