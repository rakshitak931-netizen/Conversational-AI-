"""
Alternative WSGI / Command-line launcher for Nexa AI Chatbot.
"""
from backend import create_app
from backend.config import Config

app = create_app(Config)

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=Config.PORT, debug=Config.DEBUG)
