/**
 * ==============================================================================
 * NEXA AI — CHAT MANAGER & CONVERSATION STATE ENGINE  [LEGACY / STANDALONE]
 * ==============================================================================
 * NOTE: This file is NOT loaded by the Flask template (templates/index.html).
 * The active Flask frontend uses static/js/main.js (self-contained all-in-one).
 * This file is preserved for reference and future modular refactoring.
 * ==============================================================================
 */

// --------------------------------------------------------------------------
// 1. Conversation State Manager
// --------------------------------------------------------------------------
class ChatHistory {
    constructor() {
        this.storageKey = 'nexa_chat_conversations_v2';
        this.activeIdKey = 'nexa_active_conv_id_v2';
        this.conversations = this._loadConversations();
        this.activeConversationId = localStorage.getItem(this.activeIdKey) || null;

        if (this.conversations.length === 0) {
            this._seedInitialConversations();
        }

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
        const samples = [
            {
                id: 'conv-1',
                title: 'Explain Python',
                createdAt: Date.now() - 1000 * 60 * 60,
                messages: [
                    { id: 'm-1', sender: 'user', text: 'Explain Python in simple terms.', timestamp: Date.now() - 1000 * 60 * 60 },
                    { id: 'm-2', sender: 'ai', text: '### What is Python? 🐍\n\n**Python** is a high-level, general-purpose programming language celebrated for its **clean readability**, **simplicity**, and **massive ecosystem**.\n\nIt powers Machine Learning (*PyTorch, TensorFlow*), web backends (*Flask, FastAPI*), and automation workflows.', timestamp: Date.now() - 1000 * 60 * 60 + 1000 }
                ]
            }
        ];

        this.conversations = samples;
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

    addMessage(convId, sender, text, model = null, intent = null) {
        const conv = this.getConversation(convId);
        if (!conv) return null;

        const message = {
            id: 'msg-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4),
            sender: sender,
            text: text,
            model: model,
            intent: intent,
            timestamp: Date.now()
        };

        conv.messages.push(message);

        // Auto-generate title from the first prompt
        if (sender === 'user' && (conv.title === 'New Chat' || conv.messages.length <= 2)) {
            const clean = text.replace(/\[Attached File:.*?\]/g, '').trim();
            const snippet = clean.slice(0, 30);
            conv.title = snippet + (clean.length > 30 ? '...' : '') || 'Chat';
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

    exportConversationAsText(convId) {
        const conv = this.getConversation(convId);
        if (!conv) return '';
        let output = `# ${conv.title}\nDate: ${new Date(conv.createdAt).toLocaleString()}\n\n`;
        conv.messages.forEach(m => {
            const speaker = m.sender === 'user' ? 'User' : `Nexa AI (${m.model || 'Gemini'})`;
            const time = new Date(m.timestamp).toLocaleTimeString();
            output += `--- [${time}] ${speaker} ---\n${m.text}\n\n`;
        });
        return output;
    }

    exportConversationAsJSON(convId) {
        const conv = this.getConversation(convId);
        return conv ? JSON.stringify(conv, null, 2) : '';
    }
}

// --------------------------------------------------------------------------
// 2. Message Renderer & Markdown Engine
// --------------------------------------------------------------------------
class MessageManager {
    constructor() {
        this.initMarkdown();
    }

    initMarkdown() {
        if (typeof marked !== 'undefined') {
            try {
                marked.use({
                    gfm: true,
                    breaks: true
                });
            } catch (e) {
                console.warn('Marked init notice:', e);
            }
        }
    }

    formatTimestamp(timestamp) {
        if (!timestamp) return '';
        const date = new Date(timestamp);
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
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

    parseMarkdown(text) {
        if (!text) return '';
        try {
            if (typeof marked !== 'undefined' && typeof marked.parse === 'function') {
                let html = marked.parse(text);
                return this.enhanceCodeBlocks(html);
            }
        } catch (err) {
            console.warn('Markdown parse fallback:', err);
        }
        return `<p>${this.escapeHtml(text).replace(/\n/g, '<br>')}</p>`;
    }

    enhanceCodeBlocks(htmlString) {
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = htmlString;

        const preBlocks = tempDiv.querySelectorAll('pre');
        preBlocks.forEach((pre) => {
            const codeEl = pre.querySelector('code');
            let lang = 'Code';
            if (codeEl) {
                const classList = Array.from(codeEl.classList);
                const langClass = classList.find(c => c.startsWith('language-'));
                if (langClass) {
                    lang = langClass.replace('language-', '').toUpperCase();
                }

                if (typeof hljs !== 'undefined') {
                    try {
                        hljs.highlightElement(codeEl);
                    } catch (e) {
                        // ignore syntax error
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
        const modelBadge = message.model ? `<span class="model-tag">${this.escapeHtml(message.model)}</span>` : '';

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
                    ${modelBadge}
                    <span class="message-time">${timeStr}</span>
                </div>
                <div class="message-bubble">${htmlContent}</div>
                <div class="message-actions-bar">
                    <button class="msg-action-btn copy-response-btn" title="Copy response">
                        <i class="fa-regular fa-copy"></i>
                        <span>Copy</span>
                    </button>
                    <button class="msg-action-btn tts-btn" title="Listen (Text to Speech)">
                        <i class="fa-solid fa-volume-high"></i>
                        <span>Listen</span>
                    </button>
                    <button class="msg-action-btn regenerate-response-btn" title="Regenerate reply">
                        <i class="fa-solid fa-arrows-rotate"></i>
                        <span>Regenerate</span>
                    </button>
                    <button class="msg-action-btn thumbs-up-btn" title="Helpful response">
                        <i class="fa-regular fa-thumbs-up"></i>
                    </button>
                    <button class="msg-action-btn thumbs-down-btn" title="Unhelpful response">
                        <i class="fa-regular fa-thumbs-down"></i>
                    </button>
                </div>
            </div>
        `;

        this.bindMessageInteractions(item, message);
        return item;
    }

    bindMessageInteractions(element, message) {
        // Copy Code Snippets
        const copyCodeBtns = element.querySelectorAll('.btn-copy-code');
        copyCodeBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                const wrapper = btn.closest('.code-block-wrapper');
                const codeEl = wrapper ? (wrapper.querySelector('pre code') || wrapper.querySelector('pre')) : null;
                if (codeEl) {
                    navigator.clipboard.writeText(codeEl.innerText).then(() => {
                        const orig = btn.innerHTML;
                        btn.innerHTML = '<i class="fa-solid fa-check"></i> <span>Copied!</span>';
                        setTimeout(() => { btn.innerHTML = orig; }, 2000);
                        if (window.chatApp?.ui) window.chatApp.ui.showToast('Code snippet copied!', 'success');
                    });
                }
            });
        });

        // Copy Full Response
        const copyRespBtn = element.querySelector('.copy-response-btn');
        if (copyRespBtn) {
            copyRespBtn.addEventListener('click', () => {
                const clean = message.text.replace(/\[Attached File:.*?\]/g, '');
                navigator.clipboard.writeText(clean).then(() => {
                    const orig = copyRespBtn.innerHTML;
                    copyRespBtn.innerHTML = '<i class="fa-solid fa-check"></i> <span>Copied!</span>';
                    setTimeout(() => { copyRespBtn.innerHTML = orig; }, 2000);
                    if (window.chatApp?.ui) window.chatApp.ui.showToast('Response copied to clipboard!', 'success');
                });
            });
        }

        // Text to Speech (TTS)
        const ttsBtn = element.querySelector('.tts-btn');
        if (ttsBtn && 'speechSynthesis' in window) {
            ttsBtn.addEventListener('click', () => {
                if (window.speechSynthesis.speaking) {
                    window.speechSynthesis.cancel();
                    ttsBtn.classList.remove('active');
                    ttsBtn.innerHTML = '<i class="fa-solid fa-volume-high"></i> <span>Listen</span>';
                } else {
                    const clean = message.text.replace(/```[\s\S]*?```/g, 'Code block omitted.').replace(/[#*`_>\[\]]/g, '');
                    const utterance = new SpeechSynthesisUtterance(clean);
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

        // Regenerate
        const regenBtn = element.querySelector('.regenerate-response-btn');
        if (regenBtn) {
            regenBtn.addEventListener('click', () => {
                if (window.chatApp) window.chatApp.regenerateLastResponse();
            });
        }

        // Thumbs Up / Down
        const upBtn = element.querySelector('.thumbs-up-btn');
        const downBtn = element.querySelector('.thumbs-down-btn');
        if (upBtn && downBtn) {
            upBtn.addEventListener('click', () => {
                const active = upBtn.classList.toggle('active');
                downBtn.classList.remove('active');
                if (active && window.chatApp?.ui) window.chatApp.ui.showToast('Thanks for the feedback!', 'success');
            });
            downBtn.addEventListener('click', () => {
                const active = downBtn.classList.toggle('active');
                upBtn.classList.remove('active');
                if (active && window.chatApp?.ui) window.chatApp.ui.showToast('Feedback recorded. We will improve!', 'info');
            });
        }
    }
}

// --------------------------------------------------------------------------
// 3. Voice Speech-to-Text Controller (Web Speech API)
// --------------------------------------------------------------------------
class VoiceHandler {
    constructor(onTranscriptCallback, onStateChangeCallback) {
        this.onTranscript = onTranscriptCallback;
        this.onStateChange = onStateChangeCallback;
        this.recognition = null;
        this.isListening = false;
        this.initRecognition();
    }

    initRecognition() {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            this.isSupported = false;
            return;
        }

        this.isSupported = true;
        this.recognition = new SpeechRecognition();
        this.recognition.continuous = false;
        this.recognition.interimResults = false;
        this.recognition.lang = 'en-US';

        this.recognition.onstart = () => {
            this.isListening = true;
            if (this.onStateChange) this.onStateChange(true);
        };

        this.recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            if (transcript && this.onTranscript) {
                this.onTranscript(transcript);
            }
        };

        this.recognition.onerror = (event) => {
            console.warn('Speech recognition error:', event.error);
            this.isListening = false;
            if (this.onStateChange) this.onStateChange(false);
        };

        this.recognition.onend = () => {
            this.isListening = false;
            if (this.onStateChange) this.onStateChange(false);
        };
    }

    toggle() {
        if (!this.isSupported) {
            return false;
        }

        if (this.isListening) {
            this.recognition.stop();
        } else {
            try {
                this.recognition.start();
            } catch (e) {
                console.warn('Could not start speech recognition:', e);
            }
        }
        return true;
    }
}

window.ChatHistory = ChatHistory;
window.MessageManager = MessageManager;
window.VoiceHandler = VoiceHandler;
