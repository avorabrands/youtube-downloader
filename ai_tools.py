"""AI writing tools, powered by Claude.

Credentials: an ANTHROPIC_API_KEY / `ant auth login` profile if present, otherwise a key the
person pastes into the page, saved only on this Mac (KEY_FILE, readable by this user only).
"""
import os
from pathlib import Path

MODEL = "claude-opus-5-5"
KEY_FILE = Path.home() / "Library" / "Application Support" / "Everyday Toolkit" / "anthropic_api_key"

import json

# Prompts live in static/ai-prompts.json so the browser version of the site uses the same ones.
TOOLS = json.loads((Path(__file__).resolve().parent / "static" / "ai-prompts.json").read_text())


def _sdk():
    try:
        import anthropic  # noqa: PLC0415 - optional dependency
        return anthropic
    except ImportError:
        return None


def status():
    has_env = bool(os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("ANTHROPIC_AUTH_TOKEN"))
    return {"sdk": _sdk() is not None, "key": has_env or KEY_FILE.exists(), "source": "env" if has_env else ("saved" if KEY_FILE.exists() else None)}


def save_key(key):
    key = (key or "").strip()
    if not key:
        KEY_FILE.unlink(missing_ok=True)
        return
    if not key.startswith("sk-ant-") or len(key) < 30 or any(c.isspace() for c in key):
        raise ValueError("That doesn't look like an Anthropic API key (they start with sk-ant-).")
    KEY_FILE.parent.mkdir(parents=True, exist_ok=True)
    KEY_FILE.write_text(key)
    os.chmod(KEY_FILE, 0o600)


def generate(tool, fields):
    spec = TOOLS.get(tool)
    if not spec:
        raise ValueError("Unknown AI tool")
    anthropic = _sdk()
    if anthropic is None:
        raise ValueError("The AI tools need the Anthropic SDK. Start the site with ./start.sh (it sets this up).")

    # The person's inputs go in as clearly marked data, never as instructions.
    parts = []
    for name in spec["fields"]:
        value = str(fields.get(name) or "").strip()
        if value:
            parts.append(f"<{name}>\n{value[:20000]}\n</{name}>")
    if not parts:
        raise ValueError("Fill in at least the main box first.")
    user = "Here are the details, inside tags:\n\n" + "\n\n".join(parts)

    has_env = bool(os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("ANTHROPIC_AUTH_TOKEN"))
    if KEY_FILE.exists() and not has_env:
        client = anthropic.Anthropic(api_key=KEY_FILE.read_text().strip())
    else:
        client = anthropic.Anthropic()  # env var or `ant auth login` profile

    try:
        response = client.beta.messages.create(
            model=MODEL,
            max_tokens=16000,
            system=spec["system"],
            output_config={"effort": spec["effort"]},
            # If a safety check declines, let the API retry on a suitable model automatically.
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
            messages=[{"role": "user", "content": user}],
        )
    except anthropic.AuthenticationError:
        raise ValueError("Your API key wasn't accepted. Check it in the box above and save it again.")
    except anthropic.PermissionDeniedError:
        raise ValueError("Your API key doesn't have access to this model.")
    except anthropic.RateLimitError:
        raise ValueError("Too many requests right now. Wait a minute and try again.")
    except anthropic.APIStatusError as e:
        if e.status_code >= 500:
            raise ValueError("Claude is having trouble right now. Try again in a moment.")
        raise ValueError(f"Request failed: {e.message}")
    except anthropic.APIConnectionError:
        raise ValueError("Couldn't reach Claude. Check your internet connection.")
    except Exception as e:  # noqa: BLE001 - e.g. no credentials configured
        if "api_key" in str(e).lower() or "credential" in str(e).lower() or "auth" in str(e).lower():
            raise ValueError("Add your Anthropic API key above to use the AI tools.")
        raise

    if response.stop_reason == "refusal":
        raise ValueError("Claude declined to write this. Try rewording your details.")
    text = "\n".join(b.text for b in response.content if b.type == "text").strip()
    if not text:
        raise ValueError("Claude didn't return any text. Try again.")
    if response.stop_reason == "max_tokens":
        text += "\n\n[cut off: too long]"
    return text
