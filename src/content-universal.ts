// Universal Typie Content Script
console.log('🔍 Typie Universal Content Script: Starting...');

// Wait for DOM to be ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initTypie);
} else {
    initTypie();
}

// Global variables for autocorrect
let currentWordSuggestions: string[] = [];
let selectedSuggestionIndex = -1;
let wordSuggestionPopup: HTMLElement | null = null;
let lastWord = '';
let debounceTimer: NodeJS.Timeout | null = null;
let suggestionsManuallyClosed = false;
let suggestionCache = new Map<string, string[]>();

function initTypie() {
    console.log('🔍 Typie Universal: DOM ready, looking for text fields...');
    
    // Find all text fields
    findAndAddTypieButtons();
    
    // Watch for new text fields being added
    const observer = new MutationObserver((mutations) => {
        let shouldCheck = false;
        mutations.forEach((mutation) => {
            if (mutation.type === 'childList') {
                mutation.addedNodes.forEach((node) => {
                    if (node.nodeType === Node.ELEMENT_NODE) {
                        const element = node as Element;
                        if (element.tagName === 'TEXTAREA' || 
                            element.tagName === 'INPUT' || 
                            element.hasAttribute('contenteditable') ||
                            element.querySelector('textarea, input, [contenteditable]')) {
                            shouldCheck = true;
                        }
                    }
                });
            }
        });
        
        if (shouldCheck) {
            setTimeout(findAndAddTypieButtons, 100);
        }
    });
    
    observer.observe(document.body, {
        childList: true,
        subtree: true
    });
}

function findAndAddTypieButtons() {
    // Find all text fields
    const textareas = document.querySelectorAll('textarea');
    const inputs = document.querySelectorAll('input[type="text"], input[type="email"], input[type="search"], input[type="url"], input[type="password"]');
    const contentEditables = document.querySelectorAll('[contenteditable="true"]');
    
    console.log(`🔍 Found ${textareas.length} textareas`);
    console.log(`🔍 Found ${inputs.length} inputs`);
    console.log(`🔍 Found ${contentEditables.length} contenteditable elements`);
    
    // Remove existing Typie buttons
    document.querySelectorAll('.typie-floating-button').forEach(btn => btn.remove());
    
    // Add floating button to each text field
    [...textareas, ...inputs, ...contentEditables].forEach((element, index) => {
        if (element.getBoundingClientRect().width > 50 && isVisible(element)) {
            addTypieFloatingButton(element as HTMLElement, index);
        }
    });
}

function isVisible(element: Element): boolean {
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    
    return (
        rect.width > 0 &&
        rect.height > 0 &&
        style.display !== 'none' &&
        style.visibility !== 'hidden' &&
        style.opacity !== '0'
    );
}

function addTypieFloatingButton(element: HTMLElement, index: number) {
    console.log(`🔍 Adding button to element ${index}:`, element.tagName);
    
    const button = document.createElement('div');
    button.className = 'typie-floating-button';
    button.innerHTML = '✨ Typie';
    button.style.cssText = `
        position: absolute;
        background: linear-gradient(135deg, #3B82F6, #8B5CF6);
        color: white;
        padding: 6px 12px;
        border-radius: 6px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        z-index: 10000;
        box-shadow: 0 2px 8px rgba(0,0,0,0.2);
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        transition: all 0.2s ease;
        user-select: none;
    `;
    
    // Position the button
    positionTypieButton(button, element);
    
    // Add hover effect
    button.addEventListener('mouseenter', () => {
        button.style.transform = 'translateY(-1px)';
        button.style.boxShadow = '0 4px 12px rgba(0,0,0,0.3)';
    });
    
    button.addEventListener('mouseleave', () => {
        button.style.transform = 'translateY(0)';
        button.style.boxShadow = '0 2px 8px rgba(0,0,0,0.2)';
    });
    
    // Add click handler
    button.addEventListener('click', (e) => {
        e.stopPropagation();
        console.log('🔍 Typie button clicked!');
        showTypieSuggestions(element);
    });

    // Add autocorrect functionality
    addAutocorrectListeners(element);
    
    document.body.appendChild(button);
    
    // Reposition on scroll and resize
    const reposition = () => positionTypieButton(button, element);
    window.addEventListener('scroll', reposition);
    window.addEventListener('resize', reposition);
}

