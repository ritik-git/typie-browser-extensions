import { TextField, TypieConfig, Tone } from '../types';
import { typieAPI } from '../api';

export class TypieWidget {
  private textField: TextField;
  private config: TypieConfig;
  private button: HTMLElement | null = null;
  private popup: HTMLElement | null = null;
  private wordSuggestions: HTMLElement | null = null;
  private isPopupOpen = false;
  private debounceTimer: number | null = null;

  constructor(textField: TextField, config: TypieConfig) {
    this.textField = textField;
    this.config = config;
    this.createButton();
    this.attachEventListeners();
  }

  private createButton() {
    // Create the floating Typie button
    this.button = document.createElement('div');
    this.button.className = 'typie-button';
    this.button.innerHTML = `
      <div class="typie-button-content">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M2 17L12 22L22 17" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M2 12L12 17L22 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <span>Typie</span>
      </div>
    `;

    // Position the button
    this.positionButton();
    
    // Add click handler
    this.button.addEventListener('click', (e) => {
      e.stopPropagation();
      this.togglePopup();
    });

    document.body.appendChild(this.button);
  }

  private positionButton() {
    if (!this.button) return;

    const rect = this.textField.element.getBoundingClientRect();
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    const scrollLeft = window.pageXOffset || document.documentElement.scrollLeft;

    // Position button to the right of the text field
    this.button.style.position = 'absolute';
    this.button.style.top = `${rect.top + scrollTop + 10}px`;
    this.button.style.left = `${rect.right + scrollLeft + 10}px`;
    this.button.style.zIndex = '10000';
  }

  private attachEventListeners() {
    // Listen for text input to show word suggestions
    this.textField.element.addEventListener('input', (e) => {
      this.handleTextInput(e);
    });

    // Listen for selection changes to show word suggestions
    this.textField.element.addEventListener('selectionchange', () => {
      this.handleSelectionChange();
    });

    // Listen for scroll to reposition button
    window.addEventListener('scroll', () => {
      this.positionButton();
    });

    // Listen for resize to reposition button
    window.addEventListener('resize', () => {
      this.positionButton();
    });

    // Close popup when clicking outside
    document.addEventListener('click', (e) => {
      if (this.isPopupOpen && !this.button?.contains(e.target as Node) && !this.popup?.contains(e.target as Node)) {
        this.closePopup();
      }
    });
  }

  private handleTextInput(e: Event) {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }

