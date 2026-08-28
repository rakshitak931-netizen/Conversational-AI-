/**
 * ==============================================================================
 * NEXA AI — UI CONTROLLER & DOM HANDLER  [LEGACY / STANDALONE]
 * ==============================================================================
 * NOTE: This file is NOT loaded by the Flask template (templates/index.html).
 * The active Flask frontend uses static/js/main.js (self-contained all-in-one).
 * This file is preserved for reference and future modular refactoring.
 * ==============================================================================
 */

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

        // Header & View Elements
        this.currentChatTitle = document.getElementById('currentChatTitle');
        this.modelBadge = document.getElementById('modelBadge');
        this.chatBody = document.getElementById('chatBody');
        this.welcomeScreen = document.getElementById('welcomeScreen');
        this.messagesFeed = document.getElementById('messagesFeed');
        this.typingIndicator = document.getElementById('typingIndicator');
        this.scrollToBottomBtn = document.getElementById('scrollToBottomBtn');

        // Action Buttons
        this.themeToggleBtn = document.getElementById('themeToggleBtn');
        this.themeIcon = document.getElementById('themeIcon');
        this.clearChatBtn = document.getElementById('clearChatBtn');
        this.exportChatBtn = document.getElementById('exportChatBtn');
        this.newChatBtn = document.getElementById('newChatBtn');
        this.conversationsList = document.getElementById('conversationsList');

        // Input Form & Controls
        this.chatForm = document.getElementById('chatForm');
        this.messageInput = document.getElementById('messageInput');
        this.sendBtn = document.getElementById('sendBtn');
        this.sendIcon = this.sendBtn ? this.sendBtn.querySelector('.send-icon') : null;
        this.btnSpinner = this.sendBtn ? this.sendBtn.querySelector('.btn-spinner') : null;
        this.charCounter = document.getElementById('charCounter');
        this.voiceBtn = document.getElementById('voiceBtn');

        // Attachment & Emoji Elements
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

    setTheme(theme, showToast = false) {
        const activeTheme = theme === 'light' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', activeTheme);
        if (document.body) document.body.setAttribute('data-theme', activeTheme);
        localStorage.setItem('nexa_theme', activeTheme);

        if (this.themeIcon) {
            this.themeIcon.className = activeTheme === 'light' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
        }
        if (this.themeToggleBtn) {
            this.themeToggleBtn.setAttribute('title', activeTheme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode');
        }

        const hljsTheme = document.getElementById('hljsTheme');
        if (hljsTheme) {
            hljsTheme.href = activeTheme === 'light'
                ? 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github.min.css'
                : 'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github-dark-dimmed.min.css';
        }

        if (showToast) {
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
            this.charCounter.textContent = `${len.toLocaleString()} / 10,000`;
            if (len > 9500) {
                this.charCounter.className = 'char-count-pill limit-danger';
            } else if (len > 8000) {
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

    setVoiceRecording(isRecording) {
        if (!this.voiceBtn) return;
        if (isRecording) {
            this.voiceBtn.classList.add('recording');
            this.voiceBtn.setAttribute('title', 'Listening... Click to stop');
        } else {
            this.voiceBtn.classList.remove('recording');
            this.voiceBtn.setAttribute('title', 'Voice Input (Speech-to-Text)');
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

window.ChatUI = ChatUI;
