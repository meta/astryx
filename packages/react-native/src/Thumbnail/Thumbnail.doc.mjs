// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Thumbnail",
  displayName: "Thumbnail",
  import: "@astryxdesign/react-native",
  category: "Content",
  keywords: [
    "thumbnail",
    "attachment",
    "preview",
    "image",
    "upload",
    "dismiss",
    "remove",
    "loading",
  ],
  usage: {
    description: "Thumbnail displays a compact, square preview of an image attachment. It shows a shimmer effect while uploading, the image on success, and a placeholder icon when no source is set. Use it in chat composers, file upload lists, or anywhere you need a small image preview with optional remove and press actions.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Always provide a label prop with the file name so the thumbnail and its remove button are accessible to screen readers and show a tooltip.",
      },
      {
        guidance: true,
        description: "Use isLoading without a src to show a skeleton during initial upload, and isLoading with a src to show a spinner overlay once a preview URL is available.",
      },
      {
        guidance: true,
        description: "Pair onClick with a lightbox or detail view so users can inspect the full image; the thumbnail adds button semantics automatically.",
      },
      {
        guidance: false,
        description: "Don't use Thumbnail for non-image file types like PDFs or spreadsheets; use a file attachment component with an appropriate icon instead.",
      },
      {
        guidance: false,
        description: "Don't omit alt text when a src is provided; screen readers need a description of the image content, not just the file name from label.",
      },
    ],
  },
  props: [
    {
      name: "src",
      type: "string",
      description: "Image source URL.",
    },
    {
      name: "alt",
      type: "string",
      description: "Alt text for the image. When omitted, the image is explicitly decorative (alt=\"\", role=\"presentation\", aria-hidden) and hidden from screen readers; a dev warning fires if neither alt nor label is set.",
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label (e.g. file name). Shown as tooltip.",
    },
    {
      name: "onRemove",
      type: "() => void",
      description: "Callback for the overlaid remove button.",
    },
    {
      name: "onClick",
      type: "() => void",
      description: "Press handler. Adds button semantics and a hover overlay.",
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "Shows skeleton (no src) or upload overlay (with src).",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Whether the thumbnail is disabled.",
      default: "false",
    },
    {
      name: "showRemoveOn",
      type: "'always' | 'hover'",
      description: "When the remove button is visible. `hover` (the default) reveals it on hover and on keyboard focus, and keeps it visible under a coarse primary pointer (a phone or tablet); `always` shows it at rest. Only applies when `onRemove` is set.",
      default: "'hover'",
    },
    {
      name: "onPress",
      type: "() => void",
      description: "Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not.",
    },
    {
      name: "fileName",
      type: "string",
      description: "The attachment’s file name (\"brief.pdf\"). With no `src`, the thumbnail draws a file tile for it (the file glyph over its extension) instead of the picture placeholder.",
    },
  ],
  examples: [
    {
      label: "Thumbnail",
      code: `
import {Thumbnail} from '@astryxdesign/react-native';

<Thumbnail
  label="sky.png"
  src={SAMPLE_SKY}
  alt="Sample image: a blue gradient"
/>
`,
    },
    {
      label: "Upload states",
      code: `
import {HStack, Text, Thumbnail, VStack} from '@astryxdesign/react-native';

<HStack
  gap={3}
  wrap="wrap"
>
  <VStack gap={1} hAlign="center">
    <Thumbnail label="untitled.png" />
    <Text type="supporting" color="secondary">Empty</Text>
  </VStack>
  <VStack gap={1} hAlign="center">
    <Thumbnail label="uploading.png" isLoading />
    <Text type="supporting" color="secondary">
      Uploading
    </Text>
  </VStack>
  <VStack gap={1} hAlign="center">
    <Thumbnail
      label="dusk.png"
      src={SAMPLE_DUSK}
      alt="Sample image: a purple to orange gradient"
      isLoading
    />
    <Text type="supporting" color="secondary">Preview</Text>
  </VStack>
  <VStack gap={1} hAlign="center">
    <Thumbnail
      label="dusk.png"
      src={SAMPLE_DUSK}
      alt="Sample image: a purple to orange gradient"
    />
    <Text type="supporting" color="secondary">Done</Text>
  </VStack>
</HStack>
`,
    },
    {
      label: "Attachments in a composer",
      code: `
import {HStack, Thumbnail} from '@astryxdesign/react-native';

<HStack
  gap={2}
>
  <Thumbnail
    label="sky.png"
    src={SAMPLE_SKY}
    alt="Sample image: a blue gradient"
    onClick={handleClick}
    onRemove={handleRemove}
  />
  <Thumbnail
    label="dusk.png"
    src={SAMPLE_DUSK}
    alt="Sample image: a purple to orange gradient"
    onClick={handleClick}
    onRemove={handleRemove}
  />
  <Thumbnail
    label="forest.png"
    src={SAMPLE_FOREST}
    alt="Sample image: a green gradient"
    onClick={handleClick}
    onRemove={handleRemove}
  />
</HStack>
`,
    },
    {
      label: "Files without a preview",
      code: `
import {HStack, Thumbnail} from '@astryxdesign/react-native';

<HStack
  gap={2}
>
  <Thumbnail label="brief.pdf" fileName="brief.pdf" onRemove={handleRemove} />
  <Thumbnail label="budget.csv" fileName="budget.csv" onRemove={handleRemove} />
  <Thumbnail label="interview.m4a" fileName="interview.m4a" onRemove={handleRemove} />
</HStack>
`,
    },
  ],
};
