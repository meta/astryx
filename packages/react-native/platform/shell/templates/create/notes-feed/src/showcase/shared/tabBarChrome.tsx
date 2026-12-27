// Copyright (c) Meta Platforms, Inc. and affiliates.

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {useIsFocused, useTabBarHeight} from '../../nav';

type Report = (reporter: object, height: number) => void;

const TabBarChromeContext = createContext<Report>(() => {});
TabBarChromeContext.displayName = 'ShowcaseTabBarChrome';

/** Collects its tabs' reports; renders `children` with the largest (the tab bar's height while a tab is in front, else 0). */
export function TabBarChromeHost({
  children,
}: {
  children: (tabBar: number) => React.ReactNode;
}): React.JSX.Element {
  const [reports, setReports] = useState<ReadonlyMap<object, number>>(
    () => new Map(),
  );
  const report = useCallback<Report>((reporter, height) => {
    setReports(previous => {
      if ((previous.get(reporter) ?? 0) === height) {
        return previous;
      }
      const next = new Map(previous);
      if (height > 0) {
        next.set(reporter, height);
      } else {
        next.delete(reporter);
      }
      return next;
    });
  }, []);
  return (
    <TabBarChromeContext.Provider value={report}>
      {children(Math.max(0, ...reports.values()))}
    </TabBarChromeContext.Provider>
  );
}

function TabBarChromeReporter(): null {
  const report = useContext(TabBarChromeContext);
  const height = useTabBarHeight();
  const focused = useIsFocused();
  const [self] = useState(() => ({}));
  useEffect(
    () => report(self, focused ? height : 0),
    [report, self, focused, height],
  );
  useEffect(() => () => report(self, 0), [report, self]);
  return null;
}

const reporting = new WeakMap<React.ComponentType, React.ComponentType>();

/**
 * A tab's component with its tab bar reporter beside it (stable per component, so `component={reportingTab(Tab)}` can
 * be written inline). The reporter renders inside the tab's screen, so it reads that tab's focus and insets (a
 * navigator's `screenLayout` renders outside the tab's route contexts).
 */
export function reportingTab<Props extends object>(
  Content: React.ComponentType<Props>,
): React.ComponentType<Props> {
  let wrapped = reporting.get(Content as React.ComponentType) as
    React.ComponentType<Props> | undefined;
  if (!wrapped) {
    function ReportingTab(props: Props): React.JSX.Element {
      return (
        <>
          <Content {...props} />
          <TabBarChromeReporter />
        </>
      );
    }
    ReportingTab.displayName = `ReportingTab(${Content.displayName ?? Content.name ?? 'Tab'})`;
    wrapped = ReportingTab;
    reporting.set(
      Content as React.ComponentType,
      wrapped as React.ComponentType,
    );
  }
  return wrapped;
}
