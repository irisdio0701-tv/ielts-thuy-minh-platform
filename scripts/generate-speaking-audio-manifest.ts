import { createSpeakingAudioManifestItem } from "../src/modules/audio/audioManifest";
const item = createSpeakingAudioManifestItem({ audioItemId: "AUDIO_DEV_0001", answerId: "ANSWER_DEV_0001", topicSetId: "SPEAK_TOPIC_0001", ieltsPart: "part_2", transcript: "This is a synthetic draft speaking answer.", targetBand: 7, voiceProfile: "global_english_natural", accent: "Global English", speakingRate: "natural", audioPath: "audio/speaking/development/AUDIO_DEV_0001.mp3" });
console.log(JSON.stringify(item, null, 2));
