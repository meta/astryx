---
'@astryxdesign/core': patch
---

[fix] `useSpeechRecognition` and `useChatDictation` close the microphone when listening ends, or the component unmounts, before the microphone has opened, and when the volume meter cannot start. Before, a late microphone stream stayed open, and the browser's recording indicator stayed on, after dictation had ended.

@cixzhang
