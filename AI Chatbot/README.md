# 🤖 Nexa AI Chatbot — Modular Python Flask & Google Gemini 3.5 Flash

A production-ready, modular AI conversational workspace built with **Python Flask (Application Factory & Blueprints)** and **Google Gemini Flash** (`gemini-3.5-flash` / `gemini-2.5-flash`), featuring multi-turn conversation memory, NLP intent classification, automatic model fallback, Speech-to-Text, Text-to-Speech, Markdown syntax highlighting, and an ambient dark/light UI.

---

## 🌟 Architecture & Highlights

* **Backend**: Modular Flask Application Factory (`backend/`) with Blueprint separation (`routes/`, `services/`, `models/`, `utils/`).
* **LLM Engine**: Dual Google Gemini SDK support (`google-genai` & `google-generativeai`) with primary `gemini-3.5-flash` and automatic cascading fallback (`gemini-3.5-flash` ➔ `gemini-2.5-flash` ➔ `gemini-2.0-flash` ➔ `gemini-1.5-flash`).
* **NLP & Intent Pipeline**: Automatic classification (`coding`, `explanation`, `summarization`, `creative`, `general_qa`) and sliding window conversation context management.
* **Security**: API key securely managed on the backend via `.env` (never exposed to frontend clients).
* **Frontend**: Pure HTML5, CSS3, and Vanilla JavaScript ES6+ modules (`api.js`, `chat.js`, `ui.js`, `main.js`).
* **Interactive Capabilities**:
  * 🎙️ **Voice Input (STT)**: Speech-to-text recording with animated microphone pulse.
  * 🔊 **Text-to-Speech (TTS)**: Clean voice narration with code-block filters.
  * 📥 **Export Chat**: Export conversation histories to Markdown documents.
  * 🗑️ **Conversation Management**: Create, rename, switch, and delete chat sessions with LocalStorage persistence.
  * 🌓 **Dynamic Theming**: Instant toggle between sleek Dark Mode and refined Light Mode.
  * 💻 **Markdown & Code Highlighting**: GFM table rendering and 1-click code block copying.

---

## 📁 Clean & Scalable Project Structure

```text
d:/AI Chatbot/
├── .env                              # Private environment variables (API Key, Model, Port)
├── .env.example                      # Documented template for environment configuration
├── requirements.txt                  # Python dependencies
├── README.md                         # Comprehensive documentation
├── app.py                            # Backward-compatible main application runner
├── run.py                            # Application factory runner
│
├── backend/                          # Modular Python Backend Package
│   ├── __init__.py                   # Application Factory (create_app)
│   ├── config.py                     # Configuration & Environment parser
│   ├── routes/                       # Flask Blueprints
│   │   ├── __init__.py
│   │   ├── chat_routes.py            # POST /chat, GET /api/models
│   │   ├── health_routes.py          # GET /health, GET /api/health
│   │   └── view_routes.py            # GET / (Web UI rendering)
│   ├── services/                     # Business Logic & AI Services
│   │   ├── __init__.py
│   │   ├── gemini_service.py         # Gemini API Client, multi-turn chat, fallback engine
│   │   └── nlp_service.py            # Intent detection & context sliding window
│   ├── models/                       # Data schemas
│   │   ├── __init__.py
│   │   └── chat_models.py            # Request/Response dataclasses & validation
│   └── utils/                        # Utilities & Handlers
│       ├── __init__.py
│       ├── logger.py                 # Structured logging utility
│       ├── error_handlers.py         # Global error handlers (400, 401, 404, 429, 500)
│       └── validators.py             # Input payload validation
│
├── templates/
│   └── index.html                    # Jinja2 template with accessibility & UI controls
│
└── static/
    ├── css/
    │   └── style.css                 # Glassmorphism, animations, dark/light themes
    └── js/
        ├── api.js                    # Modular API client with multi-turn support
        ├── chat.js                   # Conversation manager, Markdown & syntax highlighter, voice & TTS
        ├── ui.js                     # DOM handler, sidebar, theme toggle, modals, toasts, emoji picker
        └── main.js                   # Application bootstrap and module orchestrator
```

---

## 🚀 Getting Started

### 1. Prerequisites
- **Python 3.9+** installed on your system.
- A **Google Gemini API Key** from [Google AI Studio](https://aistudio.google.com/app/apikey).

---

### 2. Configure Environment (`.env`)

Open `.env` and verify your configuration:

```env
# Google Gemini API Key
GEMINI_API_KEY=your_actual_gemini_api_key_here

# Primary Model & Fallback Pipeline
GEMINI_MODEL=gemini-3.5-flash
GEMINI_FALLBACK_MODELS=gemini-2.5-flash,gemini-2.0-flash,gemini-1.5-flash,gemini-1.5-pro

# Generation Parameters
GEMINI_TEMPERATURE=0.7
GEMINI_TOP_P=0.95
GEMINI_TOP_K=40
MAX_OUTPUT_TOKENS=4096
MAX_HISTORY_TURNS=10

# Flask Server Configuration
FLASK_PORT=5000
FLASK_DEBUG=True
MAX_MESSAGE_LENGTH=10000
```

---

### 3. Install Dependencies

```powershell
pip install -r requirements.txt
```

---

### 4. Run the Application

Start the Flask server:

```powershell
python app.py
```

Output:
```text
============================================================
🚀 NEXA AI CHATBOT — MODULAR FLASK BACKEND SERVICE
📡 Server URL:        http://127.0.0.1:5000
🤖 Primary Model:      gemini-3.5-flash
🔄 Fallback Models:    gemini-2.5-flash, gemini-2.0-flash, gemini-1.5-flash
🔌 SDK Provider:       genai
🔑 Gemini Key:         ✅ Configured
============================================================
```

---

### 5. Access the Web Interface

Open your browser and navigate to:
👉 **[http://127.0.0.1:5000](http://127.0.0.1:5000)**

---

## 📡 API Reference

### `POST /chat` (or `POST /api/chat`)
Generates an AI response from Google Gemini with multi-turn conversation memory.

**Request Body:**
```json
{
  "message": "Explain Python in simple terms.",
  "history": [
    { "role": "user", "content": "Hi, who are you?" },
    { "role": "model", "content": "I am Nexa AI, your AI assistant." }
  ]
}
```

**Response (`200 OK`):**
```json
{
  "response": "### What is Python? 🐍\n\nPython is a high-level programming language...",
  "model": "gemini-3.5-flash",
  "intent": "explanation",
  "status": "success",
  "sdk_provider": "genai"
}
```

---

### `GET /health` (or `GET /api/health`)
Returns service status, active model, and SDK provider diagnostics.

**Response (`200 OK`):**
```json
{
  "status": "healthy",
  "service": "Nexa AI Chatbot Service",
  "primary_model": "gemini-3.5-flash",
  "active_model": "gemini-3.5-flash",
  "fallback_models": ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-1.5-flash"],
  "gemini_configured": true,
  "sdk_provider": "genai"
}
```

---

### `GET /api/models`
Returns list of configured Gemini models and fallback candidates.
