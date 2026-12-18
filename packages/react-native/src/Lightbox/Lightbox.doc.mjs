// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Lightbox",
  displayName: "Lightbox",
  import: "@astryxdesign/react-native",
  category: "Overlay",
  keywords: [
    "lightbox",
    "image",
    "video",
    "viewer",
    "gallery",
    "zoom",
    "fullscreen",
    "media",
    "photo",
    "preview",
  ],
  usage: {
    description: "A fullscreen overlay for viewing images and videos at full resolution. Supports single-item and gallery modes with prev/next navigation and swiping, optional zoom and pan for images, and native video controls.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Video items are not played: React Native ships no video view, so a video shows a play mark and its alt text in a frame and hasAutoPlay has nothing to start.\n- The backdrop is opaque black: core blurs the page under a translucent overlay, which React Native cannot draw.\n- On iOS in light mode the status bar keeps its dark content over the black backdrop (React Native’s Modal does not take a status-bar style), so the time and battery are hard to read while the viewer is open.\n- hasZoom differs by platform. iOS: ScrollView pinch zoom, with no double-tap zoom. Android: the native zoom pager from the native controls, which every app links with the platform (pinch, double tap, pan while zoomed, swipe between items); without the native platform (Jest, the web) Android does not zoom.\n- media takes an array only: core also takes a single object, which the generated contract cannot express (typeOverrides).\n- iOS has no swipe between gallery items (Android swipes with hasZoom); Previous and Next are the navigation on both.",
    bestPractices: [
      {
        guidance: true,
        description: "Always provide alt text for every image for screen reader accessibility.",
      },
      {
        guidance: true,
        description: "Use gallery mode with onIndexChange for multi-image sets.",
      },
      {
        guidance: true,
        description: "Enable hasZoom only when viewing high-resolution images that benefit from close inspection.",
      },
      {
        guidance: false,
        description: "Use the lightbox for content other than images and videos; it shows one media item at a time.",
      },
      {
        guidance: false,
        description: "Nest interactive content inside captions; keep them plain text.",
      },
    ],
  },
  props: [
    {
      name: "isOpen",
      type: "boolean",
      description: "Whether the lightbox is open.",
      required: true,
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "Callback when the lightbox open state changes: the Close button, Escape, a tap beside the media, or, on a phone or tablet, dragging a photo down from its fitted size.",
      required: true,
    },
    {
      name: "media",
      type: "ReadonlyArray<LightboxMedia>",
      description: "Media to display. Pass a single object for one item, or an array for gallery mode with prev/next navigation (on a phone or tablet, a swipe moves between items too). Each item is {src: string, alt: string, caption?: ReactNode, type?: 'image' | 'video'}; type defaults to 'image', and zoom/pan is disabled for 'video'.",
      required: true,
    },
    {
      name: "index",
      type: "number",
      description: "Current index in gallery mode (when media is an array).",
    },
    {
      name: "onIndexChange",
      type: "(index: number) => void",
      description: "Callback when the gallery index changes: prev/next, the arrow keys, or a swipe.",
    },
    {
      name: "hasZoom",
      type: "boolean",
      description: "Enable zoom (images only): pinch (or ctrl-wheel), or double-tap or double-click to zoom in at that point and back; Enter/Space/+/- zoom 2× about the centre and back, and 0 returns to the fitted size. When zoomed, drag or scroll a trackpad to pan, or use arrow keys; on a phone or a tablet, the pan has momentum.",
      default: "false",
    },
    {
      name: "defaultIndex",
      type: "number",
      description: "Initial image index in gallery mode for uncontrolled usage.",
      default: "0",
    },
    {
      name: "hasAutoPlay",
      type: "boolean",
      description: "Automatically start video playback when a video media item is shown.",
      default: "false",
    },
  ],
  examples: [
    {
      label: "Single image",
      code: `
import {Button, Lightbox} from '@astryxdesign/react-native';

<>
  <Button
    label="View image"
    variant="secondary"
    onClick={handleClick}
  />
  <Lightbox
    isOpen={false}
    media={[
      {
        src: SAMPLE_SKY,
        alt: "Sample image: a blue gradient",
        caption: "A single image with a caption.",
      },
    ]}
    onOpenChange={setIsOpen}
  />
</>
`,
    },
    {
      label: "Gallery with Previous and Next",
      code: `
import {Button, Lightbox} from '@astryxdesign/react-native';

<>
  <Button
    label="View gallery"
    variant="secondary"
    onClick={handleClick}
  />
  <Lightbox
    media={[
      {
        src: SAMPLE_SKY,
        alt: "Sample image: a blue gradient",
        caption: "Sky",
      },
      {
        src: SAMPLE_DUSK,
        alt: "Sample image: a purple to orange gradient",
        caption: "Dusk",
      },
      {
        src: SAMPLE_FOREST,
        alt: "Sample image: a green gradient",
        caption: "Forest",
      },
    ]}
    isOpen={false}
    onOpenChange={setIsOpen}
  />
</>
`,
    },
    {
      label: "Zoomable image",
      code: `
import {Button, Lightbox} from '@astryxdesign/react-native';

<>
  <Button
    label="View and zoom"
    variant="secondary"
    onClick={handleClick}
  />
  <Lightbox
    hasZoom
    media={[
      {
        src: SAMPLE_SKY,
        alt: "Sample image: a blue gradient",
        caption: "A single image with a caption.",
      },
    ]}
    isOpen={false}
    onOpenChange={setIsOpen}
  />
</>
`,
    },
    {
      label: "Zoomable gallery",
      code: `
import {Button, Lightbox} from '@astryxdesign/react-native';

<>
  <Button
    label="View and zoom gallery"
    variant="secondary"
    onClick={handleClick}
  />
  <Lightbox
    hasZoom
    media={[
      {src: SAMPLE_SKY, alt: "Sample image: a blue gradient", caption: "Sky"},
      {src: SAMPLE_DUSK, alt: "Sample image: a purple to orange gradient", caption: "Dusk"},
      {src: SAMPLE_FOREST, alt: "Sample image: a green gradient", caption: "Forest"},
    ]}
    isOpen={false}
    onOpenChange={setIsOpen}
  />
</>
`,
    },
    {
      label: "Gallery with a video item",
      code: `
import {Button, Lightbox} from '@astryxdesign/react-native';

<>
  <Button
    label="View media"
    variant="secondary"
    onClick={handleClick}
  />
  <Lightbox
    hasAutoPlay
    media={[
      {
        src: SAMPLE_SKY,
        alt: "Sample image: a blue gradient",
        caption: "Sky",
      },
      {
        src: "sample-video",
        alt: "Sample video: a product walkthrough",
        type: "video",
      },
    ]}
    isOpen={false}
    onOpenChange={setIsOpen}
  />
</>
`,
    },
  ],
};
