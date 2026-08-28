/**
 * ==============================================================================
 * NEXA AI — API CLIENT SERVICE  [LEGACY / STANDALONE]
 * ==============================================================================
 * NOTE: This file is NOT loaded by the Flask template (templates/index.html).
 * The active Flask frontend uses static/js/main.js which contains its own
 * self-contained APIClient class. This file is preserved for reference and
 * potential future modular refactoring.
 *
 * To use this modularly, load it BEFORE main.js in the HTML template.
 * ==============================================================================
 */

class APIClient {
    constructor() {
        // Detect whether frontend is served through Flask or standalone
        const isStandalone = window.location.protocol === 'file:' || (window.location.port !== '5000' && window.location.port !== '');
        this.baseUrl = isStandalone ? 'http://127.0.0.1:5000' : '';
        this.chatEndpoint = `${this.baseUrl}/chat`;
        this.healthEndpoint = `${this.baseUrl}/health`;
        this.modelsEndpoint = `${this.baseUrl}/api/models`;
    }

    /**
     * Check backend health and Gemini model status.
     */
    async checkHealth() {
        try {
            const res = await fetch(this.healthEndpoint, {
                method: 'GET',
                headers: { 'Accept': 'application/json' }
            });
            if (!res.ok) return null;
            return await res.json();
        } catch (e) {
            console.debug('Health check failed (server may be offline):', e.message);
            return null;
        }
    }

    /**
     * Fetch list of available Gemini models.
     */
    async fetchModels() {
        try {
            const res = await fetch(this.modelsEndpoint, {
                method: 'GET',
                headers: { 'Accept': 'application/json' }
            });
            if (!res.ok) return null;
            return await res.json();
        } catch (e) {
            return null;
        }
    }

    /**
     * Send message with multi-turn conversation history to /chat endpoint.
     * 
     * @param {string} userMessage - User prompt
     * @param {Array<{sender: string, text: string}>} history - Previous messages
     * @returns {Promise<{response: string, model: string, status: string, intent?: string}>}
     */
    async sendMessage(userMessage, history = []) {
        // Format history for backend validation
        const formattedHistory = history
            .filter(msg => msg && msg.text && msg.sender)
            .map(msg => ({
                role: msg.sender === 'user' ? 'user' : 'model',
                content: msg.text
            }));

        try {
            const response = await fetch(this.chatEndpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify({
                    message: userMessage,
                    history: formattedHistory
                })
            });

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                const userMsg = data.response || data.error || `Server responded with status ${response.status}`;
                return {
                    response: userMsg,
                    model: data.model || 'unknown',
                    status: data.status || 'error',
                    isError: true
                };
            }

            return {
                response: data.response || 'No response received from model.',
                model: data.model || 'gemini-3.5-flash',
                status: data.status || 'success',
                intent: data.intent || 'general_qa',
                isError: false
            };

        } catch (error) {
            console.warn('Network / Backend unreachable. Generating intelligent local fallback:', error);
            const fallbackText = await this._generateFallbackResponse(userMessage);
            return {
                response: `> [!NOTE]\n> **Backend Offline Notice**: Could not reach Flask server at \`${this.chatEndpoint}\`.\n> To enable live Gemini responses, run \`python app.py\` in your terminal.\n\n${fallbackText}`,
                model: 'offline-local-engine',
                status: 'offline_fallback',
                isError: false
            };
        }
    }

    /**
     * Offline smart assistant fallback when Flask server is not yet running.
     */
    async _generateFallbackResponse(userMessage) {
        const msgLower = userMessage.trim().toLowerCase();

        if (msgLower.includes('python') || msgLower.includes('explain python')) {
            return `### What is Python? 🐍\n\n**Python** is a high-level, general-purpose programming language celebrated for its **clean readability**, **simplicity**, and **powerful ecosystem**.\n\n#### Key Highlights:\n* **Beginner Friendly**: Clear, indentation-based syntax.\n* **Massive Ecosystem**: Machine Learning (*PyTorch, TensorFlow*), Web (*Flask, FastAPI, Django*), and Data Analysis (*Pandas, NumPy*).\n* **High Productivity**: Rapid prototyping and extensive standard library.\n\n```python\ndef greet_developer(name: str) -> str:\n    return f"Hello, {name}! Welcome to Python."\n\nprint(greet_developer("Nexa AI User"))\n````;
        }

        if (msgLower.includes('fastapi') || msgLower.includes('flask') || msgLower.includes('code') || msgLower.includes('api')) {
            return `### Modern Python REST API 🚀\n\nHere is a clean Flask blueprint setup:\n\n```python\nfrom flask import Blueprint, jsonify, request\n\napi_bp = Blueprint("api", __name__)\n\n@api_bp.route("/api/data", methods=["POST"])\ndef handle_data():\n    payload = request.get_json(silent=True) or {}\n    query = payload.get("query", "").strip()\n    if not query:\n        return jsonify({"error": "Missing query field"}), 400\n    return jsonify({"status": "success", "result": f"Processed: {query}"}), 200\n````;
        }

        if (msgLower.includes('async') || msgLower.includes('javascript') || msgLower.includes('event loop')) {
            return `### JavaScript Async / Await Concepts ⚡\n\n1. **Call Stack**: Executes synchronous operations.\n2. **Microtask Queue**: Resolves Promise callbacks with highest priority.\n3. **Macrotask Queue**: Executes ` + "`setTimeout`" + `, ` + "`setInterval`" + `, and I/O tasks.\n\n```javascript\nasync function fetchChat(message) {\n    try {\n        const res = await fetch('/chat', {\n            method: 'POST',\n            headers: { 'Content-Type': 'application/json' },\n            body: JSON.stringify({ message })\n        });\n        return await res.json();\n    } catch (err) {\n        console.error('API Error:', err);\n    }\n}\n````;
        }

        return `I received your message: **"${userMessage}"**.\n\nTo connect live with Google Gemini, start the backend with \`python app.py\` in your terminal.`;
    }
}

window.APIClient = APIClient;
