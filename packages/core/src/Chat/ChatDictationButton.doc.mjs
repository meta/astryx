// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'ChatDictationButton',
  displayName: 'Chat Dictation Button',
  group: 'Chat',
  category: 'Chat',
  isHiddenFromOverview: true,
  hidden: false,

  keywords: ['dictation', 'microphone', 'voice', 'speech', 'recording', 'stt', 'speech-to-text', 'voice-input', 'mic'],

  usage: {
    description:
      'ChatDictationButton is a toggle button that starts and stops voice dictation inside a chat composer. It pairs with useChatDictation to show a microphone icon when idle and animated frequency bars when listening. Place it in the sendActions slot of ChatComposer.',
    bestPractices: [
      {guidance: true, description: 'Place the dictation button in the sendActions slot of ChatComposer so it sits next to the send button where users expect voice input controls.'},
      {guidance: true, description: 'Pass an inputRef to useChatDictation so interim transcripts appear as ghost text in the composer input while the user speaks.'},
      {guidance: true, description: "Enable hasSounds on useChatDictation to give users audio feedback when dictation starts and stops. This is especially helpful when the button's visual change is subtle. No cue plays on iOS."},
      {guidance: false, description: "Don't use the dictation button outside a chat composer context. It's designed for the composer's send-action layout, not as a standalone recording control."},
      {guidance: false, description: "Don't forget to handle the unsupported case. The button hides itself by default when the browser lacks SpeechRecognition, but you should still design the composer to work without it."},
    ],
    anatomy: [
      {name: 'Microphone icon', required: true, description: 'Shown in the idle state. Indicates that tapping will start voice input.'},
      {name: 'Frequency bars', required: false, description: 'Animated equalizer bars that replace the icon during listening. React to real microphone volume.'},
      {name: 'Ghost button', required: true, description: 'The underlying Button with ghost variant and isIconOnly, providing the hit target and focus ring.'},
    ],
  },

  props: [
    {
      name: 'dictation',
      type: 'UseSpeechRecognitionReturn',
      description:
        'The return value from useChatDictation or useSpeechRecognition. Controls all button state: listening, volume, bands, and toggle.',
      required: true,
    },
    {
      name: 'size',
      type: "'sm' | 'md'",
      description:
        "Button size. It does not follow ChatComposer density: pass 'sm' in a compact composer.",
      default: "'md'",
    },
    {
      name: 'isHiddenWhenUnsupported',
      type: 'boolean',
      description:
        'When true, renders nothing if the browser does not support SpeechRecognition. When false, keeps the button visible but disabled.',
      default: 'true',
    },
    {
      name: 'label',
      type: 'string',
      description:
        'Accessible label override. Defaults to "Start dictation" or "Stop dictation" based on state.',
    },
    {
      name: 'xstyle',
      type: 'StyleXStyles',
      description: 'StyleX styles for layout customization (margins, positioning, sizing). Must be a stylex.create() value, not an inline style object like style={{}}.',
    },
  ],

};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsZh = {
  usage: {
    description:
      'ChatDictationButton 是一个切换按钮，用于在聊天编写器中开始和停止语音听写。它与 useChatDictation 配合使用：空闲时显示麦克风图标，聆听时显示动态频率条。将其放在 ChatComposer 的 sendActions 插槽中。',
    bestPractices: [
      {guidance: true, description: '将听写按钮放在 ChatComposer 的 sendActions 插槽中，使其位于发送按钮旁，即用户预期的语音输入控件位置。'},
      {guidance: true, description: '向 useChatDictation 传入 inputRef，让用户说话时临时转写结果以幽灵文本显示在编写器输入框中。'},
      {guidance: true, description: '在 useChatDictation 上启用 hasSounds，在听写开始和停止时给用户音频反馈。当按钮的视觉变化不明显时，这尤其有用。iOS 上不会播放提示音。'},
      {guidance: false, description: '不要在聊天编写器之外使用听写按钮。它是为编写器的发送操作布局设计的，不是独立的录音控件。'},
      {guidance: false, description: '不要忽略不支持的情况。浏览器缺少 SpeechRecognition 时按钮默认会隐藏，但编写器本身仍应在没有它的情况下可用。'},
    ],
  },
  propDescriptions: {
    dictation: 'The return value from useChatDictation or useSpeechRecognition. Controls all button state.',
    size: "按钮尺寸。不会跟随 ChatComposer 的密度：紧凑编写器中请传入 'sm'。",
    isHiddenWhenUnsupported: 'When true, hides unsupported dictation; when false, keeps a disabled button visible.',
    label: 'Accessible label override.',
    xstyle: 'Additional StyleX styles.',
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description: 'mic toggle btn for voice input in chat composer; idle=mic icon, listening=freq bars; pairs w/ useChatDictation',
  usage: {
    description:
      'Toggle button for voice dictation in chat composer. Pairs with useChatDictation. Shows mic icon when idle, animated frequency bars when listening. Goes in sendActions slot.',
    bestPractices: [
      {guidance: true, description: 'Place in sendActions slot of ChatComposer next to send button.'},
      {guidance: true, description: 'Pass inputRef to useChatDictation for interim ghost text in input.'},
      {guidance: true, description: 'Enable hasSounds for audio feedback on start/stop (no cue on iOS).'},
      {guidance: false, description: "Don't use outside chat composer context. Designed for composer send-action layout only."},
      {guidance: false, description: "Don't forget unsupported case. Button auto-hides but composer should work without it."},
    ],
  },
  propDescriptions: {
    dictation: 'return from useChatDictation/useSpeechRecognition; controls state',
    size: "btn size; does not follow composer density, pass 'sm' in compact composers",
    isHiddenWhenUnsupported: 'hide unsupported dictation; false keeps disabled btn visible',
    label: 'a11y label override',
    xstyle: 'extra StyleX styles',
  },
};
