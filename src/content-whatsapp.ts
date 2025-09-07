// WhatsApp-specific Typie Content Script
console.log('🔍 Typie WhatsApp Content Script: Starting...');

// Global variables - using var to avoid temporal dead zone
var currentInputField: HTMLElement | null = null;
var typieButton: HTMLElement | null = null;
var suggestionsDropdown: HTMLElement | null = null;
var spellingHighlights: Map<string, HTMLElement> = new Map();
var wordSuggestionCache = new Map<string, string[]>();
var whatsappDebounceTimer: NodeJS.Timeout | null = null;
var observer: MutationObserver | null = null;

// Wait for DOM to be ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWhatsAppTypie);
} else {
    initWhatsAppTypie();
}

function initWhatsAppTypie() {
    console.log('🔍 Typie WhatsApp: DOM ready, looking for WhatsApp input fields...');
    
    // Find WhatsApp input field
    findWhatsAppInput();
    
    // Watch for DOM changes to reattach if needed
    startMutationObserver();
}

function findWhatsAppInput() {
    // Look for WhatsApp's contenteditable input field
    const inputField = document.querySelector('div[contenteditable="true"][data-tab="10"]') as HTMLElement;
    
    if (inputField && inputField !== currentInputField) {
        console.log('🔍 Found WhatsApp input field:', inputField);
        currentInputField = inputField;
        
        // Remove existing button
        if (typieButton) {
            typieButton.remove();
        }
        
        // Add Typie button
        addTypieButton();
        
        // Add event listeners
        addInputListeners();
    }
}

function addTypieButton() {
    if (!currentInputField) return;
    
    // Create the floating Typie button
    typieButton = document.createElement('div');
    typieButton.className = 'typie-whatsapp-button';
    typieButton.innerHTML = '✨';
    typieButton.style.cssText = `
        position: absolute;
        bottom: 5px;
        right: 5px;
        width: 24px;
        height: 24px;
        background: linear-gradient(135deg, #25D366, #128C7E);
        color: white;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 12px;
        cursor: pointer;
        z-index: 10000;
        box-shadow: 0 2px 8px rgba(0,0,0,0.2);
        transition: all 0.2s ease;
        user-select: none;
        border: 2px solid white;
    `;
    
    // Position the button inside the input field
    currentInputField.style.position = 'relative';
    currentInputField.appendChild(typieButton);
    
    // Add hover effect
    typieButton.addEventListener('mouseenter', () => {
        typieButton!.style.transform = 'scale(1.1)';
        typieButton!.style.boxShadow = '0 4px 12px rgba(0,0,0,0.3)';
    });
    
    typieButton.addEventListener('mouseleave', () => {
        typieButton!.style.transform = 'scale(1)';
        typieButton!.style.boxShadow = '0 2px 8px rgba(0,0,0,0.2)';
    });
    
    // Add click handler
    typieButton.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        console.log('🔍 Typie button clicked!');
        showWhatsAppToneSelection();
    });
}

function addInputListeners() {
    if (!currentInputField) return;
    
    // Listen for text input to show spelling suggestions
    currentInputField.addEventListener('input', (e) => {
        handleWhatsAppTextInput();
    });
    
    // Listen for paste events
    currentInputField.addEventListener('paste', (e) => {
        setTimeout(() => {
            handleWhatsAppTextInput();
        }, 100);
    });
}

function handleWhatsAppTextInput() {
    if (!currentInputField) return;
    
    // Clear previous debounce timer
    if (whatsappDebounceTimer) {
        clearTimeout(whatsappDebounceTimer);
    }
    
    // Debounce the spelling check
    whatsappDebounceTimer = setTimeout(() => {
        checkSpelling();
    }, 500);
}

function checkSpelling() {
    if (!currentInputField) return;
    
    const text = currentInputField.textContent || '';
    const words = text.split(/\s+/).filter(word => word.length > 2);
    
    // Clear existing highlights
    clearSpellingHighlights();
    
    // Check each word for spelling
    words.forEach((word, index) => {
        const cleanWord = word.replace(/[^\w]/g, '');
        if (cleanWord.length > 2) {
            checkWordSpelling(cleanWord, word, index);
        }
    });
}

