// Background script for Typie extension
chrome.runtime.onInstalled.addListener(() => {
  console.log('Typie extension installed');
  
  // Set default configuration
  chrome.storage.sync.set({
    typieConfig: {
      selectedTone: 'friendly',
      enabled: true,
      apiBaseUrl: 'http://localhost:3000'
    }
  });
});

// Handle messages from content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getConfig') {
    chrome.storage.sync.get(['typieConfig'], (result) => {
      sendResponse(result.typieConfig || {
        selectedTone: 'friendly',
        enabled: true,
        apiBaseUrl: 'http://localhost:3000'
      });
    });
    return true; // Keep message channel open for async response
  }
  
  if (request.action === 'updateConfig') {
    chrome.storage.sync.set({ typieConfig: request.config }, () => {
      sendResponse({ success: true });
    });
    return true;
  }
});

