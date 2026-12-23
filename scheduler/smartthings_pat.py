"""
SmartThings PAT scraper.

- Saves the browser session to a portable auth file, so the one-time login
  can be reused by the container scheduler.
- Never logs in automatically. Run --headed once and log in by hand.
- Generates a new Personal Access Token with all device + location scopes.
- Pushes the token to the backend PUT endpoint and saves it to token.txt.
- Runs every 23 hours; disabled when SMARTTHINGS_OAUTH=true.

Setup (on your PC):
    pip install playwright python-dotenv requests
    playwright install chromium

Usage (run from the repo root):
    python scheduler/smartthings_pat.py --headed   # first run: log in once, then scrape
    python scheduler/smartthings_pat.py --loop     # regenerate every 23h

The container scheduler runs the scraper every 23h using the same auth file.
"""
import argparse
import os
import random
import re
import string
import time
import uuid
from pathlib import Path

import requests
from dotenv import load_dotenv
from playwright.sync_api import Error as PWError
from playwright.sync_api import TimeoutError as PWTimeout
from playwright.sync_api import sync_playwright

load_dotenv()

SCRIPT_DIR = Path(__file__).resolve().parent
TOKENS_URL = "https://account.smartthings.com/tokens"
AUTH_FILE = Path(os.getenv("ST_AUTH_FILE", SCRIPT_DIR / "st_auth.json")).resolve()
TOKEN_FILE = Path(os.getenv("ST_TOKEN_FILE", SCRIPT_DIR / "token.txt"))


def resolve_pat_url():
    url = os.getenv("SMARTTHINGS_PAT_URL", "")
    # `backend` is the docker-compose hostname; it only resolves inside Docker.
    if "://backend:" in url and not Path("/.dockerenv").exists():
        return url.replace("://backend:", "://localhost:")
    return url


PAT_URL = resolve_pat_url()
INTERVAL_SECONDS = 23 * 60 * 60

SCOPES = [
    "r:locations:*",
    "x:devices:*",
    "l:devices",
    "w:locations:*",
    "r:devices:*",
    "w:devices:*",
    "x:locations:*",
]


# Page text in English and French (SmartThings follows the account/browser language).
GENERATE_TOKEN_TEXT = re.compile(
    r"generate new token"
    r"|(g[ée]n[ée]rer|cr[ée]er)\s+(un\s+|le\s+)?(nouveau\s+)?(jeton|token)",
    re.I,
)

# Tried in order inside the confirmation dialog.
CONFIRM_LABELS = [
    r"delete|supprimer",
    r"remove|retirer",
    r"revoke|r[ée]voquer",
    r"confirm",  # also matches "Confirmer"
    r"^\s*(yes|oui)\b",
    r"^\s*ok\s*$",
]


def oauth_enabled():
    value = os.getenv("SMARTTHINGS_OAUTH", os.getenv("OAUTH", "false"))
    return value.strip().lower() in ("1", "true", "yes", "on")


def random_name(n=8):
    return "token-" + "".join(random.choices(string.ascii_lowercase + string.digits, k=n))


def on_tokens_page(page):
    return page.url.startswith(TOKENS_URL)


class LoginRequiredError(RuntimeError):
    """The saved browser profile is not logged in to SmartThings."""


def is_logged_in(page):
    return on_tokens_page(page) and page.get_by_text(GENERATE_TOKEN_TEXT).count() > 0


def ensure_logged_in(page, headed=False):
    page.goto(TOKENS_URL, wait_until="domcontentloaded")
    try:
        page.wait_for_load_state("networkidle", timeout=10000)
    except PWTimeout:
        pass

    # The page can finish loading before React renders the tokens UI.
    try:
        page.get_by_text(GENERATE_TOKEN_TEXT).first.wait_for(timeout=10000)
    except PWTimeout:
        pass

    if is_logged_in(page):
        return

    if not headed:
        raise LoginRequiredError(
            "SmartThings session is not logged in. Run "
            "`python scheduler/smartthings_pat.py --headed` once to log in."
        )

    print("Not logged in. Log in to SmartThings in the opened browser.")
    print("Waiting up to 5 minutes for the tokens page...")

    deadline = time.time() + 300
    while time.time() < deadline:
        if is_logged_in(page):
            page.context.storage_state(path=str(AUTH_FILE))
            print("Login detected and saved.")
            return
        page.wait_for_timeout(1000)

    raise LoginRequiredError("Login was not completed within 5 minutes.")


TOKEN_DELETE_SELECTOR = ", ".join([
    '[data-testid="delete-btn"]',
    'button[data-testid*="delete" i]',
    'button[data-testid*="remove" i]',
    'button[data-testid*="revoke" i]',
    'button.btn-danger',
    'button:has-text("Delete")',
    'button:has-text("Remove")',
    'button:has-text("Revoke")',
    'button:has-text("Supprimer")',
    'button:has-text("Retirer")',
    'button:has-text("Révoquer")',
])

CONFIRM_DELETE_SELECTORS = [
    '[data-testid="confirm-delete-btn"]',
    '[data-testid*="confirm" i][data-testid*="delete" i]',
    '[data-testid*="confirm" i][data-testid*="remove" i]',
    '.modal.show button.btn-danger',
    '.modal-content button.btn-danger',
]