function checkWordSpelling(cleanWord: string, originalWord: string, wordIndex: number) {
    // Check cache first
    if (wordSuggestionCache.has(cleanWord)) {
        const suggestions = wordSuggestionCache.get(cleanWord)!;
        if (suggestions.length > 0) {
            highlightMisspelledWord(originalWord, wordIndex, suggestions);
        }
        return;
    }
    
    // Make API call
    fetch('http://localhost:3000/api/suggest-spelling', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ word: cleanWord })
    })
    .then(response => response.json())
    .then(data => {
        if (data.suggestions && data.suggestions.length > 0) {
            // Cache the suggestions
            wordSuggestionCache.set(cleanWord, data.suggestions);
            highlightMisspelledWord(originalWord, wordIndex, data.suggestions);
        }
    })
    .catch(error => {
        console.error('🔍 Spelling check error:', error);
    });
}

function highlightMisspelledWord(word: string, wordIndex: number, suggestions: string[]) {
    if (!currentInputField) return;
    
    const text = currentInputField.textContent || '';
    const words = text.split(/(\s+)/);
    
    // Find the word in the text
    let currentIndex = 0;
    let wordStart = -1;
    let wordEnd = -1;
    
    for (let i = 0; i < words.length; i++) {
        if (words[i] === word) {
            wordStart = currentIndex;
            wordEnd = currentIndex + word.length;
            break;
        }
        currentIndex += words[i].length;
    }
    
    if (wordStart === -1) return;
    
    // Create highlight element
    const highlight = document.createElement('span');
    highlight.className = 'typie-spelling-highlight';
    highlight.style.cssText = `
        background: linear-gradient(transparent 0%, transparent 85%, #ff6b6b 85%, #ff6b6b 100%);
        cursor: pointer;
        position: relative;
    `;
    highlight.textContent = word;
    
    // Store suggestions for hover
    (highlight as any).suggestions = suggestions;
    (highlight as any).wordIndex = wordIndex;
    
    // Add hover effect to show suggestions
    highlight.addEventListener('mouseenter', (e) => {
        showWhatsAppWordSuggestions(e.target as HTMLElement, suggestions);
    });
    
    highlight.addEventListener('mouseleave', () => {
        hideWhatsAppWordSuggestions();
    });
    
    // Replace the word in the text
    const beforeWord = text.substring(0, wordStart);
    const afterWord = text.substring(wordEnd);
    
    // Update the content
    currentInputField.innerHTML = beforeWord + highlight.outerHTML + afterWord;
    
    // Store reference for cleanup
    spellingHighlights.set(word, highlight);
}

function clearSpellingHighlights() {
    spellingHighlights.forEach((highlight) => {
        if (highlight.parentNode) {
            highlight.parentNode.replaceChild(document.createTextNode(highlight.textContent || ''), highlight);
        }
    });
    spellingHighlights.clear();
    hideWhatsAppWordSuggestions();
}

function showWhatsAppWordSuggestions(wordElement: HTMLElement, suggestions: string[]) {
    hideWhatsAppWordSuggestions();
    
    suggestionsDropdown = document.createElement('div');
    suggestionsDropdown.className = 'typie-word-suggestions';
    suggestionsDropdown.style.cssText = `
        position: fixed;
        background: white;
        border: 1px solid #e5e7eb;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        padding: 8px 0;
        z-index: 10001;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        max-height: 200px;
        overflow-y: auto;
        min-width: 150px;
    `;
    
    suggestions.slice(0, 5).forEach((suggestion) => {
        const item = document.createElement('div');
        item.className = 'typie-suggestion-item';
        item.textContent = suggestion;
        item.style.cssText = `
            padding: 8px 12px;
            cursor: pointer;
            font-size: 14px;
            color: #374151;
            transition: background-color 0.2s;
        `;
        
        item.addEventListener('click', () => {
            replaceWhatsAppWord(wordElement, suggestion);
            hideWhatsAppWordSuggestions();
        });
        
        item.addEventListener('mouseenter', () => {
            item.style.backgroundColor = '#f3f4f6';
        });
        
        item.addEventListener('mouseleave', () => {
            item.style.backgroundColor = 'transparent';
        });
        
        suggestionsDropdown!.appendChild(item);
    });
    
    // Position the dropdown
    const rect = wordElement.getBoundingClientRect();
    suggestionsDropdown.style.top = `${rect.bottom + 5}px`;
    suggestionsDropdown.style.left = `${rect.left}px`;
    
    document.body.appendChild(suggestionsDropdown);
}

