import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { TypieConfig, Tone } from './types';
import './popup.css';

const Popup: React.FC = () => {
  const [config, setConfig] = useState<TypieConfig>({
    selectedTone: 'friendly',
    enabled: true,
    apiBaseUrl: 'http://localhost:3000'
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Load configuration from storage
    chrome.storage.sync.get(['typieConfig'], (result) => {
      if (result.typieConfig) {
        setConfig(result.typieConfig);
      }
      setIsLoading(false);
    });
  }, []);

  const handleToneChange = (tone: Tone) => {
    const newConfig = { ...config, selectedTone: tone };
    setConfig(newConfig);
    saveConfig(newConfig);
  };

  const handleToggleEnabled = () => {
    const newConfig = { ...config, enabled: !config.enabled };
    setConfig(newConfig);
    saveConfig(newConfig);
  };

  const handleApiUrlChange = (url: string) => {
    const newConfig = { ...config, apiBaseUrl: url };
    setConfig(newConfig);
    saveConfig(newConfig);
  };

  const saveConfig = (newConfig: TypieConfig) => {
    chrome.storage.sync.set({ typieConfig: newConfig }, () => {
      // Notify content scripts of config change
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        if (tabs[0]?.id) {
          chrome.tabs.sendMessage(tabs[0].id, { action: 'configUpdated' });
        }
      });
    });
  };

  const tones: { value: Tone; label: string; description: string }[] = [
    { value: 'formal', label: 'Formal', description: 'Professional and business-like' },
    { value: 'casual', label: 'Casual', description: 'Relaxed and informal' },
    { value: 'funny', label: 'Funny', description: 'Humorous and light-hearted' },
    { value: 'flirty', label: 'Flirty', description: 'Playful and charming' },
    { value: 'friendly', label: 'Friendly', description: 'Warm and approachable' },
    { value: 'sympathy', label: 'Sympathy', description: 'Caring and understanding' }
  ];

  if (isLoading) {
    return (
      <div className="popup-container">
        <div className="popup-loading">Loading...</div>
      </div>
    );
  }

  return (
    <div className="popup-container">
      <div className="popup-header">
        <div className="popup-logo">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M2 17L12 22L22 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M2 12L12 17L22 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          <h1>Typie</h1>
        </div>
        <div className="popup-toggle">
          <label className="toggle-switch">
            <input
              type="checkbox"
              checked={config.enabled}
              onChange={handleToggleEnabled}
            />
            <span className="toggle-slider"></span>
          </label>
        </div>
      </div>

      <div className="popup-content">
        <div className="popup-section">
          <h2>Default Tone</h2>
          <p className="popup-description">
            Choose the default tone for sentence rewrites
          </p>
          <div className="tone-grid">
            {tones.map((tone) => (
              <div
                key={tone.value}
                className={`tone-option ${config.selectedTone === tone.value ? 'selected' : ''}`}
                onClick={() => handleToneChange(tone.value)}
              >
                <div className="tone-label">{tone.label}</div>
                <div className="tone-description">{tone.description}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="popup-section">
          <h2>API Configuration</h2>
          <p className="popup-description">
            Configure the backend API endpoint
          </p>
          <div className="input-group">
            <label htmlFor="api-url">API Base URL</label>
            <input
              id="api-url"
              type="url"
              value={config.apiBaseUrl}
              onChange={(e) => handleApiUrlChange(e.target.value)}
              placeholder="http://localhost:3000"
            />
          </div>
        </div>

        <div className="popup-section">
          <h2>How to Use</h2>
          <div className="usage-steps">
            <div className="usage-step">
              <div className="step-number">1</div>
              <div className="step-content">
                <strong>Type your message</strong>
                <p>Start typing in any text field on supported websites</p>
              </div>
            </div>
            <div className="usage-step">
              <div className="step-number">2</div>
              <div className="step-content">
                <strong>Get word suggestions</strong>
                <p>See inline word suggestions as you type</p>
              </div>
            </div>
            <div className="usage-step">
              <div className="step-number">3</div>
              <div className="step-content">
                <strong>Click the Typie button</strong>
                <p>Get sentence rewrite suggestions in your chosen tone</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="popup-footer">
        <p>Supported sites: Gmail, LinkedIn, Slack, Teams</p>
      </div>
    </div>
  );
};

// Initialize the popup
const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(<Popup />);
}

