/**
 * =============================================================================
 * NEXA AI CHATBOT — COMPLETE SELF-CONTAINED APPLICATION
 * All classes in one file to avoid module-loading dependency issues.
 * Fully functional: New Chat, Theme, Suggestions, Send, Attachment,
 * Emoji, Recent Chats, Rename, Delete, Clear All, Regenerate, TTS, Copy, Voice
 * =============================================================================
 */

// =============================================================================
// 1. API CLIENT
// =============================================================================
class APIClient {
    constructor() {
        const isStandalone = window.location.protocol === 'file:';
        const isNonFlask = window.location.port !== '5000' && window.location.port !== '';
        this.baseUrl = (isStandalone || isNonFlask) ? 'http://127.0.0.1:5000' : '';
        this.endpoint = `${this.baseUrl}/chat`;
        this.healthEndpoint = `${this.baseUrl}/health`;
    }

    async checkHealth() {
        try {
            const res = await fetch(this.healthEndpoint, { method: 'GET' });
            return res.ok ? await res.json() : null;
        } catch (e) { return null; }
    }

    async sendMessage(userMessage, history = []) {
        const formattedHistory = history
            .filter(m => m && m.text && m.sender)
            .map(m => ({ role: m.sender === 'user' ? 'user' : 'model', content: m.text }));

        try {
            const res = await fetch(this.endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                body: JSON.stringify({ message: userMessage, history: formattedHistory })
            });

            const data = await res.json().catch(() => ({}));

            if (!res.ok) {
                return {
                    response: data.response || data.error || `Server error (${res.status})`,
                    model: data.model || 'error', status: data.status || 'error', isError: true
                };
            }
            return {
                response: data.response || 'No response received.',
                model: data.model || 'gemini-3.5-flash',
                status: data.status || 'success',
                intent: data.intent || null,
                isError: false
            };
        } catch (err) {
            console.warn('Backend unreachable, using local fallback:', err.message);
            const fallback = this._localFallback(userMessage);
            return {
                response: `> [!NOTE]\n> **Flask server offline** — Run \`python app.py\` to enable live Gemini responses.\n\n${fallback}`,
                model: 'local-fallback', status: 'offline', isError: false
            };
        }
    }

    _localFallback(msg) {
        const m = msg.toLowerCase();
        if (m.includes('python')) return `### Python 🐍\n**Python** is a high-level, readable language used for AI/ML, web backends (Flask, FastAPI), and automation.\n\n\`\`\`python\nprint("Hello from Nexa AI!")\n\`\`\``;
        if (m.includes('flask') || m.includes('api') || m.includes('code')) return `### Flask REST API 🚀\n\`\`\`python\nfrom flask import Flask, jsonify\napp = Flask(__name__)\n\n@app.get('/hello')\ndef hello():\n    return jsonify({"message": "Hello World!"})\n\`\`\``;
        if (m.includes('javascript') || m.includes('async')) return `### JavaScript Async/Await ⚡\n\`\`\`javascript\nasync function fetchData(url) {\n  try {\n    const res = await fetch(url);\n    return await res.json();\n  } catch(err) { console.error(err); }\n}\n\`\`\``;
        return `I received: **"${msg}"**\n\nStart Flask with \`python app.py\` for live Gemini AI responses! 🚀`;
    }
}

// =============================================================================
// 2. CONVERSATION HISTORY MANAGER
// =============================================================================
class ChatHistory {
    constructor() {
        this.STORE_KEY = 'nexa_conversations_v3';
        this.ACTIVE_KEY = 'nexa_active_conv_v3';
        this.conversations = this._load();
        this.activeId = localStorage.getItem(this.ACTIVE_KEY) || null;

        if (this.conversations.length === 0) this._seed();
        if (!this.activeId || !this.get(this.activeId)) {
            this.activeId = this.conversations[0]?.id || null;
            if (this.activeId) localStorage.setItem(this.ACTIVE_KEY, this.activeId);
        }
    }

    _load() {
        try { return JSON.parse(localStorage.getItem(this.STORE_KEY) || '[]'); }
        catch (e) { return []; }
    }

    _save() {
        try { localStorage.setItem(this.STORE_KEY, JSON.stringify(this.conversations)); }
        catch (e) { console.error('LocalStorage save failed', e); }
    }

