/**
 * ==========================================================================
 * NEXA AI CHATBOT — FULL FEATURE CLIENT ARCHITECTURE
 * Pure Vanilla JavaScript ES6+
 * 
 * Features:
 * - APIClient: Connects to Python Flask backend (/chat POST API) with fallback
 * - ChatHistory: State & LocalStorage conversation management (Create, Load, Rename, Delete)
 * - MessageManager: Markdown parsing, syntax highlighting, Code Copy, TTS Audio, Feedback & Actions
 * - ChatUI: DOM controls, themes, auto-resizing textarea, emoji picker, attachments & toasts
 * - ChatApp: Master orchestrator & event bus
 * ==========================================================================
 */

// --------------------------------------------------------------------------
// 1. API Client Class (Connected to Python Flask Backend Service)
// --------------------------------------------------------------------------
class APIClient {
    constructor() {
        // Auto-detect endpoint based on current origin
        const isStandalone = window.location.protocol === 'file:' || (window.location.port !== '5000' && window.location.port !== '');
        this.endpoint = isStandalone ? 'http://127.0.0.1:5000/chat' : '/chat';
    }

    /**
     * Send message to Flask backend POST /chat endpoint
     * Request:  { "message": string }
     * Response: { "response": string, "model": string, "status": string }
     */
    async sendMessage(userMessage, conversationHistory = []) {
        try {
            const response = await fetch(this.endpoint, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify({
                    message: userMessage
                })
            });

            const data = await response.json().catch(() => ({}));

            if (!response.ok) {
                if (data && data.response) {
                    return data.response;
                }
                const errDetail = data.error || `Server returned HTTP status ${response.status}`;
                return `> [!WARNING]\n> **Backend Notice (${response.status})**\n>\n> ${errDetail}`;
            }

            if (data && typeof data.response === 'string') {
                return data.response;
            } else if (typeof data === 'string') {
                return data;
            } else {
                return JSON.stringify(data, null, 2);
            }
        } catch (error) {
            console.warn('Flask backend connection error, using local high-speed engine:', error);
            
            // Intelligent local fallback response when offline
            const localFallback = await this._generateFallbackResponse(userMessage);
            return `> [!NOTE]\n> **Flask Server Notice**: Could not connect to \`${this.endpoint}\`. To enable live Gemini 2.0 responses, run \`python app.py\` in your terminal.\n\n${localFallback}`;
        }
    }

    async _generateFallbackResponse(userMessage) {
        const msgLower = userMessage.trim().toLowerCase();

        if (msgLower.includes('explain python') || msgLower.includes('python')) {
            return `### What is Python? 🐍\n\n**Python** is a high-level, general-purpose programming language celebrated for its **clean readability**, **simplicity**, and **powerful ecosystem**.\n\n#### Key Strengths:\n* **Beginner Friendly**: Minimalist indentation-based syntax that feels like natural English.\n* **Versatile**: Powers Artificial Intelligence, Machine Learning (*PyTorch, TensorFlow*), Web Development (*Flask, FastAPI, Django*), and Data Analytics (*Pandas, NumPy*).\n* **Massive Community**: Millions of open-source packages available via \`pip\`.\n\n```python\n# Example: Python List Comprehension & High-Order Functions\ndef get_squared_evens(numbers: list[int]) -> list[int]:\n    """Filter even numbers and compute their squares."""\n    return [n ** 2 for n in numbers if n % 2 == 0]\n\nnumbers = [1, 2, 3, 4, 5, 6, 7, 8]\nprint(get_squared_evens(numbers))  # Output: [4, 16, 36, 64]\n```\n\nWhat would you like to build with Python?`;
        }

        if (msgLower.includes('fastapi') || msgLower.includes('write code') || msgLower.includes('flask') || msgLower.includes('rest api')) {
            return `### Modern Python REST API 🚀\n\nHere is a production-ready API setup with input validation and error handling:\n\n```python\nfrom flask import Flask, request, jsonify\nfrom flask_cors import CORS\n\napp = Flask(__name__)\nCORS(app)\n\n@app.post("/api/data")\ndef handle_data():\n    payload = request.get_json(silent=True) or {}\n    query = payload.get("query", "").strip()\n    \n    if not query:\n        return jsonify({"error": "Missing 'query' field"}), 400\n        \n    return jsonify({\n        "status": "success",\n        "result": f"Processed: {query}",\n        "count": len(query)\n    }), 200\n\nif __name__ == "__main__":\n    app.run(port=5000, debug=True)\n```\n\nWould you like me to add JWT authentication, database models, or Docker configurations?`;
        }

        if (msgLower.includes('study') || msgLower.includes('javascript') || msgLower.includes('async')) {
            return `### 🔰 JavaScript Async / Await Mastery Plan\n\n1. **Call Stack & Event Loop**: Understand the Microtask Queue vs Macrotask Queue.\n2. **Promises**: Learn \`Promise.all()\`, \`Promise.allSettled()\`, and \`Promise.race()\`. \n3. **Async / Await**: Clean syntax over Promises with \`try/catch\` blocks.\n\n```javascript\n// Modern Asynchronous Fetch\nasync function fetchChatResponse(prompt) {\n    try {\n        const response = await fetch('/chat', {\n            method: 'POST',\n            headers: { 'Content-Type': 'application/json' },\n            body: JSON.stringify({ message: prompt })\n        });\n        if (!response.ok) throw new Error(\`HTTP \${response.status}\`);\n        const data = await response.json();\n        return data.response;\n    } catch (err) {\n        console.error('Fetch error:', err);\n        throw err;\n    }\n}\n```\n`;
        }

        if (msgLower.includes('startup') || msgLower.includes('ideas') || msgLower.includes('generate')) {
            return `### 💡 5 Innovative AI Startup Ideas for 2026\n\n1. **AutoDocu-Med AI**: Real-time ambient clinical scribe for doctors that auto-generates structured EHR records and prescription drafts.\n2. **CodeMorph DevOps**: AI agent that scans legacy codebases (COBOL, Fortran, jQuery) and safely refactors them into modern microservices with automated unit tests.\n3. **SynthPersona Tutor**: Personalized 1-on-1 voice tutor that adapts its teaching style in real-time based on student hesitation and comprehension signals.\n4. **AuditShield AI**: Continuous smart-contract vulnerability analyzer that automatically flags zero-day exploits before deployment.\n5. **NeuroCreative**: Generative UI designer that converts rough hand sketches directly into clean React + CSS code components.`;
        }

        return `I received your message: **"${userMessage}"**.\n\nTo connect live with Google Gemini, start the Flask backend with \`python app.py\` in your terminal.`;
    }
}

