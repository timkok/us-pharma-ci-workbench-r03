"""Acceptance tests ④⑤ (+ UI checks for ①③) with headless Chrome via Python Playwright.
Run: python3 tests/ui_test.py   (needs: pip install playwright; a Chrome/Chromium; env CHROME=/path optional)"""
import json, os, re, sys, pathlib
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parents[1]
URL = (ROOT / 'app' / 'index.html').as_uri()
OUT = ROOT / 'tests' / 'results'; SHOTS = OUT / 'screens'; SHOTS.mkdir(parents=True, exist_ok=True)
EVENTS = json.load(open(ROOT / 'data' / 'export' / 'events.json'))
MASTERS = [e for e in EVENTS if e['record_kind'] == 'master']
LOG = []
def rec(t, inp, exp, act, ok):
    LOG.append({'test': t, 'input': inp, 'expected': exp, 'actual': act, 'status': 'PASS' if ok else 'FAIL'})
    print(('PASS ' if ok else 'FAIL ') + t + ' | ' + act)
def count_text(pg): return pg.inner_text('#match-count')
def n_results(pg): return pg.locator('article.result').count()

def launch(p):
    exe = os.environ.get('CHROME') or ('/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)
    return p.chromium.launch(executable_path=exe, args=['--no-sandbox']) if exe else p.chromium.launch()

with sync_playwright() as p:
    b = launch(p)
    ctx = b.new_context(viewport={'width': 1366, 'height': 900}, permissions=['clipboard-read', 'clipboard-write'])
    pg = ctx.new_page(); errors = []
    pg.on('pageerror', lambda e: errors.append(str(e)))
    # ---- ① UI: today zero state shows actual coverage
    pg.goto(URL + '#/'); pg.wait_for_selector('#h-today')
    today_card = pg.locator('#h-today').locator('xpath=..')
    txt = today_card.inner_text()
    today_ids = today_card.locator('a[href*="#/event/"]').evaluate_all('els => els.map(e => e.getAttribute("href"))')
    # 优先级列表也在同一卡片后半段，只检查“今日新发展”列表（第一个 ul）
    first_list = today_card.locator('ul.items').first
    list_hrefs = first_list.locator('a[href*="#/event/"]').evaluate_all('els => els.map(e => e.getAttribute("href"))') if first_list.count() else []
    has_telemed_in_today = any('TELEMED' in (h or '') for h in list_hrefs)
    rec('①UI 今日新发展', '首页（cutoff 12/1 11:30 ET）', '今日新发展列表不含 11/30 DEA 终规；12/1 事件可出现', txt[:160].replace('\n',' ') + f'；today_links={list_hrefs}',
        '① 今天先看什么' in txt and not has_telemed_in_today and ('没有经过核实的新发展' in txt or len(list_hrefs) >= 1))
    pg.screenshot(path=str(SHOTS / '01_home_desktop.png'), full_page=True)
    # ---- ③ UI: upcoming table labels
    up = pg.inner_text('#h-up >> xpath=..')
    rec('③UI 首页 90 天表', '首页 ③ 卡片', '含“今日生效：0 项”“提案”“已定案”“年度精度”', re.sub(r'\s+', ' ', up)[:120], '今日生效：0 项' in up and '提案' in up and '已定案' in up and '年度精度' in up)

    # ---- ④ combined filters
    exp_med = [e for e in MASTERS if 'Medicaid' in e['channels']]
    exp_med_a = [e for e in exp_med if e['evidence_level'] == 'A']
    pg.goto(URL + '#/explore'); pg.wait_for_selector('#match-count')
    rec('④a 初始计数', '#/explore 无条件', f'匹配 {len(MASTERS)} / {len(MASTERS)}', count_text(pg), count_text(pg) == f'匹配 {len(MASTERS)} / {len(MASTERS)} 个主事件' and n_results(pg) == len(MASTERS))
    pg.select_option('#f-channel', 'Medicaid'); pg.wait_for_function("(location.hash.includes('channel=Medicaid')) && document.body.getAttribute('data-rendered') === location.hash")
    pg.select_option('#f-evidence', 'A'); pg.wait_for_function("(location.hash.includes('evidence=A')) && document.body.getAttribute('data-rendered') === location.hash")
    ct = count_text(pg)
    chips = pg.locator('.chip').all_inner_texts()
    rec('④b 组合筛选计数', '渠道=Medicaid + 证据=A', f'匹配 {len(exp_med_a)}（独立按 events.json 计算），结果卡片数一致，条件芯片 2 个，排序依据可见',
        f'{ct}；卡片 {n_results(pg)}；芯片 {len(chips)}；{pg.inner_text("#sort-reason")[:30]}',
        ct.startswith(f'匹配 {len(exp_med_a)} /') and n_results(pg) == len(exp_med_a) and len(chips) == 2 and '排序依据' in pg.inner_text('#sort-reason'))
    opt = pg.locator('#f-evidence option[value="B"]').inner_text()
    exp_b = len([e for e in exp_med if e['evidence_level'] == 'B'])
    rec('④c 下拉选项计数', '在 Medicaid 条件下看“证据强度”选项', f'B 选项显示（{exp_b}）', opt, opt.endswith(f'（{exp_b}）'))
    pg.fill('#f-q', 'Eliquis'); pg.press('#f-q', 'Enter'); pg.wait_for_function("(location.hash.includes('q=Eliquis')) && document.body.getAttribute('data-rendered') === location.hash")
    zr = pg.locator('#zero-results')
    rec('④d 零结果', '再加关键词 Eliquis（Eliquis 属 Medicare，不属 Medicaid）', '匹配 0，显示零结果提示与清除按钮', count_text(pg) + '；' + (zr.inner_text()[:30] if zr.count() else '无提示'), count_text(pg).startswith('匹配 0 /') and zr.count() == 1)
    pg.screenshot(path=str(SHOTS / '02_zero_results.png'), full_page=True)
    pg.click('#f-clear'); pg.wait_for_function("(location.hash === '#/explore') && document.body.getAttribute('data-rendered') === location.hash")
    rec('④e 清除', '点击“清除全部条件”', f'恢复 {len(MASTERS)}，关键词与下拉清空', count_text(pg) + f'；q="{pg.input_value("#f-q")}"；channel="{pg.input_value("#f-channel")}"',
        count_text(pg).startswith(f'匹配 {len(MASTERS)} /') and pg.input_value('#f-q') == '' and pg.input_value('#f-channel') == '')
    pg.select_option('#f-topic', 'pricing_reimbursement'); pg.wait_for_function("(location.hash.includes('topic=')) && document.body.getAttribute('data-rendered') === location.hash")
    pg.select_option('#f-status', 'final'); pg.wait_for_function("(location.hash.includes('status=final')) && document.body.getAttribute('data-rendered') === location.hash")
    before = count_text(pg); h_before = pg.evaluate('location.hash')
    first_title = pg.locator('article.result a.t').first.inner_text()
    pg.locator('article.result a.t').first.click(); pg.wait_for_selector('#detail-title')
    det = pg.inner_text('#detail-title')
    pg.click('#back-link'); pg.wait_for_selector('#match-count')
    rec('④f 打开详情并返回', f'主题=pricing_reimbursement + 状态=final → 打开第 1 条 → 返回', '详情标题正确；返回后 URL、下拉值和计数保持',
        f'详情“{det[:20]}…”；返回 {count_text(pg)}；topic={pg.input_value("#f-topic")} status={pg.input_value("#f-status")}',
        det == first_title and count_text(pg) == before and pg.evaluate('location.hash') == h_before and pg.input_value('#f-topic') == 'pricing_reimbursement' and pg.input_value('#f-status') == 'final')
    pg.go_back(); pg.wait_for_selector('#detail-title'); pg.go_back(); pg.wait_for_selector('#match-count')
    rec('④g 浏览器后退', '详情页 → 浏览器后退键', '回到筛选结果且条件保持', count_text(pg), count_text(pg) == before)

    # keyboard-only path
    kb = ctx.new_page(); kb.goto(URL + '#/'); kb.wait_for_selector('#h-today')
    kb.keyboard.press('Tab'); first = kb.evaluate('document.activeElement.textContent')
    steps = []
    for _ in range(6):
        kb.keyboard.press('Tab')
        if kb.evaluate('document.activeElement.getAttribute("data-nav")') == 'explore': break
    kb.keyboard.press('Enter'); kb.wait_for_selector('#f-q'); steps.append('Tab→导航“筛选全部事件”→Enter')
    for _ in range(40):
        kb.keyboard.press('Tab')
        if kb.evaluate('document.activeElement.id') == 'f-q': break
    kb.keyboard.type('340B'); kb.keyboard.press('Enter'); kb.wait_for_function("(location.hash.includes('q=340B')) && document.body.getAttribute('data-rendered') === location.hash"); steps.append('Tab→关键词输入 340B→Enter')
    kb.wait_for_timeout(100)
    focus_after = kb.evaluate('document.activeElement.id')
    n340 = count_text(kb)
    for _ in range(60):
        kb.keyboard.press('Tab')
        if kb.evaluate("document.activeElement.classList.contains('t')"): break
    kb_title = kb.evaluate('document.activeElement.textContent')
    kb.keyboard.press('Enter'); kb.wait_for_selector('#detail-title'); steps.append('Tab→第 1 条结果→Enter')
    focused_h1 = kb.evaluate("document.activeElement.id")
    kb.keyboard.press('Shift+Tab'); on_back = kb.evaluate("document.activeElement.id")
    kb.keyboard.press('Enter'); kb.wait_for_selector('#match-count'); steps.append('Shift+Tab→返回→Enter')
    vis = kb.evaluate("getComputedStyle(document.activeElement).outlineStyle")
    rec('④h 纯键盘关键路径', ' / '.join(steps), '每步可达；详情标题获焦；返回后关键词 340B 与计数保持',
        f'跳转链接“{first}”；输入后焦点 {focus_after}；{n340}；打开“{kb_title[:18]}…”；详情焦点 {focused_h1}；Shift+Tab 到 {on_back}；返回 {count_text(kb)} q={kb.input_value("#f-q")}',
        first == '跳到主要内容' and focus_after == 'f-q' and focused_h1 == 'detail-title' and on_back == 'back-link' and count_text(kb) == n340 and kb.input_value('#f-q') == '340B')
    kb.screenshot(path=str(SHOTS / '03_keyboard_back.png'))
    kb.close()

    # mobile width
    mctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    m = mctx.new_page(); m.goto(URL + '#/'); m.wait_for_selector('#h-today')
    ov_home = m.evaluate('document.documentElement.scrollWidth')
    m.screenshot(path=str(SHOTS / '04_mobile_home.png'), full_page=False)
    m.goto(URL + '#/explore'); m.wait_for_selector('details.fwrap summary')
    collapsed = m.evaluate("!document.querySelector('details.fwrap').open")
    m.locator('details.fwrap summary').tap()
    m.select_option('#f-channel', 'Medicaid'); m.wait_for_function("(location.hash.includes('channel=Medicaid')) && document.body.getAttribute('data-rendered') === location.hash")
    mc = count_text(m)
    m.screenshot(path=str(SHOTS / '05_mobile_filter.png'), full_page=False)
    m.locator('article.result a.t').first.tap(); m.wait_for_selector('#detail-title')
    ov_det = m.evaluate('document.documentElement.scrollWidth')
    m.screenshot(path=str(SHOTS / '06_mobile_detail.png'), full_page=False)
    m.locator('#back-link').tap(); m.wait_for_selector('#match-count')
    rec('④i 移动端 390px 关键路径', '390×844 触屏：首页→筛选 Medicaid→点开详情→返回', '筛选面板默认折叠、可展开；无横向溢出；计数与条件保持',
        f'默认折叠={collapsed}；首页 scrollWidth {ov_home}；详情 scrollWidth {ov_det}；筛选 {mc} → 返回 {count_text(m)}；channel={m.input_value("#f-channel")}',
        collapsed and ov_home <= 392 and ov_det <= 392 and count_text(m) == mc and m.input_value('#f-channel') == 'Medicaid')
    mctx.close()

    # ---- ⑤ real event: discover → explain → locate → brief
    pg.goto(URL + '#/'); pg.wait_for_selector('#h-7d')
    card = pg.locator('#h-7d >> xpath=..')
    link = card.locator('a', has_text='CMS 更新 MFP 数据文件').first
    found = link.count() == 1
    cat_ok = '新进展（' in card.inner_text()
    link.click(); pg.wait_for_selector('#detail-title')
    rec('⑤a 发现变化', '首页 ② 过去 7 天 → 新进展', '能看到 “CMS 更新 MFP 数据文件（2026-11-25）” 并点开', f'找到={found}；新进展分组={cat_ok}；打开 {pg.inner_text("#detail-title")[:30]}', found and 'MFP' in pg.inner_text('#detail-title'))
    chain = pg.inner_text('.chain'); mis = pg.inner_text('#misread')
    rec('⑤b 解释影响', '详情分析链 + 误读提示', '六步齐全；误读点 = deselected 仍适用到 2027-12-31 / 2027 价格不是原 MFP',
        f'步骤数 {pg.locator(".chain li").count()}；误读：{mis[:70]}', pg.locator('.chain li').count() == 6 and '2027-12-31' in mis and 'deselected' in mis and '商业含义' in chain)
    claims = pg.inner_text('#claims')
    hrefs = pg.eval_on_selector_all('#claims a', 'els => els.map(e => e.href)')
    rec('⑤c 定位原文', '证据句表', '事实句含 Eliquis $237.25 / $245.23，并有 CMS 原文链接和定位', f'含 237.25={"237.25" in claims}；245.23={"245.23" in claims}；CMS 链接 {sum("cms.gov" in h for h in hrefs)} 个；定位样例：{pg.locator("#claims .why").first.inner_text()[:50]}',
        '237.25' in claims and '245.23' in claims and any('cms.gov' in h for h in hrefs) and '定位' in claims)
    pg.screenshot(path=str(SHOTS / '07_real_event_detail.png'), full_page=True)
    ex = pg.input_value('#exp-text')
    pg.click('#exp-copy'); pg.wait_for_function("document.getElementById('copy-status').textContent.length > 0")
    clip = pg.evaluate('navigator.clipboard.readText()')
    pg.click('#exp-mba'); mba = pg.input_value('#exp-text')
    pg.click('#exp-copy'); pg.wait_for_timeout(200); clip2 = pg.evaluate('navigator.clipboard.readText()')
    rec('⑤d 提取简报', '主管简报 → 复制；MBA 案例笔记 → 复制', '两种文本都含截止时间、日期、来源 URL；剪贴板内容与文本框一致',
        f'简报 {len(ex)} 字，剪贴板一致={clip == ex}；MBA {len(mba)} 字，剪贴板一致={clip2 == mba}；状态“{pg.inner_text("#copy-status")}”',
        clip == ex and clip2 == mba and '【主管简报】' in ex and '【MBA 案例笔记】' in mba and 'https://www.cms.gov' in ex and ('2026-12-01 11:30 ET' in mba or '2026-12-01 07:00 ET' in mba) and '讨论题' in mba)
    (OUT / 'demo_brief_exec.txt').write_text(ex, encoding='utf-8'); (OUT / 'demo_note_mba.txt').write_text(mba, encoding='utf-8')
    # ③ UI: month precision on a real event
    pg.goto(URL + '#/event/EVT-202611-NY-MEDICAID-PAD-REIMB'); pg.wait_for_selector('#detail-title')
    body = pg.inner_text('main')
    rec('③UI 月份精度详情', 'NY Medicaid PAD 事件', '徽章“月份/年度精度”，日期表精度=月份', '含徽章=' + str('月份/年度精度' in body) + '；含“2026-11”=' + str('2026-11' in body), '月份/年度精度' in body and '月份' in body)
    rec('JS 错误', '全部页面', '0 个 pageerror', str(errors), not errors)
    b.close()
json.dump(LOG, open(OUT / 'ui_results.json', 'w'), ensure_ascii=False, indent=1)
fails = [x for x in LOG if x['status'] != 'PASS']
print(f'{len(LOG) - len(fails)}/{len(LOG)} PASS'); sys.exit(1 if fails else 0)
