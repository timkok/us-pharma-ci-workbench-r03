# -*- coding: utf-8 -*-
"""Assemble the two REAL research batches for run R01 (no mock data). Run: python3 scripts/build_seed_batches.py"""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from seed_part1_sources import sources
from seed_part2_events_a import D, C, events
import seed_part3_events_b, seed_part4_events_c  # noqa: F401  (register events)

updates = [
 dict(op='upsert_event', event=dict(
   event_id='UPD-20261125-CMS-CY2028-MAPD-P2-FR', record_kind='update', master_event_id='EVT-20261120-CMS-CY2028-MAPD-P2',
   title='CY2028 MA/Part D 拟议规则在 Federal Register 正式刊载：评论截止日确定为 2027-01-19 5 p.m. ET（91 FR 76314，共 274 页）',
   title_en='FR publication of CMS-4214-P2', agency='Federal Register / CMS', jurisdiction='Federal', policy_status='proposed', development_type='fr_publication',
   event_date='2026-11-20', event_date_precision='day', change_date='2026-11-25', change_type='procedural_deadline_fixed',
   dates=[D('fr_publication','2026-11-25',label='FR 刊载'), D('comment_close','2027-01-19',label='评论截止 5 p.m. ET',time='17:00 ET')],
   topics=['regulatory','market_access'], channels=['Medicare Part D','Medicare Advantage'], benefit=['pharmacy','medical'], stakeholders=['Part D sponsor / PBM','Manufacturer','Market access / Contracting'],
   evidence_level='A', impact=4, urgency=4,
   summary='正式文本与页码（91 FR 76314 起）确定，评论期从 FR 刊载日起算，截止 2027-01-19 5 p.m. ET；内容与 11/20 CMS 发布的拟议规则一致。',
   prior_state='11/20 CMS 已通过 fact sheet/新闻稿发布拟议内容；本次没有核对 fact sheet 是否已写明截止日。',
   delta='程序性的实质更新：法定评论期起算、截止日和引用页码确定下来。商业判断不变。', change_affects_judgment=False,
   mechanism='评论期确定 → 行业协会和企业据此安排评论提交。', implication='评论提交排期以 2027-01-19 为准。',
   uncertainty=dict(priority=2, known='FR 页码与截止日已确认。', missing='11/20 公众查阅版本中对截止日的表述（未打开）。', decisions='评论提交排期。', next_check='regulations.gov docket CMS-2026-3533。'),
   misread_risk='这不是新的政策内容，主事件仍是 11/20 的拟议规则。',
   claims=[C('CLM-U1-01','fact','FR 刊载日为 2026-11-25；引用 91 FR 76314；文件共 274 页；评论截止 2027-01-19 5 p.m. ET。',['SRC-FR-2026-23960'],'FR 文件元数据与 DATES')],
   source_ids=['SRC-FR-2026-23960'])),
 dict(op='upsert_event', event=dict(event_id='DUP-20261120-APPLIEDPOLICY-CY2028', record_kind='duplicate', master_event_id='EVT-20261120-CMS-CY2028-MAPD-P2',
   title='Applied Policy 摘要：CMS Proposes CY 2028 Changes to Medicare Advantage and Part D', report_date='2026-11-20', report_date_precision='day', source_ids=['SRC-APPLIEDPOLICY-CY2028'], evidence_level='C', note='二手摘要，内容与 CMS 原文一致，不另计为事件')),
 dict(op='upsert_event', event=dict(event_id='DUP-20261123-REUTERS-IPAY2028', record_kind='duplicate', master_event_id='EVT-20261123-CMS-IPAY2028-MFP',
   title='Reuters：US Medicare says price cuts on 13 more drugs will reduce spending by 45%', report_date='2026-11-23', report_date_precision='day', source_ids=['SRC-REUTERS-IPAY2028'], evidence_level='C', note='HTTP 403 无法打开，仅作线索')),
 dict(op='upsert_event', event=dict(event_id='DUP-20261130-CHN-UTAH-340B', record_kind='duplicate', master_event_id='EVT-20261130-DUTAH-340B-CONTRACT-PHARMACY',
   title='Courthouse News：Pharmaceutical companies lose bid to overturn Utah drug pricing law', report_date='2026-11-30', report_date_precision='day', source_ids=['SRC-CHN-UTAH'], evidence_level='C', note='媒体报道；判决书副本由该网站托管')),
 dict(op='upsert_event', event=dict(event_id='DUP-20261130-HEALIO-WELGEMDA', record_kind='duplicate', master_event_id='EVT-20261123-FDA-WELGEMDA-LGMD',
   title='Healio：FDA approves Welgemda, first therapy for people with rare type of muscular dystrophy', report_date='2026-11-30', report_date_precision='day', source_ids=['SRC-HEALIO-WELGEMDA'], evidence_level='C', note='落在 7 天窗口内的重复报道，对应 11/23 的批准')),
 dict(op='upsert_event', event=dict(event_id='DUP-20261130-HEALIO-IGALMI', record_kind='duplicate', master_event_id='EVT-20261116-TEVA-IGALMI-AT-HOME',
   title='Healio：FDA approves Igalmi, first at-home treatment for agitation in schizophrenia, bipolar', report_date='2026-11-30', report_date_precision='day', source_ids=['SRC-HEALIO-IGALMI'], evidence_level='C', note='落在 7 天窗口内的重复报道，对应 11/16 的批准')),
]

