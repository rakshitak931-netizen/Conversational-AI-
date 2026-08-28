"""
Nexa AI Chatbot — Main Application Entrypoint
"""
import sys
from backend import create_app
from backend.config import Config
from backend.services.gemini_service import gemini_service

# Create Flask application instance
app = create_app(Config)

if __name__ == "__main__":
    port = Config.PORT
    debug = Config.DEBUG
    has_key = gemini_service.is_configured()

    print("\n" + "=" * 60)
    print("🚀 NEXA AI CHATBOT — MODULAR FLASK BACKEND SERVICE")
    print(f"📡 Server URL:        http://127.0.0.1:{port}")
    print(f"🤖 Primary Model:      {Config.GEMINI_MODEL}")
    print(f"🔄 Fallback Models:    {', '.join(Config.FALLBACK_MODELS)}")
    print(f"🔌 SDK Provider:       {gemini_service.sdk_provider or 'Not Initialized'}")
    print(f"🔑 Gemini Key:         {'✅ Configured' if has_key else '⚠️ Missing / Placeholder'}")
    print("=" * 60 + "\n")

    app.run(host="0.0.0.0", port=port, debug=debug)
