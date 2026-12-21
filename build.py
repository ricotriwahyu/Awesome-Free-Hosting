"""Validate the editorial catalog and render the downloadable directory."""
import argparse
import csv
import json
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime, timedelta, timezone
from http.client import HTTPException
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

SITE = Path('site')
HOME = 'https://ricotriwahyu.github.io/Awesome-Free-Hosting/'
REPO = 'https://github.com/ricotriwahyu/Awesome-Free-Hosting'
GROUPS = ('Hosting', 'Domains', 'DNS & email', 'Data & storage')
ACCESS = ('Ongoing', 'Conditional', 'Student', 'Promotion', 'Trial', 'Bundle')
FIELDS = 'name group category access card custom address limit terms url icon color reviewed'.split()


def validate(rows, today):
    names = set()
    for n, r in enumerate(rows, 2):
        if set(r) != set(FIELDS) or any(not v or v.strip() != v or v[0] in '=+-@' or '\n' in v or '|' in v for v in r.values()):
            raise ValueError(f'Invalid fields on line {n}')
        if r['name'].casefold() in names:
            raise ValueError(f'Duplicate entry on line {n}')
        names.add(r['name'].casefold())
        url = urlsplit(r['url'])
        if (url.scheme != 'https' or not url.hostname or url.username or url.port or
                not re.fullmatch(r'[a-zA-Z0-9.-]+',url.netloc) or '.' not in url.hostname or
                url.hostname.endswith(('.local', '.internal', '.localhost')) or url.hostname[-1].isdigit()):
            raise ValueError(f'Use a public HTTPS source on line {n}')
        if (r['group'] not in GROUPS or r['access'] not in ACCESS or r['card'] not in ('No','Required','Unknown')
                or r['custom'] not in ('Yes','No','Unknown','N/A') or not re.fullmatch('[a-f0-9]{6}',r['color'])
                or not re.fullmatch('[a-z0-9-]+',r['icon']) or datetime.strptime(r['reviewed'],'%Y-%m-%d').date() > today):
            raise ValueError(f'Invalid metadata on line {n}')
        if (r['group'] == 'Hosting') != (r['custom'] != 'N/A'):
            raise ValueError(f'Custom domain field applies to hosting only: line {n}')
    if not names:
        raise ValueError('Empty catalog')


def probe(url):
    try:
        req = Request(url,headers={'User-Agent':f'Awesome-Free-Hosting/1.0 (+{REPO})'})
        with urlopen(req,timeout=15) as response:
            return response.status
    except HTTPError as err:
        err.close()
        return err.code
    except (OSError, HTTPException, ValueError):
        return 0


def refresh(rows, old, day, online):
    history = {r['url']:r for r in old.get('items',[])}
    urls = sorted({r['url'] for r in rows})
    codes = {}
    if online:
        with ThreadPoolExecutor(max_workers=6) as pool:
            codes = dict(zip(urls,pool.map(probe,urls)))
        if not any(200 <= status < 300 for status in codes.values()):
            raise RuntimeError('No sources responded successfully. Previous snapshot retained.')
    for r in rows:
        prior = history.get(r['url'],{})
        r['status'] = codes.get(r['url'],prior.get('status'))
        r['checked'] = day if online else prior.get('checked')
        r['lastReachable'] = day if online and 200 <= r['status'] < 300 else prior.get('lastReachable')
        r['added'] = next((p['added'] for p in old.get('items',[]) if p['name']==r['name']),day)
        if not (SITE / 'assets' / (r['icon']+'.svg')).is_file():
            r['icon'] = ''
        if r['status'] in (404,410):
            print('::warning::Review missing source:',r['url'])
    return rows


