from flask import jsonify, Flask

def register_error_handlers(app: Flask):
    """
    Register application-wide JSON error handlers for common HTTP status codes.
    """
    @app.errorhandler(400)
    def bad_request(error):
        return jsonify({
            "status": "error",
            "error": getattr(error, "description", "Bad request syntax or invalid parameters.")
        }), 400

    @app.errorhandler(401)
    def unauthorized(error):
        return jsonify({
            "status": "auth_error",
            "error": getattr(error, "description", "Authentication required or invalid credentials.")
        }), 401

    @app.errorhandler(404)
    def not_found(error):
        return jsonify({
            "status": "error",
            "error": "The requested endpoint was not found on this server."
        }), 404

    @app.errorhandler(405)
    def method_not_allowed(error):
        return jsonify({
            "status": "error",
            "error": "HTTP method not allowed for this endpoint."
        }), 405

    @app.errorhandler(429)
    def rate_limited(error):
        return jsonify({
            "status": "rate_limited",
            "error": "Rate limit exceeded. Please wait a moment before sending more requests."
        }), 429

    @app.errorhandler(500)
    def internal_server_error(error):
        return jsonify({
            "status": "error",
            "error": "An internal server error occurred. Please check backend logs."
        }), 500