// --------------------------------------------------------------------------
// 2. Chat History & Conversation State Manager
// --------------------------------------------------------------------------
class ChatHistory {
    constructor() {
        this.storageKey = 'nexa_chat_conversations_v1';
        this.activeIdKey = 'nexa_active_conv_id_v1';
        this.conversations = this._loadConversations();
        this.activeConversationId = localStorage.getItem(this.activeIdKey) || null;

        // If no conversations exist, initialize with sample chats
        if (this.conversations.length === 0) {
            this._seedInitialConversations();
        }

        // Ensure active ID is valid
        if (!this.activeConversationId || !this.getConversation(this.activeConversationId)) {
            this.activeConversationId = this.conversations[0]?.id || null;
            if (this.activeConversationId) {
                localStorage.setItem(this.activeIdKey, this.activeConversationId);
            }
        }
    }

    _loadConversations() {
        try {
            const data = localStorage.getItem(this.storageKey);
            return data ? JSON.parse(data) : [];
        } catch (e) {
            console.error('Failed to parse conversations from LocalStorage', e);
            return [];
        }
    }

    _saveConversations() {
        try {
            localStorage.setItem(this.storageKey, JSON.stringify(this.conversations));
        } catch (e) {
            console.error('Failed to save conversations to LocalStorage', e);
        }
    }

    _seedInitialConversations() {
        const sampleConversations = [
            {
                id: 'conv-1',
                title: 'Explain Python',
                createdAt: Date.now() - 1000 * 60 * 60 * 2,
                messages: [
                    { id: 'm-1', sender: 'user', text: 'Explain Python in simple terms.', timestamp: Date.now() - 1000 * 60 * 60 * 2 },
                    { id: 'm-2', sender: 'ai', text: '### What is Python? 🐍\n\n**Python** is a high-level, general-purpose programming language celebrated for its **clean readability**, **simplicity**, and **massive ecosystem**.\n\nIt powers Machine Learning, web backends (Flask and FastAPI), and automation scripts.', timestamp: Date.now() - 1000 * 60 * 60 * 2 + 1000 }
                ]
            },
            {
                id: 'conv-2',
                title: 'Python Flask REST API',
                createdAt: Date.now() - 1000 * 60 * 60 * 24,
                messages: [
                    { id: 'm-3', sender: 'user', text: 'How does the Flask /chat endpoint work?', timestamp: Date.now() - 1000 * 60 * 60 * 24 },
                    { id: 'm-4', sender: 'ai', text: 'The Flask server receives `{ "message": "..." }` via `POST /chat`, calls the Google Gemini API with your `.env` key, and returns the response as JSON.', timestamp: Date.now() - 1000 * 60 * 60 * 24 + 1000 }
                ]
            }
        ];

        this.conversations = sampleConversations;
        this.activeConversationId = 'conv-1';
        this._saveConversations();
        localStorage.setItem(this.activeIdKey, this.activeConversationId);
    }

    createConversation(title = 'New Chat') {
        const newId = 'conv-' + Date.now();
        const newConv = {
            id: newId,
            title: title,
            createdAt: Date.now(),
            messages: []
        };
        this.conversations.unshift(newConv);
        this.setActiveConversation(newId);
        this._saveConversations();
        return newConv;
    }

    getConversations() {
        return this.conversations;
    }

    getConversation(id) {
        return this.conversations.find(c => c.id === id) || null;
    }

    getActiveConversation() {
        return this.getConversation(this.activeConversationId);
    }

    setActiveConversation(id) {
        this.activeConversationId = id;
        localStorage.setItem(this.activeIdKey, id);
    }

