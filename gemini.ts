import { GoogleGenAI, Type, Modality } from "@google/genai";
import { DictionaryEntry, Language, GeminiDictionaryResponse } from "../types";

// --- Initialization ---
// NOTE: API Key is injected via process.env.API_KEY
const getAI = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

// --- Audio Helpers ---
// Decodes base64 string to Uint8Array
function decodeBase64(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

// Decodes raw PCM data from Gemini to AudioBuffer
export async function decodeAudioData(
  base64Data: string,
  sampleRate: number = 24000
): Promise<AudioBuffer> {
  const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
  const bytes = decodeBase64(base64Data);
  
  // Gemini TTS returns raw PCM (Int16, usually). 
  // We need to convert it to Float32 for Web Audio API.
  const dataInt16 = new Int16Array(bytes.buffer);
  const frameCount = dataInt16.length; 
  const buffer = ctx.createBuffer(1, frameCount, sampleRate);
  const channelData = buffer.getChannelData(0);
  
  for (let i = 0; i < frameCount; i++) {
    // Convert Int16 (-32768 to 32767) to Float32 (-1.0 to 1.0)
    channelData[i] = dataInt16[i] / 32768.0;
  }
  
  return buffer;
}

// --- API Functions ---

/**
 * 1. Analyze text: Translate, Define, Examples
 */
export const lookupWordConfig = {
  responseMimeType: "application/json",
  responseSchema: {
    type: Type.OBJECT,
    properties: {
      word_in_target: { type: Type.STRING },
      pronunciation_guide: { type: Type.STRING },
      definition_in_native: { type: Type.STRING },
      examples: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            sentence_in_target: { type: Type.STRING },
            translation_in_native: { type: Type.STRING },
          }
        }
      }
    },
    required: ["word_in_target", "definition_in_native", "examples"]
  }
};

export async function lookupWord(
  input: string,
  nativeLang: Language,
  targetLang: Language
): Promise<GeminiDictionaryResponse> {
  const ai = getAI();
  const prompt = `
    User Input: "${input}"
    Native Language: ${nativeLang}
    Target Language: ${targetLang}
    
    Task:
    1. Identify if the user input is in the Native or Target language.
    2. If Native, translate to Target. If Target, keep as is.
    3. Provide a natural language definition in ${nativeLang}.
    4. Provide phonetic pronunciation guide.
    5. Provide 2 example sentences in ${targetLang} with ${nativeLang} translations.
  `;

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
    config: lookupWordConfig
  });

  const text = response.text;
  if (!text) throw new Error("No response from AI");
  return JSON.parse(text) as GeminiDictionaryResponse;
}

/**
 * 2. Generate Image for the concept
 */
export async function generateIllustration(word: string): Promise<string | null> {
  const ai = getAI();
  try {
    const prompt = `A simple, vibrant, fun, vector-art style illustration of the concept: "${word}". Minimalist background, high contrast, suitable for a mobile app dictionary.`;
    
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: prompt,
    });

    // Check for inline data
    const parts = response.candidates?.[0]?.content?.parts;
    if (parts) {
      for (const part of parts) {
        if (part.inlineData && part.inlineData.data) {
          return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
        }
      }
    }
    return null;
  } catch (e) {
    console.error("Image generation failed", e);
    return null; // Fallback to placeholder in UI
  }
}

/**
 * 3. Text to Speech
 */
export async function generateSpeech(text: string, voiceName: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Aoede' = 'Puck'): Promise<string | null> {
  const ai = getAI();
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    return base64Audio || null;
  } catch (e) {
    console.error("TTS failed", e);
    return null;
  }
}

/**
 * 4. Transcribe Audio (Voice Input)
 */
export async function transcribeAudio(audioBlob: Blob, nativeLang: string): Promise<string> {
  const ai = getAI();
  
  // Convert blob to base64
  const arrayBuffer = await audioBlob.arrayBuffer();
  const base64Audio = btoa(
    new Uint8Array(arrayBuffer)
      .reduce((data, byte) => data + String.fromCharCode(byte), '')
  );

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: {
      parts: [
        { inlineData: { mimeType: 'audio/wav', data: base64Audio } }, // Assuming wav/webm from recorder
        { text: `Transcribe exactly what is said. The language is likely ${nativeLang} or similar.` }
      ]
    }
  });

  return response.text?.trim() || "";
}

/**
 * 5. Generate Story from Words
 */
export async function generateStoryFromWords(words: string[], nativeLang: string, targetLang: string): Promise<{title: string, content: string}> {
  const ai = getAI();
  const prompt = `
    Create a short, fun, and cohesive story (max 150 words) using the following ${targetLang} words: ${words.join(', ')}.
    The story should be written in ${targetLang}.
    Also provide a catchy title in ${targetLang}.
    Return JSON: { "title": "...", "content": "..." }
  `;
  
  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash',
    contents: prompt,
    config: {
        responseMimeType: 'application/json'
    }
  });

  return JSON.parse(response.text || '{}');
}

/**
 * 6. Chat Helper
 */
export async function chatAboutWord(history: {role: string, parts: {text: string}[]}[], newMessage: string, context: string) {
    const ai = getAI();
    const chat = ai.chats.create({
        model: 'gemini-2.5-flash',
        config: { systemInstruction: `You are a helpful language tutor. The user is asking about the concept: "${context}". Keep answers concise and helpful.` },
        history: history as any
    });

    const result = await chat.sendMessage({ message: newMessage });
    return result.text;
}
