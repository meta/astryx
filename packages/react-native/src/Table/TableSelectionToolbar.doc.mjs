// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "TableSelectionToolbar",
  displayName: "Table Selection Toolbar",
  import: "@astryxdesign/react-native",
  group: "Table",
  category: "Table & List",
  usage: {
    description: "Pass useTableSelectionState's selectionConfig to the Table's `selection` and its selectionState to TableSelectionToolbar (core’s useTableSelection is web-only).\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- renderSelectionLabel is web-only (a render function): the count words come from the strings catalog’s selectedCount template\n- core’s useTableSelection plugin is web-only: the Table takes useTableSelectionState’s selectionConfig in its `selection` prop instead",
    bestPractices: [
      {
        guidance: true,
        description: "Pass selectionState from useTableSelectionState so the count and clear action stay synchronized with row selection, unless the app keeps its own selection across server pages.",
      },
    ],
  },
  props: [
    {
      name: "selection",
      type: "TableSelectionState",
      description: "selection.",
      required: true,
    },
    {
      name: "startContent",
      type: "React.ReactNode",
      description: "startContent.",
    },
    {
      name: "label",
      type: "string",
      description: "label.",
    },
    {
      name: "clearLabel",
      type: "string",
      description: "clearLabel.",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "size.",
      default: "'sm'",
    },
    {
      name: "variant",
      type: "'section' | 'transparent' | 'muted'",
      description: "variant.",
      default: "'muted'",
    },
  ],
  examples: [
    {
      label: "Table selection toolbar",
      code: `
import {Button, Table, TableSelectionToolbar, VStack} from '@astryxdesign/react-native';

<VStack
  gap={2}
>
  <TableSelectionToolbar
    selection={{
      selectedKeys: ["alice", "carol"],
      selectedCount: 2,
      hasSelection: true,
      clearSelection,
    }}
    startContent={
      <>
        <Button
          label="Archive"
          variant="secondary"
          onClick={handleClick}
        />
        <Button
          label="Delete"
          variant="destructive"
          onClick={handleClick}
        />
      </>
    }
  />
  <Table
    data={SAMPLE_PEOPLE}
    idKey="id"
    columns={[
      {key: "name", header: "Name"},
      {key: "role", header: "Role"},
    ]}
  />
</VStack>
`,
    },
  ],
};
