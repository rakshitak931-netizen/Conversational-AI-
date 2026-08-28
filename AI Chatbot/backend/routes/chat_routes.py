from flask import Blueprint, request, jsonify
from backend.config import Config
from backend.services.gemini_service import gemini_service, GeminiServiceException
from backend.services.nlp_service import NLPService
from backend.models.chat_models import ChatResponse
from backend.utils.validators import validate_chat_payload
from backend.utils.logger import logger

chat_bp = Blueprint("chat", __name__)

@chat_bp.route("/chat", methods=["POST"])
@chat_bp.route("/api/chat", methods=["POST"])
def chat_endpoint():
    """
    Process incoming user chat requests with multi-turn context and model fallback.
    """
    # 1. Parse JSON payload
    data = request.get_json(silent=True)
    if data is None:
        return jsonify({
            "status": "error",
            "error": "Invalid request payload. Content-Type must be 'application/json' with a valid JSON body."
        }), 400

    # 2. Validate payload fields
    is_valid, err_msg, user_msg, raw_history = validate_chat_payload(data)
    if not is_valid:
        return jsonify({
            "status": "error",
            "error": err_msg
        }), 400

    custom_model = data.get("model")

    # 3. NLP Context Preparation & Intent Detection
    turns, intent = NLPService.prepare_conversation_turns(user_msg, raw_history)

    # 4. Generate AI response via Gemini Service
    try:
        response_text, model_used = gemini_service.generate_chat_response(
            conversation_turns=turns,
            custom_model=custom_model
        )

        response_obj = ChatResponse(
            response=response_text,
            model=model_used,
            status="success",
            intent=intent,
            sdk_provider=gemini_service.sdk_provider
        )

        return jsonify(response_obj.to_dict()), 200

    except GeminiServiceException as gse:
        err_msg = getattr(gse, "message", str(gse))
        logger.error(f"GeminiServiceException [{gse.status_code}]: {err_msg}")
        return jsonify({
            "status": gse.error_type,
            "error": err_msg,
            "response": gse.user_friendly_msg,
            "model": gemini_service.active_model
        }), gse.status_code

    except Exception as e:
        logger.exception(f"Unhandled server error in chat endpoint: {e}")
        return jsonify({
            "status": "error",
            "error": str(e),
            "response": f"⚠️ **Backend Error**: An unexpected server error occurred ({str(e)}).",
            "model": gemini_service.active_model
        }), 500

@chat_bp.route("/api/models", methods=["GET"])
def list_models():
    """
    Return currently configured and fallback Gemini models.
    """
    return jsonify({
        "status": "success",
        "primary_model": Config.GEMINI_MODEL,
        "active_model": gemini_service.active_model,
        "available_fallbacks": Config.FALLBACK_MODELS,
        "sdk_provider": gemini_service.sdk_provider,
        "configured": gemini_service.is_configured()
    }), 200
