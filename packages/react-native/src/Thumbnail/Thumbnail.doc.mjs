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
    description: "Use it in chat composers, file upload lists, or anywhere you need a small image preview with optional remove and press actions.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Pair onClick with a lightbox or detail view so users can inspect the full image; the thumbnail adds button semantics automatically.",
      },
    ],
  },
  props: [
    {
      name: "src",
      type: "string",
      description: "src.",
    },
    {
      name: "alt",
      type: "string",
      description: "When omitted, the image is decorative and hidden from screen readers; a dev warning fires if neither alt nor label is set.",
    },
    {
      name: "label",
      type: "string",
      description: "label.",
    },
    {
      name: "onRemove",
      type: "() => void",
      description: "onRemove.",
    },
    {
      name: "onClick",
      type: "() => void",
      description: "Press handler.",
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "isLoading.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
      default: "false",
    },
    {
      name: "showRemoveOn",
      type: "'always' | 'hover'",
      description: "showRemoveOn.",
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