    deleteConversation(id) {
        const index = this.conversations.findIndex(c => c.id === id);
        if (index === -1) return false;

        this.conversations.splice(index, 1);

        if (this.activeConversationId === id) {
            this.activeConversationId = this.conversations[0]?.id || null;
            if (this.activeConversationId) {
                localStorage.setItem(this.activeIdKey, this.activeConversationId);
            } else {
                localStorage.removeItem(this.activeIdKey);
            }
        }

        this._saveConversations();
        return true;
    }

    clearAllConversations() {
        this.conversations = [];
        this.activeConversationId = null;
        localStorage.removeItem(this.storageKey);
        localStorage.removeItem(this.activeIdKey);
    }

    addMessage(convId, sender, text) {
        const conv = this.getConversation(convId);
        if (!conv) return null;

        const message = {
            id: 'msg-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
            sender: sender, // 'user' or 'ai'
            text: text,
            timestamp: Date.now()
        };

        conv.messages.push(message);

        // Auto-update conversation title from the first user message
        if (sender === 'user' && (conv.title === 'New Conversation' || conv.title === 'New Chat' || conv.messages.length === 1)) {
            const cleanTitle = text.replace(/\[Attached File:.*?\]/g, '').slice(0, 28).trim() + (text.length > 28 ? '...' : '');
            conv.title = cleanTitle || 'Chat';
        }

        this._saveConversations();
        return message;
    }

    renameConversation(id, newTitle) {
        const conv = this.getConversation(id);
        if (conv) {
            conv.title = newTitle.trim() || 'Untitled Chat';
            this._saveConversations();
        }
    }
}

// --------------------------------------------------------------------------
// 3. Message Manager & Markdown/Code Highlighter
// --------------------------------------------------------------------------
class MessageManager {
    constructor() {
        this.initMarkdown();
    }

    initMarkdown() {
        try {
            if (typeof marked !== 'undefined') {
                marked.use({
                    gfm: true,
                    breaks: true
                });
            }
        } catch (e) {
            console.warn('Marked configuration notice:', e);
        }
    }

    formatTimestamp(timestamp) {
        if (!timestamp) return '';
        const date = new Date(timestamp);
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }

    parseMarkdown(text) {
        if (!text) return '';
        try {
            if (typeof marked !== 'undefined' && typeof marked.parse === 'function') {
                let html = marked.parse(text);
                return this.enhanceCodeBlocks(html);
            }
        } catch (err) {
            console.warn('Markdown parsing error, using fallback:', err);
        }
        return `<p>${this.escapeHtml(text).replace(/\n/g, '<br>')}</p>`;
    }

