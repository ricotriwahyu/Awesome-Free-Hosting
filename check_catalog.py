"""Offline checks for directory submissions, before any source links are visited."""
import csv
import re
import unicodedata
from urllib.parse import unquote, urlsplit


def normalized(text):
    return ' '.join(unicodedata.normalize('NFKC', text).casefold().split())


def check(source):
    reader = csv.DictReader(source, delimiter='\t', strict=True)
    expected = 'name group category access card custom address limit terms url icon color reviewed'.split()
    if reader.fieldnames != expected:
        raise ValueError('Keep the original resources.tsv header, column order and tabs.')
    names, sources = {}, {}
    for row in reader:
        line = reader.line_num
        if None in row or any(not v or v.strip() != v or v.startswith(('=', '+', '-', '@'))
                              or any(ch in v for ch in '\n\r\t|<>') for v in row.values()):
            raise ValueError(f'Line {line}: fill every field, including icon; avoid formulas, markup and extra columns.')
        name = normalized(row['name'])
        if name in names:
            raise ValueError(f'Line {line}: duplicate name from line {names[name]}.')
        names[name] = line
        url = urlsplit(row['url'])
        if (url.scheme != 'https' or not url.hostname or url.username is not None or
                not re.fullmatch(r'[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}', url.netloc) or
                url.hostname.endswith(('.local', '.internal', '.localhost')) or
                any(ch in row['url'] for ch in ' ()\\') or any(ch in row['name'] for ch in '[]')):
            raise ValueError(f'Line {line}: use a direct public HTTPS source and plain-text name.')
        if url.query or re.search(r'/(?:ref|refer|invite|affiliate|referral|r)(?:/|$)', unquote(url.path), re.I):
            raise ValueError(f'Line {line}: use a canonical URL without query parameters, invites or referral paths.')
        # A pricing page can legitimately describe several services (e.g. Aiven).
        key = (url.hostname.removeprefix('www.'), url.path.rstrip('/'), normalized(row['limit']), normalized(row['address']))
        if key in sources:
            raise ValueError(f'Line {line}: duplicate source from line {sources[key]}. Update the existing entry.')
        sources[key] = line
    if not names:
        raise ValueError('The catalog must contain at least one entry.')


if __name__ == '__main__':
    with open('resources.tsv', encoding='utf-8', newline='') as source:
        check(source)