function positionTypieButton(button: HTMLElement, element: HTMLElement) {
    const rect = element.getBoundingClientRect();
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    const scrollLeft = window.pageXOffset || document.documentElement.scrollLeft;
    
    // Position to the right of the element, or below if not enough space
    const spaceRight = window.innerWidth - rect.right;
    const spaceBelow = window.innerHeight - rect.bottom;
    
    if (spaceRight > 80) {
        // Position to the right
        button.style.top = `${rect.top + scrollTop + 5}px`;
        button.style.left = `${rect.right + scrollLeft + 10}px`;
    } else if (spaceBelow > 40) {
        // Position below
        button.style.top = `${rect.bottom + scrollTop + 5}px`;
        button.style.left = `${rect.left + scrollLeft}px`;
    } else {
        // Position above
        button.style.top = `${rect.top + scrollTop - 35}px`;
        button.style.left = `${rect.left + scrollLeft}px`;
    }
}

function showTypieSuggestions(element: HTMLElement) {
    console.log('🔍 Showing suggestions for:', element);
    
    // Get text from element
    let text = '';
    if (element.tagName === 'TEXTAREA' || element.tagName === 'INPUT') {
        text = (element as HTMLInputElement | HTMLTextAreaElement).value;
    } else {
        text = element.textContent || '';
    }
    
    console.log('🔍 Text content:', text);
    
    // Show tone selection first
    showToneSelection(element, text);
}

function showToneSelection(element: HTMLElement, text: string) {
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
      {  value: "original (grammatical fix)", label: "Original (Grammatical Fix)" },   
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
            <div style="display: flex; gap: 4px;">
                <button id="minimize-btn" style="
                    width: 20px; height: 20px; border: none; background: #f3f4f6; border-radius: 4px; cursor: pointer; font-size: 12px;
                " title="Minimize">−</button>
                <button id="close-btn" style="
                    width: 20px; height: 20px; border: none; background: #f3f4f6; border-radius: 4px; cursor: pointer; font-size: 12px;
                " title="Close">×</button>
            </div>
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
                    " onmouseover="this.style.backgroundColor='#f8fafc'; this.style.borderColor='#3B82F6'" onmouseout="this.style.backgroundColor='white'; this.style.borderColor='#d1d5db'" onclick="event.stopPropagation()">
                        <input type="checkbox" value="${tone.value}" style="margin-right: 8px; accent-color: #3B82F6;" onclick="event.stopPropagation()">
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
                background: #3B82F6;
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
    
    // Position popup in center of screen initially
    popup.style.top = '50%';
    popup.style.left = '50%';
    popup.style.transform = 'translate(-50%, -50%)';
    
    document.body.appendChild(popup);
    
    // Add drag functionality
    makeDraggable(popup);
    
    // Add event listeners
    popup.querySelector('#get-suggestions-btn')?.addEventListener('click', () => {
        const selectedTones = Array.from(popup.querySelectorAll('input[type="checkbox"]:checked'))
            .map((checkbox: any) => checkbox.value);
        
        if (selectedTones.length === 0) {
            // Show a temporary message instead of alert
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
            message.textContent = 'Please select at least one tone.';
            document.body.appendChild(message);
            
            // Remove message after 3 seconds
            setTimeout(() => {
                if (message.parentNode) {
                    message.parentNode.removeChild(message);
                }
            }, 3000);
            return;
        }
        
        makeApiCall(element, text, selectedTones);
    });
    
    popup.querySelector('#cancel-btn')?.addEventListener('click', () => {
        popup.remove();
    });
    
    popup.querySelector('#close-btn')?.addEventListener('click', () => {
        popup.remove();
    });
    
    popup.querySelector('#minimize-btn')?.addEventListener('click', () => {
        const content = popup.querySelector('#tone-content') as HTMLElement;
        if (content) {
            content.style.display = content.style.display === 'none' ? 'block' : 'none';
        }
    });
    
    // Close popup when clicking outside
    setTimeout(() => {
        document.addEventListener('click', function closePopup(e) {
            const target = e.target as HTMLElement;
            
            // Don't close if clicking on the popup itself or any of its interactive elements
            if (popup.contains(target)) {
                return;
            }
            
            // Don't close if clicking on checkboxes, labels, or buttons within the popup
            if ((target as HTMLInputElement).type === 'checkbox' || 
                target.tagName === 'LABEL' || 
                target.tagName === 'BUTTON' ||
                target.closest('label') ||
                target.closest('button')) {
                return;
            }
            
            popup.remove();
            document.removeEventListener('click', closePopup);
        });
    }, 100);
}