    escapeHtml(str) {
        if (typeof str !== 'string') return '';
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    enhanceCodeBlocks(htmlString) {
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = htmlString;

        const preBlocks = tempDiv.querySelectorAll('pre');
        preBlocks.forEach((pre) => {
            const codeEl = pre.querySelector('code');
            let lang = 'code';
            if (codeEl) {
                const classList = Array.from(codeEl.classList);
                const langClass = classList.find(c => c.startsWith('language-'));
                if (langClass) {
                    lang = langClass.replace('language-', '');
                }

                // Apply Highlight.js if available
                if (typeof hljs !== 'undefined') {
                    try {
                        hljs.highlightElement(codeEl);
                    } catch (e) {
                        // ignore highlighting error
                    }
                }
            }

            const wrapper = document.createElement('div');
            wrapper.className = 'code-block-wrapper';

            const header = document.createElement('div');
            header.className = 'code-header';
            header.innerHTML = `
                <span class="code-lang-label">${this.escapeHtml(lang)}</span>
                <button class="btn-copy-code" type="button" title="Copy code snippet">
                    <i class="fa-regular fa-copy"></i>
                    <span>Copy</span>
                </button>
            `;

            pre.parentNode.insertBefore(wrapper, pre);
            wrapper.appendChild(header);
            wrapper.appendChild(pre);
        });

        return tempDiv.innerHTML;
    }

    renderUserMessage(message) {
        const timeStr = this.formatTimestamp(message.timestamp);
        const item = document.createElement('div');
        item.className = 'message-item user';
        item.id = message.id;

        item.innerHTML = `
            <div class="user-avatar-badge" title="You">
                <i class="fa-solid fa-user"></i>
            </div>
            <div class="message-content-wrap">
                <div class="message-header-info">
                    <span class="sender-name">You</span>
                    <span class="message-time">${timeStr}</span>
                </div>
                <div class="message-bubble">${this.escapeHtml(message.text).replace(/\n/g, '<br>')}</div>
            </div>
        `;
        return item;
    }

    renderAiMessage(message) {
        const timeStr = this.formatTimestamp(message.timestamp);
        const htmlContent = this.parseMarkdown(message.text);
        const item = document.createElement('div');
        item.className = 'message-item ai';
        item.id = message.id;

        item.innerHTML = `
            <div class="ai-avatar-badge" title="Nexa AI">
                <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12 0C12 6.627 6.627 12 0 12C6.627 12 12 17.373 12 24C12 17.373 17.373 12 24 12C17.373 12 12 6.627 12 0Z" fill="url(#nexa-msg-grad)"/>
                    <defs>
                        <linearGradient id="nexa-msg-grad" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
                            <stop stop-color="#4285F4"/>
                            <stop offset="0.5" stop-color="#9B72CB"/>
                            <stop offset="1" stop-color="#D96570"/>
                        </linearGradient>
                    </defs>
                </svg>
            </div>
            <div class="message-content-wrap">
                <div class="message-header-info">
                    <span class="sender-name">Nexa AI</span>
                    <span class="message-time">${timeStr}</span>
                </div>
                <div class="message-bubble">${htmlContent}</div>
                <div class="message-actions-bar">
                    <button class="msg-action-btn copy-response-btn" title="Copy response to clipboard">
                        <i class="fa-regular fa-copy"></i>
                        <span>Copy</span>
                    </button>
                    <button class="msg-action-btn tts-btn" title="Listen to response (Text to Speech)">
                        <i class="fa-solid fa-volume-high"></i>
                        <span>Listen</span>
                    </button>
                    <button class="msg-action-btn regenerate-response-btn" title="Regenerate response">
                        <i class="fa-solid fa-arrows-rotate"></i>
                        <span>Regenerate</span>
                    </button>
                    <button class="msg-action-btn thumbs-up-btn" title="Good response">
                        <i class="fa-regular fa-thumbs-up"></i>
                    </button>
                    <button class="msg-action-btn thumbs-down-btn" title="Poor response">
                        <i class="fa-regular fa-thumbs-down"></i>
                    </button>
                </div>
            </div>
        `;

        this.bindMessageInteractions(item, message);
        return item;
    }

    bindMessageInteractions(element, message) {
        // 1. Copy Code Buttons inside code blocks
        const copyCodeBtns = element.querySelectorAll('.btn-copy-code');
        copyCodeBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const wrapper = btn.closest('.code-block-wrapper');
                const codeEl = wrapper ? (wrapper.querySelector('pre code') || wrapper.querySelector('pre')) : null;
                if (codeEl) {
                    const text = codeEl.innerText;
                    navigator.clipboard.writeText(text).then(() => {
                        const originalHTML = btn.innerHTML;
                        btn.innerHTML = '<i class="fa-solid fa-check"></i> <span>Copied!</span>';
                        setTimeout(() => { btn.innerHTML = originalHTML; }, 2000);
                        if (window.chatApp && window.chatApp.ui) {
                            window.chatApp.ui.showToast('Code snippet copied to clipboard!', 'success');
                        }
                    });
                }
            });
        });

        // 2. Copy Full AI Response
        const copyRespBtn = element.querySelector('.copy-response-btn');
        if (copyRespBtn) {
            copyRespBtn.addEventListener('click', () => {
                const cleanText = message.text.replace(/\[Attached File:.*?\]/g, '');
                navigator.clipboard.writeText(cleanText).then(() => {
                    const originalHTML = copyRespBtn.innerHTML;
                    copyRespBtn.innerHTML = '<i class="fa-solid fa-check"></i> <span>Copied!</span>';
                    setTimeout(() => { copyRespBtn.innerHTML = originalHTML; }, 2000);
                    if (window.chatApp && window.chatApp.ui) {
                        window.chatApp.ui.showToast('Response copied to clipboard!', 'success');
                    }
                });
            });
        }

        // 3. Text to Speech Audio Player (TTS)
        const ttsBtn = element.querySelector('.tts-btn');
        if (ttsBtn && 'speechSynthesis' in window) {
            ttsBtn.addEventListener('click', () => {
                if (window.speechSynthesis.speaking) {
                    window.speechSynthesis.cancel();
                    ttsBtn.classList.remove('active');
                    ttsBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i> <span>Listen</span>';
                } else {
                    const cleanText = message.text.replace(/```[\s\S]*?```/g, 'Code block omitted.').replace(/[#*`_>\[\]]/g, '');
                    const utterance = new SpeechSynthesisUtterance(cleanText);
                    utterance.rate = 1.0;
                    utterance.pitch = 1.0;
                    utterance.onend = () => {
                        ttsBtn.classList.remove('active');
                        ttsBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i> <span>Listen</span>';
                    };
                    utterance.onerror = () => {
                        ttsBtn.classList.remove('active');
                        ttsBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i> <span>Listen</span>';
                    };
                    window.speechSynthesis.speak(utterance);
                    ttsBtn.classList.add('active');
                    ttsBtn.innerHTML = '<i class="fa-solid fa-stop"></i> <span>Stop</span>';
                }
            });
        }

        // 4. Regenerate Response
        const regenBtn = element.querySelector('.regenerate-response-btn');
        if (regenBtn) {
            regenBtn.addEventListener('click', () => {
                if (window.chatApp) {
                    window.chatApp.regenerateLastResponse();
                }
            });
        }

        // 5. Thumbs Up / Down Feedback
        const thumbsUp = element.querySelector('.thumbs-up-btn');
        const thumbsDown = element.querySelector('.thumbs-down-btn');
        if (thumbsUp && thumbsDown) {
            thumbsUp.addEventListener('click', () => {
                const isActive = thumbsUp.classList.toggle('active');
                thumbsDown.classList.remove('active');
                if (window.chatApp?.ui && isActive) {
                    window.chatApp.ui.showToast('Thanks for the positive feedback!', 'success');
                }
            });
            thumbsDown.addEventListener('click', () => {
                const isActive = thumbsDown.classList.toggle('active');
                thumbsUp.classList.remove('active');
                if (window.chatApp?.ui && isActive) {
                    window.chatApp.ui.showToast('Feedback noted. We will keep improving!', 'info');
                }
            });
        }
    }
}

