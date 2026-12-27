// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The app's entry: registers {{shellName}} (the name in package.json astryx.shell, which the generated shells launch)
 * with the platform's app root around the app.
 *
 * @format
 */

import React from 'react';
import {AppRegistry} from 'react-native';
import {AstryxAppRoot} from '@astryxdesign/react-native';
import App from './App';

function Root() {
  return (
    <AstryxAppRoot>
      <App />
    </AstryxAppRoot>
  );
}

AppRegistry.registerComponent('{{shellName}}', () => Root);