function makeApiCall(element: HTMLElement, text: string, tones: string[]) {
    // Remove tone selection popup
    document.querySelectorAll('.typie-suggestions-popup').forEach(popup => popup.remove());
    
    // Show loading
    showLoadingPopup(element);
    
    // Make API call
    fetch('http://localhost:3000/api/suggest', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            text: text || 'Hello world',
            tone: tones
        })
    })
    .then(response => response.json())
    .then(data => {
        console.log('🔍 API Response:', data);
        showSuggestionsPopup(element, data);
    })
    .catch(error => {
        console.error('🔍 API Error:', error);
        showErrorPopup('API call failed. Make sure your server is running on localhost:3000');
    });
}

function showLoadingPopup(element: HTMLElement) {
    const popup = document.createElement('div');
    popup.className = 'typie-suggestions-popup';
    popup.style.cssText = `
        position: fixed;
        background: white;
        border: 1px solid #e5e7eb;
        border-radius: 8px;
        box-shadow: 0 10px 25px rgba(0,0,0,0.15);
        padding: 20px;
        min-width: 200px;
        z-index: 10001;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        text-align: center;
        cursor: move;
        user-select: none;
    `;
    
    popup.innerHTML = `
        <div style="display: flex; align-items: center; justify-content: center; gap: 8px;">
            <div style="width: 16px; height: 16px; border: 2px solid #e5e7eb; border-top: 2px solid #3B82F6; border-radius: 50%; animation: spin 1s linear infinite;"></div>
            <span style="color: #6b7280; font-size: 14px;">Getting suggestions...</span>
        </div>
        <style>
            @keyframes spin {
                0% { transform: rotate(0deg); }
                100% { transform: rotate(360deg); }
            }
        </style>
    `;
    
    // Position popup in center of screen
    popup.style.top = '50%';
    popup.style.left = '50%';
    popup.style.transform = 'translate(-50%, -50%)';
    
    document.body.appendChild(popup);
    
    // Add drag functionality
    makeDraggable(popup);
}

