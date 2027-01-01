// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The date family's presentation (core's vocabulary) on React Native, and the native pickers through the engine
 * double (test/nativeControls.tsx): the resolution matrix, the legacy `nativePicker`, the calendar rule and its
 * development warning, the host props each component hands the engine, value events and the haptic rule. DateInput
 * draws only the Astryx picker; the shared date field (NativeDatePickerField, mode date) is exercised directly.
 * Render-model facts only; UIDatePicker and the Material pickers are the platform package's.
 */
import React from 'react';
import {Platform, StyleSheet} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {
  createRecordingPlatform,
  type RecordingPlatform,
} from '../../../test/capabilities';
import {
  createRecordingControls,
  RECORDED_NATIVE_DATE_PICKER,
  RECORDED_NATIVE_DATE_RANGE_PICKER,
  restoreControlsPackage,
} from '../../../test/nativeControls';
import {fakeAccessibilityInfo} from '../../../test/fakeAccessibilityInfo';
import {installedCapabilityPackage} from '../../../test/platformPackages';
import {renderWithTheme} from '../../../test/render';
import {findAllByRole, press} from '../../../test/tree';
import {DateInput} from '../../DateInput/DateInput';
import {DateRangeInput} from '../../DateRangeInput/DateRangeInput';
import {DateTimeInput} from '../../DateTimeInput/DateTimeInput';
import {AstryxCapabilitiesProvider} from '../../platform/capabilities/context';
import type {HapticEvent} from '../../platform/capabilities/types';
import type {NativePresentationPreference} from '../../platform/presentation/controls';
import {
  DEFAULT_NATIVE_PRESENTATION,
  mergeNativePresentation,
  withThemeDefault,
} from '../../platform/presentation/state';
import {resetPresentationWarnings} from '../../platform/presentation/usePresentation';
import {InputGroup} from '../../InputGroup/InputGroup';
import {useAstryx} from '../../theme/useAstryx';
import {TimeInput} from '../../TimeInput/TimeInput';
import {formatDate} from './intl';
import {NativeDatePickerField} from './NativePickerField';
import {DATE_TOGGLE_ICON} from '../../DateInput/DateInput.styles';
import {
  nativeMinuteInterval,
  nativeTimeBounds,
  drawnDateInputSurface,
  namesDateInput,
  presentationFromNativePicker,
  resetDatePresentationWarnings,
  resolveDatePresentation,
  type DatePresentationInput,
  type InputPresentation,
  type PickerSurface,
  type PointerKind,
} from './presentation';

function withOS<T>(os: 'ios' | 'android', run: () => T): T {
  const original = Platform.OS;
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  try {
    return run();
  } finally {
    Object.defineProperty(Platform, 'OS', {
      value: original,
      configurable: true,
    });
  }
}

const noop = () => undefined;
const ALL = [
  'DateInput',
  'TimeInput',
  'DateTimeInput',
  'DateRangeInput',
] as const;
const pickers = (root: ReactTestInstance) =>
  root.findAll(
    node =>
      (node.type as {displayName?: string}).displayName ===
      RECORDED_NATIVE_DATE_PICKER,
  );
const rangePickers = (root: ReactTestInstance) =>
  root.findAll(
    node =>
      (node.type as {displayName?: string}).displayName ===
      RECORDED_NATIVE_DATE_RANGE_PICKER,
  );
const textInputs = (root: ReactTestInstance) =>
  root.findAll(node => (node.type as unknown) === 'TextInput');
/** The drawn date field on touch: one press target (role button) named for the field, which opens the calendar. */
const fieldButtons = (root: ReactTestInstance, label: string) =>
  root.findAll(
    node =>
      typeof node.type === 'string' &&
      node.props.accessibilityRole === 'button' &&
      node.props.accessibilityLabel === label,
  );
/** The host props the component handed the double (the double's own props, minus what it spreads on its View). */
const hostProps = (node: ReactTestInstance) =>
  node.props as Record<string, unknown> & {
    onChange: (...args: unknown[]) => void;
  };

/**
 * The shared native date field in date mode, wired as a single-date field would be (the field's words, the formatted
 * date, the first day of the week). DateInput no longer opens it; the host stays shared with the date family.
 */
function DateField({
  value = '2026-03-21',
  onCommit = noop,
  format = 'date',
  pickerStyle = 'compact',
  min,
  max,
  weekStartsOn = 0,
  hasClear = false,
  id,
}: {
  value?: string;
  onCommit?: (value: string) => void;
  format?: 'date' | 'date_long';
  pickerStyle?: 'compact' | 'inline' | 'wheels';
  min?: string;
  max?: string;
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  hasClear?: boolean;
  id?: string;
}) {
  return (
    <NativeDatePickerField
      control="DateInput"
      mode="date"
      label="Due"
      value={value}
      onCommit={onCommit}
      min={min}
      max={max}
      minuteInterval={1}
      pickerStyle={pickerStyle}
      displayValue={value ? formatDate(value, 'en-US', format) : ''}
      placeholder="Select a date"
      weekStartsOn={weekStartsOn}
      size="md"
      status={undefined}
      statusVariant="attached"
      isDisabled={false}
      disabledMessage={undefined}
      isLoading={false}
      hasClear={hasClear}
      icon={DATE_TOGGLE_ICON}
      accessibilityLabel="Due"
      accessibilityHint={undefined}
      testID={id}
      nativeID={id}
      style={undefined}
    />
  );
}