def publish(rows, old, day):
    removed = {r['name']:r for r in old.get('removed', [])}
    for r in old.get('items',[]):
        removed.setdefault(r['name'],{'name':r['name'],'date':day})
    for r in rows:
        removed.pop(r['name'],None)
    snapshot = dict(date=day,items=rows,removed=list(removed.values()))
    (SITE/'directory.json').write_text(json.dumps(snapshot,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    with (SITE/'directory.csv').open('w',encoding='utf-8',newline='') as target:
        writer = csv.DictWriter(target,fieldnames=rows[0].keys(),lineterminator='\n')
        writer.writeheader()
        writer.writerows(rows)
    categories = set(r['category'] for r in rows)
    lines = ['# Awesome Free Hosting + Domains','',
        f'**[Browse HostAtlas]({HOME})** · [Hosting]({HOME}?group=Hosting) · [Domain offers]({HOME}?group=Domains) · [Name preview]({HOME}#names) · [Setup guides]({HOME}#guides) · [Suggest a resource]({REPO}/issues/new?template=listing.yml)','',
        f'{len(rows)} listings across {len(categories)} categories. Compare up to three options, save a shortlist, and download renewal reminders without creating an account.', '',
        '![HostAtlas directory preview](preview.png)','',
        f'[JSON](site/directory.json) · [CSV](site/directory.csv) · [Markdown]({HOME}directory.md) · [Daily checks]({REPO}/actions/workflows/publish.yml) · Snapshot: {day} UTC','',
        f'**Quick filters:** [No card]({HOME}?cardless=1) · [VPS & cloud]({HOME}?category=VPS+%26+cloud&ongoing=1) · [Indonesia]({HOME}?q=Indonesia&bundles=1) · [Student benefits]({HOME}?offer=Student) · [Free subdomains]({HOME}?category=Subdomains) · [Custom domain support]({HOME}?custom=1)', '',
        '## How to read this list','',
        '- **Ongoing** means a free allowance without a stated trial end. Usage caps, inactivity rules, paid overages or billing verification can apply.',
        '- **Conditional** and **Student** offers require eligibility or verification. **Promotions** have a selection process. **Trials** expire. **Bundles** require a purchase and are excluded from the default website view.',
        '- A subdomain is controlled by the parent owner. DNS hosting manages records for a name you already control. Neither is a free top-level registration.',
        '- Card policy is shown as unknown when unconfirmed. The daily link check tests the source page, not signup, inventory, renewal pricing or uptime. Last editorial review dates are in the exports.', '']
    for group in GROUPS:
        lines.extend([f'## {group}', ''])
        for category in dict.fromkeys(r['category'] for r in rows if r['group']==group):
            lines.extend([f'### {category}', '', '| Provider | Access | Free allowance or condition | Card | Address or service |','| --- | --- | --- | --- | --- |'])
            for r in rows:
                if r['group']==group and r['category']==category:
                    lines.append('| [{name}]({url}) | {access} | {limit} | {card} | {address} |'.format(**r))
            lines.append('')
    if removed:
        lines.extend(['## Removed listings', '']+[f"- {r['name']} · {r['date']}" for r in removed.values()]+[''])
    lines.extend(['## Contribute','', 'Use the issue form or submit a pull request editing `resources.tsv`. Include a direct official source, exact limits, payment requirements and renewal terms. No referral links. Remove discontinued entries from the TSV; the build records removals.', '',
        '## Run locally','', 'Use Python 3.11 or later, with no runtime dependencies. Run these commands from the repository root:', '', '```sh','python -m unittest -v','python build.py','python -m http.server 8000 --directory site','```','',
        'Open http://localhost:8000. Run `python build.py --check` for online source checks. `python assets.py` downloads optional icons and fonts. `python verify.py` runs optional browser checks with Playwright and Chrome. GitHub Actions publishes `site/` to Pages daily at 03:27 UTC and on pushes to main.','',
        'Code: MIT. Brand marks belong to their owners. Icons: [Simple Icons](https://simpleicons.org/). Inter and Space Grotesk font licenses are bundled in `site/assets`.',''])
    text = '\n'.join(lines)
    Path('README.md').write_text(text,encoding='utf-8')
    (SITE/'directory.md').write_text(text.replace('![HostAtlas directory preview](preview.png)','').replace('](site/',']('+HOME),encoding='utf-8')
    print(f'{len(rows)} entries, {len(categories)} categories, {len({r["url"] for r in rows})} unique sources')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--check',action='store_true')
    args = parser.parse_args()
    day = datetime.now(UTC).date()
    with open('resources.tsv',encoding='utf-8',newline='') as f:
        rows = list(csv.DictReader(f,delimiter='\t'))
    # Editorial dates follow the maintainer's local calendar in Jakarta.
    validate(rows,datetime.now(timezone(timedelta(hours=7))).date())
    path = SITE/'directory.json'
    old = json.loads(path.read_text(encoding='utf-8')) if path.exists() else {}
    publish(refresh(rows,old,day.isoformat(),args.check),old,day.isoformat())
