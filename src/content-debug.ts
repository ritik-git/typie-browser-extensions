// Simple debug content script
console.log('🔍 Typie Debug Content Script: Starting...');

// Wait for DOM to be ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}

function init() {
    console.log('🔍 Typie Debug: DOM ready, looking for text fields...');
    
    // Find all text fields
    const textareas = document.querySelectorAll('textarea');
    const inputs = document.querySelectorAll('input[type="text"], input[type="email"], input[type="search"]');
    const contentEditables = document.querySelectorAll('[contenteditable="true"]');
    
    console.log(`🔍 Found ${textareas.length} textareas`);
    console.log(`🔍 Found ${inputs.length} inputs`);
    console.log(`🔍 Found ${contentEditables.length} contenteditable elements`);
    
    // Add floating button to each text field
    [...textareas, ...inputs, ...contentEditables].forEach((element, index) => {
        if (element.getBoundingClientRect().width > 50) {
            addFloatingButton(element as HTMLElement, index);
        }
    });
}

function addFloatingButton(element: HTMLElement, index: number) {
    console.log(`🔍 Adding button to element ${index}:`, element.tagName);
    
    const button = document.createElement('div');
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
    `;
    
    // Position the button
    const rect = element.getBoundingClientRect();
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    const scrollLeft = window.pageXOffset || document.documentElement.scrollLeft;
    
    button.style.top = `${rect.top + scrollTop + 5}px`;
    button.style.left = `${rect.right + scrollLeft + 10}px`;
    
    // Add click handler
    button.addEventListener('click', (e) => {
        e.stopPropagation();
        console.log('🔍 Typie button clicked!');
        showSuggestions(element);
    });
    
    document.body.appendChild(button);
    
    // Reposition on scroll
    window.addEventListener('scroll', () => {
        const newRect = element.getBoundingClientRect();
        button.style.top = `${newRect.top + window.pageYOffset + 5}px`;
        button.style.left = `${newRect.right + window.pageXOffset + 10}px`;
    });
}

function showSuggestions(element: HTMLElement) {
    console.log('🔍 Showing suggestions for:', element);
    
    // Get text from element
    let text = '';
    if (element.tagName === 'TEXTAREA' || element.tagName === 'INPUT') {
        text = (element as HTMLInputElement | HTMLTextAreaElement).value;
    } else {
        text = element.textContent || '';
    }
    
    console.log('🔍 Text content:', text);
    
    // Make API call
    fetch('http://localhost:3000/api/suggest', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            text: text || 'Hello world',
            tone: 'friendly'
        })
    })
    .then(response => response.json())
    .then(data => {
        console.log('🔍 API Response:', data);
        alert('API call successful! Check console for response.');
    })
    .catch(error => {
        console.error('🔍 API Error:', error);
        alert('API call failed. Check console for error.');
    });
}

console.log('🔍 Typie Debug Content Script: Loaded');