/**
 * Installs the controls package double with every date control (`host`; one already installed by the test stays), or
 * removes it (no host: the real loader, which finds nothing linked in Jest).
 */
function hosting(host: boolean) {
  if (!host) {
    restoreControlsPackage();
  } else if (installedCapabilityPackage('controls') === undefined) {
    createRecordingControls([...ALL]);
  }
}

/**
 * Renders under the provider with the controls package double installed (`host`, the default) or not. The provider opts
 * in to native (`nativePresentation="all"`) unless the test passes its own: Astryx draws by default (the drawn-default
 * tests below), and these tests exercise the native pickers an opt-in brings.
 */
function withEngine(
  node: React.ReactElement,
  {
    host = true,
    nativePresentation = 'all',
    Provider = AstryxCapabilitiesProvider,
  }: {
    host?: boolean;
    nativePresentation?: NativePresentationPreference;
    Provider?: React.ComponentType<{
      children?: React.ReactNode;
      nativePresentation?: NativePresentationPreference;
    }>;
  } = {},
) {
  hosting(host);
  return renderWithTheme(
    <Provider
      {...(nativePresentation !== undefined ? {nativePresentation} : null)}>
      {node}
    </Provider>,
  );
}

/** The theme's accent under the test renderer's default theme (Neutral, light). */
function accent(): unknown {
  let value: unknown;
  function Probe() {
    value = useAstryx().tokens.color.accent;
    return null;
  }
  renderWithTheme(<Probe />);
  return value;
}

let warn: jest.SpyInstance;
beforeEach(() => {
  resetPresentationWarnings();
  resetDatePresentationWarnings();
  warn = jest.spyOn(console, 'warn').mockImplementation(noop);
});
afterEach(() => {
  warn.mockRestore();
  restoreControlsPackage();
});

describe('resolution matrix (presentation × host × pointer)', () => {
  const host = true;
  const none = false;
  const resolve = (
    presentation: InputPresentation | undefined,
    withHost: boolean,
    pointer: PointerKind,
    extra: Partial<DatePresentationInput> = {},
  ) => {
    hosting(withHost);
    return resolveDatePresentation(
      {
        control: 'TimeInput',
        presentation,
        kind: 'time',
        canExpress: true,
        pointer,
        ...extra,
      },
      DEFAULT_NATIVE_PRESENTATION,
    );
  };

  // [presentation, host+coarse, host+fine, no host+coarse, no host+fine]
  const matrix: Array<
    [
      InputPresentation | undefined,
      PickerSurface,
      PickerSurface,
      PickerSurface,
      PickerSurface,
    ]
  > = [
    // The library default (adaptive-bottom-sheet; core's is adaptive-native): Astryx draws until a theme or the provider opts in.
    [undefined, 'bottom-sheet', 'popover', 'bottom-sheet', 'popover'],
    ['adaptive-native', 'native', 'popover', 'bottom-sheet', 'popover'],
    ['native', 'native', 'native', 'bottom-sheet', 'popover'],
    [
      'adaptive-bottom-sheet',
      'bottom-sheet',
      'popover',
      'bottom-sheet',
      'popover',
    ],
    [
      'bottom-sheet',
      'bottom-sheet',
      'bottom-sheet',
      'bottom-sheet',
      'bottom-sheet',
    ],
    ['popover', 'popover', 'popover', 'popover', 'popover'],
    ['text-input', 'text-input', 'text-input', 'text-input', 'text-input'],
  ];
  it.each(matrix)(
    '%s → host/touch %s, host/pointer %s, no host/touch %s, no host/pointer %s',
    (presentation, hostCoarse, hostFine, noneCoarse, noneFine) => {
      expect(resolve(presentation, host, 'coarse').surface).toBe(hostCoarse);
      expect(resolve(presentation, host, 'fine').surface).toBe(hostFine);
      expect(resolve(presentation, none, 'coarse').surface).toBe(noneCoarse);
      expect(resolve(presentation, none, 'fine').surface).toBe(noneFine);
    },
  );

  it('only an explicit native without a host warns (the seam’s warning); adaptive-native falls back silently', () => {
    expect(resolve('native', none, 'coarse').warnsNoHost).toBe(true);
    expect(resolve('adaptive-native', none, 'coarse').warnsNoHost).toBe(false);
    expect(resolve(undefined, none, 'coarse').warnsNoHost).toBe(false);
  });

  it('a package without the date pickers, or one whose module reports unavailable, is no host; so is the platform off', () => {
    // The date family shares one native picker module: a controls package with only the Button host offers none of the four.
    const rec = createRecordingControls(['Button']);
    const resolveHere = () =>
      resolveDatePresentation(
        {
          control: 'TimeInput',
          presentation: 'adaptive-native',
          kind: 'time',
          canExpress: true,
          pointer: 'coarse',
        },
        DEFAULT_NATIVE_PRESENTATION,
      );
    expect(resolveHere().surface).toBe('bottom-sheet');
    rec.state.supported.add('TimeInput');
    expect(resolveHere().surface).toBe('native');
    rec.state.available = false;
    expect(resolveHere().surface).toBe('bottom-sheet');
    rec.state.available = true;
    expect(
      resolveDatePresentation(
        {
          control: 'TimeInput',
          presentation: 'adaptive-native',
          kind: 'time',
          canExpress: true,
          pointer: 'coarse',
        },
        DEFAULT_NATIVE_PRESENTATION,
        {isPlatformEnabled: false},
      ).surface,
    ).toBe('bottom-sheet');
  });

  it('Astryx draws by default: with the host and no opt-in an omitted presentation is the bottom sheet (popover on a fine pointer) for all four controls', () => {
    hosting(host);
    for (const control of ALL) {
      const input = {
        control,
        kind: control === 'TimeInput' ? ('time' as const) : ('date' as const),
        canExpress: true,
      };
      expect(
        resolveDatePresentation(
          {...input, pointer: 'coarse'},
          DEFAULT_NATIVE_PRESENTATION,
        ),
      ).toMatchObject({
        surface: 'bottom-sheet',
        effective: 'adaptive-bottom-sheet',
        warnsNoHost: false,
      });
      expect(
        resolveDatePresentation(
          {...input, pointer: 'fine'},
          DEFAULT_NATIVE_PRESENTATION,
        ).surface,
      ).toBe('popover');
    }
  });

  it('the provider decides an omitted presentation: none → drawn, a map entry → that value; the prop wins', () => {
    const state = (preference: NativePresentationPreference) =>
      mergeNativePresentation(DEFAULT_NATIVE_PRESENTATION, preference);
    const input = {
      control: 'DateInput' as const,
      kind: 'date' as const,
      canExpress: true,
      pointer: 'coarse' as const,
    };
    hosting(host);
    expect(resolveDatePresentation(input, state('none')).surface).toBe(
      'bottom-sheet',
    );
    expect(
      resolveDatePresentation(
        {...input, presentation: 'adaptive-native'},
        state('none'),
      ).surface,
    ).toBe('native');
    expect(resolveDatePresentation(input, state('all')).surface).toBe('native');
    hosting(none);
    expect(
      resolveDatePresentation(input, state({DateInput: 'native'})).warnsNoHost,
    ).toBe(true);
  });
});

