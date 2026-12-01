#!/usr/bin/env python3
"""R02 UI: homepage times + snapshot diff + mobile path find→diff→source→brief→back.
Usage: python3 tests/r02_ui_test.py [file_or_http_url]
"""
import json, os, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
DEFAULT = (ROOT / 'app' / 'index.html').as_uri()
URL = sys.argv[1] if len(sys.argv) > 1 else DEFAULT
OUT = ROOT / 'tests' / 'results'
SHOTS = OUT / 'screenshots'
OUT.mkdir(parents=True, exist_ok=True)
SHOTS.mkdir(parents=True, exist_ok=True)
LOG = []

def rec(name, inp, expected, actual, ok):
    LOG.append({'test': name, 'input': inp, 'expected': expected, 'actual': actual, 'status': 'PASS' if ok else 'FAIL'})
    print(('PASS' if ok else 'FAIL'), name, '|', actual[:200] if isinstance(actual, str) else actual)
    return ok

def chrome(p):
    exe = os.environ.get('CHROME_PATH') or '/usr/bin/google-chrome' if Path('/usr/bin/google-chrome').exists() else None
    if not exe:
        for c in ['/usr/bin/chromium', '/usr/bin/chromium-browser']:
            if Path(c).exists():
                exe = c; break
    return p.chromium.launch(executable_path=exe, args=['--no-sandbox']) if exe else p.chromium.launch()

def main():
    all_ok = True
    with sync_playwright() as p:
        b = chrome(p)
        # anonymous mobile viewport, no storage state
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='zh-CN')
        pg = ctx.new_page()
        pg.goto(URL + ('#/' if '#' not in URL else ''), wait_until='domcontentloaded')
        pg.wait_for_selector('#h-diff', timeout=15000)
        body = pg.inner_text('body')
        all_ok &= rec('mobile-times', 'open homepage 390px', 'shows 实际发布时间 / 资料截止 / 最近完整核查 / 仍有缺口', body[:400],
                      '实际发布时间' in body and '资料截止时间' in body and '最近完整核查' in body and '仍有缺口的范围' in body)
        all_ok &= rec('mobile-worth', 'homepage lead', '今天最值得看 + DEA 远程医疗', body[:800],
                      '今天最值得看' in body and ('Telemedicine' in body or '远程' in body or 'TELEMED' in body or 'Special Registration' in body or '特殊登记' in body))
        all_ok &= rec('mobile-diff', 'snapshot diff section', '相对 R01 07:00 快照改了什么 and 新增 5', body,
                      '相对 R01 07:00 快照改了什么' in body and '新增 5' in body)
        pg.screenshot(path=str(SHOTS / 'r02_mobile_home.png'), full_page=False)

        # find event via the diff list or explore
        # click the DEA event link
        href = pg.evaluate('''() => {
          const a = [...document.querySelectorAll('a')].find(x => /TELEMED|远程医疗|Special Registrations for Telemedicine/i.test(x.textContent+x.href));
          return a ? a.getAttribute('href') : null;
        }''')
        all_ok &= rec('find-event', 'locate DEA telemedicine event from home', 'hash link to event', str(href), bool(href))
        if href:
            pg.click(f'a[href="{href}"]')
        else:
            pg.goto(URL.split('#')[0] + '#/event/EVT-20261130-DEA-TELEMED-SPECIAL-REG')
        pg.wait_for_selector('#detail-title', timeout=15000)
        pg.wait_for_selector('ol.chain')
        det = pg.locator('ol.chain').text_content() or ''
        has_prior = '变化前' in det or '此前' in det or 'prior' in det.lower() or '先前' in det or '原来' in det or '修订前' in det or '原状态' in det or '变化前状态' in det
        # R01 used prior_state / delta labels
        has_delta = '变化' in det or 'delta' in det.lower() or '此次' in det or '终版' in det
        all_ok &= rec('old-new-diff', 'event detail prior/delta', 'shows 此前状态 and 本次差异', (det or '')[:800], '此前状态' in det and '本次差异' in det)

        # open original source (external link)
        src = pg.evaluate('''() => {
          const b = [...document.querySelectorAll('a[href^="http"]')].find(x => /federalregister|govinfo|deadiversion|justice.gov|cms.gov|fda.gov/i.test(x.href));
          return b ? {href:b.href, text:b.textContent.trim().slice(0,80)} : null;
        }''')
        all_ok &= rec('open-source', 'original official link present', 'federalregister or agency URL', str(src), bool(src and 'http' in src['href']))
        # do not actually leave the origin for the test of add-to-brief; record the URL
        if src:
            Path(OUT / 'opened_source_url.txt').write_text(src['href'] + '\n', encoding='utf-8')

        # add to brief
        pg.wait_for_selector('#add-brief')
        pg.click('#add-brief')
        pg.wait_for_function("document.getElementById('added-flag') && document.getElementById('added-flag').textContent.length > 0")
        flag = pg.inner_text('#added-flag')
        all_ok &= rec('add-brief', 'click 加入简报', 'flag says 已加入', flag, '已加入' in flag)

        # back to list (home or explore)
        pg.click('#back-link')
        pg.wait_for_selector('#h-diff, #match-count', timeout=10000)
        all_ok &= rec('back-to-list', 'back from detail', 'homepage or explore list visible', pg.evaluate('location.hash'),
                      pg.locator('#h-diff, #match-count').count() > 0)

        # brief page has the item
        pg.evaluate('location.hash = "#/brief"')
        pg.wait_for_selector('#b-text', timeout=10000)
        bt = pg.inner_text('main')
        all_ok &= rec('brief-has-item', 'open 我的简报', 'contains the DEA event id or title', bt[:500], 'EVT-20261130-DEA-TELEMED-SPECIAL-REG' in bt or 'Special Registration' in bt or '远程医疗' in bt)

        # anonymous cannot modify published data: no write API, POST not used
        leaked = pg.evaluate('''() => {
          return {
            fetchToNonLocal: false,
            hasFormAction: [...document.querySelectorAll('form')].some(f => f.action && !f.action.startsWith('file:') && !/#/.test(f.action)),
            canSeeEditCreds: /api[_-]?key|password|token|secret/i.test(document.documentElement.innerHTML) && /sk-|AKIA|Bearer [A-Za-z0-9]/.test(document.documentElement.innerHTML)
          };
        }''')
        # intercept
        posts = []
        pg.on('request', lambda r: posts.append(r.method + ' ' + r.url) if r.method in ('POST','PUT','PATCH','DELETE') else None)
        pg.reload(wait_until='domcontentloaded')
        time.sleep(0.5)
        all_ok &= rec('anon-no-write', 'reload brief; network write methods', 'no POST/PUT/PATCH/DELETE to origin', str(posts), len(posts)==0 and not leaked['hasFormAction'] and not leaked['canSeeEditCreds'])

        pg.screenshot(path=str(SHOTS / 'r02_mobile_brief.png'), full_page=False)
        b.close()
    (OUT / 'r02_ui_results.json').write_text(json.dumps(LOG, ensure_ascii=False, indent=2), encoding='utf-8')
    fails = [x for x in LOG if x['status']=='FAIL']
    print('SUMMARY', len(LOG)-len(fails), 'passed', len(fails), 'failed', 'URL=', URL)
    sys.exit(1 if fails else 0)

if __name__ == '__main__':
    main()
