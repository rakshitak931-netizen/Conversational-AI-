import os
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

class Config:
    """Application configuration parameters loaded from environment."""

    # ─── Google Gemini AI ─────────────────────────────────────────────────────
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "").strip()

    # Primary model — gemini-3.5-flash is the target Flash model.
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-3.5-flash").strip()

    # Fallback chain: tried in order when primary model is unavailable.
    _fallback_env: str = os.getenv(
        "GEMINI_FALLBACK_MODELS",
        "gemini-2.5-flash,gemini-2.0-flash,gemini-1.5-flash,gemini-1.5-pro"
    )
    FALLBACK_MODELS: list = [
        m.strip() for m in _fallback_env.split(",") if m.strip()
    ]
    # Ensure primary model is always at the front of the fallback chain
    if GEMINI_MODEL not in FALLBACK_MODELS:
        FALLBACK_MODELS.insert(0, GEMINI_MODEL)

    # ─── Server ───────────────────────────────────────────────────────────────
    PORT: int = int(os.getenv("FLASK_PORT", "5000"))
    DEBUG: bool = os.getenv("FLASK_DEBUG", "True").lower() in ("true", "1", "yes")

    # ─── Token & Message Limits ───────────────────────────────────────────────
    MAX_MESSAGE_LENGTH: int = int(os.getenv("MAX_MESSAGE_LENGTH", "10000"))
    MAX_OUTPUT_TOKENS: int = int(os.getenv("MAX_OUTPUT_TOKENS", "8192"))
    MAX_HISTORY_TURNS: int = int(os.getenv("MAX_HISTORY_TURNS", "10"))

    # ─── Generation Parameters ────────────────────────────────────────────────
    TEMPERATURE: float = float(os.getenv("GEMINI_TEMPERATURE", "0.7"))
    TOP_P: float = float(os.getenv("GEMINI_TOP_P", "0.95"))
    TOP_K: int = int(os.getenv("GEMINI_TOP_K", "40"))

    # ─── System Persona ───────────────────────────────────────────────────────
    SYSTEM_INSTRUCTION: str = (
        "You are Nexa AI, a helpful, precise, and state-of-the-art AI assistant "
        "powered by Google Gemini 3.5 Flash. "
        "Provide thorough, well-structured, and accurate responses. "
        "Use Markdown with code blocks, headings, lists, and bold text for maximum readability."
    )
