export type Language = 'English' | 'Chinese' | 'Spanish' | 'French' | 'German' | 'Japanese' | 'Korean' | 'Russian' | 'Portuguese' | 'Italian';

export const SUPPORTED_LANGUAGES: Language[] = [
  'English', 'Chinese', 'Spanish', 'French', 'German', 'Japanese', 'Korean', 'Russian', 'Portuguese', 'Italian'
];

export interface ExampleSentence {
  target: string;
  native: string;
}

export interface DictionaryEntry {
  id: string; // Unique ID for keying
  wordTarget: string;
  wordNative: string; // The input or translation of input
  pronunciation: string; // IPA or phonetic
  definition: string;
  examples: ExampleSentence[];
  imageUrl?: string;
  timestamp: number;
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

export interface NotebookStory {
  title: string;
  content: string;
  wordIds: string[]; // Which words were used
}

export type AppView = 'home' | 'result' | 'notebook' | 'study';

// For Gemini Response Schema
export interface GeminiDictionaryResponse {
  word_in_target: string;
  pronunciation_guide: string;
  definition_in_native: string;
  examples: {
    sentence_in_target: string;
    translation_in_native: string;
  }[];
}
