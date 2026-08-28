from dataclasses import dataclass, field
from typing import List, Optional, Dict, Any

@dataclass
class ChatMessage:
    role: str  # "user" or "model"
    content: str
    timestamp: Optional[float] = None

    def to_dict(self) -> Dict[str, Any]:
        return {
            "role": self.role,
            "content": self.content,
            "timestamp": self.timestamp
        }

@dataclass
class ChatRequest:
    message: str
    history: List[ChatMessage] = field(default_factory=list)
    model: Optional[str] = None

@dataclass
class ChatResponse:
    response: str
    model: str
    status: str = "success"
    intent: Optional[str] = None
    sdk_provider: Optional[str] = None

    def to_dict(self) -> Dict[str, Any]:
        result = {
            "response": self.response,
            "model": self.model,
            "status": self.status
        }
        if self.intent:
            result["intent"] = self.intent
        if self.sdk_provider:
            result["sdk_provider"] = self.sdk_provider
        return result
