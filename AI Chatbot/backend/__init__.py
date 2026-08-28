import os
from flask import Flask
from flask_cors import CORS
from backend.config import Config
from backend.utils.logger import logger
from backend.utils.error_handlers import register_error_handlers
from backend.routes import view_bp, health_bp, chat_bp


def create_app(config_class=Config) -> Flask:
    """
    Application Factory — creates and configures the Flask server.
    """
    # Resolve template and static directories relative to project root
    base_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    template_dir = os.path.join(base_dir, "templates")
    static_dir = os.path.join(base_dir, "static")

    app = Flask(
        __name__,
        template_folder=template_dir,
        static_folder=static_dir,
        static_url_path="/static"
    )

    # Load configuration from Config class
    app.config.from_object(config_class)

    # Enable Cross-Origin Resource Sharing (allow all origins in dev mode)
    CORS(app, resources={r"/*": {"origins": "*"}})

    # Register Blueprints
    app.register_blueprint(view_bp)
    app.register_blueprint(health_bp)
    app.register_blueprint(chat_bp)

    # Register global JSON error handlers
    register_error_handlers(app)

    logger.info(
        f"Flask Application initialized successfully "
        f"(Primary Model: {config_class.GEMINI_MODEL})"
    )
    return app
