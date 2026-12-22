// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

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
    description: "A full-screen viewer for images (and video items) with gallery navigation.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Video items are not played: React Native ships no video view, so a video shows a play mark and its alt text in a frame and hasAutoPlay has nothing to start.\n- The backdrop is opaque black: core blurs the page under a translucent overlay, which React Native cannot draw.\n- On iOS in light mode the status bar keeps its dark content over the black backdrop (React Native’s Modal does not take a status-bar style), so the time and battery are hard to read while the viewer is open.\n- hasZoom differs by platform. iOS: ScrollView pinch zoom, with no double-tap zoom. Android: the native zoom pager from the native controls, which every app links with the platform (pinch, double tap, pan while zoomed, swipe between items); without the native platform (Jest, the web) Android does not zoom.\n- media takes an array only: core also takes a single object, which the generated contract cannot express (typeOverrides).\n- iOS has no swipe between gallery items (Android swipes with hasZoom); Previous and Next are the navigation on both.",
    bestPractices: [],
  },
  props: [
    {
      name: "isOpen",
      type: "boolean",
      description: "isOpen.",
      required: true,
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "onOpenChange.",
      required: true,
    },
    {
      name: "media",
      type: "ReadonlyArray<LightboxMedia>",
      description: "Pass an array: one item, or several for gallery mode with prev/next navigation (on a phone or tablet, a swipe moves between items too).",
      required: true,
    },
    {
      name: "index",
      type: "number",
      description: "index.",
    },
    {
      name: "onIndexChange",
      type: "(index: number) => void",
      description: "onIndexChange.",
    },
    {
      name: "hasZoom",
      type: "boolean",
      description: "hasZoom.",
      default: "false",
    },
    {
      name: "defaultIndex",
      type: "number",
      description: "defaultIndex.",
      default: "0",
    },
    {
      name: "hasAutoPlay",
      type: "boolean",
      description: "Accepted and has nothing to start here: video items are not played.",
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