gaps = [
 dict(gap_id='GAP-01', kind='excluded_unprovable_cutoff', item='UnitedHealthcare Commercial Medical Policy Update Bulletin: December 2026', url='https://uhg1-prod.adobecqms.net/content/dam/provider/docs/public/policies/mpub-archives/commercial/medical-policy-update-bulletin-december-2026.pdf', reason='文件标注 12/01/2026，无法证明在 12/1 07:00 ET 之前已公开（PDF CreationDate 2026-11-30 13:14 EST 只说明文件何时生成，不代表已公开），按规则排除；下一轮可纳入。'),
 dict(gap_id='GAP-02', kind='excluded_after_cutoff', item='Federal Register 公众查阅文件（2026-12-01 08:45 ET 备案，12/2 刊载；包括 FDA 器械分类、HTLV 检测指南、debarment 等）', url='https://www.federalregister.gov/public-inspection/current', reason='备案时间 08:45 ET 晚于截止时点 07:00 ET。'),
 dict(gap_id='GAP-03', kind='excluded_unprovable_cutoff', item='Wisevoter 等网站 2026-12-01 对 Utah 340B 判决的转载', url='https://wisevoter.com/world/us/ut/2026/12/01/judge-dismisses-drugmaker-suits-utah-340b-law', reason='12/01 的具体发布时间未知，无法证明在截止前；而且属于重复报道。'),
 dict(gap_id='GAP-04', kind='source_not_found', item='CMS Final Guidance: Manufacturer Effectuation of the MFP in 2028', url='https://www.cms.gov/files/document/ipay-2028-effectuation-draft-guidance.pdf', reason='FR 2026-23960 脚注 59 称预计 2026 年秋发布；本次没有找到终稿（检索并不穷尽）。'),
 dict(gap_id='GAP-05', kind='baseline_unavailable', item='MFP 数据文件 11/25 之前的版本', url='https://www.cms.gov/files/zip/selected-drug-list-mfp-data-file.zip', reason='同一 URL 已被新文件覆盖，无法逐行对比旧基线；改用 As of Date 列判断变更时间。'),
 dict(gap_id='GAP-06', kind='format_loss', item='Colorado / Kentucky / Mississippi PDL 中用颜色或粗斜体标示的变更', url='', reason='pdftotext 提取后颜色和字体信息丢失，无法确认哪些行属于本次变更。'),
 dict(gap_id='GAP-07', kind='access_blocked', item='Reuters 原文（Investing.com 转载）', url='https://www.investing.com/news/stock-market-news/us-medicare-says-price-cuts-on-13-more-drugs-will-reduce-spending-by-45-5046673', reason='HTTP 403；只记作线索，不作为任何主张的依据。'),
 dict(gap_id='GAP-08', kind='coverage_gap', item='Commercial/PBM 2027 年处方集排除清单（CVS Caremark、Express Scripts、Optum Rx）以及 Exchange 计划的药品覆盖', url='', reason='本轮没有系统检索；首页的覆盖范围中已明确标为“未覆盖”。'),
 dict(gap_id='GAP-09', kind='coverage_gap', item='其余 44 个州的 Medicaid 公告', url='', reason='只检查了检索线索中出现的 IN、NY、VA、KY、CO、MS 六个州，没有做全州扫描。'),
 dict(gap_id='GAP-10', kind='verification_limit', item='Utah 判决书的来源', url='https://www.courthousenews.com/wp-content/uploads/2026/11/astrazeneca-v-brown-decision-113026.pdf', reason='使用的是媒体托管的法院文书副本（带 CM/ECF 页眉），没有从 PACER 下载。'),
 dict(gap_id='GAP-11', kind='verified_zero', item='CMS Newsroom 11/24–12/01', url='https://www.cms.gov/about-cms/contact/newsroom', reason='页面上最新的条目是 2026-11-23（13 个药的谈判价格）；窗口内没有新的新闻稿（12/01 11:53 ET 查看）。'),
 dict(gap_id='GAP-12', kind='verified_zero', item='FDA Press Announcements 11/25–12/01', url='https://www.fda.gov/news-events/fda-newsroom/press-announcements', reason='页面上 2026 年 11 月最新的条目是 11/23；FDA Weekly Update（11/30 08:17 EST）列到 11/24。'),
]

