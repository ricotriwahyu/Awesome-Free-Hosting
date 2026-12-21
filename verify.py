"""Browser smoke checks. Optional dependencies: Playwright and Chrome."""
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass


items = json.loads(Path('site/directory.json').read_text(encoding='utf-8'))['items']
with ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory='site')) as server, sync_playwright() as p:
    Thread(target=server.serve_forever,daemon=True).start()
    browser = p.chromium.launch(channel='chrome')
    page = browser.new_page(viewport={'width':1440,'height':980})
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('response',lambda r:errors.append(r.url) if r.status>=400 else None)
    url = f'http://127.0.0.1:{server.server_port}/'
    page.goto(url,wait_until='networkidle')
    assert int(page.locator('#count').inner_text()) == sum(r['access']!='Bundle' for r in items), errors
    page.screenshot(path='preview.png')
    page.locator('.select').first.click()
    page.locator('#groups button[value=Domains]').click()
    page.locator('.select').first.click()
    page.locator('#compare').click()
    assert page.locator('dialog table a').count()==2
    page.keyboard.press('Escape')
    page.locator('#unpick').click()
    page.locator('#offer').select_option('Bundle')
    assert page.locator('article').count()==sum(r['access']=='Bundle' and r['group']=='Domains' for r in items)
    page.locator('.clear').first.click()
    page.locator('#cardless').check()
    page.locator('#custom').check()
    expected = sum(r['custom']=='Yes' and r['card']=='No' and r['access']!='Bundle' for r in items)
    page.reload(wait_until='networkidle')
    assert int(page.locator('#count').inner_text())==expected
    page.locator('#export').click()
    with page.expect_download() as event:
        page.locator('dialog a[download="hostatlas.json"]').click()
    assert len(json.loads(event.value.path().read_text(encoding='utf-8')))==expected
    page.keyboard.press('Escape')
    page.locator('.clear').first.click()
    page.keyboard.press('/')
    page.keyboard.type('No-IP')
    page.locator('.save').first.click()
    page.locator('.view').first.click()
    page.locator('dialog summary').click()
    page.locator('input[type=date]').fill('2030-08-19')
    with page.expect_download() as event:
        page.locator('dialog a[download]').click()
    assert 'DTSTART;VALUE=DATE:20300819' in event.value.path().read_text()
    page.keyboard.press('Escape')
    page.reload(wait_until='networkidle')
    page.locator('#saved').click()
    assert page.locator('article').count()==1
    page.goto(url+'?listing=No-IP',wait_until='networkidle')
    assert page.locator('dialog').is_visible()
    page.keyboard.press('Escape')
    page.goto(url,wait_until='networkidle')
    for width in (320,390,640,768,1024,1280):
        page.set_viewport_size({'width':width,'height':880})
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
    page.set_viewport_size({'width':390,'height':850})
    page.locator('#toggle').click()
    page.locator('#categories button[value=Registrations]').click()
    assert page.locator('article').count()==sum(r['category']=='Registrations' for r in items)
    page.locator('#guideList button').first.click()
    assert page.locator('dialog li').count()==3
    page.keyboard.press('Escape')
    page.locator('#label').fill('Example-123')
    assert page.locator('#suggestions a').count()==12
    assert 'example-123.is-a.dev' in page.locator('#suggestions a').first.inner_text()
    page.locator('#label').fill('bad.name')
    assert page.locator('#suggestions a').count()==0
    assert not errors, errors
    browser.close()
    server.shutdown()
    print('Browser checks passed')
