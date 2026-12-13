"""Instant IndexNow URL submitter for Gift Vault Pro (Bing & partner search engines)."""

from __future__ import annotations

import argparse
import json
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path


HOST = "giftvaultpro.netlify.app"
INDEXNOW_KEY = "47af6486261d4d1e8439386145c54381"
KEY_LOCATION = f"https://{HOST}/{INDEXNOW_KEY}.txt"
ENDPOINT = "https://api.indexnow.org/IndexNow"
SITEMAP_PATH = Path(__file__).resolve().parent / "dist" / "sitemap.xml"


def verify_key_hosted() -> bool:
    """Check if the IndexNow UTF-8 key file is live on Netlify."""
    req = urllib.request.Request(KEY_LOCATION, headers={"User-Agent": "GiftVaultPro-IndexNow/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            body = resp.read().decode("utf-8", errors="replace").strip()
            if resp.status == 200 and body == INDEXNOW_KEY:
                print(f"[OK] Key file verified live at {KEY_LOCATION}")
                return True
            print(f"[ERROR] Unexpected key file response ({resp.status}): {body!r}")
            return False
    except urllib.error.HTTPError as e:
        print(f"[ERROR] Key file not reachable yet at {KEY_LOCATION} (HTTP {e.code}).")
        print("        Upload dist.zip to Netlify first, then run this script again.")
        return False
    except Exception as e:
        print(f"[ERROR] Could not check {KEY_LOCATION}: {e}")
        return False


def load_urls_from_sitemap(core_only: bool = False) -> list[str]:
    if not SITEMAP_PATH.exists():
        raise FileNotFoundError(f"Missing sitemap at {SITEMAP_PATH}. Run 'python generate.py' first.")
    tree = ET.parse(SITEMAP_PATH)
    urls = [el.text.strip() for el in tree.getroot().iter("{http://www.sitemaps.org/schemas/sitemap/0.9}loc") if el.text]
    if core_only:
        urls = [u for u in urls if "/articles/" not in u or "-why-free-" in u or "-how-to-redeem-" in u]
    return urls


def submit_batch(url_list: list[str]) -> int:
    payload = {
        "host": HOST,
        "key": INDEXNOW_KEY,
        "keyLocation": KEY_LOCATION,
        "urlList": url_list,
    }
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        ENDPOINT,
        data=data,
        method="POST",
        headers={"Content-Type": "application/json; charset=utf-8", "User-Agent": "GiftVaultPro-IndexNow/1.0"},
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            print(f"[OK] Submitted {len(url_list)} URLs -> HTTP {resp.status} {resp.reason}")
            return resp.status
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")
        print(f"[ERROR] IndexNow rejected batch ({len(url_list)} URLs) -> HTTP {e.code}: {body}")
        return e.code


def main() -> int:
    parser = argparse.ArgumentParser(description="Submit Gift Vault Pro URLs to IndexNow.")
    parser.add_argument("--core-only", action="store_true", help="Submit homepage, core pages, and pillar guides only.")
    parser.add_argument("--batch-size", type=int, default=200, help="URLs per IndexNow POST request (max 10000).")
    parser.add_argument("--skip-check", action="store_true", help="Skip checking if the key txt file is live first.")
    args = parser.parse_args()

    if not args.skip_check and not verify_key_hosted():
        return 1

    urls = load_urls_from_sitemap(core_only=args.core_only)
    print(f"Loaded {len(urls)} URLs from {SITEMAP_PATH}")

    for i in range(0, len(urls), args.batch_size):
        batch = urls[i : i + args.batch_size]
        status = submit_batch(batch)
        if status not in (200, 202):
            return 1

    print("All IndexNow submissions completed successfully!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