describe('legacy nativePicker', () => {
  it('maps touch → adaptive-native, always → native, never → adaptive-bottom-sheet (TimeInput: text-input)', () => {
    expect(presentationFromNativePicker('touch', 'date')).toBe(
      'adaptive-native',
    );
    expect(presentationFromNativePicker('always', 'date')).toBe('native');
    expect(presentationFromNativePicker('never', 'date')).toBe(
      'adaptive-bottom-sheet',
    );
    expect(presentationFromNativePicker('never', 'time')).toBe('text-input');
  });

  it('presentation wins when both are set', () => {
    hosting(true);
    const base = {
      control: 'DateInput' as const,
      kind: 'date' as const,
      canExpress: true,
      pointer: 'coarse' as const,
    };
    expect(
      resolveDatePresentation(
        {...base, nativePicker: 'never'},
        DEFAULT_NATIVE_PRESENTATION,
      ).surface,
    ).toBe('bottom-sheet');
    expect(
      resolveDatePresentation(
        {...base, nativePicker: 'never', presentation: 'native'},
        DEFAULT_NATIVE_PRESENTATION,
      ).surface,
    ).toBe('native');
    expect(
      resolveDatePresentation(
        {...base, nativePicker: 'always', presentation: 'popover'},
        DEFAULT_NATIVE_PRESENTATION,
      ).surface,
    ).toBe('popover');
  });

  it('components: TimeInput nativePicker="never" keeps the typed field even with a host; "always" the native picker', () => {
    expect(
      pickers(
        withEngine(
          <TimeInput
            label="At"
            value="08:00"
            onChange={noop}
            nativePicker="never"
          />,
        ).root,
      ),
    ).toHaveLength(0);
    expect(
      pickers(
        withEngine(
          <TimeInput
            label="At"
            value="08:00"
            onChange={noop}
            nativePicker="always"
          />,
        ).root,
      ),
    ).toHaveLength(1);
  });
});

