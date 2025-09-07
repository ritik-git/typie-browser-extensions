export interface WordSuggestion {
    word: string;
    suggestions: string[];
    confidence: number;
}
export interface SentenceSuggestion {
    text: string;
    tone: string;
    confidence: number;
}
export interface ApiResponse<T> {
    success: boolean;
    data: T;
    error?: string;
}
export type Tone = 'formal' | 'casual' | 'funny' | 'flirty' | 'friendly' | 'sympathy';
export interface TypieConfig {
    selectedTone: Tone;
    enabled: boolean;
    apiBaseUrl: string;
}
export interface TextField {
    element: HTMLTextAreaElement | HTMLInputElement | HTMLElement;
    id: string;
    type: 'textarea' | 'input' | 'contenteditable';
}