function showSuggestionsPopup(element: HTMLElement, data: any) {
    console.log('🔍 showSuggestionsPopup called with data:', data);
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
        min-width: 300px;
        max-width: 500px;
        z-index: 10001;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        cursor: move;
        user-select: none;
    `;
    
    console.log('🔍 Checking suggestions:', {
        hasSuggestions: !!data.suggestions,
        suggestionsLength: data.suggestions?.length,
        suggestions: data.suggestions
    });
    
    if (data.suggestions && data.suggestions.length > 0) {
        popup.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; padding-bottom: 8px; border-bottom: 1px solid #e5e7eb;">
                <h3 style="margin: 0; color: #374151; font-size: 16px;">Suggestions:</h3>
                <button id="close-suggestions-btn" style="
                    width: 20px; height: 20px; border: none; background: #f3f4f6; border-radius: 4px; cursor: pointer; font-size: 12px;
                " title="Close">×</button>
            </div>
            <div id="suggestions-content">
                ${data.suggestions.map((suggestion: any, index: number) => `
                    <div class="suggestion-item" data-suggestion="${suggestion.replace(/"/g, '&quot;')}" style="
                        padding: 12px;
                        border: 1px solid #e5e7eb;
                        border-radius: 6px;
                        margin-bottom: 8px;
                        cursor: pointer;
                        transition: background-color 0.2s;
                    " onmouseover="this.style.backgroundColor='#f8fafc'" onmouseout="this.style.backgroundColor='white'">
                        <div style="font-size: 14px; line-height: 1.4; color: #374151;">${suggestion}</div>
                    </div>
                `).join('')}
            </div>
        `;
    } else {
        popup.innerHTML = `
            <div style="text-align: center; color: #6b7280; padding: 20px;">
                No suggestions available
            </div>
        `;
    }
    
    // Position popup in center of screen
    popup.style.top = '50%';
    popup.style.left = '50%';
    popup.style.transform = 'translate(-50%, -50%)';
    
    // Store reference to the original text field
    (popup as any).originalElement = element;
    
    document.body.appendChild(popup);
    
    // Add drag functionality
    makeDraggable(popup);
    
    // Add close button event listener
    popup.querySelector('#close-suggestions-btn')?.addEventListener('click', () => {
        popup.remove();
    });
    
    // Add click listeners to suggestion items
    popup.querySelectorAll('.suggestion-item').forEach((item) => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const suggestion = item.getAttribute('data-suggestion');
            if (suggestion) {
                console.log('🔍 Suggestion clicked:', suggestion);
                (window as any).useSuggestion(suggestion, item as HTMLElement);
            }
        });
    });
    
    // Close popup when clicking outside
    setTimeout(() => {
        document.addEventListener('click', function closePopup(e) {
            const target = e.target as HTMLElement;
            
            // Don't close if clicking on the popup itself or any of its interactive elements
            if (popup.contains(target)) {
                return;
            }
            
            // Don't close if clicking on suggestion items or buttons within the popup
            if (target.classList.contains('suggestion-item') ||
                target.tagName === 'BUTTON' ||
                target.closest('.suggestion-item') ||
                target.closest('button')) {
                return;
            }
            
            popup.remove();
            document.removeEventListener('click', closePopup);
        });
    }, 100);
}

function showErrorPopup(message: string) {
    const popup = document.createElement('div');
    popup.className = 'typie-suggestions-popup';
    popup.style.cssText = `
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: #fef2f2;
        border: 1px solid #fecaca;
        border-radius: 8px;
        padding: 16px;
        color: #dc2626;
        z-index: 10001;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    `;
    popup.textContent = message;
    
    document.body.appendChild(popup);
    
    setTimeout(() => popup.remove(), 3000);
}

// Autocorrect functionality
function addAutocorrectListeners(element: HTMLElement) {
    const handleInput = (e: Event) => {
        if (debounceTimer) {
            clearTimeout(debounceTimer);
        }
        
        debounceTimer = setTimeout(() => {
            handleTextInput(element);
        }, 50); // 50ms debounce for very fast responsiveness
    };

    const handleKeyDown = (e: KeyboardEvent) => {
        if (wordSuggestionPopup && currentWordSuggestions.length > 0) {
            switch (e.key) {
                case 'ArrowDown':
                    e.preventDefault();
                    selectedSuggestionIndex = Math.min(selectedSuggestionIndex + 1, currentWordSuggestions.length - 1);
                    updateSuggestionSelection();
                    break;
                case 'ArrowUp':
                    e.preventDefault();
                    selectedSuggestionIndex = Math.max(selectedSuggestionIndex - 1, -1);
                    updateSuggestionSelection();
                    break;
                case 'Tab':
                case 'Enter':
                    if (selectedSuggestionIndex >= 0) {
                        e.preventDefault();
                        replaceLastWord(element, currentWordSuggestions[selectedSuggestionIndex]);
                        hideWordSuggestions();
                    }
                    break;
                case 'Escape':
                    hideWordSuggestions(true); // Mark as manually closed
                    break;
            }
        }
    };

    element.addEventListener('input', handleInput);
    element.addEventListener('keydown', handleKeyDown);
}

