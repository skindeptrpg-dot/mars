"""Rebrand script: Replace all GiftCardHub references with Gift Vault Pro"""
import os

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Files to update
files_to_update = [
    os.path.join(BASE_DIR, 'generate.py'),
    os.path.join(BASE_DIR, 'src', 'templates', 'base.html'),
    os.path.join(BASE_DIR, 'src', 'templates', 'index.html'),
]

# Replacements in order (most specific first to avoid partial matches)
replacements = [
    # Domain URLs
    ('https://giftcardhub.online', 'https://giftvaultpro.netlify.app'),
    ('giftcardhub.online', 'giftvaultpro.netlify.app'),
    # Brand name variations
    ('GiftCardHub', 'Gift Vault Pro'),
    ('GiftCard<span>Hub</span>', 'Gift Vault<span>Pro</span>'),
    # Email addresses
    ('support@giftvaultpro.netlify.app', 'support@giftvaultpro.com'),
    ('privacy@giftvaultpro.netlify.app', 'privacy@giftvaultpro.com'),
    ('dmca@giftvaultpro.netlify.app', 'dmca@giftvaultpro.com'),
    ('partnerships@giftvaultpro.netlify.app', 'partnerships@giftvaultpro.com'),
]

total_changes = 0

for filepath in files_to_update:
    if not os.path.exists(filepath):
        print(f"  SKIP (not found): {filepath}")
        continue
    
    with open(filepath, 'r', encoding='utf-8') as f:
        content = f.read()
    
    file_changes = 0
    for old, new in replacements:
        count = content.count(old)
        if count > 0:
            content = content.replace(old, new)
            file_changes += count
    
    if file_changes > 0:
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(content)
        print(f"  Updated: {os.path.basename(filepath)} ({file_changes} replacements)")
        total_changes += file_changes
    else:
        print(f"  No changes: {os.path.basename(filepath)}")

print(f"\nTotal replacements: {total_changes}")
