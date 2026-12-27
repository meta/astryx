// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * `Screen` and `Group`: configuration elements read by their navigator, never rendered themselves. A
 * navigator collects its screens from its children (through fragments and groups), with each group's
 * `screenOptions` applying under the screen's own options.
 */
import React from 'react';
import type {
  GroupProps,
  ListenersInput,
  OptionsInput,
  ScreenConfigProps,
  ScreenLayoutArgs,
} from './types';
import type {ParamListBase, RouteParams} from '../router/types';

export function Screen(
  _props: ScreenConfigProps<ParamListBase, string, object>,
): null {
  return null;
}

export function Group(_props: GroupProps<ParamListBase, object>): null {
  return null;
}

export type CollectedScreen = {
  name: string;
  component?: React.ComponentType<any>;
  getComponent?: () => React.ComponentType<any>;
  renderChildren?: (props: any) => React.ReactNode;
  options?: OptionsInput<ParamListBase, object>;
  groupOptions: ReadonlyArray<OptionsInput<ParamListBase, object>>;
  initialParams?: object;
  getId?: (args: {params: RouteParams}) => string | undefined;
  listeners?: ListenersInput<ParamListBase>;
  layout?: (
    props: ScreenLayoutArgs<ParamListBase, object>,
  ) => React.ReactElement;
};

/** The screens in `children`, in order. Throws on a duplicate name or an unknown child element. */
export function collectScreens(
  children: React.ReactNode,
  groupOptions: ReadonlyArray<OptionsInput<ParamListBase, object>> = [],
  into: CollectedScreen[] = [],
): CollectedScreen[] {
  React.Children.forEach(children, child => {
    if (child == null || typeof child === 'boolean') {
      return;
    }
    if (!React.isValidElement(child)) {
      throw new Error(
        `A navigator only accepts Screen, Group or Fragment children (got ${String(child)}).`,
      );
    }
    if (child.type === React.Fragment) {
      collectScreens(
        (child.props as {children?: React.ReactNode}).children,
        groupOptions,
        into,
      );
      return;
    }
    if (child.type === Group) {
      const props = child.props as GroupProps<ParamListBase, object>;
      collectScreens(
        props.children,
        props.screenOptions !== undefined
          ? [...groupOptions, props.screenOptions]
          : groupOptions,
        into,
      );
      return;
    }
    if (child.type === Screen) {
      const props = child.props as ScreenConfigProps<
        ParamListBase,
        string,
        object
      > & {children?: unknown};
      if (into.some(screen => screen.name === props.name)) {
        throw new Error(`A navigator has two screens named "${props.name}".`);
      }
      const renderChildren =
        typeof props.children === 'function'
          ? (props.children as (p: any) => React.ReactNode)
          : undefined;
      if (!props.component && !props.getComponent && !renderChildren) {
        throw new Error(
          `Screen "${props.name}" needs a component, getComponent or a children function.`,
        );
      }
      into.push({
        name: props.name,
        groupOptions,
        ...(props.component ? {component: props.component} : null),
        ...(props.getComponent ? {getComponent: props.getComponent} : null),
        ...(renderChildren ? {renderChildren} : null),
        ...(props.options !== undefined ? {options: props.options} : null),
        ...(props.initialParams !== undefined
          ? {initialParams: props.initialParams as object}
          : null),
        ...(props.getId
          ? {getId: props.getId as NonNullable<CollectedScreen['getId']>}
          : null),
        ...(props.listeners !== undefined
          ? {listeners: props.listeners}
          : null),
        ...(props.layout ? {layout: props.layout} : null),
      });
      return;
    }
    const name =
      typeof child.type === 'string'
        ? child.type
        : ((child.type as {displayName?: string; name?: string}).displayName ??
          (child.type as {name?: string}).name);
    throw new Error(
      `A navigator only accepts Screen, Group or Fragment children (got <${name ?? 'unknown'}>).`,
    );
  });
  return into;
}
