import { TextField, TypieConfig } from './types';
import { TypieWidget } from './components/TypieWidget';

class TypieContentScript {
  private textFields: Map<string, TextField> = new Map();
  private widgets: Map<string, TypieWidget> = new Map();
  private config: TypieConfig = {
    selectedTone: 'friendly',
    enabled: true,
    apiBaseUrl: 'http://localhost:3000'
  };
  private observer: MutationObserver | null = null;

  constructor() {
    console.log('Typie Content Script: Starting...');
    this.init();
  }

  private init() {
    console.log('Typie Content Script: Initializing...');
    
    // Start observing for text fields
    this.startObserver();
    
    // Find existing text fields
    this.findTextFields();
    
    // Listen for configuration changes
    chrome.runtime.onMessage.addListener((request) => {
      if (request.action === 'configUpdated') {
        this.loadConfig().then(() => {
          this.updateAllWidgets();
        });
      }
    });
  }

  private async loadConfig(): Promise<void> {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ action: 'getConfig' }, (response) => {
        if (response) {
          this.config = response;
        }
        resolve();
      });
    });
  }

  private startObserver() {
    this.observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === 'childList') {
          mutation.addedNodes.forEach((node) => {
            if (node.nodeType === Node.ELEMENT_NODE) {
              this.checkForTextFields(node as Element);
            }
          });
        }
      });
    });

    this.observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  private findTextFields() {
    console.log('Typie Content Script: Looking for text fields...');
    
    // Find textareas
    document.querySelectorAll('textarea').forEach((element) => {
      this.addTextField(element as HTMLTextAreaElement, 'textarea');
    });

    // Find text inputs
    document.querySelectorAll('input[type="text"], input[type="email"], input[type="search"]').forEach((element) => {
      this.addTextField(element as HTMLInputElement, 'input');
    });

    // Find contenteditable elements
    document.querySelectorAll('[contenteditable="true"]').forEach((element) => {
      this.addTextField(element as HTMLElement, 'contenteditable');
    });

    console.log(`Typie Content Script: Found ${this.textFields.size} text fields`);
  }

  private checkForTextFields(element: Element) {
    // Check if the element itself is a text field
    if (element.tagName === 'TEXTAREA') {
      this.addTextField(element as HTMLTextAreaElement, 'textarea');
    } else if (element.tagName === 'INPUT' && 
               ['text', 'email', 'search'].includes((element as HTMLInputElement).type)) {
      this.addTextField(element as HTMLInputElement, 'input');
    } else if (element.hasAttribute('contenteditable') && 
               element.getAttribute('contenteditable') === 'true') {
      this.addTextField(element as HTMLElement, 'contenteditable');
    }

    // Check children
    element.querySelectorAll('textarea, input[type="text"], input[type="email"], input[type="search"], [contenteditable="true"]').forEach((child) => {
      if (child.tagName === 'TEXTAREA') {
        this.addTextField(child as HTMLTextAreaElement, 'textarea');
      } else if (child.tagName === 'INPUT') {
        this.addTextField(child as HTMLInputElement, 'input');
      } else if (child.hasAttribute('contenteditable')) {
        this.addTextField(child as HTMLElement, 'contenteditable');
      }
    });
  }

  private addTextField(element: HTMLTextAreaElement | HTMLInputElement | HTMLElement, type: 'textarea' | 'input' | 'contenteditable') {
    if (!this.config?.enabled) return;

    const id = this.generateId(element);
    
    // Skip if already added
    if (this.textFields.has(id)) return;

    // Skip if element is not visible or too small
    const rect = element.getBoundingClientRect();
    if (rect.width < 100 || rect.height < 20) return;

    console.log(`Typie Content Script: Adding text field ${id} of type ${type}`);

    const textField: TextField = {
      element,
      id,
      type
    };

    this.textFields.set(id, textField);
    this.createWidget(textField);
  }

  private generateId(element: HTMLElement): string {
    // Create a unique ID based on element properties
    const tagName = element.tagName.toLowerCase();
    const className = element.className || '';
    const id = element.id || '';
    const position = this.getElementPosition(element);
    
    return `${tagName}-${id}-${className}-${position}`.replace(/[^a-zA-Z0-9-]/g, '');
  }

  private getElementPosition(element: HTMLElement): string {
    let position = '';
    let current = element.parentElement;
    let level = 0;
    
    while (current && level < 5) {
      const siblings = Array.from(current.children);
      const index = siblings.indexOf(element);
      position = `${current.tagName.toLowerCase()}[${index}]${position}`;
      element = current;
      current = current.parentElement;
      level++;
    }
    
    return position;
  }

  private createWidget(textField: TextField) {
    if (this.widgets.has(textField.id)) return;

    console.log(`Typie Content Script: Creating widget for ${textField.id}`);
    const widget = new TypieWidget(textField, this.config);
    this.widgets.set(textField.id, widget);
  }

  private updateAllWidgets() {
    this.widgets.forEach((widget) => {
      widget.updateConfig(this.config);
    });
  }

  public destroy() {
    if (this.observer) {
      this.observer.disconnect();
    }
    
    this.widgets.forEach((widget) => {
      widget.destroy();
    });
    
    this.widgets.clear();
    this.textFields.clear();
  }
}

// Initialize the content script
console.log('Typie Content Script: Loading...');
const typieContentScript = new TypieContentScript();

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
  typieContentScript.destroy();
});
