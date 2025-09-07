import { WordSuggestion, SentenceSuggestion, ApiResponse, Tone } from './types';

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:3000';

export class TypieAPI {
  private baseUrl: string;

  constructor(baseUrl: string = API_BASE_URL) {
    this.baseUrl = baseUrl;
  }

  async suggestSpelling(partialWord: string): Promise<ApiResponse<WordSuggestion[]>> {
    try {
      const response = await fetch(`${this.baseUrl}/api/suggest-spelling`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ word: partialWord }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return { success: true, data };
    } catch (error) {
      console.error('Error fetching word suggestions:', error);
      return { 
        success: false, 
        data: [], 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }

  async suggestSentences(text: string, tone: Tone): Promise<ApiResponse<SentenceSuggestion[]>> {
    try {
      const response = await fetch(`${this.baseUrl}/api/suggest`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ text, tone }),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return { success: true, data };
    } catch (error) {
      console.error('Error fetching sentence suggestions:', error);
      return { 
        success: false, 
        data: [], 
        error: error instanceof Error ? error.message : 'Unknown error' 
      };
    }
  }
}

export const typieAPI = new TypieAPI();

