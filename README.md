# Typie Browser Extension

A tone-aware AI writing assistant browser extension that helps you write better emails, messages, and posts with real-time suggestions.

## Features

- **Text Field Detection**: Automatically detects text fields on supported websites (Gmail, LinkedIn, Slack, Teams)
- **Word Suggestions**: Inline word suggestions and autocomplete as you type
- **Sentence Rewrites**: Tone-aware sentence rewriting with multiple suggestions
- **Tone Selection**: Choose from 6 different tones (Formal, Casual, Funny, Flirty, Friendly, Sympathy)
- **Non-intrusive UI**: Floating button that appears near text fields
- **Real-time Integration**: Works seamlessly without leaving the page

## Supported Websites

- Gmail
- LinkedIn
- Slack Web
- Microsoft Teams Web

## Installation

### Development Setup

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Build the Extension**
   ```bash
   npm run build
   ```

3. **Load in Chrome**
   - Open Chrome and go to `chrome://extensions/`
   - Enable "Developer mode" in the top right
   - Click "Load unpacked" and select the `dist` folder
   - The Typie extension should now appear in your extensions

### Production Build

```bash
npm run build
```

The built files will be in the `dist` folder, ready for packaging and distribution.

## Configuration

Click the Typie extension icon in your browser toolbar to access settings:

- **Enable/Disable**: Toggle the extension on/off
- **Default Tone**: Set your preferred writing tone
- **API Configuration**: Configure the backend API endpoint

## API Integration

The extension integrates with two backend APIs:

- `POST /api/suggest-spelling`: Get word suggestions for partial words
- `POST /api/suggest`: Get sentence rewrite suggestions with tone

### API Endpoints

#### Word Suggestions
```json
POST /api/suggest-spelling
{
  "word": "partia"
}

Response:
{
  "success": true,
  "data": [
    {
      "word": "partia",
      "suggestions": ["partial", "partially", "participate"],
      "confidence": 0.95
    }
  ]
}
```

#### Sentence Suggestions
```json
POST /api/suggest
{
  "text": "Hello, how are you?",
  "tone": "formal"
}

Response:
{
  "success": true,
  "data": [
    {
      "text": "Good day, how are you doing?",
      "tone": "formal",
      "confidence": 0.92
    }
  ]
}
```

## Development

### Project Structure

```
src/
├── components/
│   └── TypieWidget.ts      # Main widget component
├── types.ts                # TypeScript type definitions
├── api.ts                  # API integration
├── background.ts           # Background script
├── content.ts              # Content script
├── popup.tsx               # Settings popup
├── popup.css               # Popup styles
└── content.css             # Widget styles
```

### Scripts

- `npm run build`: Build the extension for production
- `npm run dev`: Build and watch for changes during development
- `npm run clean`: Clean the dist folder

### Building

The extension uses Webpack to bundle TypeScript and React code. The build process creates:

- `background.js`: Background service worker
- `content.js`: Content script for text field detection
- `popup.js`: Settings popup interface
- `popup.html`: Popup HTML file

## Usage

1. **Type in any text field** on supported websites
2. **See word suggestions** appear inline as you type
3. **Click the Typie button** that appears near text fields
4. **Choose from sentence suggestions** in your selected tone
5. **Click "Use this"** to replace your text with the suggestion

## Browser Compatibility

- Chrome (Manifest V3)
- Microsoft Edge (Chromium-based)
- Other Chromium-based browsers

## License

MIT License - see LICENSE file for details.