function handleTextInput(element: HTMLElement) {
    let text = '';
    if (element.tagName === 'TEXTAREA' || element.tagName === 'INPUT') {
        text = (element as HTMLInputElement | HTMLTextAreaElement).value;
    } else if (element.contentEditable === 'true') {
        text = element.textContent || '';
    }

    // Get the last word
    const words = text.trim().split(/\s+/);
    const currentWord = words[words.length - 1] || '';

    // Only fetch suggestions if the word is different and has at least 2 characters
    // and if suggestions weren't manually closed
    if (currentWord !== lastWord && currentWord.length >= 2 && !suggestionsManuallyClosed) {
        lastWord = currentWord;
        fetchWordSuggestions(currentWord, element);
    } else if (currentWord.length < 2) {
        hideWordSuggestions();
        suggestionsManuallyClosed = false; // Reset flag when word is too short
    }
}

function fetchWordSuggestions(word: string, element: HTMLElement) {
    console.log('🔍 Fetching word suggestions for:', word);
    
    // Check cache first
    if (suggestionCache.has(word)) {
        const cachedSuggestions = suggestionCache.get(word)!;
        console.log('🔍 Using cached suggestions for:', word);
        currentWordSuggestions = cachedSuggestions;
        selectedSuggestionIndex = -1;
        showWordSuggestions(element, cachedSuggestions);
        return;
    }
    
    const apiUrl = 'http://localhost:3000'; // Default API URL
    fetch(`${apiUrl}/api/suggest-spelling`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({ word: word })
    })
    .then(response => response.json())
    .then(data => {
        console.log('🔍 Word suggestions received:', data);
        if (data.suggestions && data.suggestions.length > 0) {
            // Cache the suggestions
            suggestionCache.set(word, data.suggestions);
            currentWordSuggestions = data.suggestions;
            selectedSuggestionIndex = -1;
            showWordSuggestions(element, data.suggestions);
        } else {
            hideWordSuggestions();
        }
    })
    .catch(error => {
        console.error('🔍 Word suggestion error:', error);
        hideWordSuggestions();
    });
}

