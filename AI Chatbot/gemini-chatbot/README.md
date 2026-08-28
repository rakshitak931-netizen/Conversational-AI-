# Gemini Chatbot — Standalone Frontend Demo

This directory contains a **fully standalone** version of the Nexa AI frontend that can be opened directly in a browser as a static file.

## ⚠️ Important Notes

- This is **NOT** the active Flask frontend. The Flask app serves `templates/index.html` and `static/`.
- This standalone version uses **relative file paths** (`style.css`, `script.js`) and does NOT use Flask's `url_for()` template tags.
- It targets the Flask backend at `http://127.0.0.1:5000` when open via `file://` or a different port.

## How to Use (Standalone)

1. Start the Flask backend first: `python app.py`
2. Open `gemini-chatbot/index.html` directly in a browser.

## Files

| File | Description |
|------|-------------|
| `index.html` | Complete standalone chat interface |
| `style.css` | Standalone CSS (mirrors `static/css/style.css`) |
| `script.js` | Standalone JS (older version; the active version is `static/js/main.js`) |

## Active Flask Frontend

The Flask app's production frontend lives in:
- `templates/index.html` — Jinja2 template served at `http://127.0.0.1:5000/`
- `static/css/style.css` — Styles
- `static/js/main.js` — Full self-contained JavaScript application
