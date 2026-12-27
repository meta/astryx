// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The `layer-split-nocss` app, loaded by a root page and by a page in a nested
 * folder. With a relative Vite `base`, each page must find the one shared
 * StyleX stylesheet by a path from its own folder.
 */

import {createRoot} from 'react-dom/client';
import {Theme} from '@astryxdesign/core/theme';
import {App} from '../layer-split/App';
import {fixtureTheme} from '../layer-split/theme';

createRoot(document.getElementById('root')!).render(
  <Theme theme={fixtureTheme} mode="light">
    <App />
  </Theme>,
);
