// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Button} from '../Button/Button';
import {VStack} from '../VStack/VStack';
import {Link} from './Link';
import {RouterSample} from './internal/RouterSample';
import type {LinkProviderProps} from './LinkProvider';
import {LINK_PROVIDER_CONTRACT} from './LinkProvider.contract';

/** A script destination (rejected by the navigation rule), built so no script URL literal appears in source. */
const SCRIPT_URL = ['javascript', 'alert(1)'].join(':');
const MANY_PROJECTS = Array.from({length: 24}, (_, index) => index + 1);

export const examples = defineExamples<LinkProviderProps>({
  name: 'LinkProvider',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Links through the app router',
      description:
        "No view of its own. Every href below (here on Buttons) opens through the app's function (here an in-memory route shown underneath) instead of the system opener; a javascript: destination never reaches it.",
      props: {
        ...seed<LinkProviderProps>('LinkProvider', LINK_PROVIDER_CONTRACT),
      },
      source: [
        '// RouterSample is the doc site’s in-memory router (it records the last href it was given), not a library component.',
        '<RouterSample>',
        '  <VStack gap={2}>',
        '    <Button label="Settings" href="/settings" />',
        '    <Button label="Project 42" href="/projects/42" />',
        '    <Button',
        '      label="Rejected destination"',
        '      href="javascript:alert(1)"',
        '    />',
        '  </VStack>',
        '</RouterSample>',
      ].join('\n'),
      render: () => (
        <RouterSample>
          <VStack gap={2}>
            <Button label="Settings" href="/settings" />
            <Button label="Project 42" href="/projects/42" />
            <Button label="Rejected destination" href={SCRIPT_URL} />
          </VStack>
        </RouterSample>
      ),
    },
  ],
  stories: [
    {
      id: 'links-and-buttons',
      label: 'Links and buttons together',
      render: () => (
        <RouterSample>
          <VStack gap={2}>
            <Link href="/settings/privacy" isStandalone>
              Privacy settings
            </Link>
            <Button label="Billing" href="/settings/billing" />
          </VStack>
        </RouterSample>
      ),
    },
    {
      id: 'many-links',
      label: '24 links',
      render: () => (
        <RouterSample>
          <VStack gap={1}>
            {MANY_PROJECTS.map(n => (
              <Link
                key={n}
                href={`/projects/${n}`}
                isStandalone>{`Project ${n}`}</Link>
            ))}
          </VStack>
        </RouterSample>
      ),
    },
    {
      id: 'long-route',
      label: 'Very long route',
      render: () => (
        <RouterSample>
          <Button
            label="Quarterly report"
            href="/projects/42/reports/2026/quarterly/regional-breakdown/north-west/archived-drafts/final-review"
          />
        </RouterSample>
      ),
    },
    {
      id: 'non-latin-route',
      label: 'Non-Latin routes and labels',
      render: () => (
        <RouterSample>
          <VStack gap={2}>
            <Link href="/人物/李小龍" isStandalone>
              李小龍
            </Link>
            <Link href="/ar/مرحبا" isStandalone>
              مرحبا بالعالم
            </Link>
          </VStack>
        </RouterSample>
      ),
    },
    {
      id: 'external-address',
      label: 'Full web address through the router',
      render: () => (
        <RouterSample>
          <Link
            href="https://example.com/help/billing"
            isStandalone
            isExternalLink>
            Billing help
          </Link>
        </RouterSample>
      ),
    },
    {
      id: 'nested',
      label: 'Nested providers, the inner one wins',
      render: () => (
        <RouterSample>
          <VStack gap={2}>
            <Button label="Outer router" href="/outer" />
            <RouterSample>
              <Button label="Inner router" href="/inner" />
            </RouterSample>
          </VStack>
        </RouterSample>
      ),
    },
    {
      id: 'disabled-link',
      label: 'Disabled link',
      render: () => (
        <RouterSample>
          <Link href="/settings" isStandalone isDisabled>
            Settings
          </Link>
        </RouterSample>
      ),
    },
    {
      id: 'no-links',
      label: 'No links inside',
      render: () => <RouterSample>{null}</RouterSample>,
    },
  ],
});
