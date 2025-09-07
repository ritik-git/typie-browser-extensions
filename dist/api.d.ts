import { WordSuggestion, SentenceSuggestion, ApiResponse, Tone } from './types';
export declare class TypieAPI {
    private baseUrl;
    constructor(baseUrl?: string);
    suggestSpelling(partialWord: string): Promise<ApiResponse<WordSuggestion[]>>;
    suggestSentences(text: string, tone: Tone): Promise<ApiResponse<SentenceSuggestion[]>>;
}
export declare const typieAPI: TypieAPI;
