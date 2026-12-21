"""Refresh the optional brand glyphs and local typefaces used by the site."""

import csv
import re
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import urlopen

assets = Path('site/assets')
assets.mkdir(parents=True, exist_ok=True)


def icon(slug):
    if (assets / f'{slug}.svg').exists():
        return
    if not re.fullmatch('[a-z0-9-]+', slug):
        return
    try:
        with urlopen(f'https://cdn.jsdelivr.net/npm/simple-icons@latest/icons/{slug}.svg', timeout=15) as response:
            path = re.search(r'<path d="([a-zA-Z0-9 +.,-]+)"', response.read().decode())
        if not path:
            raise ValueError(slug)
        svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="{path[1]}"/></svg>'
        (assets / f'{slug}.svg').write_text(svg, encoding='utf-8')
    except (OSError, ValueError):
        print('Using initials:', slug)


if __name__ == '__main__':
    for family in ('inter', 'space-grotesk'):
        base = f'https://cdn.jsdelivr.net/npm/@fontsource-variable/{family}@5/'
        for source, ext in [(f'files/{family}-latin-wght-normal.woff2', 'woff2'), ('LICENSE', 'txt')]:
            with urlopen(base + source, timeout=20) as response:
                (assets / f'{family}.{ext}').write_bytes(response.read())
    with open('resources.tsv', encoding='utf-8') as source, ThreadPoolExecutor(6) as pool:
        list(pool.map(icon, {r['icon'] for r in csv.DictReader(source, delimiter='\t')}))