describe('DateInput draws only the Astryx picker', () => {
  it('with the host under nativePresentation all, a native-preferring theme (iOS Default) or a JavaScript caller still passing a native value: the drawn field, no native picker, no warning', () => {
    const all = withEngine(
      <DateInput label="Due" value="2026-03-21" onChange={noop} />,
    );
    expect(pickers(all.root)).toHaveLength(0);
    expect(fieldButtons(all.root, 'Due')).toHaveLength(1);
    hosting(true);
    const theme = renderWithTheme(
      <DateInput label="Due" value="2026-03-21" onChange={noop} />,
      {theme: 'iosDefault'},
    );
    expect(pickers(theme.root)).toHaveLength(0);
    expect(fieldButtons(theme.root, 'Due')).toHaveLength(1);
    const untyped = {presentation: 'native', pickerStyle: 'wheels'} as object;
    const stale = withEngine(
      <DateInput label="Due" value="2026-03-21" onChange={noop} {...untyped} />,
    );
    expect(pickers(stale.root)).toHaveLength(0);
    expect(fieldButtons(stale.root, 'Due')).toHaveLength(1);
    expect(warn).not.toHaveBeenCalled();
  });

  it('a provider map naming DateInput draws the Astryx field and warns once in development; another control named in the map does not warn', () => {
    const named = withEngine(
      <DateInput label="Due" value="2026-03-21" onChange={noop} />,
      {nativePresentation: {DateInput: 'adaptive-native'}},
    );
    expect(pickers(named.root)).toHaveLength(0);
    expect(fieldButtons(named.root, 'Due')).toHaveLength(1);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]![0])).toBe(
      'Astryx: DateInput always draws the Astryx picker; nativePresentation for DateInput is ignored.',
    );
    withEngine(<DateInput label="Due" value="2026-03-21" onChange={noop} />, {
      nativePresentation: {DateInput: 'native'},
    });
    expect(warn).toHaveBeenCalledTimes(1);
    resetDatePresentationWarnings();
    warn.mockClear();
    withEngine(<DateInput label="Due" value="2026-03-21" onChange={noop} />, {
      nativePresentation: {TimeInput: 'adaptive-native'},
    });
    expect(warn).not.toHaveBeenCalled();
  });

  it('what names DateInput: a provider or theme map entry for it; not an all, a none or a map of other controls', () => {
    expect(
      namesDateInput(
        mergeNativePresentation(DEFAULT_NATIVE_PRESENTATION, {
          DateInput: 'adaptive-native',
        }),
      ),
    ).toBe(true);
    expect(
      namesDateInput(
        withThemeDefault(DEFAULT_NATIVE_PRESENTATION, {
          DateInput: 'adaptive-native',
        }),
      ),
    ).toBe(true);
    expect(
      namesDateInput(withThemeDefault(DEFAULT_NATIVE_PRESENTATION, 'all')),
    ).toBe(false);
    expect(
      namesDateInput(
        mergeNativePresentation(DEFAULT_NATIVE_PRESENTATION, 'all'),
      ),
    ).toBe(false);
    expect(
      namesDateInput(
        mergeNativePresentation(DEFAULT_NATIVE_PRESENTATION, {
          TimeInput: 'native',
        }),
      ),
    ).toBe(false);
  });

  it('presentation forces a surface; adaptive and unset follow the pointer', () => {
    expect(drawnDateInputSurface('popover', 'coarse')).toBe('popover');
    expect(drawnDateInputSurface('bottom-sheet', 'fine')).toBe('bottom-sheet');
    expect(drawnDateInputSurface('adaptive-bottom-sheet', 'coarse')).toBe(
      'bottom-sheet',
    );
    expect(drawnDateInputSurface(undefined, 'fine')).toBe('popover');
  });
});