function hideWhatsAppWordSuggestions() {
    if (suggestionsDropdown) {
        suggestionsDropdown.remove();
        suggestionsDropdown = null;
    }
}

function replaceWhatsAppWord(wordElement: HTMLElement, newWord: string) {
    if (!currentInputField) return;
    
    // Replace the highlighted word with the new word
    if (wordElement.parentNode) {
        wordElement.parentNode.replaceChild(document.createTextNode(newWord), wordElement);
    }
    
    // Clear highlights and recheck spelling
    clearSpellingHighlights();
    setTimeout(() => {
        checkSpelling();
    }, 100);
}

function showWhatsAppToneSelection() {
    if (!currentInputField) return;
    
    const text = currentInputField.textContent || '';
    if (!text.trim()) {
        showWhatsAppMessage('Please type some text first!');
        return;
    }
    
    // Remove existing popup
    document.querySelectorAll('.typie-suggestions-popup').forEach(popup => popup.remove());
    
    const popup = document.createElement('div');
    popup.className = 'typie-suggestions-popup';
    popup.style.cssText = `
        position: fixed;
        background: white;
        border: 1px solid #e5e7eb;
        border-radius: 8px;
        box-shadow: 0 10px 25px rgba(0,0,0,0.15);
        padding: 16px;
        min-width: 400px;
        max-width: 600px;
        z-index: 10001;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        cursor: move;
        user-select: none;
    `;
    
    const toneOptions = [
        { value: "original (grammatical fix)", label: "Original (Grammatical Fix)" },
        { value: "formal", label: "Formal" },
        { value: "casual", label: "Casual" },
        { value: "funny", label: "Funny" },
        { value: "flirty", label: "Flirty" },
        { value: "flirty, funny", label: "Flirty & Funny" },
        { value: "remorse", label: "Remorse" },
        { value: "sympathy", label: "Sympathy" },
        { value: "friendly", label: "Friendly" },
        { value: "confident", label: "Confident" },
        { value: "encouraging", label: "Encouraging" },
        { value: "sarcastic", label: "Sarcastic" },
        { value: "mysterious", label: "Mysterious" },
        { value: "angry", label: "Angry" },
        { value: "sad", label: "Sad" },
        { value: "excited", label: "Excited" },
        { value: "calm", label: "Calm" },
        { value: "urgent", label: "Urgent" },
        { value: "romantic", label: "Romantic" },
        { value: "professional", label: "Professional" },
        { value: "playful", label: "Playful" },
        { value: "concerned", label: "Concerned" },
        { value: "grateful", label: "Grateful" },
        { value: "inspiring", label: "Inspiring" },
        { value: "mystical", label: "Mystical" },
        { value: "rebellious", label: "Rebellious" },
        { value: "nostalgic", label: "Nostalgic" },
        { value: "dramatic", label: "Dramatic" }
    ];
    
    popup.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 1px solid #e5e7eb;">
            <h3 style="margin: 0; color: #374151; font-size: 16px;">Choose Tones (Multi-select):</h3>
            <button id="close-btn" style="
                width: 20px; height: 20px; border: none; background: #f3f4f6; border-radius: 4px; cursor: pointer; font-size: 12px;
            " title="Close">×</button>
        </div>
        <div id="tone-content" style="max-height: 300px; overflow-y: auto; margin-bottom: 16px;">
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px;">
                ${toneOptions.map(tone => `
                    <label style="
                        display: flex;
                        align-items: center;
                        padding: 8px 12px;
                        border: 1px solid #d1d5db;
                        border-radius: 6px;
                        background: white;
                        cursor: pointer;
                        font-size: 12px;
                        transition: all 0.2s;
                        user-select: none;
                    " onmouseover="this.style.backgroundColor='#f8fafc'; this.style.borderColor='#25D366'" onmouseout="this.style.backgroundColor='white'; this.style.borderColor='#d1d5db'" onclick="event.stopPropagation()">
                        <input type="checkbox" value="${tone.value}" style="margin-right: 8px; accent-color: #25D366;" onclick="event.stopPropagation()">
                        <span style="font-weight: 500; color: #374151;">${tone.label}</span>
                    </label>
                `).join('')}
            </div>
        </div>
        <div style="text-align: center;">
            <button id="get-suggestions-btn" style="
                padding: 8px 16px;
                border: none;
                border-radius: 6px;
                background: #25D366;
                color: white;
                cursor: pointer;
                font-size: 12px;
                font-weight: 500;
                margin-right: 8px;
            ">Get Suggestions</button>
            <button id="cancel-btn" style="
                padding: 8px 16px;
                border: 1px solid #d1d5db;
                border-radius: 6px;
                background: white;
                cursor: pointer;
                font-size: 12px;
            ">Cancel</button>
        </div>
    `;
    
    // Position popup above the input field
    const rect = currentInputField.getBoundingClientRect();
    popup.style.top = `${rect.top - 400}px`;
    popup.style.left = `${rect.left}px`;
    
    document.body.appendChild(popup);
    
    // Add event listeners
    popup.querySelector('#get-suggestions-btn')?.addEventListener('click', () => {
        const selectedTones = Array.from(popup.querySelectorAll('input[type="checkbox"]:checked'))
            .map((checkbox: any) => checkbox.value);
        
        if (selectedTones.length === 0) {
            showWhatsAppMessage('Please select at least one tone.');
            return;
        }
        
        getSuggestions(text, selectedTones);
        popup.remove();
    });
    
    popup.querySelector('#cancel-btn')?.addEventListener('click', () => {
        popup.remove();
    });
    
    popup.querySelector('#close-btn')?.addEventListener('click', () => {
        popup.remove();
    });
    
    // Close popup when clicking outside
    setTimeout(() => {
        document.addEventListener('click', function closePopup(e) {
            if (!popup.contains(e.target as Node)) {
                popup.remove();
                document.removeEventListener('click', closePopup);
            }
        });
    }, 100);
}

function getSuggestions(text: string, tones: string[]) {
    // Show loading
    showLoadingMessage();
    
    // Make API call
    fetch('http://localhost:3000/api/suggest', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            text: text,
            tone: tones
        })
    })
    .then(response => response.json())
    .then(data => {
        console.log('🔍 API Response:', data);
        showSuggestionsDropdown(data.suggestions || []);
    })
    .catch(error => {
        console.error('🔍 API Error:', error);
        showWhatsAppMessage('API call failed. Make sure your server is running on localhost:3000');
    });
}

function showLoadingMessage() {
    const message = document.createElement('div');
    message.className = 'typie-loading-message';
    message.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #25D366;
        color: white;
        padding: 12px 16px;
        border-radius: 6px;
        z-index: 10002;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 14px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    `;
    message.textContent = 'Getting suggestions...';
    document.body.appendChild(message);
    
    setTimeout(() => {
        if (message.parentNode) {
            message.parentNode.removeChild(message);
        }
    }, 2000);
}

