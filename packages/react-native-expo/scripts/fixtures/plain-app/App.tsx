// Copyright (c) Meta Platforms, Inc. and affiliates.

// The screen of the plain-dependency smoke (packages/react-native-expo/scripts/plain-dependency-smoke.mjs): a stock
// React Native or Expo app that installs @astryxdesign/react-native as an ordinary dependency (no shell, no config
// plugin, no Podfile helper) and renders a few components from the package root. Each component's label is its accessible name (the
// public props carry no separate accessibilityLabel); every label below is read back from the device's accessibility
// tree, so keep them in step with PLAIN_LABELS in the script.
import React from 'react';
import {ScrollView} from 'react-native';
import {
  AstryxAppRoot,
  Button,
  List,
  ListItem,
  Switch,
  Text,
  TextInput,
} from '@astryxdesign/react-native';

function Screen(): React.JSX.Element {
  const [name, setName] = React.useState('');
  const [on, setOn] = React.useState(true);
  const [presses, setPresses] = React.useState(0);
  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{padding: 24, gap: 16}}>
      <Text>Plain text</Text>
      <Button label="Plain button" onPress={() => setPresses(presses + 1)} />
      <TextInput label="Plain field" value={name} onChange={setName} />
      <List>
        <ListItem label="Plain row 1" />
        <ListItem label="Plain row 2" />
        <ListItem label="Plain row 3" />
      </List>
      <Switch label="Plain switch" value={on} onChange={setOn} />
    </ScrollView>
  );
}

export default function App(): React.JSX.Element {
  return (
    <AstryxAppRoot>
      <Screen />
    </AstryxAppRoot>
  );
}