describe('the calendar rule and what the native picker cannot express', () => {
  it('a non-Gregorian calendar never uses the native picker; an explicit native warns once in development', () => {
    const tree = withEngine(
      <DateTimeInput
        label="Starts"
        value="2026-03-21T08:00"
        onChange={noop}
        presentation="native"
        calendar="persian"
      />,
    );
    expect(pickers(tree.root)).toHaveLength(0);
    expect(fieldButtons(tree.root, 'Starts')).toHaveLength(1);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]![0])).toMatch(
      /DateTimeInput asked for presentation 'native'.*persian/,
    );
    withEngine(
      <DateTimeInput
        label="Starts"
        value="2026-03-21T08:00"
        onChange={noop}
        presentation="native"
        calendar="persian"
      />,
    );
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('gregory and iso8601 keep the native picker; adaptive-native with another calendar falls back silently', () => {
    expect(
      pickers(
        withEngine(
          <DateTimeInput
            label="Starts"
            value="2026-03-21T08:00"
            onChange={noop}
            calendar="iso8601"
          />,
        ).root,
      ),
    ).toHaveLength(1);
    expect(
      pickers(
        withEngine(
          <DateTimeInput
            label="Starts"
            value="2026-03-21T08:00"
            onChange={noop}
            calendar="japanese"
          />,
        ).root,
      ),
    ).toHaveLength(0);
    expect(warn).not.toHaveBeenCalled();
  });

  it('TimeInput: seconds, or an increment the picker cannot step by, keep the typed field (iOS takes divisors of 60 up to 30; Android only 1)', () => {
    withOS('ios', () => {
      expect(nativeMinuteInterval(15)).toBe(15);
      expect(nativeMinuteInterval(7)).toBeNull();
      expect(nativeMinuteInterval(60)).toBeNull();
      expect(
        pickers(
          withEngine(
            <TimeInput
              label="At"
              value="08:00"
              onChange={noop}
              increment={15}
            />,
          ).root,
        ),
      ).toHaveLength(1);
      expect(
        pickers(
          withEngine(
            <TimeInput
              label="At"
              value="08:00"
              onChange={noop}
              increment={7}
            />,
          ).root,
        ),
      ).toHaveLength(0);
      expect(
        pickers(
          withEngine(
            <TimeInput
              label="At"
              value="08:00:00"
              onChange={noop}
              hasSeconds
            />,
          ).root,
        ),
      ).toHaveLength(0);
    });
    withOS('android', () => {
      expect(nativeMinuteInterval(15)).toBeNull();
      expect(
        pickers(
          withEngine(
            <TimeInput
              label="At"
              value="08:00"
              onChange={noop}
              increment={15}
            />,
          ).root,
        ),
      ).toHaveLength(0);
      expect(
        pickers(
          withEngine(<TimeInput label="At" value="08:00" onChange={noop} />)
            .root,
        ),
      ).toHaveLength(1);
    });
  });

  it('TimeInput with min/max: native on iOS (UIDatePicker bounds it); the typed field on Android (Material’s time picker takes no bounds), and an explicit native warns there', () => {
    withOS('ios', () => {
      expect(nativeTimeBounds('09:00', '17:00')).toBe(true);
      const tree = withEngine(
        <TimeInput
          label="At"
          value="10:00"
          onChange={noop}
          min="09:00"
          max="17:00"
        />,
      );
      expect(pickers(tree.root)).toHaveLength(1);
      expect(hostProps(pickers(tree.root)[0]!)).toMatchObject({
        min: '09:00',
        max: '17:00',
      });
    });
    withOS('android', () => {
      expect(nativeTimeBounds(undefined, undefined)).toBe(true);
      expect(nativeTimeBounds('09:00', undefined)).toBe(false);
      expect(nativeTimeBounds(undefined, '17:00')).toBe(false);
      const bounded = withEngine(
        <TimeInput
          label="At"
          value="10:00"
          onChange={noop}
          min="09:00"
          max="17:00"
        />,
      );
      expect(pickers(bounded.root)).toHaveLength(0);
      expect(textInputs(bounded.root).length).toBeGreaterThan(0);
      expect(warn).not.toHaveBeenCalled();
      withEngine(
        <TimeInput
          label="At"
          value="10:00"
          onChange={noop}
          max="17:00"
          presentation="native"
        />,
      );
      expect(warn).toHaveBeenCalledTimes(1);
      expect(String(warn.mock.calls[0]?.[0])).toContain(
        'a time min/max on Android',
      );
      warn.mockClear();
    });
  });

  it('DateRangeInput: presets or span limits keep the Astryx range calendar', () => {
    const value = {start: '2026-03-10', end: '2026-03-14'};
    expect(
      rangePickers(
        withEngine(
          <DateRangeInput label="Stay" value={value} onChange={noop} />,
        ).root,
      ),
    ).toHaveLength(1);
    expect(
      rangePickers(
        withEngine(
          <DateRangeInput
            label="Stay"
            value={value}
            onChange={noop}
            maxRangeSpan={7}
          />,
        ).root,
      ),
    ).toHaveLength(0);
    expect(
      rangePickers(
        withEngine(
          <DateRangeInput
            label="Stay"
            value={value}
            onChange={noop}
            presets={[{label: 'This week', value}]}
          />,
        ).root,
      ),
    ).toHaveLength(0);
  });
});

describe('without the platform’s pickers (Jest, the web, no controls package): today’s Astryx fields, no warning', () => {
  it('on touch DateInput and DateTimeInput’s date draw the field that opens the calendar, TimeInput and DateTimeInput’s time their typed fields; DateRangeInput its trigger', () => {
    const tree = withEngine(
      <>
        <DateInput label="Due" value="2026-03-21" onChange={noop} />
        <TimeInput label="At" value="08:00" onChange={noop} />
        <DateTimeInput
          label="Starts"
          value="2026-03-21T08:00"
          onChange={noop}
        />
        <DateRangeInput
          label="Stay"
          value={{start: '', end: ''}}
          onChange={noop}
        />
      </>,
      {host: false},
    );
    expect(pickers(tree.root)).toHaveLength(0);
    expect(rangePickers(tree.root)).toHaveLength(0);
    expect(textInputs(tree.root)).toHaveLength(2);
    expect(fieldButtons(tree.root, 'Due')).toHaveLength(1);
    expect(fieldButtons(tree.root, 'Starts')).toHaveLength(1);
    expect(fieldButtons(tree.root, 'Stay')).toHaveLength(1);
    expect(warn).not.toHaveBeenCalled();
  });

  it('an explicit native warns once per control and draws the bottom sheet field', () => {
    const tree = withEngine(
      <DateTimeInput
        label="Starts"
        value="2026-03-21T08:00"
        onChange={noop}
        presentation="native"
      />,
      {host: false},
    );
    expect(fieldButtons(tree.root, 'Starts')).toHaveLength(1);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]![0])).toMatch(
      /DateTimeInput asked for presentation 'native'/,
    );
  });
});

