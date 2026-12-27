#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// check:rn-only-props — every React Native-only prop of a catalog component is documented in its contract and on its
// doc page.
//
// A catalog component (coverage.json `components`: a name Astryx web has) takes the props web documents plus props
// only this package offers: library additions (props web has no such prop for, in the contract header's "library
// additions" line) and platform-view props (a `<Name>IOSProps` / `<Name>AndroidProps` interface). Some of web's own props
// differ here (other values, a library default or type, in the "diverges from upstream" list but not library
// additions): those are web's props, and the page says how they differ. An app developer reading the doc page must be
// able to tell the React Native-only props apart from web's props, see where each is offered and what it is for. The doc site's page data
// (the example app's src/data/docs-pages/<Name>.json, generated from the contracts by generate-docs-data.mjs, kept
// current by check:generated) carries exactly what the contract says (each prop's `kind`: `web`, `differsFromWeb` or
// `reactNativeOnly`), so this reads it and asks, for every React Native-only prop:
//   marker     the prop is marked React Native only: a reason in the contract header's "diverges from upstream"
//              section, or a platform-view interface
//   purpose    the contract has a one-line description of what it does (its JSDoc)
//   platform   the platforms it is offered on (iOS, Android or both)
// and, for every web prop that differs, a reason (how it differs). Prints one line per finding and
// `check:rn-only-props: PASS|FAIL (<n> React Native-only props on <m> components; <k> web props differ)`; exit 1 on FAIL.
//
//   node scripts/check-rn-only-props.mjs [--list]   (--list prints every React Native-only prop as `Name.prop [platforms]`,
//                                                    then the web props that differ as `Name.prop (differs from web)`)
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {docAppPaths} from './docApp.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const PACKAGE_ROOT = path.resolve(HERE, '..');
export const PAGES_DIR = path.resolve(PACKAGE_ROOT, '../..', docAppPaths('src/data/docs-pages')[0] ?? 'docs-pages');
/** Whether this checkout has the doc pages (the example app generates them; a checkout of the package alone has none). */
export const HAS_PAGES = docAppPaths('src/data/docs-pages').length > 0;
export const COVERAGE = path.join(PACKAGE_ROOT, 'src/coverage.json');

/** Whether a page's contract prop is one only this package offers (not one of web's own props). */
export function isReactNativeOnly(prop) {
  return prop.kind === 'reactNativeOnly';
}

/** Whether a page's contract prop is one of web's props with values, a default or a type of this package's own. */
export function differsFromWeb(prop) {
  return prop.kind === 'differsFromWeb';
}

/** The findings for one page: `Name.prop: what is missing`. */
export function pageFindings(page) {
  const findings = [];
  const props = page.contract?.props ?? [];
  for (const prop of props.filter(isReactNativeOnly)) {
    const where = `${page.name}.${prop.name}`;
    if (!prop.platformView && !(typeof prop.divergesFromUpstream === 'string' && prop.divergesFromUpstream.trim() !== '')) {
      findings.push(`${where}: no reason in the contract's "diverges from upstream" section (the additions file's divergesFromUpstream entry)`);
    }
    if (!(typeof prop.contractDescription === 'string' && prop.contractDescription.trim() !== '')) {
      findings.push(`${where}: no description in the contract (give it a \`doc\` in the additions file)`);
    }
    if (!Array.isArray(prop.platforms) || prop.platforms.length === 0 || prop.platforms.some(platform => platform !== 'ios' && platform !== 'android')) {
      findings.push(`${where}: no platform list (iOS, Android or both)`);
    }
  }
  for (const prop of props.filter(differsFromWeb)) {
    if (!(typeof prop.divergesFromUpstream === 'string' && prop.divergesFromUpstream.trim() !== '')) {
      findings.push(`${page.name}.${prop.name}: differs from web without a reason in the contract's "diverges from upstream" section`);
    }
  }
  for (const prop of props) {
    if (!['web', 'differsFromWeb', 'reactNativeOnly'].includes(prop.kind)) findings.push(`${page.name}.${prop.name}: no kind in the page data (run \`npm run docs-data\`)`);
  }
  return findings;
}

/** Every catalog page's React Native-only props and the findings over them. */
export function checkRnOnlyProps({pagesDir = PAGES_DIR, coverageFile = COVERAGE} = {}) {
  const catalog = new Set(Object.keys(JSON.parse(fs.readFileSync(coverageFile, 'utf8')).components ?? {}));
  const findings = [];
  const props = [];
  const differing = [];
  const files = fs.readdirSync(pagesDir).filter(file => file.endsWith('.json')).sort();
  for (const file of files) {
    const page = JSON.parse(fs.readFileSync(path.join(pagesDir, file), 'utf8'));
    if (!catalog.has(page.name) || !page.contract) continue;
    for (const prop of page.contract.props.filter(isReactNativeOnly)) props.push({component: page.name, name: prop.name, platforms: prop.platforms});
    for (const prop of page.contract.props.filter(differsFromWeb)) differing.push({component: page.name, name: prop.name});
    findings.push(...pageFindings(page));
  }
  return {findings, props, differing, components: new Set(props.map(prop => prop.component)).size};
}

function main() {
  if (!HAS_PAGES) {
    console.log('check:rn-only-props: skipped (no example app in this checkout: the doc pages it reads are generated there)');
    return;
  }
  const {findings, props, differing, components} = checkRnOnlyProps();
  if (process.argv.includes('--list')) {
    for (const prop of props) console.log(`${prop.component}.${prop.name} [${prop.platforms.join(', ')}]`);
    for (const prop of differing) console.log(`${prop.component}.${prop.name} (differs from web)`);
  }
  for (const finding of findings) console.log(`check:rn-only-props: ${finding}`);
  console.log(`check:rn-only-props: ${findings.length === 0 ? 'PASS' : 'FAIL'} (${props.length} React Native-only props on ${components} components; ${differing.length} web props differ)`);
  if (findings.length > 0) process.exit(1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
