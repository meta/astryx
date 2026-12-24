// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ChatToolCalls",
  displayName: "Chat Tool Calls",
  import: "@astryxdesign/react-native",
  group: "Chat",
  category: "Chat",
  keywords: [
    "tool",
    "function",
    "call",
    "invocation",
    "llm",
    "agent",
    "bash",
    "edit",
    "read",
    "search",
    "status",
    "running",
    "error",
    "complete",
    "diff",
    "stats",
  ],
  usage: {
    description: "The tool or function calls an assistant made, inline or as a collapsible group.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Call items carry only their portable fields: node (a node descriptor), stats (a free-form record) and data (caller data) are not offered.\n- No enter/exit animation for rows added while streaming; rows keep their identity (key or index) so finished calls are not re-mounted.",
    bestPractices: [],
  },
  props: [
    {
      name: "calls",
      type: "ReadonlyArray<ChatToolCallItem>",
      description: "Each item has name, status, target, duration, additions, deletions, errorMessage, resultDetail and key.",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "label.",
    },
    {
      name: "isExpanded",
      type: "boolean",
      description: "isExpanded.",
    },
    {
      name: "defaultIsExpanded",
      type: "boolean",
      description: "defaultIsExpanded.",
      default: "false",
    },
    {
      name: "onExpandedChange",
      type: "(isExpanded: boolean) => void",
      description: "onExpandedChange.",
    },
  ],
  examples: [
    {
      label: "A single call renders inline",
      code: `
import {ChatToolCalls} from '@astryxdesign/react-native';

<ChatToolCalls
  calls={[{"name":"read_file","status":"complete","target":"src/Button.tsx","duration":"120ms"}]}
/>
`,
    },
  ],
};