describe('Astryx surfaces', () => {
  it('popover: the calendar toggle anchors a Popover (no bottom sheet); bottom-sheet: no Popover', () => {
    const isPopover = (node: ReactTestInstance) =>
      (node.type as {displayName?: string; name?: string}).name === 'Popover';
    const popover = withEngine(
      <DateInput
        label="Due"
        value="2026-03-21"
        onChange={noop}
        presentation="popover"
      />,
      {host: false},
    );
    expect(popover.root.findAll(isPopover)).toHaveLength(1);
    const sheet = withEngine(
      <DateInput
        label="Due"
        value="2026-03-21"
        onChange={noop}
        presentation="bottom-sheet"
      />,
      {host: false},
    );
    expect(sheet.root.findAll(isPopover)).toHaveLength(0);
    const range = withEngine(
      <DateRangeInput
        label="Stay"
        value={{start: '', end: ''}}
        onChange={noop}
        presentation="popover"
      />,
      {host: false},
    );
    expect(range.root.findAll(isPopover)).toHaveLength(1);
  });

  it('a mouse on the field switches adaptive values to the popover (fine pointer)', () => {
    const isPopover = (node: ReactTestInstance) =>
      (node.type as {name?: string}).name === 'Popover';
    const tree = withEngine(
      <DateInput label="Due" value="2026-03-21" onChange={noop} />,
      {host: false},
    );
    expect(tree.root.findAll(isPopover)).toHaveLength(0);
    const box = tree.root.findAll(
      node => typeof node.props.onPointerDown === 'function',
    )[0]!;
    act(() => box.props.onPointerDown({nativeEvent: {pointerType: 'mouse'}}));
    expect(tree.root.findAll(isPopover)).toHaveLength(1);
  });
});

describe('host props (core names and ISO values kept)', () => {
  it('the shared date field: mode date, ISO value and bounds, locale, first day, tint = accent, mode, compact by default, the field words', () => {
    const tree = withEngine(
      <DateField
        id="due"
        min="2026-01-01"
        max="2026-12-31"
        weekStartsOn={1}
        hasClear
      />,
    );
    const [picker] = pickers(tree.root);
    expect(hostProps(picker!)).toMatchObject({
      mode: 'date',
      value: '2026-03-21',
      min: '2026-01-01',
      max: '2026-12-31',
      locale: 'en-US',
      firstDayOfWeek: 1,
      minuteInterval: 1,
      pickerStyle: 'compact',
      title: 'Due',
      displayValue: 'Mar 21, 2026',
      tint: accent(),
      colorScheme: 'light',
      hasClear: true,
      isDisabled: false,
      testID: 'due',
      nativeID: 'due',
      words: {
        done: 'Done',
        cancel: 'Cancel',
        clear: expect.stringMatching(/Clear.*Due/),
      },
    });
    expect(hostProps(picker!).accessibilityLabel).toMatch(/Due/);
  });

  it('pickerStyle reaches the picker; dark mode is the color scheme', () => {
    hosting(true);
    const tree = renderWithTheme(<DateField value="" pickerStyle="inline" />, {
      mode: 'dark',
    });
    expect(hostProps(pickers(tree.root)[0]!)).toMatchObject({
      pickerStyle: 'inline',
      colorScheme: 'dark',
      value: '',
      displayValue: '',
      placeholder: 'Select a date',
      hasClear: false,
    });
  });

  it('iOS: a dark-page theme in light appearance tells the picker its chrome appearance (dark); Android: the mode', () => {
    hosting(true);
    const schemeIn = (theme: 'gothic' | 'neutral', mode: 'light' | 'dark') =>
      hostProps(
        pickers(
          renderWithTheme(<DateField value="" />, {theme, mode}).root,
        )[0]!,
      ).colorScheme;
    withOS('ios', () => {
      expect(schemeIn('gothic', 'light')).toBe('dark');
      expect(schemeIn('gothic', 'dark')).toBe('dark');
      expect(schemeIn('neutral', 'light')).toBe('light');
      expect(schemeIn('neutral', 'dark')).toBe('dark');
    });
    withOS('android', () => {
      expect(schemeIn('gothic', 'light')).toBe('light');
    });
  });

  it('TimeInput: mode time, minuteInterval from increment, hourCycle from hourFormat', () => {
    withOS('ios', () => {
      const [picker] = pickers(
        withEngine(
          <TimeInput
            label="At"
            value="14:30"
            onChange={noop}
            increment={15}
            hourFormat="24h"
            min="08:00"
            max="18:00"
          />,
        ).root,
      );
      expect(hostProps(picker!)).toMatchObject({
        mode: 'time',
        value: '14:30',
        minuteInterval: 15,
        hourCycle: 'h23',
        min: '08:00',
        max: '18:00',
        displayValue: '14:30',
      });
    });
  });

  it('an attached status slides under the native picker’s Astryx field on iOS and Android, as under the drawn field', () => {
    const status = {type: 'error', message: 'Outside office hours'} as const;
    const strips = (root: ReactTestInstance) =>
      root.findAll(
        node =>
          (node.type as unknown) === 'View' &&
          ((
            StyleSheet.flatten(node.props.style) as
              {marginTop?: number} | undefined
          )?.marginTop ?? 0) < 0,
      );
    withOS('ios', () => {
      expect(
        pickers(
          withEngine(
            <TimeInput
              label="At"
              value="14:30"
              onChange={noop}
              status={status}
            />,
          ).root,
        ),
      ).toHaveLength(1);
      expect(
        strips(
          withEngine(
            <TimeInput
              label="At"
              value="14:30"
              onChange={noop}
              status={status}
            />,
          ).root,
        ),
      ).toHaveLength(1);
      expect(
        strips(
          withEngine(
            <DateInput
              label="Due"
              value="2026-03-21"
              onChange={noop}
              status={status}
            />,
          ).root,
        ),
      ).toHaveLength(1);
      expect(
        strips(
          withEngine(
            <DateRangeInput
              label="Stay"
              value={{start: '2026-03-10', end: '2026-03-14'}}
              onChange={noop}
              status={status}
            />,
          ).root,
        ),
      ).toHaveLength(1);
      // The typed field is an opaque bordered box too: the status slides under its lower half.
      expect(
        strips(
          withEngine(
            <TimeInput
              label="At"
              value="14:30"
              onChange={noop}
              status={status}
              presentation="text-input"
            />,
          ).root,
        ),
      ).toHaveLength(1);
    });
    withOS('android', () => {
      expect(
        strips(
          withEngine(
            <TimeInput
              label="At"
              value="14:30"
              onChange={noop}
              status={status}
            />,
          ).root,
        ),
      ).toHaveLength(1);
    });
  });

  it('DateTimeInput: one picker in dateTime mode with the whole ISO value', () => {
    const [picker] = pickers(
      withEngine(
        <DateTimeInput
          label="Starts"
          value="2026-03-21T14:30"
          onChange={noop}
          timeIncrement={5}
          min="2026-03-01T00:00"
        />,
      ).root,
    );
    expect(hostProps(picker!)).toMatchObject({
      mode: 'dateTime',
      value: '2026-03-21T14:30',
      min: '2026-03-01T00:00',
    });
  });

  it('DateRangeInput: the range, its bounds and the Starts/Ends row titles', () => {
    const [picker] = rangePickers(
      withEngine(
        <DateRangeInput
          label="Stay"
          value={{start: '2026-03-10', end: '2026-03-14'}}
          onChange={noop}
          min="2026-03-01"
        />,
      ).root,
    );
    expect(hostProps(picker!)).toMatchObject({
      value: {start: '2026-03-10', end: '2026-03-14'},
      min: '2026-03-01',
      startLabel: 'Starts',
      endLabel: 'Ends',
      title: 'Stay',
    });
  });

  it('inside an InputGroup the date field stays the Astryx field (it joins the group’s border)', () => {
    const tree = withEngine(
      <InputGroup label="Deadline">
        <DateInput label="Date" value="2026-03-21" onChange={noop} />
      </InputGroup>,
    );
    expect(pickers(tree.root)).toHaveLength(0);
  });
});