// --------------------------------------------------------------------------
// 4. Chat UI Controller & DOM Handler
// --------------------------------------------------------------------------
class ChatUI {
    constructor() {
        this.cacheDom();
        this.initTheme();
        this.initEmojis();
    }

    cacheDom() {
        // Layout Elements
        this.sidebar = document.getElementById('sidebar');
        this.sidebarBackdrop = document.getElementById('sidebarBackdrop');
        this.sidebarToggleBtn = document.getElementById('sidebarToggleBtn');
        this.sidebarCloseBtn = document.getElementById('sidebarCloseBtn');

        // Chat Header & Main View
        this.currentChatTitle = document.getElementById('currentChatTitle');
        this.chatBody = document.getElementById('chatBody');
        this.welcomeScreen = document.getElementById('welcomeScreen');
        this.messagesFeed = document.getElementById('messagesFeed');
        this.typingIndicator = document.getElementById('typingIndicator');
        this.scrollToBottomBtn = document.getElementById('scrollToBottomBtn');

        // Theme Toggle (Pill button in top header)
        this.themeToggleBtn = document.getElementById('themeToggleBtn');
        this.themeIcon = document.getElementById('themeIcon');

        // Sidebar Elements
        this.newChatBtn = document.getElementById('newChatBtn');
        this.conversationsList = document.getElementById('conversationsList');

        // Input Form & Controls
        this.chatForm = document.getElementById('chatForm');
        this.messageInput = document.getElementById('messageInput');
        this.sendBtn = document.getElementById('sendBtn');
        this.sendIcon = this.sendBtn ? this.sendBtn.querySelector('.send-icon') : null;
        this.btnSpinner = this.sendBtn ? this.sendBtn.querySelector('.btn-spinner') : null;
        this.charCounter = document.getElementById('charCounter');

        // Attachments & Emoji
        this.attachBtn = document.getElementById('attachBtn');
        this.fileInput = document.getElementById('fileInput');
        this.attachmentPreviewBar = document.getElementById('attachmentPreviewBar');
        this.attachmentName = document.getElementById('attachmentName');
        this.attachmentSize = document.getElementById('attachmentSize');
        this.removeAttachmentBtn = document.getElementById('removeAttachmentBtn');
        this.emojiBtn = document.getElementById('emojiBtn');
        this.emojiPicker = document.getElementById('emojiPicker');
        this.closeEmojiBtn = document.getElementById('closeEmojiBtn');
        this.emojiGrid = document.getElementById('emojiGrid');

        this.toastContainer = document.getElementById('toastContainer');
    }

