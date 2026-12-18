// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Carousel",
  displayName: "Carousel",
  import: "@astryxdesign/react-native",
  category: "Container",
  keywords: [
    "carousel",
    "slider",
    "scroll",
    "gallery",
    "filmstrip",
    "swiper",
    "horizontal",
    "overflow",
    "snap",
  ],
  usage: {
    description: "Carousel scrolls a row of items horizontally when they overflow the available width. Use it for card grids, image galleries, product lists, or any set of items that should be browsable without taking up the full page.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- hasEdgeFade draws nothing: React Native has no mask, and a gradient would need the colour behind the row; the next item peeking at the trailing edge (itemWidth) is what shows the row continues\n- the region name is the strings catalog’s carousel word, not a caller’s (core’s aria-label is web-only); it is read as leading words, not a landmark\n- the imperative handle (scrollNext, scrollPrev, scrollTo, canScrollNext, canScrollPrev) is web-only (the library forwards refs only on text fields)\n- page actions (increment/decrement) sit on the scroll view, which is not an accessibility element itself, so they may not be offered; with hasPageDots the dots are the adjustable element (\"Page 2 of 5\"), and the Previous/Next buttons also show while a screen reader runs",
    bestPractices: [
      {
        guidance: true,
        description: "Enable scroll-snap when each item should land precisely at the start edge, like a gallery or product list.",
      },
      {
        guidance: true,
        description: "For paging, one view per flick, pass itemWidth=\"page\": the row pages with the platform's paging, one item per swipe (core's useSnapPaging is not offered here).",
      },
      {
        guidance: true,
        description: "Reach for hasLoop on small, cyclable sets like a photo gallery, where wrapping past the last item back to the first feels natural.",
      },
      {
        guidance: true,
        description: "The region’s name is the strings catalog’s carousel word here: core’s aria-label, which describes what the carousel contains, is web-only.",
      },
      {
        guidance: true,
        description: "On the web, core follows the WAI-ARIA carousel pattern without auto-rotation: a labelled region whose items are named \"Slide N of M\".",
      },
      {
        guidance: true,
        description: "Use a consistent gap and item width so the carousel looks intentional, not like content overflowing by accident.",
      },
      {
        guidance: true,
        description: "Trust the built-in navigation: users swipe horizontally to move through items.",
      },
      {
        guidance: false,
        description: "Use a carousel for content every user must see. Not everyone scrolls horizontally, so put critical content above the fold.",
      },
      {
        guidance: false,
        description: "Auto-advance items. Let the user scroll at their own pace.",
      },
      {
        guidance: false,
        description: "Nest carousels. A carousel inside a carousel is confusing to swipe through.",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "Carousel items rendered in a horizontal scroll container.",
      required: true,
    },
    {
      name: "gap",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4",
      description: "Gap between items using the spacing token scale.",
      default: "1",
    },
    {
      name: "hasButtons",
      type: "boolean",
      description: "Show prev/next navigation buttons when content is scrollable.",
      default: "true",
    },
    {
      name: "hasEdgeFade",
      type: "boolean",
      description: "Show a gradient edge-fade mask when content overflows, signalling that more items exist off-screen.",
      default: "true",
    },
    {
      name: "hasLoop",
      type: "boolean",
      description: "Wrap-around scrolling: next at the end scrolls to the start, prev at the start scrolls to the end. Buttons stay visible at both edges. Only engages when content overflows.",
      default: "false",
    },
    {
      name: "hasSnap",
      type: "boolean",
      description: "Snap each child to the start edge. hasSnap uses native CSS scroll snap. hasSnap={useSnapPaging()} adds iOS paging under a finger and on a trackpad swipe, on the same stops: a flick moves one view, or one item with useSnapPaging({pages: 'item'}). Only that value loads the paging code.",
      default: "false",
    },
    {
      name: "padding",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Inline padding inside the scroll container, with matching scroll-padding so snap points align to the content edge.",
    },
    {
      name: "itemWidth",
      type: "'auto' | 'peek' | 'shelf' | 'page'",
      description: "How wide each item is drawn. 'auto' (default): its own width. 'peek': one item per view with the next one peeking at the trailing edge. 'shelf': two or more items per view (each at least 140) with the next one peeking. 'page': one item fills the view inside the padding, two paddings apart (gap is not used), and the row pages with the platform's paging, one item per swipe, whatever hasSnap says.",
    },
    {
      name: "hasPageDots",
      type: "boolean",
      description: "Page dots under the row, one per resting position (each item start the row can reach), the current one drawn long; one adjustable element ('Page 2 of 5') whose increment/decrement or a tap on either half moves one position. Shown while the row overflows. Default false.",
    },
    {
      name: "backGesture",
      type: "'always' | 'atLeadingEdge' | 'never'",
      description: "When the back gesture may begin on a drag that starts on the carousel. 'atLeadingEdge' (the default): only once it shows its first item; until then the drag scrolls. 'always': a drag toward the back direction goes back from any position; the other way still scrolls. 'never': the carousel keeps every horizontal drag. Under every value the leading screen-edge strip still goes back on iOS.",
    },
  ],
  examples: [
    {
      label: "Peeking cards",
      code: `
import {Card, Carousel, Heading, Text, VStack} from '@astryxdesign/react-native';

<Carousel
  gap={2}
  padding={3}
  itemWidth="peek"
  hasSnap
  hasPageDots
  hasButtons={false}
>
  <Card padding={4}>
    <VStack gap={1}>
      <Heading level={4}>Free shipping</Heading>
      <Text type="supporting" color="secondary">
        On orders over $50
      </Text>
    </VStack>
  </Card>
  <Card padding={4}>
    <VStack gap={1}>
      <Heading level={4}>New arrivals</Heading>
      <Text type="supporting" color="secondary">
        Every Friday morning
      </Text>
    </VStack>
  </Card>
  <Card padding={4}>
    <VStack gap={1}>
      <Heading level={4}>Members save</Heading>
      <Text type="supporting" color="secondary">
        10% on every order
      </Text>
    </VStack>
  </Card>
  <Card padding={4}>
    <VStack gap={1}>
      <Heading level={4}>Gift cards</Heading>
      <Text type="supporting" color="secondary">
        Sent the same day
      </Text>
    </VStack>
  </Card>
  <Card padding={4}>
    <VStack gap={1}>
      <Heading level={4}>Easy returns</Heading>
      <Text type="supporting" color="secondary">
        Free for 30 days
      </Text>
    </VStack>
  </Card>
</Carousel>
`,
    },
    {
      label: "Full-width pages",
      code: `
import {Carousel} from '@astryxdesign/react-native';

<Carousel
  padding={3}
  itemWidth="page"
  hasPageDots
  hasButtons={false}
>
  <PlaceholderArt
    seed="Coastal drive"
    ratio={16 / 9}
    recipe="horizon"
    tone="blue"
    radius="container"
    label="Coastal drive"
    alt="Coastal drive"
  />
  <PlaceholderArt
    seed="City lights"
    ratio={16 / 9}
    recipe="grid"
    tone="purple"
    radius="container"
    label="City lights"
    alt="City lights"
  />
  <PlaceholderArt
    seed="Desert bloom"
    ratio={16 / 9}
    recipe="orbs"
    tone="orange"
    radius="container"
    label="Desert bloom"
    alt="Desert bloom"
  />
  <PlaceholderArt
    seed="Forest trail"
    ratio={16 / 9}
    recipe="stripes"
    tone="green"
    radius="container"
    label="Forest trail"
    alt="Forest trail"
  />
</Carousel>
`,
    },
    {
      label: "Free-scrolling shelf",
      code: `
import {Carousel, Text, VStack} from '@astryxdesign/react-native';

<Carousel
  gap={3}
  padding={3}
  itemWidth="shelf"
  hasButtons={false}
>
  <VStack gap={1}>
    <PlaceholderArt
      seed="Night Swim"
      ratio={1}
      recipe="orbs"
      tone="teal"
      radius="element"
      alt="Night Swim, The Tides"
    />
    <Text type="label" maxLines={1}>Night Swim</Text>
    <Text type="supporting" color="secondary" maxLines={1}>
      The Tides
    </Text>
  </VStack>
  <VStack gap={1}>
    <PlaceholderArt
      seed="Paper Planes"
      ratio={1}
      recipe="split"
      tone="yellow"
      radius="element"
      alt="Paper Planes, Juno Park"
    />
    <Text type="label" maxLines={1}>Paper Planes</Text>
    <Text type="supporting" color="secondary" maxLines={1}>
      Juno Park
    </Text>
  </VStack>
  <VStack gap={1}>
    <PlaceholderArt
      seed="Low Light"
      ratio={1}
      recipe="horizon"
      tone="purple"
      radius="element"
      alt="Low Light, Avenue"
    />
    <Text type="label" maxLines={1}>Low Light</Text>
    <Text type="supporting" color="secondary" maxLines={1}>
      Avenue
    </Text>
  </VStack>
  <VStack gap={1}>
    <PlaceholderArt
      seed="Wildflowers"
      ratio={1}
      recipe="stripes"
      tone="pink"
      radius="element"
      alt="Wildflowers, Mara Lee"
    />
    <Text type="label" maxLines={1}>Wildflowers</Text>
    <Text type="supporting" color="secondary" maxLines={1}>
      Mara Lee
    </Text>
  </VStack>
  <VStack gap={1}>
    <PlaceholderArt
      seed="Blue Hour"
      ratio={1}
      recipe="grid"
      tone="blue"
      radius="element"
      alt="Blue Hour, North Fork"
    />
    <Text type="label" maxLines={1}>Blue Hour</Text>
    <Text type="supporting" color="secondary" maxLines={1}>
      North Fork
    </Text>
  </VStack>
  <VStack gap={1}>
    <PlaceholderArt
      seed="Ember"
      ratio={1}
      recipe="orbs"
      tone="red"
      radius="element"
      alt="Ember, Sol Rey"
    />
    <Text type="label" maxLines={1}>Ember</Text>
    <Text type="supporting" color="secondary" maxLines={1}>
      Sol Rey
    </Text>
  </VStack>
</Carousel>
`,
    },
    {
      label: "Items at their own width",
      code: `
import {Card, Carousel, Heading, Text, VStack} from '@astryxdesign/react-native';

<Carousel
  gap={2}
  padding={3}
  hasSnap
>
  <Card padding={3}>
    <VStack gap={1}>
      <Heading level={4}>Headphones</Heading>
      <Text type="supporting" color="secondary">
        In stock
      </Text>
    </VStack>
  </Card>
  <Card padding={3}>
    <VStack gap={1}>
      <Heading level={4}>Speaker</Heading>
      <Text type="supporting" color="secondary">
        In stock
      </Text>
    </VStack>
  </Card>
  <Card padding={3}>
    <VStack gap={1}>
      <Heading level={4}>Turntable</Heading>
      <Text type="supporting" color="secondary">
        In stock
      </Text>
    </VStack>
  </Card>
  <Card padding={3}>
    <VStack gap={1}>
      <Heading level={4}>Microphone</Heading>
      <Text type="supporting" color="secondary">
        In stock
      </Text>
    </VStack>
  </Card>
  <Card padding={3}>
    <VStack gap={1}>
      <Heading level={4}>Amplifier</Heading>
      <Text type="supporting" color="secondary">
        In stock
      </Text>
    </VStack>
  </Card>
  <Card padding={3}>
    <VStack gap={1}>
      <Heading level={4}>Earbuds</Heading>
      <Text type="supporting" color="secondary">
        In stock
      </Text>
    </VStack>
  </Card>
</Carousel>
`,
    },
  ],
};