describe('value events and the haptic rule', () => {
  let platform: RecordingPlatform | null = null;
  afterEach(() => {
    platform?.restore();
    platform = null;
  });
  /** The controls package double plus the platform's haptics scripted available, with the events the library sends recorded. */
  function haptic() {
    platform = createRecordingPlatform();
    const rec = createRecordingControls([...ALL]);
    return {
      played: platform.played as HapticEvent[],
      Provider: platform.Provider,
      rec,
    };
  }

  it('a pick from a surface with no OS feedback commits and plays select once; the wheels (system feedback) play nothing', () => {
    const {played, Provider} = haptic();
    const onChange = jest.fn();
    const tree = withEngine(<DateField onCommit={onChange} />, {Provider});
    act(() =>
      hostProps(pickers(tree.root)[0]!).onChange({
        value: '2026-04-02',
        feedback: 'none',
      }),
    );
    expect(onChange).toHaveBeenCalledWith('2026-04-02');
    expect(played.filter(event => event.moment === 'select')).toHaveLength(1);
    act(() =>
      hostProps(pickers(tree.root)[0]!).onChange({
        value: '2026-04-03',
        feedback: 'system',
      }),
    );
    expect(onChange).toHaveBeenLastCalledWith('2026-04-03');
    expect(played.filter(event => event.moment === 'select')).toHaveLength(1);
  });

  it('the same value does not call onChange again; clearing reports an empty string', () => {
    const {Provider} = haptic();
    const onChange = jest.fn();
    const tree = withEngine(<DateField onCommit={onChange} hasClear />, {
      Provider,
    });
    act(() =>
      hostProps(pickers(tree.root)[0]!).onChange({
        value: '2026-03-21',
        feedback: 'system',
      }),
    );
    expect(onChange).not.toHaveBeenCalled();
    act(() =>
      (hostProps(pickers(tree.root)[0]!).onClear as (event: object) => void)(
        {},
      ),
    );
    expect(onChange).toHaveBeenCalledWith('');
  });

  it('DateRangeInput commits the picked range', () => {
    const {Provider} = haptic();
    const onChange = jest.fn();
    const tree = withEngine(
      <DateRangeInput
        label="Stay"
        value={{start: '', end: ''}}
        onChange={onChange}
      />,
      {Provider},
    );
    act(() =>
      hostProps(rangePickers(tree.root)[0]!).onChange({
        value: {start: '2026-03-10', end: '2026-03-12'},
        feedback: 'none',
      }),
    );
    expect(onChange).toHaveBeenCalledWith({
      start: '2026-03-10',
      end: '2026-03-12',
    });
  });

  it('a picker that opens a dialog from the field (Android) gets the Astryx field: words, role button, open on press', () => {
    const {Provider, rec} = haptic();
    rec.state.rendersField = true;
    const tree = withEngine(<DateField />, {Provider});
    const trigger = findAllByRole(tree.root, 'button').find(
      node => node.props.accessibilityLabel === 'Due',
    )!;
    expect(trigger.props.accessibilityValue).toEqual({text: 'Mar 21, 2026'});
    press(trigger);
    const picker = pickers(tree.root)[0]!;
    // The double's open reports the dialog through onOpenChange; the field then draws its focused look.
    expect(typeof hostProps(picker).onOpenChange).toBe('function');
    rec.state.rendersField = false;
  });

  it('focus returns to the Astryx field once the native picker closes (the iOS sheet, the Android dialog)', () => {
    const {Provider, rec} = haptic();
    rec.state.rendersField = true;
    jest.useFakeTimers();
    const tree = withEngine(<DateField id="due" />, {Provider});
    const trigger = findAllByRole(tree.root, 'button').find(
      node => node.props.accessibilityLabel === 'Due',
    )!;
    press(trigger);
    fakeAccessibilityInfo.focused.length = 0;
    act(() =>
      (
        hostProps(pickers(tree.root)[0]!).onOpenChange as (event: {
          isOpen: boolean;
        }) => void
      )({isOpen: false}),
    );
    act(() => {
      jest.runOnlyPendingTimers();
    });
    const focused = fakeAccessibilityInfo.focused as Array<{
      props?: {testID?: string};
    }>;
    expect(focused[focused.length - 1]?.props?.testID).toBe('due');
    jest.useRealTimers();
    rec.state.rendersField = false;
  });
});