function showWordSuggestions(element: HTMLElement, suggestions: string[]) {
    hideWordSuggestions(); // Remove existing popup
    
    const popup = document.createElement('div');
    popup.className = 'typie-word-suggestions';
    popup.style.cssText = `
        position: fixed;
        background: white;
        border: 1px solid #e5e7eb;
        border-radius: 6px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        padding: 4px 0;
        z-index: 10002;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        max-height: 200px;
        overflow-y: auto;
        min-width: 120px;
        cursor: move;
        user-select: none;
    `;

    // Add a header with close button for better dragging
    const header = document.createElement('div');
    header.style.cssText = `
        padding: 4px 8px;
        background: #f8fafc;
        border-bottom: 1px solid #e5e7eb;
        font-size: 11px;
        color: #6b7280;
        display: flex;
        justify-content: space-between;
        align-items: center;
        cursor: move;
    `;
    
    const headerText = document.createElement('span');
    headerText.textContent = 'Word Suggestions (drag to move)';
    headerText.style.cssText = 'flex: 1; text-align: center;';
    
    const closeBtn = document.createElement('button');
    closeBtn.innerHTML = '×';
    closeBtn.style.cssText = `
        background: none;
        border: none;
        color: #6b7280;
        font-size: 14px;
        cursor: pointer;
        padding: 0;
        width: 16px;
        height: 16px;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 2px;
        transition: background-color 0.2s;
    `;
    closeBtn.title = 'Close suggestions';
    
    closeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        hideWordSuggestions(true); // Mark as manually closed
    });
    
    closeBtn.addEventListener('mouseenter', () => {
        closeBtn.style.backgroundColor = '#e5e7eb';
    });
    
    closeBtn.addEventListener('mouseleave', () => {
        closeBtn.style.backgroundColor = 'transparent';
    });
    
    header.appendChild(headerText);
    header.appendChild(closeBtn);
    popup.appendChild(header);

    suggestions.forEach((suggestion, index) => {
        const item = document.createElement('div');
        item.className = 'suggestion-item';
        item.textContent = suggestion;
        item.style.cssText = `
            padding: 8px 12px;
            cursor: pointer;
            font-size: 14px;
            color: #374151;
            transition: background-color 0.2s;
        `;
        
        item.addEventListener('click', () => {
            replaceLastWord(element, suggestion);
            hideWordSuggestions();
        });
        
        item.addEventListener('mouseenter', () => {
            selectedSuggestionIndex = index;
            updateSuggestionSelection();
        });
        
        popup.appendChild(item);
    });

    // Position popup above the element
    const rect = element.getBoundingClientRect();
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    const scrollLeft = window.pageXOffset || document.documentElement.scrollLeft;
    
    // Calculate position above the input field
    const popupHeight = Math.min(suggestions.length * 40 + 8, 200); // Approximate height
    popup.style.top = `${rect.top + scrollTop - popupHeight - 5}px`;
    popup.style.left = `${rect.left + scrollLeft}px`;
    
    document.body.appendChild(popup);
    wordSuggestionPopup = popup;
    
    // Add drag functionality
    makeDraggable(popup);
}

function updateSuggestionSelection() {
    if (!wordSuggestionPopup) return;
    
    const items = wordSuggestionPopup.querySelectorAll('.suggestion-item');
    items.forEach((item, index) => {
        if (index === selectedSuggestionIndex) {
            (item as HTMLElement).style.backgroundColor = '#3B82F6';
            (item as HTMLElement).style.color = 'white';
        } else {
            (item as HTMLElement).style.backgroundColor = 'transparent';
            (item as HTMLElement).style.color = '#374151';
        }
    });
}

function replaceLastWord(element: HTMLElement, newWord: string) {
    let text = '';
    if (element.tagName === 'TEXTAREA' || element.tagName === 'INPUT') {
        text = (element as HTMLInputElement | HTMLTextAreaElement).value;
    } else if (element.contentEditable === 'true') {
        text = element.textContent || '';
    }

    const words = text.trim().split(/\s+/);
    if (words.length > 0) {
        words[words.length - 1] = newWord;
        const newText = words.join(' ');
        
        if (element.tagName === 'TEXTAREA' || element.tagName === 'INPUT') {
            (element as HTMLInputElement | HTMLTextAreaElement).value = newText;
        } else if (element.contentEditable === 'true') {
            element.textContent = newText;
        }
        
        // Trigger input event
        element.dispatchEvent(new Event('input', { bubbles: true }));
    }
}

function hideWordSuggestions(manuallyClosed = false) {
    if (wordSuggestionPopup) {
        wordSuggestionPopup.remove();
        wordSuggestionPopup = null;
    }
    currentWordSuggestions = [];
    selectedSuggestionIndex = -1;
    
    if (manuallyClosed) {
        suggestionsManuallyClosed = true;
    }
}