function showSuggestionsDropdown(suggestions: string[]) {
    if (!currentInputField) return;
    
    // Remove existing dropdown
    document.querySelectorAll('.typie-suggestions-dropdown').forEach(dropdown => dropdown.remove());
    
    const dropdown = document.createElement('div');
    dropdown.className = 'typie-suggestions-dropdown';
    dropdown.style.cssText = `
        position: fixed;
        background: white;
        border: 1px solid #e5e7eb;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        padding: 8px 0;
        z-index: 10001;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        max-height: 300px;
        overflow-y: auto;
        min-width: 300px;
        max-width: 500px;
    `;
    
    if (suggestions.length === 0) {
        dropdown.innerHTML = `
            <div style="padding: 16px; text-align: center; color: #6b7280;">
                No suggestions available
            </div>
        `;
    } else {
        suggestions.forEach((suggestion, index) => {
            const item = document.createElement('div');
            item.className = 'typie-suggestion-item';
            item.textContent = suggestion;
            item.style.cssText = `
                padding: 12px 16px;
                cursor: pointer;
                font-size: 14px;
                color: #374151;
                transition: background-color 0.2s;
                border-bottom: 1px solid #f3f4f6;
            `;
            
            item.addEventListener('click', () => {
                replaceWhatsAppText(suggestion);
                dropdown.remove();
            });
            
            item.addEventListener('mouseenter', () => {
                item.style.backgroundColor = '#f8fafc';
            });
            
            item.addEventListener('mouseleave', () => {
                item.style.backgroundColor = 'transparent';
            });
            
            dropdown.appendChild(item);
        });
    }
    
    // Position the dropdown above the input field
    const rect = currentInputField.getBoundingClientRect();
    dropdown.style.top = `${rect.top - 200}px`;
    dropdown.style.left = `${rect.left}px`;
    
    document.body.appendChild(dropdown);
    
    // Close dropdown when clicking outside
    setTimeout(() => {
        document.addEventListener('click', function closeDropdown(e) {
            if (!dropdown.contains(e.target as Node)) {
                dropdown.remove();
                document.removeEventListener('click', closeDropdown);
            }
        });
    }, 100);
}