    this.debounceTimer = window.setTimeout(() => {
      this.showWordSuggestions();
    }, 300);
  }

  private handleSelectionChange() {
    const selection = window.getSelection();
    if (selection && selection.toString().trim()) {
      this.showWordSuggestions();
    }
  }

  private async showWordSuggestions() {
    const text = this.getText();
    const cursorPosition = this.getCursorPosition();
    const word = this.getCurrentWord(text, cursorPosition);

    if (word.length < 2) {
      this.hideWordSuggestions();
      return;
    }

    try {
      const response = await typieAPI.suggestSpelling(word);
      if (response.success && response.data.length > 0) {
        this.displayWordSuggestions(response.data[0].suggestions);
      }
    } catch (error) {
      console.error('Error fetching word suggestions:', error);
    }
  }

  private getText(): string {
    if (this.textField.type === 'contenteditable') {
      return this.textField.element.textContent || '';
    } else {
      return (this.textField.element as HTMLInputElement | HTMLTextAreaElement).value;
    }
  }

  private getCursorPosition(): number {
    if (this.textField.type === 'contenteditable') {
      const selection = window.getSelection();
      if (selection && selection.rangeCount > 0) {
        const range = selection.getRangeAt(0);
        return range.startOffset;
      }
      return 0;
    } else {
      return (this.textField.element as HTMLInputElement | HTMLTextAreaElement).selectionStart || 0;
    }
  }

  private getCurrentWord(text: string, cursorPosition: number): string {
    const beforeCursor = text.substring(0, cursorPosition);
    const words = beforeCursor.split(/\s+/);
    return words[words.length - 1] || '';
  }

  private displayWordSuggestions(suggestions: string[]) {
    this.hideWordSuggestions();

    this.wordSuggestions = document.createElement('div');
    this.wordSuggestions.className = 'typie-word-suggestions';
    
    suggestions.slice(0, 5).forEach((suggestion) => {
      const item = document.createElement('div');
      item.className = 'typie-word-suggestion-item';
      item.textContent = suggestion;
      item.addEventListener('click', () => {
        this.replaceCurrentWord(suggestion);
        this.hideWordSuggestions();
      });
      this.wordSuggestions?.appendChild(item);
    });

    document.body.appendChild(this.wordSuggestions);
    this.positionWordSuggestions();
  }

  private positionWordSuggestions() {
    if (!this.wordSuggestions) return;

    const rect = this.textField.element.getBoundingClientRect();
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    const scrollLeft = window.pageXOffset || document.documentElement.scrollLeft;

    this.wordSuggestions.style.position = 'absolute';
    this.wordSuggestions.style.top = `${rect.bottom + scrollTop + 5}px`;
    this.wordSuggestions.style.left = `${rect.left + scrollLeft}px`;
    this.wordSuggestions.style.zIndex = '10001';
  }

  private hideWordSuggestions() {
    if (this.wordSuggestions) {
      this.wordSuggestions.remove();
      this.wordSuggestions = null;
    }
  }

  private replaceCurrentWord(newWord: string) {
    const text = this.getText();
    const cursorPosition = this.getCursorPosition();
    const beforeCursor = text.substring(0, cursorPosition);
    const afterCursor = text.substring(cursorPosition);
    
    const words = beforeCursor.split(/(\s+)/);
    words[words.length - 1] = newWord;
    const newText = words.join('') + afterCursor;

    this.setText(newText);
  }

  private setText(text: string) {
    if (this.textField.type === 'contenteditable') {
      this.textField.element.textContent = text;
    } else {
      (this.textField.element as HTMLInputElement | HTMLTextAreaElement).value = text;
    }

    // Trigger input event
    this.textField.element.dispatchEvent(new Event('input', { bubbles: true }));
  }

  private togglePopup() {
    if (this.isPopupOpen) {
      this.closePopup();
    } else {
      this.openPopup();
    }
  }

  private async openPopup() {
    if (this.isPopupOpen) return;

    this.isPopupOpen = true;
    this.hideWordSuggestions();

    // Create popup
    this.popup = document.createElement('div');
    this.popup.className = 'typie-popup';
    this.popup.innerHTML = `
      <div class="typie-popup-header">
        <h3>Typie Suggestions</h3>
        <button class="typie-close-btn">&times;</button>
      </div>
      <div class="typie-popup-content">
        <div class="typie-tone-selector">
          <label>Tone:</label>
          <select class="typie-tone-select">
            <option value="original (grammatical fix)">Original (Grammatical Fix)</option>
            <option value="formal">Formal</option>
            <option value="casual">Casual</option>
            <option value="funny">Funny</option>
            <option value="flirty">Flirty</option>
            <option value="flirty, funny">Flirty & Funny</option>
            <option value="remorse">Remorse</option>
            <option value="sympathy">Sympathy</option>
            <option value="friendly">Friendly</option>
            <option value="confident">Confident</option>
            <option value="encouraging">Encouraging</option>
            <option value="sarcastic">Sarcastic</option>
            <option value="mysterious">Mysterious</option>
            <option value="angry">Angry</option>
            <option value="sad">Sad</option>
            <option value="excited">Excited</option>
            <option value="calm">Calm</option>
            <option value="urgent">Urgent</option>
            <option value="romantic">Romantic</option>
            <option value="professional">Professional</option>
            <option value="playful">Playful</option>
            <option value="concerned">Concerned</option>
            <option value="grateful">Grateful</option>
            <option value="inspiring">Inspiring</option>
            <option value="mystical">Mystical</option>
            <option value="rebellious">Rebellious</option>
            <option value="nostalgic">Nostalgic</option>
            <option value="dramatic">Dramatic</option>
          </select>
        </div>
        <div class="typie-suggestions">
          <div class="typie-loading">Loading suggestions...</div>
        </div>
      </div>
    `;

    // Set selected tone
    const toneSelect = this.popup.querySelector('.typie-tone-select') as HTMLSelectElement;
    toneSelect.value = this.config.selectedTone;

    // Add event listeners
    toneSelect.addEventListener('change', (e) => {
      const newTone = (e.target as HTMLSelectElement).value as Tone;
      this.config.selectedTone = newTone;
      this.loadSuggestions();
    });

    this.popup.querySelector('.typie-close-btn')?.addEventListener('click', () => {
      this.closePopup();
    });

    document.body.appendChild(this.popup);
    this.positionPopup();

    // Load suggestions
    await this.loadSuggestions();
  }

  private positionPopup() {
    if (!this.popup) return;

    const rect = this.textField.element.getBoundingClientRect();
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    const scrollLeft = window.pageXOffset || document.documentElement.scrollLeft;

    this.popup.style.position = 'absolute';
    this.popup.style.top = `${rect.bottom + scrollTop + 10}px`;
    this.popup.style.left = `${rect.left + scrollLeft}px`;
    this.popup.style.zIndex = '10001';
  }

  private async loadSuggestions() {
    if (!this.popup) return;

    const text = this.getText();
    if (!text.trim()) {
      this.showSuggestions([]);
      return;
    }

    try {
      const response = await typieAPI.suggestSentences(text, this.config.selectedTone);
      if (response.success) {
        // Handle both old and new API response formats
        const suggestions = (response.data as any).suggestions || response.data;
        this.showSuggestions(suggestions);
      } else {
        this.showError(response.error || 'Failed to load suggestions');
      }
    } catch (error) {
      console.error('Error loading suggestions:', error);
      this.showError('Failed to load suggestions');
    }
  }

  private showSuggestions(suggestions: any[]) {
    if (!this.popup) return;

    const suggestionsContainer = this.popup.querySelector('.typie-suggestions');
    if (!suggestionsContainer) return;

    if (suggestions.length === 0) {
      suggestionsContainer.innerHTML = '<div class="typie-no-suggestions">No suggestions available</div>';
      return;
    }

    suggestionsContainer.innerHTML = suggestions.map((suggestion, index) => {
      // Handle both string suggestions and object suggestions
      const suggestionText = typeof suggestion === 'string' ? suggestion : suggestion.text;
      return `
        <div class="typie-suggestion-item" data-index="${index}">
          <div class="typie-suggestion-text">${suggestionText}</div>
          <div class="typie-suggestion-actions">
            <button class="typie-use-btn">Use this</button>
          </div>
        </div>
      `;
    }).join('');

    // Add click handlers
    suggestionsContainer.querySelectorAll('.typie-use-btn').forEach((btn, index) => {
      btn.addEventListener('click', () => {
        const suggestion = suggestions[index];
        const suggestionText = typeof suggestion === 'string' ? suggestion : suggestion.text;
        this.useSuggestion(suggestionText);
      });
    });
  }

  private showError(message: string) {
    if (!this.popup) return;

    const suggestionsContainer = this.popup.querySelector('.typie-suggestions');
    if (!suggestionsContainer) return;

    suggestionsContainer.innerHTML = `<div class="typie-error">${message}</div>`;
  }

  private useSuggestion(text: string) {
    this.setText(text);
    this.closePopup();
  }

  private closePopup() {
    if (!this.isPopupOpen) return;

    this.isPopupOpen = false;
    if (this.popup) {
      this.popup.remove();
      this.popup = null;
    }
  }

  public updateConfig(newConfig: TypieConfig) {
    this.config = newConfig;
    
    if (!newConfig.enabled) {
      this.destroy();
    }
  }

  public destroy() {
    this.closePopup();
    this.hideWordSuggestions();
    
    if (this.button) {
      this.button.remove();
      this.button = null;
    }
  }
}