    _seed() {
        const seed = [{
            id: 'conv-seed-1', title: 'Welcome to Nexa AI',
            createdAt: Date.now() - 3600000,
            messages: [
                { id: 'm-s1', sender: 'user', text: 'Hello Nexa AI!', timestamp: Date.now() - 3600000 },
                { id: 'm-s2', sender: 'ai', text: '### Welcome to Nexa AI! 🤖\n\nI\'m your AI assistant powered by **Google Gemini Flash**. I can:\n\n- 💻 Write and explain code\n- 📚 Help you study and learn\n- 💡 Brainstorm and generate ideas\n- 🔍 Answer any questions\n\nWhat would you like to explore today?', timestamp: Date.now() - 3600000 + 500, model: 'gemini-3.5-flash' }
            ]
        }];
        this.conversations = seed;
        this.activeId = 'conv-seed-1';
        this._save();
        localStorage.setItem(this.ACTIVE_KEY, this.activeId);
    }

    create(title = 'New Chat') {
        const conv = { id: 'conv-' + Date.now(), title, createdAt: Date.now(), messages: [] };
        this.conversations.unshift(conv);
        this.setActive(conv.id);
        this._save();
        return conv;
    }

    getAll() { return this.conversations; }

    get(id) { return this.conversations.find(c => c.id === id) || null; }

    getActive() { return this.get(this.activeId); }

    setActive(id) {
        this.activeId = id;
        localStorage.setItem(this.ACTIVE_KEY, id);
    }

    delete(id) {
        const idx = this.conversations.findIndex(c => c.id === id);
        if (idx === -1) return false;
        this.conversations.splice(idx, 1);
        if (this.activeId === id) {
            this.activeId = this.conversations[0]?.id || null;
            if (this.activeId) localStorage.setItem(this.ACTIVE_KEY, this.activeId);
            else localStorage.removeItem(this.ACTIVE_KEY);
        }
        this._save();
        return true;
    }

    clearAll() {
        this.conversations = [];
        this.activeId = null;
        localStorage.removeItem(this.STORE_KEY);
        localStorage.removeItem(this.ACTIVE_KEY);
    }

    addMessage(convId, sender, text, model = null) {
        const conv = this.get(convId);
        if (!conv) return null;
        const msg = {
            id: 'msg-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
            sender, text, model, timestamp: Date.now()
        };
        conv.messages.push(msg);
        // Auto-title from first user message
        if (sender === 'user' && conv.messages.filter(m => m.sender === 'user').length === 1) {
            const clean = text.replace(/\[Attached File:.*?\]/g, '').trim();
            conv.title = clean.slice(0, 32) + (clean.length > 32 ? '...' : '') || 'Chat';
        }
        this._save();
        return msg;
    }

    rename(id, newTitle) {
        const conv = this.get(id);
        if (conv) { conv.title = newTitle.trim() || 'Untitled'; this._save(); }
    }
}

// =============================================================================
// 3. MARKDOWN & MESSAGE RENDERER
// =============================================================================
class MessageManager {
    constructor() { this._initMarked(); }

    _initMarked() {
        if (typeof marked !== 'undefined') {
            try { marked.use({ gfm: true, breaks: true }); } catch (e) {}
        }
    }

