import re
from typing import List, Dict, Any, Tuple
from backend.config import Config
from backend.utils.logger import logger

class NLPService:
    """
    NLP Service handling intent detection, prompt structuring, and conversation memory sliding windows.
    """

    # Keyword patterns for intent detection
    INTENT_PATTERNS = {
        "coding": [
            r"\b(code|function|class|bug|error|syntax|debug|algorithm|script|api|flask|fastapi|python|javascript|react|html|css|sql|docker|git)\b",
            r"```",
            r"\b(write a program|create a function|implement|refactor)\b"
        ],
        "explanation": [
            r"\b(explain|what is|how does|why is|difference between|concept|understand|teach me|meaning of)\b",
            r"\b(in simple terms|step by step|overview)\b"
        ],
        "summarization": [
            r"\b(summarize|summary|tldr|tl;dr|key points|bullet points|condense|recap|abstract)\b"
        ],
        "creative": [
            r"\b(brainstorm|idea|startup|story|poem|creative|imagine|pitch|scenario|compose)\b"
        ]
    }

    @classmethod
    def detect_intent(cls, message: str) -> str:
        """
        Detect user intent based on regex patterns and linguistic cues.
        """
        msg_lower = message.lower()
        for intent, patterns in cls.INTENT_PATTERNS.items():
            for pattern in patterns:
                if re.search(pattern, msg_lower):
                    return intent
        return "general_qa"

    @classmethod
    def prepare_conversation_turns(
        cls,
        current_message: str,
        history: List[Dict[str, str]]
    ) -> Tuple[List[Dict[str, str]], str]:
        """
        Prepare sanitized, windowed multi-turn conversation turns for Gemini.
        Ensures strict user/model turn alternating and enforces max history limits.
        
        Returns:
            (windowed_turns, intent)
        """
        intent = cls.detect_intent(current_message)
        logger.debug(f"Detected intent '{intent}' for message: {current_message[:50]}...")

        # Keep only the last N turns to avoid context overflow
        max_turns = Config.MAX_HISTORY_TURNS
        trimmed_history = history[-max_turns:] if len(history) > max_turns else history

        sanitized_turns: List[Dict[str, str]] = []
        last_role = None

        # Build clean alternating history
        for turn in trimmed_history:
            role = turn.get("role")
            content = turn.get("content", "").strip()
            if not content:
                continue

            # Map role to standard "user" or "model"
            gemini_role = "user" if role in ("user", "human") else "model"

            # Avoid consecutive same-role messages by combining or skipping
            if gemini_role == last_role:
                if sanitized_turns:
                    sanitized_turns[-1]["content"] += f"\n\n{content}"
            else:
                sanitized_turns.append({
                    "role": gemini_role,
                    "content": content
                })
                last_role = gemini_role

        # Ensure history ends before the current user message (if last was user, append current)
        if sanitized_turns and sanitized_turns[-1]["role"] == "user":
            sanitized_turns[-1]["content"] += f"\n\n{current_message}"
        else:
            sanitized_turns.append({
                "role": "user",
                "content": current_message
            })

        return sanitized_turns, intent