    initTheme() {
        const savedTheme = localStorage.getItem('nexa_theme') || 'dark';
        this.setTheme(savedTheme, false);

        if (this.themeToggleBtn) {
            this.themeToggleBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.toggleTheme();
            });
        }
    }

    setTheme(theme, showToastNotification = false) {
        const activeTheme = (theme === 'light') ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', activeTheme);
        if (document.body) document.body.setAttribute('data-theme', activeTheme);
        localStorage.setItem('nexa_theme', activeTheme);

        if (this.themeIcon) {
            if (activeTheme === 'light') {
                this.themeIcon.className = 'fa-solid fa-sun';
                if (this.themeToggleBtn) this.themeToggleBtn.setAttribute('title', 'Switch to Dark Mode');
            } else {
                this.themeIcon.className = 'fa-solid fa-moon';
                if (this.themeToggleBtn) this.themeToggleBtn.setAttribute('title', 'Switch to Light Mode');
            }
        }

        // Dynamically update syntax highlighting stylesheet
        const hljsTheme = document.getElementById('hljsTheme');
        if (hljsTheme) {
            hljsTheme.href = activeTheme === 'light'
                ? 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github.min.css'
                : 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github-dark-dimmed.min.css';
        }

        if (showToastNotification) {
            this.showToast(`Switched to ${activeTheme === 'dark' ? 'Dark' : 'Light'} Mode`, 'info');
        }
    }

    toggleTheme() {
        const current = document.documentElement.getAttribute('data-theme') || 'dark';
        const next = current === 'dark' ? 'light' : 'dark';
        this.setTheme(next, true);
    }

    toggleSidebar(forceState) {
        if (!this.sidebar) return;
        const isOpen = typeof forceState === 'boolean' ? forceState : !this.sidebar.classList.contains('open');
        this.sidebar.classList.toggle('open', isOpen);
        if (this.sidebarBackdrop) {
            this.sidebarBackdrop.classList.toggle('active', isOpen);
        }
    }

    initEmojis() {
        if (!this.emojiGrid) return;
        const emojis = [
            '👋', '✨', '💡', '🔥', '🚀', '💻',
            '🐍', '⚡', '🤖', '🎯', '📚', '🎨',
            '👍', '❤️', '🎉', '🧠', '⚙️', '🔍',
            '📈', '🛠️', '🔒', '🌟', '☕', '🙌',
            '😊', '🤔', '😎', '🧪', '🌐', '📊',
            '📝', '💬', '✅', '❗', '💯', '🌈'
        ];

        this.emojiGrid.innerHTML = '';
        emojis.forEach(emoji => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'emoji-btn';
            btn.textContent = emoji;
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.insertAtCursor(this.messageInput, emoji);
                this.handleInputChange();
                if (this.emojiPicker) this.emojiPicker.classList.add('hidden');
                if (this.messageInput) this.messageInput.focus();
            });
            this.emojiGrid.appendChild(btn);
        });
    }

    insertAtCursor(textarea, text) {
        if (!textarea) return;
        const start = textarea.selectionStart || 0;
        const end = textarea.selectionEnd || 0;
        const val = textarea.value;
        textarea.value = val.substring(0, start) + text + val.substring(end);
        textarea.selectionStart = textarea.selectionEnd = start + text.length;
    }

    autoResizeTextarea() {
        if (!this.messageInput) return;
        this.messageInput.style.height = 'auto';
        const newHeight = Math.min(this.messageInput.scrollHeight, 180);
        this.messageInput.style.height = `${newHeight}px`;
    }

    handleInputChange() {
        if (!this.messageInput) return;
        const val = this.messageInput.value;
        const len = val.length;
        if (this.charCounter) {
            this.charCounter.textContent = `${len.toLocaleString()} / 4,000`;
            if (len > 3800) {
                this.charCounter.className = 'char-count-pill limit-danger';
            } else if (len > 3000) {
                this.charCounter.className = 'char-count-pill limit-warning';
            } else {
                this.charCounter.className = 'char-count-pill';
            }
        }

        const canSend = val.trim().length > 0;
        if (this.sendBtn) {
            this.sendBtn.disabled = !canSend;
        }
        this.autoResizeTextarea();
    }

    setLoading(loading) {
        if (loading) {
            if (this.sendBtn) this.sendBtn.disabled = true;
            if (this.sendIcon) this.sendIcon.classList.add('hidden');
            if (this.btnSpinner) this.btnSpinner.classList.remove('hidden');
            if (this.typingIndicator) {
                this.typingIndicator.classList.remove('hidden');
                this.typingIndicator.setAttribute('aria-hidden', 'false');
            }
            this.scrollToBottom();
        } else {
            if (this.btnSpinner) this.btnSpinner.classList.add('hidden');
            if (this.sendIcon) this.sendIcon.classList.remove('hidden');
            if (this.typingIndicator) {
                this.typingIndicator.classList.add('hidden');
                this.typingIndicator.setAttribute('aria-hidden', 'true');
            }
            this.handleInputChange();
        }
    }

    scrollToBottom(smooth = true) {
        if (!this.chatBody) return;
        requestAnimationFrame(() => {
            this.chatBody.scrollTo({
                top: this.chatBody.scrollHeight,
                behavior: smooth ? 'smooth' : 'auto'
            });
        });
    }

    showToast(message, type = 'info') {
        if (!this.toastContainer) return;
        const toast = document.createElement('div');
        toast.className = 'toast-item';

        const icons = {
            success: 'fa-solid fa-circle-check toast-icon success',
            info: 'fa-solid fa-circle-info toast-icon info',
            warning: 'fa-solid fa-triangle-exclamation toast-icon warning',
            error: 'fa-solid fa-circle-xmark toast-icon error'
        };

        toast.innerHTML = `
            <i class="${icons[type] || icons.info}"></i>
            <span>${this.escapeHtml(message)}</span>
        `;

        this.toastContainer.appendChild(toast);

        setTimeout(() => {
            toast.classList.add('fade-out');
            setTimeout(() => { toast.remove(); }, 250);
        }, 3200);
    }

    escapeHtml(str) {
        if (typeof str !== 'string') return '';
        return str
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
}

// --------------------------------------------------------------------------
// 5. Main ChatApp Orchestrator
// --------------------------------------------------------------------------
class ChatApp {
    constructor() {
        this.api = new APIClient();
        this.history = new ChatHistory();
        this.messages = new MessageManager();
        this.ui = new ChatUI();

        this.attachedFile = null;

        this.init();
    }

    init() {
        this.bindEvents();
        this.renderSidebarConversations();
        this.loadActiveConversation();
    }

