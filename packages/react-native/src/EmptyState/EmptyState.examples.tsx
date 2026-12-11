// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {VStack} from '../VStack/VStack';
import {EmptyState, type EmptyStateProps} from './EmptyState';
import {EMPTY_STATE_CONTRACT} from './EmptyState.contract';

/** The props without the seeded description, for the stories that have none. */
function withoutDescription(
  props: Partial<EmptyStateProps>,
): Partial<EmptyStateProps> {
  const rest = {...props};
  delete rest.description;
  return rest;
}

export const examples = defineExamples<EmptyStateProps>({
  name: 'EmptyState',
  status: 'platform-differences',
  gaps: [
    {
      kind: 'platform',
      text: "headingLevel is not conveyed to screen readers: React Native 0.88 has no heading-level property, so the title is a header element of no level (as Heading's gap).",
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Empty state',
      props: {...seed<EmptyStateProps>('EmptyState', EMPTY_STATE_CONTRACT)},
      render: props => (
        <EmptyState {...props} title={props.title ?? 'No results found'} />
      ),
    },
    {
      id: 'first-run',
      title: 'First run with two actions',
      description: 'Actions sit in a row, and stack at the largest text sizes.',
      props: {
        title: 'No projects yet',
        description:
          'Create a project to start collecting feedback from your team.',
        icon: 'upload',
        headingLevel: 2,
      },
      source: [
        '<EmptyState',
        '  title="No projects yet"',
        '  description="Create a project to start collecting feedback from your team."',
        '  icon="upload"',
        '  headingLevel={2}',
        '  actions={',
        '    <>',
        '      <Button label="Create project" variant="primary" />',
        '      <Button label="Import" variant="secondary" />',
        '    </>',
        '  }',
        '/>',
      ].join('\n'),
      render: props => (
        <EmptyState
          {...props}
          title={props.title ?? 'No projects yet'}
          actions={
            <>
              <Button label="Create project" variant="primary" />
              <Button label="Import" variant="secondary" />
            </>
          }
        />
      ),
    },
    {
      id: 'compact-in-card',
      title: 'Compact in a narrow panel',
      description: 'Reduced spacing; the actions stack.',
      props: {
        title: 'Inbox cleared',
        description: 'New messages will appear here.',
        icon: 'checkDouble',
        isCompact: true,
      },
      source: [
        '<VStack',
        '  padding={2}',
        '>',
        '  <EmptyState',
        '    title="Inbox cleared"',
        '    description="New messages will appear here."',
        '    icon="checkDouble"',
        '    isCompact',
        '    actions={',
        '      <>',
        '        <Button label="Refresh" variant="secondary" />',
        '        <Button label="Settings" variant="ghost" />',
        '      </>',
        '    }',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack padding={2}>
          <EmptyState
            {...props}
            title={props.title ?? 'Inbox cleared'}
            actions={
              <>
                <Button label="Refresh" variant="secondary" />
                <Button label="Settings" variant="ghost" />
              </>
            }
          />
        </VStack>
      ),
    },
  ],
  stories: [
    {id: 'compact', label: 'Compact', props: {isCompact: true}},
    {id: 'with-icon', label: 'With an icon', props: {icon: 'search'}},
    {
      id: 'title-only',
      label: 'Title only',
      render: props => (
        <EmptyState
          {...withoutDescription(props)}
          title={props.title ?? 'No results found'}
        />
      ),
    },
    {
      id: 'icon-no-description',
      label: 'Icon, no description',
      props: {icon: 'search'},
      render: props => (
        <EmptyState
          {...withoutDescription(props)}
          title={props.title ?? 'No results found'}
        />
      ),
    },
    {
      id: 'compact-icon',
      label: 'Compact with an icon',
      props: {isCompact: true, icon: 'search'},
    },
    {id: 'heading-level-1', label: 'Heading level 1', props: {headingLevel: 1}},
    {id: 'heading-level-6', label: 'Heading level 6', props: {headingLevel: 6}},
    {
      id: 'empty-title',
      label: 'Empty title',
      props: {title: '', icon: 'search'},
    },
    {
      id: 'long-title',
      label: 'Long title',
      props: {
        icon: 'search',
        title:
          'No conversations match every filter you picked across all of your shared and archived workspaces',
      },
    },
    {
      id: 'long-description',
      label: 'Long description',
      props: {
        icon: 'folder',
        title: 'No files yet',
        description:
          'Files you upload, files people share with you and files attached to messages in any conversation all show up here. Drag a file onto this window or use the upload button to add your first one, and invite your team so their shared files appear too.',
      },
    },
    {
      id: 'unbroken-text',
      label: 'Unbroken title and description',
      props: {
        title: 'quarterly_planning_brief_final_v12_not_found',
        description:
          'https://files.example.com/shared/projects/2026/quarterly-planning/brief-final-approved-v12.pdf',
      },
    },
    {
      id: 'chinese',
      label: 'Chinese text',
      props: {
        icon: 'search',
        title: '没有找到结果',
        description: '请尝试其他关键词或清除筛选条件。',
      },
    },
    {
      id: 'arabic',
      label: 'Arabic text',
      props: {
        icon: 'search',
        title: 'لم يتم العثور على نتائج',
        description: 'جرّب كلمات أخرى أو امسح عوامل التصفية.',
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Mixed scripts',
      props: {
        title: 'No results 没有结果 لا نتائج',
        description: 'Try 尝试 جرّب another search',
      },
    },
    {
      id: 'first-run-compact',
      label: 'Two actions, compact',
      example: 'first-run',
      props: {isCompact: true},
    },
    {
      id: 'first-run-long',
      label: 'Two actions, long text',
      example: 'first-run',
      props: {
        title: 'You have not created any projects in this workspace yet',
        description:
          'Projects collect feedback, tasks and files from everyone you invite. Create one from scratch, or import an existing project from a spreadsheet or another tool.',
      },
    },
    {
      id: 'one-action',
      label: 'One action',
      props: {title: 'No saved searches', icon: 'bookmark'},
      render: props => (
        <EmptyState
          {...props}
          title={props.title ?? 'No saved searches'}
          actions={<Button label="Save this search" variant="primary" />}
        />
      ),
    },
    {
      id: 'long-action-labels',
      label: 'Long action labels',
      props: {title: 'No projects yet', icon: 'upload'},
      render: props => (
        <EmptyState
          {...props}
          title={props.title ?? 'No projects yet'}
          actions={
            <>
              <Button
                label="Create a project from one of the team templates"
                variant="primary"
              />
              <Button
                label="Import from a spreadsheet or another tool"
                variant="secondary"
              />
            </>
          }
        />
      ),
    },
    {
      id: 'many-actions',
      label: 'Four actions',
      props: {title: 'No projects yet', icon: 'upload'},
      render: props => (
        <EmptyState
          {...props}
          title={props.title ?? 'No projects yet'}
          actions={
            <>
              <Button label="Create" variant="primary" />
              <Button label="Import" variant="secondary" />
              <Button label="Use a template" variant="secondary" />
              <Button label="Learn more" variant="ghost" />
            </>
          }
        />
      ),
    },
  ],
});