// Drag functionality
function makeDraggable(element: HTMLElement) {
    let isDragging = false;
    let currentX = 0;
    let currentY = 0;
    let initialX = 0;
    let initialY = 0;
    let xOffset = 0;
    let yOffset = 0;

    element.addEventListener('mousedown', dragStart);
    document.addEventListener('mousemove', drag);
    document.addEventListener('mouseup', dragEnd);

    function dragStart(e: MouseEvent) {
        // Only start dragging if clicking on the header area or empty space
        const target = e.target as HTMLElement;
        
        // For word suggestions, allow dragging on any part except suggestion items
        if (element.classList.contains('typie-word-suggestions')) {
            if (target.classList.contains('suggestion-item')) {
                return; // Don't drag if clicking on suggestion items
            }
        } else {
            // For other popups, don't drag if clicking on interactive elements
            if (target.tagName === 'BUTTON' || 
                target.tagName === 'INPUT' || 
                target.tagName === 'LABEL' ||
                (target as HTMLInputElement).type === 'checkbox' ||
                target.closest('button') ||
                target.closest('input') ||
                target.closest('label') ||
                target.classList.contains('suggestion-item')) {
                return;
            }
        }

        initialX = e.clientX - xOffset;
        initialY = e.clientY - yOffset;

        if (e.target === element || element.contains(target)) {
            isDragging = true;
            element.style.cursor = 'grabbing';
        }
    }

    function drag(e: MouseEvent) {
        if (isDragging) {
            e.preventDefault();
            currentX = e.clientX - initialX;
            currentY = e.clientY - initialY;

            xOffset = currentX;
            yOffset = currentY;

            element.style.transform = `translate(${currentX}px, ${currentY}px)`;
        }
    }

    function dragEnd() {
        if (isDragging) {
            initialX = currentX;
            initialY = currentY;
            isDragging = false;
            element.style.cursor = 'move';
        }
    }
}

// Global function for suggestions
(window as any).useSuggestion = function(text: string, clickedElement?: HTMLElement) {
    console.log('🔍 Using suggestion:', text);
    
    // Find the original text field from the popup
    let targetElement: HTMLElement | null = null;
    
    if (clickedElement) {
        // Find the popup that contains this clicked element
        const popup = clickedElement.closest('.typie-suggestions-popup') as HTMLElement;
        if (popup && (popup as any).originalElement) {
            targetElement = (popup as any).originalElement;
        }
    }
    
    // Fallback to active element if we couldn't find the original
    if (!targetElement) {
        targetElement = document.activeElement as HTMLElement;
    }
    
    console.log('🔍 Target element:', targetElement);
    
    if (targetElement) {
        console.log('🔍 Target element type:', targetElement.tagName, 'contentEditable:', targetElement.contentEditable);
        
        if (targetElement.tagName === 'TEXTAREA' || targetElement.tagName === 'INPUT') {
            // Handle input and textarea elements
            const inputElement = targetElement as HTMLInputElement | HTMLTextAreaElement;
            inputElement.value = text;
            console.log('🔍 Set value for input/textarea:', text);
            
            // Trigger events
            inputElement.dispatchEvent(new Event('input', { bubbles: true }));
            inputElement.dispatchEvent(new Event('change', { bubbles: true }));
            
        } else if (targetElement.contentEditable === 'true') {
            // Handle contenteditable elements
            targetElement.textContent = text;
            console.log('🔍 Set textContent for contenteditable:', text);
            
            // Trigger events
            targetElement.dispatchEvent(new Event('input', { bubbles: true }));
            targetElement.dispatchEvent(new Event('change', { bubbles: true }));
            
        } else {
            // Try to set value anyway for other elements
            try {
                (targetElement as any).value = text;
                console.log('🔍 Set value for unknown element type:', text);
                targetElement.dispatchEvent(new Event('input', { bubbles: true }));
                targetElement.dispatchEvent(new Event('change', { bubbles: true }));
            } catch (e) {
                console.error('🔍 Failed to set value for element:', e);
            }
        }
        
        // Focus the element
        targetElement.focus();
        console.log('🔍 Focused target element');
        
    } else {
        console.error('🔍 No valid target element found for suggestion');
    }
    
    // Close all suggestion popups
    document.querySelectorAll('.typie-suggestions-popup').forEach(popup => popup.remove());
};

console.log('🔍 Typie Universal Content Script: Loaded');

 