    escapeHtml(str) {
        if (typeof str !== 'string') return '';
        return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
                  .replace(/"/g,'&quot;').replace(/'/g,'&#039;');
    }

    parseMarkdown(text) {
        if (!text) return '';
        try {
            if (typeof marked !== 'undefined' && typeof marked.parse === 'function') {
                return this._enhanceCode(marked.parse(text));
            }
        } catch (e) {}
        return `<p>${this.escapeHtml(text).replace(/\n/g, '<br>')}</p>`;
    }

    _enhanceCode(html) {
        const tmp = document.createElement('div');
        tmp.innerHTML = html;
        tmp.querySelectorAll('pre').forEach(pre => {
            const code = pre.querySelector('code');
            let lang = 'Code';
            if (code) {
                const lc = Array.from(code.classList).find(c => c.startsWith('language-'));
                if (lc) lang = lc.replace('language-', '').toUpperCase();
                if (typeof hljs !== 'undefined') { try { hljs.highlightElement(code); } catch(e){} }
            }
            const wrap = document.createElement('div');
            wrap.className = 'code-block-wrapper';
            const hdr = document.createElement('div');
            hdr.className = 'code-header';
            hdr.innerHTML = `<span class="code-lang-label">${this.escapeHtml(lang)}</span>
                <button class="btn-copy-code" type="button"><i class="fa-regular fa-copy"></i> <span>Copy</span></button>`;
            pre.parentNode.insertBefore(wrap, pre);
            wrap.appendChild(hdr);
            wrap.appendChild(pre);
        });
        return tmp.innerHTML;
    }

    renderUser(msg) {
        const el = document.createElement('div');
        el.className = 'message-item user';
        el.id = msg.id;
        const time = msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}) : '';
        el.innerHTML = `
            <div class="user-avatar-badge" title="You"><i class="fa-solid fa-user"></i></div>
            <div class="message-content-wrap">
                <div class="message-header-info">
                    <span class="sender-name">You</span>
                    <span class="message-time">${time}</span>
                </div>
                <div class="message-bubble">${this.escapeHtml(msg.text).replace(/\n/g,'<br>')}</div>
            </div>`;
        return el;
    }

    renderAi(msg) {
        const el = document.createElement('div');
        el.className = 'message-item ai';
        el.id = msg.id;
        const time = msg.timestamp ? new Date(msg.timestamp).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}) : '';
        const modelTag = msg.model ? `<span class="model-tag">${this.escapeHtml(msg.model)}</span>` : '';
        el.innerHTML = `
            <div class="ai-avatar-badge" title="Nexa AI">
                <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12 0C12 6.627 6.627 12 0 12C6.627 12 12 17.373 12 24C12 17.373 17.373 12 24 12C17.373 12 12 6.627 12 0Z" fill="url(#nmg)"/>
                    <defs><linearGradient id="nmg" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
                        <stop stop-color="#4285F4"/><stop offset="0.5" stop-color="#9B72CB"/><stop offset="1" stop-color="#D96570"/>
                    </linearGradient></defs>
                </svg>
            </div>
            <div class="message-content-wrap">
                <div class="message-header-info">
                    <span class="sender-name">Nexa AI</span>
                    ${modelTag}
                    <span class="message-time">${time}</span>
                </div>
                <div class="message-bubble">${this.parseMarkdown(msg.text)}</div>
                <div class="message-actions-bar">
                    <button class="msg-action-btn copy-resp-btn" title="Copy response"><i class="fa-regular fa-copy"></i> <span>Copy</span></button>
                    <button class="msg-action-btn tts-btn" title="Listen"><i class="fa-solid fa-volume-high"></i> <span>Listen</span></button>
                    <button class="msg-action-btn regen-btn" title="Regenerate"><i class="fa-solid fa-arrows-rotate"></i> <span>Regenerate</span></button>
                    <button class="msg-action-btn thumb-up-btn" title="Helpful"><i class="fa-regular fa-thumbs-up"></i></button>
                    <button class="msg-action-btn thumb-dn-btn" title="Not helpful"><i class="fa-regular fa-thumbs-down"></i></button>
                </div>
            </div>`;

        this._bindActions(el, msg);
        return el;
    }

    _bindActions(el, msg) {
        // Copy code button(s)
        el.querySelectorAll('.btn-copy-code').forEach(btn => {
            btn.addEventListener('click', () => {
                const code = btn.closest('.code-block-wrapper')?.querySelector('pre code') ||
                             btn.closest('.code-block-wrapper')?.querySelector('pre');
                if (!code) return;
                navigator.clipboard.writeText(code.innerText).then(() => {
                    const orig = btn.innerHTML;
                    btn.innerHTML = '<i class="fa-solid fa-check"></i> <span>Copied!</span>';
                    setTimeout(() => btn.innerHTML = orig, 2000);
                    window.chatApp?.ui.toast('Code copied!', 'success');
                });
            });
        });

        // Copy full response
        el.querySelector('.copy-resp-btn')?.addEventListener('click', () => {
            navigator.clipboard.writeText(msg.text).then(() => {
                const btn = el.querySelector('.copy-resp-btn');
                const orig = btn.innerHTML;
                btn.innerHTML = '<i class="fa-solid fa-check"></i> <span>Copied!</span>';
                setTimeout(() => btn.innerHTML = orig, 2000);
                window.chatApp?.ui.toast('Response copied!', 'success');
            });
        });

        // Text-to-Speech
        const ttsBtn = el.querySelector('.tts-btn');
        if (ttsBtn && 'speechSynthesis' in window) {
            ttsBtn.addEventListener('click', () => {
                if (window.speechSynthesis.speaking) {
                    window.speechSynthesis.cancel();
                    ttsBtn.classList.remove('active');
                    ttsBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i> <span>Listen</span>';
                } else {
                    const clean = msg.text.replace(/```[\s\S]*?```/g, 'code block').replace(/[#*`_>\[\]]/g,'');
                    const utt = new SpeechSynthesisUtterance(clean);
                    utt.rate = 1.0; utt.pitch = 1.0;
                    const reset = () => { ttsBtn.classList.remove('active'); ttsBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i> <span>Listen</span>'; };
                    utt.onend = reset; utt.onerror = reset;
                    window.speechSynthesis.speak(utt);
                    ttsBtn.classList.add('active');
                    ttsBtn.innerHTML = '<i class="fa-solid fa-stop"></i> <span>Stop</span>';
                }
            });
        }

        // Regenerate
        el.querySelector('.regen-btn')?.addEventListener('click', () => window.chatApp?.regenerate());

        // Thumbs
        const up = el.querySelector('.thumb-up-btn');
        const dn = el.querySelector('.thumb-dn-btn');
        up?.addEventListener('click', () => {
            const on = up.classList.toggle('active');
            dn?.classList.remove('active');
            if (on) window.chatApp?.ui.toast('Thanks for the feedback! 👍', 'success');
        });
        dn?.addEventListener('click', () => {
            const on = dn.classList.toggle('active');
            up?.classList.remove('active');
            if (on) window.chatApp?.ui.toast('Feedback noted, we\'ll improve!', 'info');
        });
    }
}

// =============================================================================
// 4. UI CONTROLLER
// =============================================================================
class ChatUI {
    constructor() {
        // DOM references
        this.sidebar = document.getElementById('sidebar');
        this.sidebarBackdrop = document.getElementById('sidebarBackdrop');
        this.sidebarToggleBtn = document.getElementById('sidebarToggleBtn');
        this.sidebarCloseBtn = document.getElementById('sidebarCloseBtn');
        this.chatBody = document.getElementById('chatBody');
        this.welcomeScreen = document.getElementById('welcomeScreen');
        this.messagesFeed = document.getElementById('messagesFeed');
        this.typingIndicator = document.getElementById('typingIndicator');
        this.scrollToBottomBtn = document.getElementById('scrollToBottomBtn');
        this.currentChatTitle = document.getElementById('currentChatTitle');
        this.modelBadge = document.getElementById('modelBadge');
        this.themeToggleBtn = document.getElementById('themeToggleBtn');
        this.themeIcon = document.getElementById('themeIcon');
        this.newChatBtn = document.getElementById('newChatBtn');
        this.clearChatBtn = document.getElementById('clearChatBtn');
        this.conversationsList = document.getElementById('conversationsList');
        this.chatForm = document.getElementById('chatForm');
        this.messageInput = document.getElementById('messageInput');
        this.sendBtn = document.getElementById('sendBtn');
        this.sendIcon = document.querySelector('.send-icon');
        this.btnSpinner = document.querySelector('.btn-spinner');
        this.charCounter = document.getElementById('charCounter');
        this.voiceBtn = document.getElementById('voiceBtn');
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

        this._initTheme();
        this._initEmojis();
    }

    _initTheme() {
        const saved = localStorage.getItem('nexa_theme') || 'dark';
        this.setTheme(saved, false);
    }

    setTheme(theme, showToast = false) {
        const t = theme === 'light' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', t);
        document.body?.setAttribute('data-theme', t);
        localStorage.setItem('nexa_theme', t);
        if (this.themeIcon) this.themeIcon.className = t === 'light' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
        if (this.themeToggleBtn) this.themeToggleBtn.title = t === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode';
        const hljsEl = document.getElementById('hljsTheme');
        if (hljsEl) hljsEl.href = t === 'light'
            ? 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github.min.css'
            : 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github-dark-dimmed.min.css';
        if (showToast) this.toast(`Switched to ${t === 'dark' ? 'Dark' : 'Light'} Mode`, 'info');
    }

    toggleTheme() {
        const cur = document.documentElement.getAttribute('data-theme') || 'dark';
        this.setTheme(cur === 'dark' ? 'light' : 'dark', true);
    }

    toggleSidebar(force) {
        if (!this.sidebar) return;
        const open = typeof force === 'boolean' ? force : !this.sidebar.classList.contains('open');
        this.sidebar.classList.toggle('open', open);
        this.sidebarBackdrop?.classList.toggle('active', open);
    }

    _initEmojis() {
        if (!this.emojiGrid) return;
        const emojis = ['👋','✨','💡','🔥','🚀','💻','🐍','⚡','🤖','🎯','📚','🎨',
            '👍','❤️','🎉','🧠','⚙️','🔍','📈','🛠️','🔒','🌟','☕','🙌',
            '😊','🤔','😎','🧪','🌐','📊','📝','💬','✅','❗','💯','🌈'];
        this.emojiGrid.innerHTML = '';
        emojis.forEach(e => {
            const btn = document.createElement('button');
            btn.type = 'button'; btn.className = 'emoji-btn'; btn.textContent = e;
            btn.addEventListener('click', (ev) => {
                ev.stopPropagation();
                this._insertAtCursor(this.messageInput, e);
                this.handleInputChange();
                this.emojiPicker?.classList.add('hidden');
                this.messageInput?.focus();
            });
            this.emojiGrid.appendChild(btn);
        });
    }

    _insertAtCursor(el, text) {
        if (!el) return;
        const s = el.selectionStart || 0, end = el.selectionEnd || 0, v = el.value;
        el.value = v.slice(0, s) + text + v.slice(end);
        el.selectionStart = el.selectionEnd = s + text.length;
    }

    handleInputChange() {
        if (!this.messageInput) return;
        const len = this.messageInput.value.length;
        if (this.charCounter) {
            this.charCounter.textContent = `${len.toLocaleString()} / 10,000`;
            this.charCounter.className = len > 9500 ? 'char-count-pill limit-danger'
                : len > 8000 ? 'char-count-pill limit-warning' : 'char-count-pill';
        }
        if (this.sendBtn) this.sendBtn.disabled = this.messageInput.value.trim().length === 0;
        // Auto-resize
        this.messageInput.style.height = 'auto';
        this.messageInput.style.height = Math.min(this.messageInput.scrollHeight, 180) + 'px';
    }

    setLoading(on) {
        if (on) {
            if (this.sendBtn) this.sendBtn.disabled = true;
            this.sendIcon?.classList.add('hidden');
            this.btnSpinner?.classList.remove('hidden');
            if (this.typingIndicator) { this.typingIndicator.classList.remove('hidden'); this.typingIndicator.setAttribute('aria-hidden','false'); }
            this.scrollBottom();
        } else {
            this.btnSpinner?.classList.add('hidden');
            this.sendIcon?.classList.remove('hidden');
            if (this.typingIndicator) { this.typingIndicator.classList.add('hidden'); this.typingIndicator.setAttribute('aria-hidden','true'); }
            this.handleInputChange();
        }
    }

    scrollBottom(smooth = true) {
        if (!this.chatBody) return;
        requestAnimationFrame(() => this.chatBody.scrollTo({ top: this.chatBody.scrollHeight, behavior: smooth ? 'smooth' : 'auto' }));
    }

    toast(msg, type = 'info') {
        if (!this.toastContainer) return;
        const el = document.createElement('div');
        el.className = 'toast-item';
        const icons = { success: 'fa-circle-check success', info: 'fa-circle-info info', warning: 'fa-triangle-exclamation warning', error: 'fa-circle-xmark error' };
        const cls = icons[type] || icons.info;
        el.innerHTML = `<i class="fa-solid ${cls} toast-icon"></i><span>${this._esc(msg)}</span>`;
        this.toastContainer.appendChild(el);
        setTimeout(() => { el.classList.add('fade-out'); setTimeout(() => el.remove(), 260); }, 3200);
    }

    _esc(s) { return typeof s==='string' ? s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;') : ''; }

    setVoiceActive(on) {
        if (!this.voiceBtn) return;
        this.voiceBtn.classList.toggle('recording', on);
        this.voiceBtn.title = on ? 'Listening... click to stop' : 'Voice Input (Speech-to-Text)';
    }

    updateModelBadge(model) {
        if (this.modelBadge && model) {
            this.modelBadge.textContent = model;
            this.modelBadge.className = 'header-model-pill online';
        }
    }
}

// =============================================================================
// 5. VOICE SPEECH-TO-TEXT HANDLER
// =============================================================================
class VoiceHandler {
    constructor(onTranscript, onStateChange) {
        this.onTranscript = onTranscript;
        this.onStateChange = onStateChange;
        this.listening = false;
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
        this.supported = !!SR;
        if (!SR) return;
        this.rec = new SR();
        this.rec.continuous = false;
        this.rec.interimResults = false;
        this.rec.lang = 'en-US';
        this.rec.onstart = () => { this.listening = true; onStateChange(true); };
        this.rec.onresult = e => { const t = e.results[0][0].transcript; if (t) onTranscript(t); };
        this.rec.onerror = () => { this.listening = false; onStateChange(false); };
        this.rec.onend = () => { this.listening = false; onStateChange(false); };
    }

    toggle() {
        if (!this.supported) return false;
        try { this.listening ? this.rec.stop() : this.rec.start(); } catch(e) {}
        return true;
    }
}

// =============================================================================
// 6. MAIN APP ORCHESTRATOR
// =============================================================================
class ChatApp {
    constructor() {
        this.api = new APIClient();
        this.history = new ChatHistory();
        this.renderer = new MessageManager();
        this.ui = new ChatUI();
        this.voice = new VoiceHandler(
            transcript => {
                if (!this.ui.messageInput) return;
                const cur = this.ui.messageInput.value;
                this.ui.messageInput.value = cur ? cur + ' ' + transcript : transcript;
                this.ui.handleInputChange();
                this.ui.messageInput.focus();
                this.ui.toast(`"${transcript}"`, 'info');
            },
            isOn => this.ui.setVoiceActive(isOn)
        );
        this.attachedFile = null;

        this._bindEvents();
        this._renderSidebar();
        this._loadActive();
        this._syncHealth();
    }

    async _syncHealth() {
        const h = await this.api.checkHealth();
        if (h) this.ui.updateModelBadge(h.active_model || h.primary_model);
    }

    _bindEvents() {
        const ui = this.ui;

        // --- Sidebar toggles ---
        ui.sidebarToggleBtn?.addEventListener('click', () => ui.toggleSidebar());
        ui.sidebarCloseBtn?.addEventListener('click', () => ui.toggleSidebar(false));
        ui.sidebarBackdrop?.addEventListener('click', () => ui.toggleSidebar(false));

        // --- New Chat ---
        ui.newChatBtn?.addEventListener('click', (e) => { e.preventDefault(); this._newChat(); });

        // --- Clear All ---
        ui.clearChatBtn?.addEventListener('click', () => {
            if (confirm('Clear ALL conversation history? This cannot be undone.')) {
                this.history.clearAll();
                this._newChat();
                ui.toast('All chat history cleared', 'info');
            }
        });

        // --- Theme Toggle ---
        // The HTML template uses inline onclick="toggleNexaTheme()". To avoid double-toggling,
        // we only bind the click if the inline function is not already handling it.
        if (typeof window.toggleNexaTheme === 'undefined') {
            ui.themeToggleBtn?.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                ui.toggleTheme();
            });
        }

        // --- Message Input Events ---
        const inp = ui.messageInput;
        if (inp) {
            ['input','keyup','change','paste'].forEach(ev => inp.addEventListener(ev, () => ui.handleInputChange()));
            inp.addEventListener('keydown', e => {
                if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); this._send(); }
            });
        }

        // --- Send Form ---
        ui.chatForm?.addEventListener('submit', e => { e.preventDefault(); this._send(); });
        ui.sendBtn?.addEventListener('click', e => { e.preventDefault(); this._send(); });

        // --- Voice Mic ---
        ui.voiceBtn?.addEventListener('click', e => {
            e.preventDefault();
            if (!this.voice.toggle()) ui.toast('Voice not supported. Use Chrome or Edge.', 'warning');
        });

        // --- Emoji Picker ---
        ui.emojiBtn?.addEventListener('click', e => { e.stopPropagation(); ui.emojiPicker?.classList.toggle('hidden'); });
        ui.closeEmojiBtn?.addEventListener('click', e => { e.stopPropagation(); ui.emojiPicker?.classList.add('hidden'); });
        document.addEventListener('click', e => {
            if (ui.emojiPicker && !ui.emojiPicker.contains(e.target) && e.target !== ui.emojiBtn) {
                ui.emojiPicker.classList.add('hidden');
            }
        });

        // --- File Attachment ---
        ui.attachBtn?.addEventListener('click', () => ui.fileInput?.click());
        ui.fileInput?.addEventListener('change', e => this._handleAttach(e));
        ui.removeAttachmentBtn?.addEventListener('click', () => this._clearAttach());

        // --- Scroll to Bottom ---
        ui.chatBody?.addEventListener('scroll', () => {
            const dist = ui.chatBody.scrollHeight - ui.chatBody.scrollTop - ui.chatBody.clientHeight;
            ui.scrollToBottomBtn?.classList.toggle('hidden', dist <= 250);
        });
        ui.scrollToBottomBtn?.addEventListener('click', () => ui.scrollBottom());

        // --- Suggestion Cards ---
        document.querySelectorAll('.suggestion-card').forEach(card => {
            card.addEventListener('click', () => {
                const prompt = card.getAttribute('data-prompt');
                if (prompt && ui.messageInput) {
                    ui.messageInput.value = prompt;
                    ui.handleInputChange();
                    this._send();
                }
            });
            card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); card.click(); } });
        });

        // --- Global Keyboard Shortcuts ---
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape') { ui.emojiPicker?.classList.add('hidden'); ui.toggleSidebar(false); }
        });
    }

    _newChat() {
        const conv = this.history.create('New Chat');
        this._renderSidebar();
        this._loadActive();
        this.ui.toggleSidebar(false);
        if (this.ui.messageInput) { this.ui.messageInput.value = ''; this.ui.handleInputChange(); this.ui.messageInput.focus(); }
        this.ui.toast('New conversation started', 'info');
    }

    _renderSidebar() {
        const list = this.ui.conversationsList;
        if (!list) return;
        list.innerHTML = '';
        const all = this.history.getAll();
        if (!all.length) { list.innerHTML = '<div class="no-chats-msg">No conversations yet</div>'; return; }

        all.forEach(conv => {
            const item = document.createElement('div');
            item.className = `conv-item${conv.id === this.history.activeId ? ' active' : ''}`;
            item.setAttribute('data-id', conv.id);
            item.setAttribute('role', 'button');
            item.setAttribute('tabindex', '0');
            item.innerHTML = `
                <div class="conv-title-wrap">
                    <i class="fa-regular fa-message conv-icon"></i>
                    <span class="conv-title">${this.ui._esc(conv.title)}</span>
                </div>
                <div class="conv-actions">
                    <button class="conv-action-btn edit" title="Rename"><i class="fa-solid fa-pen"></i></button>
                    <button class="conv-action-btn delete" title="Delete"><i class="fa-solid fa-trash-can"></i></button>
                </div>`;

            // Switch conversation on click
            item.addEventListener('click', e => {
                if (e.target.closest('.conv-actions')) return;
                this.history.setActive(conv.id);
                this._renderSidebar();
                this._loadActive();
                this.ui.toggleSidebar(false);
            });
            item.addEventListener('keydown', e => {
                if ((e.key === 'Enter' || e.key === ' ') && !e.target.closest('.conv-actions')) { e.preventDefault(); item.click(); }
            });

            // Rename
            item.querySelector('.edit').addEventListener('click', e => {
                e.stopPropagation();
                const t = prompt('Rename conversation:', conv.title);
                if (t !== null && t.trim()) {
                    this.history.rename(conv.id, t);
                    this._renderSidebar();
                    if (conv.id === this.history.activeId && this.ui.currentChatTitle) this.ui.currentChatTitle.textContent = t.trim();
                    this.ui.toast('Renamed!', 'success');
                }
            });

            // Delete
            item.querySelector('.delete').addEventListener('click', e => {
                e.stopPropagation();
                if (confirm(`Delete "${conv.title}"?`)) {
                    this.history.delete(conv.id);
                    this._renderSidebar();
                    this._loadActive();
                    this.ui.toast('Conversation deleted', 'info');
                }
            });

            list.appendChild(item);
        });
    }

    _loadActive() {
        const conv = this.history.getActive();
        const feed = this.ui.messagesFeed;
        if (!feed) return;
        feed.innerHTML = '';

        if (!conv || conv.messages.length === 0) {
            this.ui.welcomeScreen?.classList.remove('hidden');
            if (this.ui.currentChatTitle) this.ui.currentChatTitle.textContent = 'Nexa AI';
            return;
        }

        this.ui.welcomeScreen?.classList.add('hidden');
        if (this.ui.currentChatTitle) this.ui.currentChatTitle.textContent = conv.title;

        conv.messages.forEach(msg => {
            const el = msg.sender === 'user' ? this.renderer.renderUser(msg) : this.renderer.renderAi(msg);
            feed.appendChild(el);
        });
        this.ui.scrollBottom(false);
    }

    async _send() {
        const inp = this.ui.messageInput;
        if (!inp) return;
        let text = inp.value.trim();
        if (!text && !this.attachedFile) return;

        if (this.attachedFile) {
            text += `\n\n[Attached File: ${this.attachedFile.name} (${(this.attachedFile.size / 1024).toFixed(1)} KB)]`;
            this._clearAttach();
        }

        let conv = this.history.getActive();
        if (!conv) conv = this.history.create('New Chat');

        // Render user message immediately
        const userMsg = this.history.addMessage(conv.id, 'user', text);
        this.ui.welcomeScreen?.classList.add('hidden');
        if (this.ui.messagesFeed && userMsg) {
            this.ui.messagesFeed.appendChild(this.renderer.renderUser(userMsg));
        }

        inp.value = '';
        this.ui.handleInputChange();
        this._renderSidebar();
        if (this.ui.currentChatTitle) this.ui.currentChatTitle.textContent = conv.title;

        this.ui.setLoading(true);

        try {
            const result = await this.api.sendMessage(text, conv.messages.slice(-20));
            const aiMsg = this.history.addMessage(conv.id, 'ai', result.response, result.model);
            if (this.ui.messagesFeed && aiMsg) {
                this.ui.messagesFeed.appendChild(this.renderer.renderAi(aiMsg));
            }
            // Update model badge with the model that actually responded
            if (result.model && result.model !== 'error') {
                this.ui.updateModelBadge(result.model);
            }
            this._renderSidebar();
        } catch (err) {
            console.error('Send error:', err);
            const errMsg = this.history.addMessage(conv.id, 'ai', `⚠️ **Error**: ${err.message}`);
            if (this.ui.messagesFeed && errMsg) this.ui.messagesFeed.appendChild(this.renderer.renderAi(errMsg));
        } finally {
            this.ui.setLoading(false);
            this.ui.scrollBottom(true);
        }
    }

    async regenerate() {
        const conv = this.history.getActive();
        if (!conv || conv.messages.length < 1) return;
        const lastUser = [...conv.messages].reverse().find(m => m.sender === 'user');
        if (!lastUser) return;

        // Remove the last AI message from the DOM to avoid duplication
        const feed = this.ui.messagesFeed;
        if (feed) {
            const lastAiEl = feed.querySelector('.message-item.ai:last-of-type');
            if (lastAiEl) lastAiEl.remove();
        }

        // Also remove the last AI message from history so it gets replaced
        const lastAiIdx = conv.messages.map(m => m.sender).lastIndexOf('ai');
        if (lastAiIdx !== -1) conv.messages.splice(lastAiIdx, 1);

        this.ui.setLoading(true);
        try {
            const result = await this.api.sendMessage(lastUser.text, conv.messages.slice(-20));
            const aiMsg = this.history.addMessage(conv.id, 'ai', result.response, result.model);
            if (this.ui.messagesFeed && aiMsg) {
                this.ui.messagesFeed.appendChild(this.renderer.renderAi(aiMsg));
            }
            if (result.model && result.model !== 'error') {
                this.ui.updateModelBadge(result.model);
            }
            this.ui.toast('Generated a fresh response!', 'info');
        } catch (err) {
            this.ui.toast(`Regeneration failed: ${err.message}`, 'error');
        } finally {
            this.ui.setLoading(false);
            this.ui.scrollBottom(true);
        }
    }

    _handleAttach(e) {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 10 * 1024 * 1024) { this.ui.toast('Max file size is 10 MB', 'warning'); return; }
        this.attachedFile = file;
        if (this.ui.attachmentName) this.ui.attachmentName.textContent = file.name;
        if (this.ui.attachmentSize) this.ui.attachmentSize.textContent = `${(file.size/1024).toFixed(1)} KB`;
        this.ui.attachmentPreviewBar?.classList.remove('hidden');
        this.ui.messageInput?.focus();
        this.ui.toast(`Attached: ${file.name}`, 'info');
    }

    _clearAttach() {
        this.attachedFile = null;
        if (this.ui.fileInput) this.ui.fileInput.value = '';
        this.ui.attachmentPreviewBar?.classList.add('hidden');
    }
}

// =============================================================================
// 7. BOOTSTRAP
// =============================================================================
document.addEventListener('DOMContentLoaded', () => {
    window.chatApp = new ChatApp();
});
