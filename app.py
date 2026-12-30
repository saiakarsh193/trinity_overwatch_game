"""Trinity Overwatch - split-screen co-op: a helicopter, a tank and an optional Ghost. Run: python app.py"""
import mimetypes
import os

from flask import Flask, render_template

# Windows can register .js as text/plain, which makes browsers refuse ES modules.
mimetypes.add_type("text/javascript", ".js")

app = Flask(__name__)
app.config["SEND_FILE_MAX_AGE_DEFAULT"] = 0
app.config["TEMPLATES_AUTO_RELOAD"] = True


@app.get("/")
def index():
    return render_template("index.html")


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5050))
    print(f"Trinity Overwatch: http://localhost:{port}")
    # Browsers only expose controllers on localhost or https, so stay on localhost.
    app.run(host="127.0.0.1", port=port, threaded=True)
