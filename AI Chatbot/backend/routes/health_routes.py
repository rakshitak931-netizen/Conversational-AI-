from flask import Blueprint, jsonify
from backend.config import Config
from backend.services.gemini_service import gemini_service

health_bp = Blueprint("health", __name__)

@health_bp.route("/health", methods=["GET"])
@health_bp.route("/api/health", methods=["GET"])
def health_check():
    """
    Health check and runtime diagnostics endpoint.
    """
    return jsonify({
        "status": "healthy",
        "service": "Nexa AI Chatbot Service",
        "primary_model": Config.GEMINI_MODEL,
        "active_model": gemini_service.active_model,
        "fallback_models": Config.FALLBACK_MODELS,
        "gemini_configured": gemini_service.is_configured(),
        "sdk_provider": gemini_service.sdk_provider
    }), 200
