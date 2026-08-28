from typing import Tuple, Optional, List, Dict, Any
from backend.config import Config

def validate_chat_payload(data: Any) -> Tuple[bool, Optional[str], Optional[str], List[Dict[str, str]]]:
    """
    Validate the incoming request payload for the chat endpoint.
    
    Returns:
        (is_valid, error_message, user_message, conversation_history)
    """
    if not isinstance(data, dict):
        return False, "Invalid payload format. Expected a JSON object.", None, []

    message = data.get("message")
    if message is None or not isinstance(message, str) or not message.strip():
        return False, "Field 'message' is required and must be a non-empty string.", None, []

    clean_message = message.strip()
    if len(clean_message) > Config.MAX_MESSAGE_LENGTH:
        return False, f"Message exceeds maximum allowed limit of {Config.MAX_MESSAGE_LENGTH:,} characters.", None, []

    # Optional conversation history validation
    raw_history = data.get("history", [])
    valid_history: List[Dict[str, str]] = []

    if isinstance(raw_history, list):
        for item in raw_history:
            if isinstance(item, dict):
                sender = item.get("sender") or item.get("role")
                text = item.get("text") or item.get("content")
                if sender in ("user", "ai", "model", "assistant") and isinstance(text, str) and text.strip():
                    normalized_role = "user" if sender == "user" else "model"
                    valid_history.append({
                        "role": normalized_role,
                        "content": text.strip()
                    })

    return True, None, clean_message, valid_history