coverage = dict(cutoff='2026-12-01T07:00:00-05:00', window_start='2026-11-25', window_end='2026-12-01', window_end_partial=True,
  checked=[
   dict(source='Federal Register API（按 CMS / FDA / HHS 机构筛选，并用 drug / pharmaceutical / 340B / Medicaid 关键词检索）', range='刊载日 2026-11-18 至 2026-12-01', status='完成'),
   dict(source='Federal Register Public Inspection（current）', range='2026-12-01 备案', status='完成（均晚于截止时点，已排除）'),
   dict(source='CMS Newsroom、Negotiation Program 页面与数据文件', range='截至 2026-12-01', status='完成'),
   dict(source='FDA Press Announcements、Novel Drug Approvals 2026、Oncology approvals、Drug Alerts、Weekly Update', range='2026 年 11 月全月', status='完成'),
   dict(source='州 Medicaid：IN、NY、VA、KY、CO、MS', range='2026 年 11 月', status='部分（只检查了检索线索中出现的州）'),
   dict(source='法院：D. Utah 340B 判决', range='2026-11-30', status='完成（媒体托管的判决书副本）'),
   dict(source='公司公告：Teva；Pfizer（2024 年背景）', range='—', status='部分'),
   dict(source='Commercial payer / PBM policy bulletins', range='—', status='未覆盖（UHC 12 月公告因无法证明公开时间而排除）'),
   dict(source='Exchange / Marketplace 药品覆盖', range='—', status='未覆盖'),
  ])

batchA = dict(batch_id='R01-A-research-2026-12-01', run_label='R01 初始研究导入', collected_at='2026-12-01T12:20:00-05:00', coverage=coverage,
              items=[dict(op='add_source', source=s) for s in sources] + [dict(op='upsert_event', event=e) for e in events], gaps=gaps)
batchB = dict(batch_id='R01-B-evidence-2026-12-01', run_label='R01 追加证据（FR 刊载与重复报道归并）', collected_at='2026-12-01T12:25:00-05:00', coverage=coverage, items=updates, gaps=[])

out = os.path.join(os.path.dirname(__file__), '..', 'data', 'batches'); os.makedirs(out, exist_ok=True)
json.dump(batchA, open(os.path.join(out, '01_R01-A-research.json'), 'w'), ensure_ascii=False, indent=1)
json.dump(batchB, open(os.path.join(out, '02_R01-B-evidence.json'), 'w'), ensure_ascii=False, indent=1)
print('events', len(events), 'sources', len(sources), 'updates', len(updates), 'gaps', len(gaps))