describe('drawn by default; native only under an opt-in', () => {
  const value = {start: '2026-03-10', end: '2026-03-14'};
  const family = (
    <>
      <DateInput label="Due" value="2026-03-21" onChange={noop} />
      <TimeInput label="At" value="08:00" onChange={noop} />
      <DateTimeInput label="Starts" value="2026-03-21T08:00" onChange={noop} />
      <DateRangeInput label="Stay" value={value} onChange={noop} />
    </>
  );

  it('with the platform’s pickers present and no opt-in, all four draw the Astryx field (no native picker, no warning)', () => {
    hosting(true);
    const tree = renderWithTheme(family);
    expect(pickers(tree.root)).toHaveLength(0);
    expect(rangePickers(tree.root)).toHaveLength(0);
    expect(textInputs(tree.root)).toHaveLength(2);
    expect(fieldButtons(tree.root, 'Due')).toHaveLength(1);
    expect(fieldButtons(tree.root, 'Starts')).toHaveLength(1);
    expect(warn).not.toHaveBeenCalled();
  });

  it('a theme that prefers platform controls (iOS Default, native.presentation all) brings the native pickers; Neutral, Y2K and a pill theme do not', () => {
    hosting(true);
    const native = renderWithTheme(family, {theme: 'iosDefault'});
    // DateInput draws only the Astryx picker; TimeInput and DateTimeInput take the native picker.
    expect(pickers(native.root)).toHaveLength(2);
    expect(fieldButtons(native.root, 'Due')).toHaveLength(1);
    expect(rangePickers(native.root)).toHaveLength(1);
    for (const theme of ['neutral', 'y2k', 'matcha'] as const) {
      const drawn = renderWithTheme(family, {theme});
      expect([
        theme,
        pickers(drawn.root).length + rangePickers(drawn.root).length,
      ]).toEqual([theme, 0]);
    }
  });

  it('the provider’s nativePresentation opts a subtree in per control; the prop and a nested none still win', () => {
    hosting(true);
    const only = renderWithTheme(
      <AstryxCapabilitiesProvider
        nativePresentation={{TimeInput: 'adaptive-native'}}>
        {family}
      </AstryxCapabilitiesProvider>,
    );
    expect(pickers(only.root)).toHaveLength(1);
    expect(hostProps(pickers(only.root)[0]!)).toMatchObject({mode: 'time'});
    const declined = renderWithTheme(
      <TimeInput
        label="At"
        value="08:00"
        onChange={noop}
        presentation="text-input"
      />,
      {theme: 'iosDefault'},
    );
    expect(pickers(declined.root)).toHaveLength(0);
    const reset = renderWithTheme(
      <AstryxCapabilitiesProvider nativePresentation="none">
        {family}
      </AstryxCapabilitiesProvider>,
      {theme: 'iosDefault'},
    );
    expect(pickers(reset.root).length + rangePickers(reset.root).length).toBe(
      0,
    );
  });
});