def _visible_locator(page, selectors):
    if isinstance(selectors, str):
        selectors = [selectors]

    for selector in selectors:
        locator = page.locator(selector)
        for i in range(locator.count()):
            item = locator.nth(i)
            try:
                if item.is_visible():
                    return item
            except Exception:
                continue

    return None


def _find_confirm_delete_button(page, timeout_ms=3000):
    deadline = time.time() + timeout_ms / 1000

    while time.time() < deadline:
        confirm = _visible_locator(page, CONFIRM_DELETE_SELECTORS)
        if confirm is not None:
            return confirm

        # Fallback in case data-testid / classes change.
        for modal_selector in [".modal.show", ".modal-content", '[role="dialog"]']:
            modal = page.locator(modal_selector)
            for i in range(modal.count()):
                container = modal.nth(i)
                if not container.is_visible():
                    continue
                for label in CONFIRM_LABELS:
                    button = container.get_by_role(
                        "button", name=re.compile(label, re.I)
                    )
                    if button.count() and button.first.is_visible():
                        return button.first

        page.wait_for_timeout(100)

    return None


def clear(page, headed=False):
    """Delete every existing SmartThings PAT shown on the tokens page."""
    ensure_logged_in(page, headed=headed)

    deleted = 0
    while True:
        # A previous click may have left a confirmation dialog open.
        confirm = _visible_locator(page, CONFIRM_DELETE_SELECTORS)
        if confirm is not None:
            confirm.click()
            page.wait_for_timeout(300)
            continue

        button = _visible_locator(page, TOKEN_DELETE_SELECTOR)
        if button is None:
            break

        before = page.locator(TOKEN_DELETE_SELECTOR).count()
        button.click()

        confirm = _find_confirm_delete_button(page)
        if confirm is not None:
            confirm.click()

        deadline = time.time() + 10
        while time.time() < deadline:
            if page.locator(TOKEN_DELETE_SELECTOR).count() < before:
                break
            page.wait_for_timeout(150)
        else:
            raise RuntimeError(
                "Could not delete SmartThings token: list did not update."
            )

        deleted += 1
        if deleted > 1000:
            raise RuntimeError("Too many tokens to delete; aborting.")
        page.wait_for_timeout(200)

    print(f"[{time.strftime('%F %T')}] cleared {deleted} existing SmartThings token(s)")
    return deleted





def generate_token(page, headed=False):
    ensure_logged_in(page, headed=headed)

    # Call the same endpoint the "Generate Token" form uses. The page's scope
    # picker (/api/token-options) is currently unreliable, so use the scopes
    # directly.
    headers = {"Referer": TOKENS_URL}
    for cookie in page.context.cookies("https://account.smartthings.com"):
        if cookie["name"] == "XSRF-TOKEN":
            headers["X-XSRF-TOKEN"] = cookie["value"]
            break

    response = page.context.request.post(
        "https://account.smartthings.com/api/tokens",
        headers=headers,
        data={
            "deviceId": str(uuid.uuid4()),
            "deviceName": random_name(),
            "scope": SCOPES,
        },
    )
    if not response.ok:
        raise RuntimeError(
            f"Token creation failed ({response.status}): {response.text()[:300]}"
        )

    token = (response.json().get("accessToken") or "").strip()
    if not token:
        raise RuntimeError("Token API did not return an accessToken.")
    return token


def push_token(token):
    if not PAT_URL:
        raise RuntimeError("SMARTTHINGS_PAT_URL missing in .env")

    response = requests.put(PAT_URL, json={"pat": token}, timeout=30)
    response.raise_for_status()
    print(f"[{time.strftime('%F %T')}] PAT pushed to backend")


def run_once(headed=False):
    if oauth_enabled():
        print("SMARTTHINGS_OAUTH=true -> PAT scraper disabled.")
        return None

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=not headed)
        ctx = browser.new_context(
            storage_state=str(AUTH_FILE) if AUTH_FILE.exists() else None,
            permissions=["clipboard-read", "clipboard-write"],
        )
        try:
            page = ctx.pages[0] if ctx.pages else ctx.new_page()
            clear(page, headed=headed)
            token = generate_token(page, headed=headed)
            ctx.storage_state(path=str(AUTH_FILE))
            TOKEN_FILE.write_text(token)
            push_token(token)
            return token
        finally:
            ctx.close()
            browser.close()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--loop", action="store_true", help="regenerate every 23 hours")
    ap.add_argument("--headed", action="store_true", help="show the browser")
    args = ap.parse_args()

    if oauth_enabled():
        print("SMARTTHINGS_OAUTH=true -> PAT scraper disabled.")
        return

    if args.headed and Path("/.dockerenv").exists():
        print(
            "Headed mode needs a desktop. Run `--headed` on your PC, "
            "not inside Docker."
        )
        return

    while True:
        try:
            token = run_once(headed=args.headed)
            print(f"[{time.strftime('%F %T')}] new token saved to {TOKEN_FILE}")
            if not args.loop:
                print(token)
        except LoginRequiredError as e:
            print(f"[{time.strftime('%F %T')}] login required: {e}")
            return
        except (PWTimeout, PWError, RuntimeError, requests.RequestException) as e:
            print(f"[{time.strftime('%F %T')}] failed: {e}")
            if not args.loop:
                raise
            time.sleep(300)  # retry in 5 min on failure
            continue
        if not args.loop:
            break
        time.sleep(INTERVAL_SECONDS)


if __name__ == "__main__":
    main()