function replaceWhatsAppText(newText: string) {
    if (!currentInputField) return;
    
    // Clear highlights first
    clearSpellingHighlights();
    
    // Replace the text
    currentInputField.textContent = newText;
    
    // Trigger input event
    currentInputField.dispatchEvent(new Event('input', { bubbles: true }));
    
    // Focus the input
    currentInputField.focus();
    
    // Recheck spelling after a short delay
    setTimeout(() => {
        checkSpelling();
    }, 100);
}

function showWhatsAppMessage(text: string) {
    const message = document.createElement('div');
    message.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #f59e0b;
        color: white;
        padding: 12px 16px;
        border-radius: 6px;
        z-index: 10002;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        font-size: 14px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    `;
    message.textContent = text;
    document.body.appendChild(message);
    
    setTimeout(() => {
        if (message.parentNode) {
            message.parentNode.removeChild(message);
        }
    }, 3000);
}

function startMutationObserver() {
    if (observer) {
        observer.disconnect();
    }
    
    observer = new MutationObserver((mutations) => {
        let shouldCheck = false;
        mutations.forEach((mutation) => {
            if (mutation.type === 'childList') {
                mutation.addedNodes.forEach((node) => {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        const element = node as Element;
                        if (element.querySelector && element.querySelector('div[contenteditable="true"][data-tab="10"]')) {
                            shouldCheck = true;
                        }
                    }
                });
            }
        });
        
        if (shouldCheck) {
            setTimeout(findWhatsAppInput, 100);
        }
    });
    
    observer.observe(document.body, {
        childList: true,
        subtree: true
    });
    
    // Add cleanup event listener after observer is created
    window.addEventListener('beforeunload', () => {
        if (observer) {
            observer.disconnect();
            observer = null;
        }
        clearSpellingHighlights();
        if (suggestionsDropdown) {
            suggestionsDropdown.remove();
            suggestionsDropdown = null;
        }
    });
}

console.log('🔍 Typie WhatsApp Content Script: Loaded');
