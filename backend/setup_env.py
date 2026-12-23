"""Create a local configuration file with a generated JWT secret."""

import secrets
from pathlib import Path

root = Path(__file__).resolve().parent
env = root / ".env"
if env.exists():
    print(".env already exists; leaving it unchanged.")
else:
    template = (root / ".env.example").read_text(encoding="utf-8")
    template = template.replace("JWT_SECRET=\n", "JWT_SECRET=" + secrets.token_urlsafe(48) + "\n")
    with env.open("x", encoding="utf-8") as file:
        file.write(template)
    try:
        env.chmod(0o600)
    except OSError:
        pass
    print("Created .env. Fill in Google Client ID and Groq settings before using sign-in or AI chat.")
