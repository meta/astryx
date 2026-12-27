// Copyright (c) Meta Platforms, Inc. and affiliates.

// check:rn-only-props (scripts/check-rn-only-props.mjs): which props count as React Native only, what each must carry,
// and the checkout's catalog pages pass. `node --test scripts/check-rn-only-props.test.mjs`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {checkRnOnlyProps, differsFromWeb, HAS_PAGES, isReactNativeOnly, pageFindings, PAGES_DIR} from './check-rn-only-props.mjs';

// The checkout's own pages come from the example app; a checkout of the package alone has none.
const NO_PAGES = !HAS_PAGES && 'no example app in this checkout: the doc pages are generated there';

const prop = (name, extra = {}) => ({name, contractDescription: 'Does a thing.', platforms: ['ios', 'android'], platformView: false, kind: 'web', divergesFromUpstream: null, ...extra});
const rnOnly = (name, extra = {}) => prop(name, {kind: 'reactNativeOnly', ...extra});
const differs = (name, extra = {}) => prop(name, {kind: 'differsFromWeb', ...extra});

test('web props are not React Native only; library additions and platform-view props are; a web prop that differs is neither', () => {
  assert.equal(isReactNativeOnly(prop('label')), false);
  assert.equal(isReactNativeOnly(rnOnly('onPress', {divergesFromUpstream: 'React Native name'})), true);
  assert.equal(isReactNativeOnly(rnOnly('menuStyle', {platformView: true, platforms: ['ios']})), true);
  const size = differs('size', {divergesFromUpstream: "core's numeric sizes"});
  assert.equal(isReactNativeOnly(size), false, 'a web prop with other values is still web\'s prop');
  assert.equal(differsFromWeb(size), true);
  assert.equal(differsFromWeb(prop('label')), false);
});

test('each React Native-only prop needs a reason (unless platform-scoped), a description and its platforms; a differing web prop needs its reason', () => {
  const page = {
    name: 'Widget',
    contract: {
      props: [
        prop('label', {contractDescription: ''}),
        rnOnly('fine', {divergesFromUpstream: 'Web has no such thing'}),
        rnOnly('noReason', {divergesFromUpstream: ''}),
        rnOnly('noDoc', {divergesFromUpstream: 'Why', contractDescription: '  '}),
        rnOnly('noPlatform', {divergesFromUpstream: 'Why', platforms: []}),
        rnOnly('scoped', {platformView: true, platforms: ['android']}),
        rnOnly('scopedNoDoc', {platformView: true, platforms: ['ios'], contractDescription: undefined}),
        differs('tone', {divergesFromUpstream: 'a library default', contractDescription: ''}),
        differs('silent', {divergesFromUpstream: ''}),
        prop('unknown', {kind: undefined}),
      ],
    },
  };
  assert.deepEqual(pageFindings(page).map(finding => finding.split(':')[0]), ['Widget.noReason', 'Widget.noDoc', 'Widget.noPlatform', 'Widget.scopedNoDoc', 'Widget.silent', 'Widget.unknown']);
});

test('only catalog pages are read', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rn-only-props-'));
  try {
    fs.mkdirSync(path.join(dir, 'pages'));
    const page = (name, props) => fs.writeFileSync(path.join(dir, 'pages', `${name}.json`), JSON.stringify({name, contract: {props}}));
    page('Button', [rnOnly('onPress', {divergesFromUpstream: 'React Native name'}), differs('icon', {divergesFromUpstream: 'takes an element too'})]);
    page('Gadget', [rnOnly('x', {divergesFromUpstream: ''})]);
    fs.writeFileSync(path.join(dir, 'coverage.json'), JSON.stringify({components: {Button: {}}}));
    const result = checkRnOnlyProps({pagesDir: path.join(dir, 'pages'), coverageFile: path.join(dir, 'coverage.json')});
    assert.deepEqual(result.findings, []);
    assert.deepEqual(result.props.map(item => `${item.component}.${item.name}`), ['Button.onPress']);
    assert.deepEqual(result.differing.map(item => `${item.component}.${item.name}`), ['Button.icon']);
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
});

test('the checkout passes: every React Native-only prop of a catalog component is documented', {skip: NO_PAGES}, () => {
  const {findings, props, differing, components} = checkRnOnlyProps();
  assert.deepEqual(findings, []);
  assert.ok(props.length > 100 && components > 40, `${props.length} props on ${components} components`);
  assert.ok(differing.length > 20, `${differing.length} web props differ`);
});

test('the checkout\'s pages: Avatar.size differs from web (core\'s numeric sizes), AlertDialog.onDismissed and Avatar.onPress are React Native only', {skip: NO_PAGES}, () => {
  const page = name => JSON.parse(fs.readFileSync(path.join(PAGES_DIR, `${name}.json`), 'utf8'));
  const kind = (name, propName) => page(name).contract.props.find(item => item.name === propName)?.kind;
  assert.equal(kind('Avatar', 'size'), 'differsFromWeb');
  assert.equal(kind('Avatar', 'tooltip'), 'differsFromWeb');
  assert.equal(kind('Avatar', 'onPress'), 'reactNativeOnly');
  assert.equal(kind('AlertDialog', 'onDismissed'), 'reactNativeOnly');
  assert.equal(kind('Avatar', 'src'), 'web');
});
