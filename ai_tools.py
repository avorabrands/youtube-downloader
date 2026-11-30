"""AI writing tools, powered by Claude.

Credentials: an ANTHROPIC_API_KEY / `ant auth login` profile if present, otherwise a key the
person pastes into the page, saved only on this Mac (KEY_FILE, readable by this user only).
"""
import os
from pathlib import Path

MODEL = "claude-opus-5-5"
KEY_FILE = Path.home() / "Library" / "Application Support" / "Everyday Toolkit" / "anthropic_api_key"

TOOLS = {
    "youtube-title": {
        "effort": "low",
        "system": (
            "You write YouTube video titles that earn clicks honestly. Given details about a video, "
            "write 10 distinct title options. Rules: each under 70 characters; put the main keyword "
            "near the start when one is given; vary the angle (curiosity, benefit, number/list, "
            "how-to, bold claim, question); no clickbait the video can't deliver; at most one "
            "word in ALL CAPS per title; no emojis unless the style asks for them. Output only the "
            "numbered list, one title per line, with nothing before or after."
        ),
        "fields": ["topic", "keyword", "audience", "style"],
    },
    "youtube-description": {
        "effort": "low",
        "system": (
            "You write YouTube video descriptions that help viewers and search. Structure: "
            "1) two opening lines that hook and include the main keyword (these show before "
            "'...more'); 2) a short paragraph on what the viewer will learn or see; 3) a "
            "'Chapters' section with 0:00 Intro and plausible placeholder chapters in brackets "
            "for the creator to fill in, only if chapters were requested; 4) the links given, "
            "each on its own line with a label; 5) a one-line call to action; 6) three relevant "
            "hashtags on the last line. Plain text only, no markdown. Output only the description."
        ),
        "fields": ["title", "summary", "keyword", "links", "chapters"],
    },
    "blog-to-social": {
        "effort": "low",
        "system": (
            "You repurpose blog posts into social media posts that sound like a person, not a "
            "brand bot. For each platform requested, write one ready-to-post piece that fits the "
            "platform: X/Twitter as a thread of up to 6 posts, each under 280 characters, "
            "numbered like 1/; LinkedIn as one post with a strong first line, short paragraphs and "
            "at most 3 hashtags; Instagram as a caption with a hook, line breaks and 5-10 hashtags "
            "at the end; Facebook as a friendly post of 2-4 short paragraphs. Keep facts from the "
            "blog accurate and don't invent statistics. Put a heading line like '=== LinkedIn ===' "
            "before each platform's post. Plain text, no markdown."
        ),
        "fields": ["blog", "platforms", "tone"],
    },
    "cover-letter": {
        "effort": "medium",
        "system": (
            "You write tailored cover letters. Use only the experience the applicant actually "
            "gives; never invent employers, degrees, numbers or skills. Connect 2-3 of their "
            "strongest relevant points to what the job needs, in a confident, specific, human "
            "voice without clichés like 'I am writing to express my interest'. Match the requested "
            "tone and length. Format as a letter: greeting (use the hiring manager's name if "
            "given, otherwise 'Dear Hiring Manager,'), body paragraphs, a short closing, and the "
            "applicant's name. Where a detail is missing that a real letter needs, leave a clear "
            "placeholder in [square brackets]. Plain text, no markdown. Output only the letter."
        ),
        "fields": ["name", "job_title", "company", "manager", "job_description", "background", "tone", "length"],
    },
}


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
