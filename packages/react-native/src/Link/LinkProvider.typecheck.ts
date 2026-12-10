// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for LinkProvider (rn-library.md section 4). No runtime.
import type {LinkProviderProps} from './LinkProvider';

const routes: string[] = [];
const navigate = (href: string): void => {
  routes.push(href);
};
const navigateAsync = async (href: string): Promise<void> => {
  routes.push(href);
};

export const accepted: LinkProviderProps[] = [
  {component: navigate, children: null},
  {component: navigateAsync, children: null, id: 'p', isHidden: false},
];

export const rejected: LinkProviderProps[] = [
  // prettier-ignore
  // @ts-expect-error component (the app opener) is required
  {children: null},
  // prettier-ignore
  // @ts-expect-error component is a function of the href, not a web link component name
  {component: 'a', children: null},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {component: navigate, children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {component: navigate, children: null, testID: 'x'},
];