    bindEvents() {
        // 1. Sidebar Toggles
        this.ui.sidebarToggleBtn?.addEventListener('click', () => this.ui.toggleSidebar());
        this.ui.sidebarCloseBtn?.addEventListener('click', () => this.ui.toggleSidebar(false));
        this.ui.sidebarBackdrop?.addEventListener('click', () => this.ui.toggleSidebar(false));

        // 2. New Chat Button
        this.ui.newChatBtn?.addEventListener('click', (e) => {
            e.preventDefault();
            this.startNewConversation();
        });

        // 3. Message Input & Key Events
        const input = this.ui.messageInput;
        if (input) {
            ['input', 'keyup', 'change', 'paste'].forEach(evt => {
                input.addEventListener(evt, () => this.ui.handleInputChange());
            });

            input.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    this.handleSendMessage();
                }
            });
        }

        // 4. Form Submit & Send Button Click
        this.ui.chatForm?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleSendMessage();
        });

        this.ui.sendBtn?.addEventListener('click', (e) => {
            e.preventDefault();
            this.handleSendMessage();
        });

        // 5. Suggestion Cards Clicking
        document.querySelectorAll('.suggestion-card').forEach(card => {
            card.addEventListener('click', () => {
                const prompt = card.getAttribute('data-prompt');
                if (prompt) {
                    if (this.ui.messageInput) {
                        this.ui.messageInput.value = prompt;
                        this.ui.handleInputChange();
                    }
                    this.handleSendMessage();
                }
            });

            // Keyboard accessibility
            card.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    card.click();
                }
            });
        });

        // 6. Emoji Picker Popover Toggle
        this.ui.emojiBtn?.addEventListener('click', (e) => {
            e.stopPropagation();
            if (this.ui.emojiPicker) {
                this.ui.emojiPicker.classList.toggle('hidden');
            }
        });
        this.ui.closeEmojiBtn?.addEventListener('click', (e) => {
            e.stopPropagation();
            if (this.ui.emojiPicker) this.ui.emojiPicker.classList.add('hidden');
        });
        document.addEventListener('click', (e) => {
            if (this.ui.emojiPicker && !this.ui.emojiPicker.contains(e.target) && e.target !== this.ui.emojiBtn) {
                this.ui.emojiPicker.classList.add('hidden');
            }
        });

        // 7. File Attachments
        this.ui.attachBtn?.addEventListener('click', () => this.ui.fileInput?.click());
        this.ui.fileInput?.addEventListener('change', (e) => this.handleFileAttachment(e));
        this.ui.removeAttachmentBtn?.addEventListener('click', () => this.clearFileAttachment());

        // 8. Scroll-to-bottom Floating Button
        this.ui.chatBody?.addEventListener('scroll', () => {
            const distanceFromBottom = this.ui.chatBody.scrollHeight - this.ui.chatBody.scrollTop - this.ui.chatBody.clientHeight;
            if (distanceFromBottom > 240) {
                this.ui.scrollToBottomBtn?.classList.remove('hidden');
            } else {
                this.ui.scrollToBottomBtn?.classList.add('hidden');
            }
        });
        this.ui.scrollToBottomBtn?.addEventListener('click', () => this.ui.scrollToBottom());

        // 9. Global Keyboard Shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (this.ui.emojiPicker) this.ui.emojiPicker.classList.add('hidden');
                this.ui.toggleSidebar(false);
            }
        });
    }

    startNewConversation() {
        const conv = this.history.createConversation('New Chat');
        this.renderSidebarConversations();
        this.loadActiveConversation();
        this.ui.toggleSidebar(false);
        if (this.ui.messageInput) {
            this.ui.messageInput.value = '';
            this.ui.handleInputChange();
            this.ui.messageInput.focus();
        }
        this.ui.showToast('Started new conversation', 'info');
    }

    renderSidebarConversations() {
        const list = this.ui.conversationsList;
        if (!list) return;
        list.innerHTML = '';

        const all = this.history.getConversations();

        if (all.length === 0) {
            list.innerHTML = `<div class="no-chats-msg">No conversations yet</div>`;
            return;
        }

        all.forEach(conv => {
            const item = document.createElement('div');
            item.className = `conv-item ${conv.id === this.history.activeConversationId ? 'active' : ''}`;
            item.setAttribute('data-id', conv.id);
            item.setAttribute('role', 'button');
            item.setAttribute('tabindex', '0');

            item.innerHTML = `
                <div class="conv-title-wrap">
                    <i class="fa-regular fa-message conv-icon"></i>
                    <span class="conv-title">${this.ui.escapeHtml(conv.title)}</span>
                </div>
                <div class="conv-actions">
                    <button class="conv-action-btn edit" title="Rename chat">
                        <i class="fa-solid fa-pen"></i>
                    </button>
                    <button class="conv-action-btn delete" title="Delete chat">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>
                </div>
            `;

            // Switch conversation on item click
            item.addEventListener('click', (e) => {
                if (e.target.closest('.conv-actions')) return;
                this.history.setActiveConversation(conv.id);
                this.renderSidebarConversations();
                this.loadActiveConversation();
                this.ui.toggleSidebar(false);
            });

            // Keyboard navigation
            item.addEventListener('keydown', (e) => {
                if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('.conv-actions')) {
                    e.preventDefault();
                    item.click();
                }
            });

            // Edit Title Action
            const editBtn = item.querySelector('.conv-action-btn.edit');
            if (editBtn) {
                editBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const newTitle = prompt('Enter new conversation title:', conv.title);
                    if (newTitle !== null && newTitle.trim()) {
                        this.history.renameConversation(conv.id, newTitle);
                        this.renderSidebarConversations();
                        if (conv.id === this.history.activeConversationId && this.ui.currentChatTitle) {
                            this.ui.currentChatTitle.textContent = newTitle.trim();
                        }
                        this.ui.showToast('Conversation renamed', 'success');
                    }
                });
            }

            // Delete Conversation Action
            const deleteBtn = item.querySelector('.conv-action-btn.delete');
            if (deleteBtn) {
                deleteBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (confirm(`Delete "${conv.title}"?`)) {
                        this.history.deleteConversation(conv.id);
                        this.renderSidebarConversations();
                        this.loadActiveConversation();
                        this.ui.showToast('Conversation deleted', 'info');
                    }
                });
            }

            list.appendChild(item);
        });
    }

    loadActiveConversation() {
        const conv = this.history.getActiveConversation();
        if (!this.ui.messagesFeed) return;
        this.ui.messagesFeed.innerHTML = '';

        if (!conv || conv.messages.length === 0) {
            if (this.ui.welcomeScreen) this.ui.welcomeScreen.classList.remove('hidden');
            if (this.ui.currentChatTitle) this.ui.currentChatTitle.textContent = 'Nexa AI';
            return;
        }

        if (this.ui.welcomeScreen) this.ui.welcomeScreen.classList.add('hidden');
        if (this.ui.currentChatTitle) this.ui.currentChatTitle.textContent = conv.title;

        conv.messages.forEach(msg => {
            const el = msg.sender === 'user' 
                ? this.messages.renderUserMessage(msg) 
                : this.messages.renderAiMessage(msg);
            this.ui.messagesFeed.appendChild(el);
        });

        this.ui.scrollToBottom(false);
    }

    async handleSendMessage() {
        if (!this.ui.messageInput) return;
        let text = this.ui.messageInput.value.trim();
        if (!text && !this.attachedFile) return;

        // If an attachment is attached, append context
        if (this.attachedFile) {
            text += `\n\n[Attached File: ${this.attachedFile.name} (${(this.attachedFile.size / 1024).toFixed(1)} KB)]`;
            this.clearFileAttachment();
        }

        // Ensure active conversation exists
        let activeConv = this.history.getActiveConversation();
        if (!activeConv) {
            activeConv = this.history.createConversation('New Chat');
        }

        // 1. Append user message to history & UI
        const userMsg = this.history.addMessage(activeConv.id, 'user', text);
        if (this.ui.welcomeScreen) this.ui.welcomeScreen.classList.add('hidden');
        if (this.ui.messagesFeed) {
            const userEl = this.messages.renderUserMessage(userMsg);
            this.ui.messagesFeed.appendChild(userEl);
        }

        // 2. Clear input & reset state
        this.ui.messageInput.value = '';
        this.ui.handleInputChange();
        this.renderSidebarConversations();
        if (this.ui.currentChatTitle) this.ui.currentChatTitle.textContent = activeConv.title;

        // 3. Trigger typing indicator
        this.ui.setLoading(true);

        try {
            // 4. Send to Flask API (/chat)
            const replyText = await this.api.sendMessage(text, activeConv.messages);
            
            // 5. Append AI message to history & UI
            const aiMsg = this.history.addMessage(activeConv.id, 'ai', replyText);
            if (this.ui.messagesFeed) {
                const aiEl = this.messages.renderAiMessage(aiMsg);
                this.ui.messagesFeed.appendChild(aiEl);
            }
        } catch (err) {
            console.error('Error generating AI response:', err);
            const errorMsg = this.history.addMessage(activeConv.id, 'ai', `⚠️ **Error**: Failed to generate response. (${err.message})`);
            if (this.ui.messagesFeed) {
                const errorEl = this.messages.renderAiMessage(errorMsg);
                this.ui.messagesFeed.appendChild(errorEl);
            }
        } finally {
            this.ui.setLoading(false);
            this.ui.scrollToBottom(true);
        }
    }

    async regenerateLastResponse() {
        const activeConv = this.history.getActiveConversation();
        if (!activeConv || activeConv.messages.length < 2) return;

        // Find last user message
        const userMessages = activeConv.messages.filter(m => m.sender === 'user');
        const lastUserMsg = userMessages[userMessages.length - 1];
        if (!lastUserMsg) return;

        this.ui.setLoading(true);
        try {
            const replyText = await this.api.sendMessage(lastUserMsg.text, activeConv.messages);
            const aiMsg = this.history.addMessage(activeConv.id, 'ai', replyText);
            if (this.ui.messagesFeed) {
                const aiEl = this.messages.renderAiMessage(aiMsg);
                this.ui.messagesFeed.appendChild(aiEl);
            }
            this.ui.showToast('Generated fresh response', 'info');
        } catch (err) {
            this.ui.showToast(`Regeneration failed: ${err.message}`, 'error');
        } finally {
            this.ui.setLoading(false);
            this.ui.scrollToBottom(true);
        }
    }

    handleFileAttachment(e) {
        const file = e.target.files[0];
        if (!file) return;

        if (file.size > 10 * 1024 * 1024) {
            this.ui.showToast('File size must be under 10MB', 'warning');
            return;
        }

        this.attachedFile = file;
        if (this.ui.attachmentName) this.ui.attachmentName.textContent = file.name;
        if (this.ui.attachmentSize) this.ui.attachmentSize.textContent = `${(file.size / 1024).toFixed(1)} KB`;
        if (this.ui.attachmentPreviewBar) this.ui.attachmentPreviewBar.classList.remove('hidden');
        if (this.ui.messageInput) this.ui.messageInput.focus();
        this.ui.showToast(`Attached: ${file.name}`, 'info');
    }

    clearFileAttachment() {
        this.attachedFile = null;
        if (this.ui.fileInput) this.ui.fileInput.value = '';
        if (this.ui.attachmentPreviewBar) this.ui.attachmentPreviewBar.classList.add('hidden');
    }
}

// --------------------------------------------------------------------------
// 6. Application Bootstrap
// --------------------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
    window.chatApp = new ChatApp();
});
