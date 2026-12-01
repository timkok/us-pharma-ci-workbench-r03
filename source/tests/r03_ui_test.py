#!/usr/bin/env python3
"""R03 anonymous mobile path on local or public URL."""
import json, os, sys, time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[1]
URL = sys.argv[1] if len(sys.argv) > 1 else (ROOT / 'app' / 'index.html').as_uri()
OUT = ROOT / 'tests' / 'results'
OUT.mkdir(parents=True, exist_ok=True)
LOG=[]
def rec(name, inp, expected, actual, ok):
    LOG.append({'test':name,'input':inp,'expected':expected,'actual':str(actual)[:500],'status':'PASS' if ok else 'FAIL'})
    print(('PASS' if ok else 'FAIL'), name, '|', str(actual)[:180])
    return ok
def chrome(p):
    for c in ['/usr/bin/google-chrome','/usr/bin/chromium','/usr/bin/chromium-browser']:
        if Path(c).exists():
            return p.chromium.launch(executable_path=c, args=['--no-sandbox'])
    return p.chromium.launch()
def main():
    ok=True
    with sync_playwright() as p:
        b=chrome(p)
        ctx=b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale='zh-CN')
        pg=ctx.new_page()
        pg.goto(URL if '#' in URL else URL.rstrip('/')+'/#/', wait_until='domcontentloaded')
        pg.wait_for_selector('#h-q1', timeout=15000)
        body=pg.inner_text('body')
        ok &= rec('home-times', '390px home', 'publish/cutoff/full-check/gaps and which day', body,
                  '最近公开发布' in body and '14:45' in body and '已更新' in body)
        ok &= rec('q1-lead', '今天先看什么', 'UHC SDUB / Filkri or 专科药', body,
                  '今天先看什么' in body and ('Filkri' in body or '专科药' in body or 'SDUB' in body or 'Vegzelma' in body))
        ok &= rec('verify-link', '核对原文 button', 'opens official PDF page', 
                  pg.locator('#verify-original').get_attribute('href') if pg.locator('#verify-original').count() else '',
                  pg.locator('#verify-original').count()==1 and 'uhcprovider.com' in (pg.locator('#verify-original').get_attribute('href') or '') and '#page=2' in (pg.locator('#verify-original').get_attribute('href') or ''))
        pg.screenshot(path=str(OUT/'screenshots'/'r03_mobile_home.png'), full_page=False)
        # explore + filter, open, brief, back with filters
        pg.goto((URL.split('#')[0]) + '#/explore?channel=Commercial&q=Filkri')
        pg.wait_for_selector('#match-count', timeout=15000)
        if pg.locator('details.fwrap').count() and not pg.evaluate("document.querySelector('details.fwrap').open"):
            pg.locator('details.fwrap summary').tap()
        before=pg.inner_text('#match-count')
        h_before=pg.evaluate('location.hash')
        # prefer the SDUB event
        if pg.locator('a[href*="UHC-SDUB"]').count():
            pg.locator('a[href*="UHC-SDUB"]').first.click()
        else:
            pg.locator('article.result a.t').first.click()
        pg.wait_for_selector('#detail-title', timeout=15000)
        det=pg.locator('main').text_content() or ''
        ok &= rec('old-new', 'detail prior/delta', '此前/本次差异 or 日期五分', det,
                  ('此前状态' in det or '此前' in det) and ('本次差异' in det or '变化' in det))
        ok &= rec('dates-split', 'detail date fields', '公告日 or 最早可证明公开时间 or 首次收录', det[:400], '公告日' in det or '最早可证明的公开时间' in det or '首次收录' in det)
        hrefs=pg.eval_on_selector_all('a[href^="http"]', 'els => els.map(e => e.href)')
        official=any('uhcprovider.com' in h or 'federalregister.gov' in h or 'cms.gov' in h for h in hrefs)
        ok &= rec('open-source', 'official source present', 'uhc or FR or cms', str(hrefs[:5]), official)
        pg.click('#add-brief')
        pg.wait_for_function("document.getElementById('added-flag') && document.getElementById('added-flag').textContent.length>0")
        ok &= rec('add-brief', '加入简报', '已加入', pg.inner_text('#added-flag'), '已加入' in pg.inner_text('#added-flag'))
        pg.click('#back-link')
        pg.wait_for_selector('#match-count', timeout=10000)
        ok &= rec('back-filters', 'return to list', 'channel=Commercial preserved', pg.evaluate('location.hash')+' '+pg.inner_text('#match-count'),
                  'channel=Commercial' in pg.evaluate('location.hash') and pg.inner_text('#match-count')==before)
        posts=[]
        pg.on('request', lambda r: posts.append(r.method) if r.method in ('POST','PUT','PATCH','DELETE') else None)
        pg.reload(wait_until='domcontentloaded')
        time.sleep(0.3)
        ok &= rec('anon-no-write', 'no write methods', 'no POST/PUT/PATCH/DELETE', posts, posts==[])
        b.close()
    (OUT/'r03_ui_results.json').write_text(json.dumps(LOG, ensure_ascii=False, indent=2), encoding='utf-8')
    fails=[x for x in LOG if x['status']=='FAIL']
    print('SUMMARY', len(LOG)-len(fails), 'passed', len(fails), 'failed')
    sys.exit(1 if fails else 0)
if __name__=='__main__':
    Path(OUT/'screenshots').mkdir(parents=True, exist_ok=True)
    main()
