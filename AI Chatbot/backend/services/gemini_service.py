from typing import List, Dict, Optional, Tuple
from backend.config import Config
from backend.utils.logger import logger


# =============================================================================
# Custom Exception
# =============================================================================

class GeminiServiceException(Exception):
    """Typed domain exception for all Gemini API service errors."""

    def __init__(
        self,
        message: str,
        status_code: int = 500,
        error_type: str = "error",
        user_friendly_msg: Optional[str] = None
    ):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.error_type = error_type
        self.user_friendly_msg = user_friendly_msg or message


# =============================================================================
# Gemini Service
# =============================================================================

class GeminiService:
    """
    Service managing Google Gemini AI client connections, multi-turn generation,
    automatic model fallback, and structured error handling.

    Primary model: gemini-3.5-flash (auto-detected at startup).
    Fallback chain: gemini-2.5-flash → gemini-2.0-flash → gemini-1.5-flash → gemini-1.5-pro
    """

    def __init__(self):
        self.client = None
        self.sdk_provider: Optional[str] = None
        self.active_model: str = Config.GEMINI_MODEL
        self.init_client()

    # ─── Initialization ───────────────────────────────────────────────────────

    def is_configured(self) -> bool:
        """Return True if a real Gemini API key is present in config."""
        key = Config.GEMINI_API_KEY
        return bool(
            key
            and key.strip() not in ("", "your_gemini_api_key_here", "AIzaSyYour_Real_Key_Here")
            and len(key) > 10
        )

    def init_client(self) -> bool:
        """
        Attempt to initialise a Gemini SDK client.
        Tries the modern google-genai SDK first, falls back to legacy google-generativeai.
        On success, runs autodetect_best_model() to select the best available model.
        """
        if not self.is_configured():
            logger.warning(
                "GEMINI_API_KEY is missing or is a placeholder. "
                "Add your key (starts with 'AIza') to .env and restart."
            )
            return False

        api_key = Config.GEMINI_API_KEY

        # ── Try modern google-genai SDK ───────────────────────────────────────
        try:
            from google import genai
            self.client = genai.Client(api_key=api_key)
            self.sdk_provider = "genai"
            logger.info(f"✅ Initialized google-genai SDK (target model: {self.active_model})")
            self.autodetect_best_model()
            return True
        except ImportError:
            logger.debug("google-genai not installed, trying legacy SDK...")
        except Exception as e:
            logger.warning(f"google-genai init error: {e}")

        # ── Try legacy google-generativeai SDK ────────────────────────────────
        try:
            import google.generativeai as legacy_genai
            legacy_genai.configure(api_key=api_key)
            self.client = legacy_genai
            self.sdk_provider = "legacy_genai"
            logger.info(f"✅ Initialized google-generativeai SDK (target model: {self.active_model})")
            self.autodetect_best_model()
            return True
        except ImportError:
            logger.error(
                "Neither google-genai nor google-generativeai is installed. "
                "Run: pip install google-genai"
            )
            self.sdk_provider = None
        except Exception as e:
            logger.error(f"Legacy SDK init error: {e}")

        return False

    # ─── Dynamic Model Detection ──────────────────────────────────────────────

    def autodetect_best_model(self):
        """
        Query the Gemini API for available models and select the best one
        supported by this API key. Updates Config.GEMINI_MODEL and FALLBACK_MODELS
        at runtime without requiring an app restart.

        Priority order (lowest → highest capability):
            gemini-1.5-flash → gemini-1.5-pro → gemini-2.0-flash →
            gemini-2.0-flash-exp → gemini-2.5-flash → gemini-3.5-flash   ← preferred
        """
        if not self.client:
            return

        supported_models: List[str] = []
        try:
            if self.sdk_provider == "genai":
                supported_models = [
                    m.name.replace("models/", "")
                    for m in self.client.models.list()
                ]
            elif self.sdk_provider == "legacy_genai":
                supported_models = [
                    m.name.replace("models/", "")
                    for m in self.client.list_models()
                ]
            logger.info(f"Available Gemini models for this API key: {supported_models}")
        except Exception as e:
            logger.warning(f"Could not list models from API (using .env defaults): {e}")
            return

        # Preferred models ordered lowest → highest capability.
        # The last found in this list wins (highest available wins).
        preferred_ordered = [
            "gemini-1.5-flash",
            "gemini-1.5-pro",
            "gemini-2.0-flash",
            "gemini-2.0-flash-exp",
            "gemini-2.5-flash",
            "gemini-3.5-flash",   # ← Target model; chosen if accessible
        ]

        found = [m for m in preferred_ordered if m in supported_models]

        if found:
            best = found[-1]  # Highest available (last in ordered list)
            Config.GEMINI_MODEL = best
            self.active_model = best
            Config.FALLBACK_MODELS = list(reversed(found))  # Best first in fallback chain
            logger.info(f"⚡ Autodetected best model: {best} | Fallbacks: {Config.FALLBACK_MODELS}")
        else:
            # Fallback to any flash model the key supports
            flash_models = [m for m in supported_models if "flash" in m.lower()]
            if flash_models:
                Config.GEMINI_MODEL = flash_models[0]
                self.active_model = flash_models[0]
                Config.FALLBACK_MODELS = flash_models
                logger.info(f"⚡ Autodetected flash model: {flash_models[0]}")
            else:
                logger.warning(
                    "No preferred models available for this API key. "
                    "Using .env defaults. Check your key at https://aistudio.google.com/app/apikey"
                )

    # ─── Generation ───────────────────────────────────────────────────────────

    def generate_chat_response(
        self,
        conversation_turns: List[Dict[str, str]],
        custom_model: Optional[str] = None
    ) -> Tuple[str, str]:
        """
        Generate a multi-turn chat response with automatic model fallback.

        Args:
            conversation_turns: Alternating user/model turn list from NLPService.
            custom_model: Optional model override from the request payload.

        Returns:
            Tuple of (response_text, model_name_used)

        Raises:
            GeminiServiceException on all failure conditions.
        """
        # Lazily reinitialise if client was not ready at startup
        if not self.client:
            self.init_client()

        if not self.is_configured() or not self.client:
            raise GeminiServiceException(
                message="Gemini API key is not configured.",
                status_code=500,
                error_type="unconfigured",
                user_friendly_msg=(
                    "> [!IMPORTANT]\n"
                    "> ### Gemini API Key Required\n"
                    ">\n"
                    "> Please add your Google Gemini API key to `.env`:\n"
                    "> ```env\n"
                    "> GEMINI_API_KEY=AIzaSy...your_actual_key\n"
                    "> ```\n"
                    "> 💡 *Get a free API key at [Google AI Studio](https://aistudio.google.com/app/apikey)*"
                )
            )

        # Build ordered candidate model list
        candidate_models: List[str] = []
        if custom_model:
            candidate_models.append(custom_model)
        if Config.GEMINI_MODEL not in candidate_models:
            candidate_models.append(Config.GEMINI_MODEL)
        for m in Config.FALLBACK_MODELS:
            if m not in candidate_models:
                candidate_models.append(m)

        last_exception: Optional[GeminiServiceException] = None

        for model_name in candidate_models:
            try:
                logger.info(f"Calling model '{model_name}' via {self.sdk_provider}...")
                response_text = self._call_model_sdk(model_name, conversation_turns)
                if response_text:
                    self.active_model = model_name
                    logger.info(f"✅ Response from '{model_name}' ({len(response_text)} chars)")
                    return response_text, model_name
            except GeminiServiceException as gse:
                # Hard-stop on auth failures OR malformed request — never retry
                if gse.status_code in (400, 401):
                    logger.error(f"Fatal error on model '{model_name}': {gse.message}")
                    raise gse
                # Soft-retry (404 = model not found, 429 = rate limit, 500 = transient)
                last_exception = gse
                logger.warning(
                    f"Model '{model_name}' failed [{gse.status_code}]: "
                    f"{gse.message} — trying next fallback..."
                )
            except Exception as e:
                logger.warning(f"Model '{model_name}' unexpected error: {e} — trying next...")
                translated = self._translate_exception(e)
                if translated.status_code in (400, 401):
                    raise translated
                last_exception = translated

        # All models exhausted
        if last_exception:
            raise GeminiServiceException(
                message=last_exception.message,
                status_code=last_exception.status_code,
                error_type=last_exception.error_type,
                user_friendly_msg=(
                    "⚠️ **Could not reach Gemini AI** — All configured models failed.\n\n"
                    "Please check:\n"
                    "- Your API key is valid at [Google AI Studio](https://aistudio.google.com/app/apikey)\n"
                    "- You have an active internet connection\n"
                    "- Your API quota has not been exceeded"
                )
            )

        raise GeminiServiceException(
            message="No response from any Gemini model.",
            status_code=500,
            error_type="model_failure"
        )

    # ─── SDK Dispatch ─────────────────────────────────────────────────────────

    def _call_model_sdk(self, model_name: str, conversation_turns: List[Dict[str, str]]) -> str:
        """Invoke the correct SDK with the formatted conversation turns."""

        if self.sdk_provider == "genai":
            from google.genai import types

            contents = [
                types.Content(
                    role=turn["role"],
                    parts=[types.Part.from_text(text=turn["content"])]
                )
                for turn in conversation_turns
            ]
            config = types.GenerateContentConfig(
                temperature=Config.TEMPERATURE,
                top_p=Config.TOP_P,
                top_k=Config.TOP_K,
                max_output_tokens=Config.MAX_OUTPUT_TOKENS,
                system_instruction=Config.SYSTEM_INSTRUCTION
            )
            try:
                response = self.client.models.generate_content(
                    model=model_name,
                    contents=contents,
                    config=config
                )
                # Safely extract text — response.text raises if candidates is empty
                if response and response.candidates:
                    text = response.text
                    return text.strip() if text else ""
                return ""
            except Exception as e:
                raise self._translate_exception(e)

        elif self.sdk_provider == "legacy_genai":
            try:
                model = self.client.GenerativeModel(
                    model_name=model_name,
                    system_instruction=Config.SYSTEM_INSTRUCTION,
                    generation_config={
                        "temperature": Config.TEMPERATURE,
                        "top_p": Config.TOP_P,
                        "top_k": Config.TOP_K,
                        "max_output_tokens": Config.MAX_OUTPUT_TOKENS,
                    }
                )
                # All turns except the last form the chat history
                chat_history = [
                    {"role": t["role"], "parts": [t["content"]]}
                    for t in conversation_turns[:-1]
                ]
                last_prompt = conversation_turns[-1]["content"] if conversation_turns else ""
                chat = model.start_chat(history=chat_history)
                response = chat.send_message(last_prompt)
                text = getattr(response, "text", None)
                return text.strip() if text else ""
            except Exception as e:
                raise self._translate_exception(e)

        raise GeminiServiceException("No active Gemini SDK client.", 500, "unconfigured")

    # ─── Exception Translation ────────────────────────────────────────────────

    def _translate_exception(self, e: Exception) -> GeminiServiceException:
        """Map SDK exceptions to typed GeminiServiceException instances."""
        error_str = str(e)
        err_upper = error_str.upper()

        # Rate limit / quota exceeded
        if any(kw in err_upper for kw in ("RESOURCE_EXHAUSTED", "429", "QUOTA")):
            return GeminiServiceException(
                message=f"Rate limit exceeded: {error_str}",
                status_code=429,
                error_type="rate_limited",
                user_friendly_msg=(
                    "⚠️ **Rate Limit** — The Gemini API quota has been reached.\n\n"
                    "Please wait a moment before sending another message."
                )
            )

        # Auth / API key errors — HARD STOP (do not retry)
        if any(kw in err_upper for kw in (
            "API_KEY_INVALID", "401", "UNAUTHENTICATED", "PERMISSION_DENIED"
        )):
            return GeminiServiceException(
                message=f"Invalid Gemini API Key: {error_str}",
                status_code=401,
                error_type="auth_error",
                user_friendly_msg=(
                    "⚠️ **Authentication Error** — The Gemini API key is invalid or expired.\n\n"
                    "Please check your key at [Google AI Studio](https://aistudio.google.com/app/apikey) "
                    "and update `GEMINI_API_KEY` in `.env`.\n\n"
                    "_A valid key starts with `AIza...`_"
                )
            )

        # Bad request / malformed prompt — HARD STOP (do not retry)
        if any(kw in err_upper for kw in ("INVALID_ARGUMENT", "400")):
            return GeminiServiceException(
                message=f"Invalid request: {error_str}",
                status_code=400,
                error_type="bad_request",
                user_friendly_msg=(
                    "⚠️ **Invalid Request** — The message could not be processed by the API.\n\n"
                    "Please try rephrasing your message."
                )
            )

        # Model not found / not accessible — SOFT RETRY (try next fallback)
        if any(kw in err_upper for kw in ("NOT_FOUND", "404", "MODEL NOT FOUND")):
            return GeminiServiceException(
                message=f"Model not available: {error_str}",
                status_code=404,
                error_type="model_not_found",
                user_friendly_msg="Model not available on this API key."
            )

        # Generic / transient error
        return GeminiServiceException(
            message=error_str,
            status_code=500,
            error_type="error",
            user_friendly_msg=f"⚠️ **Gemini Error**: {error_str}"
        )


# Global singleton — imported by routes
gemini_service = GeminiService()
