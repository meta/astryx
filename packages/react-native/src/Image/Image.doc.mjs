// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Image",
  displayName: "Image",
  import: "@astryxdesign/react-native",
  usage: {
    description: "A themed picture in a frame: fit, position, aspect ratio, a placeholder while it loads, a fallback when it fails.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Core and lab have no general image component; the contract is this library’s own (names follow core Thumbnail and AspectRatio), not a core contract.\n- No progressive loading, `srcSet` or density selection.\n- The loading placeholder is a static skeleton fill (no pulse); a blurhash or thumbhash placeholder needs the platform’s image view (elsewhere the skeleton).\n- fit=\"fill\" stretches the picture; AspectRatio’s `center` is `none` here (CSS object-fit).\n- Where React Native’s Image draws instead of the platform’s image view (the web, a namespaced runtime), `position` is not applied, `scale-down` fits like `contain`, and nothing is cached on disk beyond React Native’s own loader.\n- Android plays animated pictures from Android 9; earlier versions show the first frame.\n- Without `ratio` the frame fills its parent, which must give it a size; the picture’s own aspect ratio is not read.\n- A source that fails is not retried.",
  },
  props: [
    {
      name: "src",
      type: "string",
      description: "Image URL (a remote `https:` address, a `file:` or `data:` URL, or a bundled-asset URI). An empty string draws the fallback at once.",
      required: true,
    },
    {
      name: "alt",
      type: "string",
      description: "What the image shows, for screen readers. Pass an empty string for a decorative image: it is hidden from them.",
      required: true,
    },
    {
      name: "fit",
      type: "'cover' | 'contain' | 'fill' | 'none' | 'scale-down'",
      description: "How the picture fills the frame (CSS object-fit): crop to cover it, fit inside it (letterboxed), stretch to it, keep\nits own size (`none`), or fit inside only when larger (`scale-down`).",
      default: "'cover'",
    },
    {
      name: "position",
      type: "ImagePosition",
      description: "Where the picture sits when it does not fill the frame on an axis (CSS object-position). Left and right follow the layout direction.",
      default: "'center'",
    },
    {
      name: "ratio",
      type: "number",
      description: "Width divided by height of the frame (4 / 5, 16 / 9). Unset: the frame fills its parent, which must size it.",
    },
    {
      name: "radius",
      type: "'none' | 'inner' | 'element' | 'container' | 'full'",
      description: "Corner radius from the theme's radius tokens.",
      default: "'none'",
    },
    {
      name: "placeholder",
      type: "React.ReactNode | ImageHashPlaceholder",
      description: "Drawn under the frame while the source loads; the picture fades in over it: content, or a blurhash / thumbhash of\nthe picture (decoded by the platform's image view; elsewhere the skeleton). Default (also for null): the theme’s\nskeleton fill.",
    },
    {
      name: "fallback",
      type: "React.ReactNode",
      description: "Drawn in the frame when the source fails to load or is empty. Default (also for null): a muted frame with a picture glyph.",
    },
    {
      name: "transition",
      type: "number",
      description: "Cross-fade in milliseconds when the picture arrives; 0 turns it off. A picture already in memory shows at once.",
      default: "200",
    },
    {
      name: "priority",
      type: "'low' | 'normal' | 'high'",
      description: "Load order among pictures in flight.",
      default: "'normal'",
    },
    {
      name: "cachePolicy",
      type: "'memory-disk' | 'memory' | 'disk' | 'none'",
      description: "Which caches keep the picture: decoded in memory, its bytes on disk, both, or neither.",
      default: "'memory-disk'",
    },
    {
      name: "autoplay",
      type: "boolean",
      description: "An animated picture (GIF, APNG, animated WebP) plays; false shows its first frame. Android plays from Android 9.",
      default: "true",
    },
    {
      name: "onLoad",
      type: "(info: ImageLoadInfo) => void",
      description: "Called once the picture has loaded.",
    },
    {
      name: "onError",
      type: "(info: ImageErrorInfo) => void",
      description: "Called when the source fails to load.",
    },
  ],
  examples: [
    {
      label: "Image with seeded art as its fallback",
      code: `
import {Image} from '@astryxdesign/react-native';

<Image
  src=""
  alt="Harbour at dusk"
  ratio={4 / 5}
  radius="container"
  fallback={<PlaceholderArt seed="harbour" />}
/>
`,
    },
    {
      label: "Aspect ratios",
      code: `
import {Grid, Image} from '@astryxdesign/react-native';

<Grid columns={3} gap={2}>
  <Image src="" alt="" ratio={1} fallback={<PlaceholderArt seed="a" />} />
  <Image src="" alt="" ratio={4 / 5} />
  <Image src="" alt="" ratio={16 / 9} />
</Grid>
`,
    },
    {
      label: "Remote source: placeholder, then picture or fallback",
      code: `
import {Image} from '@astryxdesign/react-native';

<Image
  src="https://example.com/photos/harbour.jpg"
  alt="Harbour at dusk"
  radius="element"
/>
`,
    },
    {
      label: "Animated picture",
      code: `
import {Image} from '@astryxdesign/react-native';

<Image
  src="data:image/gif;base64,R0lGODdhGAAYAMQAAAAAAB8kMyImNCcxSyY0PUJAN2RGN5FcOkZipD1mXqdnO1V6zlZ70NV9Pth/PlmA2ZWCQZmFQu2JP/KMQFadg7ugRlihhc+wSGK3lGa/mejES/LMTf///wAAAAAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQFHgAdACwAAAAAGAAYAAAFcGAgjqNgKI4kOYohkDBpNFNt140Rk8Jx/7bDa+cDGg87g3E50fFoTGBjKFJGjU6R4mpUkBxcoIMkCf8kZPMNPQKra+PR9j3xjqzvbEAANU9heGF6I0VcSDs9hlRJfT85OzEmKCosLpCXmJmam5ydlyEAIfkEBR4AHQAsBAAAABQAFAAABWhgJ4pBaZ5jSp5sqXZnAV2adkEFOpZCtP3AX0TgWgkqweSmQgzASj5lMsIqSKU5E+SqhJwu3OTlpAkHNWQzEG0Cqzdj7XvjNVnfWVM0THXxkFxMRU89V0ODTyUyNDY4OiktLS87kYgdIQAh+QQFHgAdACwGAAIAEAAQAAAFTmAndkFpluN4rqZaCgmFYVQitGRAWFnvWwTUi+crWm6mRHGZSZwozCLlhIn6MFRrD2uCaqdJbfMkIDKPQp35FwyITDAZzYbLsU6p9z0VAgAh+QQFHgAdACwIAAQADAAMAAAFMWDXBWRJiqOppsGAMAwyqMPy3M8ylwiOIyaG78YIDh9F3hFYqvl0tFdsF2CpTqIrNgQAOw=="
  alt="A dot that grows and changes colour"
  ratio={1}
  radius="element"
/>
`,
    },
  ],
};
