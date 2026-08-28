from flask import Blueprint, render_template

view_bp = Blueprint("views", __name__)

@view_bp.route("/")
def index():
    """Render the primary Nexa AI Chatbot web interface."""
    return render_template("index.html")
