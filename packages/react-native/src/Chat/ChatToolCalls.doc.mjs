// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "ChatToolCalls displays tool or function call invocations from an LLM response. Pass an array of calls and the component handles the rest: a single call renders inline, while multiple calls collapse into a summary with the latest call visible at the surface. Use it anywhere an AI agent shows what actions it took.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Call items carry only their portable fields: node (a node descriptor), stats (a free-form record) and data (caller data) are not offered.\n- No enter/exit animation for rows added while streaming; rows keep their identity (key or index) so finished calls are not re-mounted.",
    bestPractices: [
      {
        guidance: true,
        description: "Include a target string on every call so the user can see what the tool acted on: a file path, a shell command, or a search query.",
      },
      {
        guidance: true,
        description: "Show a duration on completed calls so users can judge which tools are slow and understand why a response took time.",
      },
      {
        guidance: true,
        description: "Provide a group label when the automatic count does not explain what the calls represent.",
      },
      {
        guidance: true,
        description: "Provide resultDetail with a code block for calls that produce output (diffs for edits, terminal output for shell commands) so users can inspect results inline.",
      },
      {
        guidance: true,
        description: "Set a unique key on each call item when streaming so React can animate additions without re-mounting completed rows.",
      },
      {
        guidance: false,
        description: "Don't omit the status field. Without it the call defaults to complete, which is misleading for calls that are still running or have failed.",
      },
      {
        guidance: false,
        description: "Don't display tool calls outside a chat message context; they are designed to sit inside an assistant message, not as standalone UI.",
      },
      {
        guidance: false,
        description: "Don't use custom wrappers around individual calls; the component handles single vs. grouped layout automatically based on the array length.",
      },
    ],
  },
  props: [
    {
      name: "calls",
      type: "ReadonlyArray<ChatToolCallItem>",
      description: "Array of tool call data. Each item has name, status, target, duration, node, additions, deletions, stats, errorMessage, resultDetail, key, and data. status is one of 'pending', 'running', 'complete', or 'error' (defaults to 'complete').",
      required: true,
    },
    {
      name: "label",
      type: "string",
      description: "Custom summary label shown for an expanded group. The translated call count is used when omitted.",
    },
    {
      name: "isExpanded",
      type: "boolean",
      description: "Controlled expanded state for the group.",
    },
    {
      name: "defaultIsExpanded",
      type: "boolean",
      description: "Default expanded state when uncontrolled.",
      default: "false",
    },
    {
      name: "onExpandedChange",
      type: "(isExpanded: boolean) => void",
      description: "Callback fired when the expanded state changes.",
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
