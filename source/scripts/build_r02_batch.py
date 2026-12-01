# -*- coding: utf-8 -*-
"""R02 incremental research batch: public sources in the window after R01 cutoff
2026-12-01 07:00 ET through the R02 acceptance cutoff 2026-12-01 11:30 ET.
Fetched 2026-12-01 ~12:48 ET; only items with a proven public timestamp before 11:30 are included as verified."""
import json, os, hashlib
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
ACC = "2026-12-01T12:48:30-05:00"
CUTOFF = "2026-12-01T11:30:00-05:00"

def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for c in iter(lambda: f.read(1 << 20), b''):
            h.update(c)
    return h.hexdigest()

def S(**k):
    rec = dict(source_id=k['id'], publisher=k['publisher'], title=k['title'], url=k['url'],
               doc_type=k.get('doc_type','notice'), tier=k.get('tier','official'),
               published_date=k['published'], published_precision=k.get('precision','day'),
               published_time=k.get('published_time'), accessed_at=ACC,
               verified_opened=k.get('verified', True), locator_hint=k.get('locator_hint',''),
               note=k.get('note',''), sha256=k.get('sha256'))
    return rec

def D(kind, date, precision='day', label='', tentative=False, time=None):
    return dict(kind=kind, date=date, precision=precision, label=label, tentative=tentative, time=time)

def C(cid, typ, text, sids, locator):
    return dict(claim_id=cid, claim_type=typ, text=text, source_ids=sids, locator=locator)

def E(**k):
    k.setdefault('record_kind','master')
    if k['record_kind']=='master':
        k.setdefault('master_event_id', k['event_id'])
    k.setdefault('related_event_ids', [])
    k.setdefault('companies', []); k.setdefault('products', []); k.setdefault('payers', []); k.setdefault('states', [])
    return k

src_dir = ROOT / 'research' / 'src'
sources = [
 S(id='SRC-PI-2026-24421', publisher='Federal Register / DEA（Public Inspection）',
   title='Special Registrations for Telemedicine and Limited State Telemedicine Registrations（Final Rule；Docket DEA-407；RIN 1117-AB40；201 页）',
   url='https://www.federalregister.gov/public-inspection/2026-24421/special-registrations-for-telemedicine-and-limited-state-telemedicine-registrations',
   doc_type='final_rule_public_inspection', published='2026-11-30',
   published_time='2026-11-30T16:15:00-05:00',
   locator_hint='备案行 Filed 11/30/2026 4:15 pm ET；DATES（生效 2027-01-01，过渡权限至 2027-08-15）；SUMMARY；V. Summary of Changes from the NPRM；合规日期表',
   note='刊载日 2026-12-02；官方公众查阅备案时间 2026-11-30 16:15 ET，早于 R01 07:00 截止，R01 未收入（当时只把 12/1 08:45 的 PI 当作“晚于截止”排除）。PDF/纯文本已保存。',
   sha256=sha(src_dir/'dea_telemed_pi.pdf') if (src_dir/'dea_telemed_pi.pdf').exists() else None),
 S(id='SRC-PI-2026-24421-TXT', publisher='Federal Register / DEA（Public Inspection raw text）',
   title='DEA-407 Final Rule raw text（public inspection）',
   url='https://www.federalregister.gov/public-inspection/raw_text/202/624/421.txt',
   doc_type='final_rule_text', published='2026-11-30', published_time='2026-11-30T16:15:00-05:00',
   locator_hint='与 PDF 同一文件的纯文本', sha256=sha(src_dir/'dea_telemed_pi.txt')),
 S(id='SRC-PI-2026-24392', publisher='Federal Register / FDA（Public Inspection）',
   title='Recommendations for Testing Blood Donations for Human T-lymphotropic Viruses I and II; Draft Guidance for Industry; Availability（Docket FDA-2018-D-3324）',
   url='https://www.federalregister.gov/public-inspection/2026-24392/guidance-recommendations-for-testing-blood-donations-for-human-t-lymphotropic-viruses-i-and-ii',
   doc_type='guidance_draft_notice', published='2026-12-01', published_time='2026-12-01T08:45:00-05:00',
   locator_hint='Filed 12/1/2026 8:45 am ET；SUMMARY；DATES（评论期为刊载日后 60 天）',
   sha256=sha(src_dir/'pi_24392.txt')),
 S(id='SRC-PI-2026-24425', publisher='Federal Register / DEA（Public Inspection）',
   title='Importer of Controlled Substances Application: Mylan Technologies Inc.（Docket DEA-1798）',
   url='https://www.federalregister.gov/public-inspection/2026-24425/importer-manufacturer-or-bulk-manufacturer-of-controlled-substances-application-registration-etc',
   doc_type='notice_of_application', published='2026-12-01', published_time='2026-12-01T08:45:00-05:00',
   locator_hint='Filed 12/1/2026 8:45 am ET；物质表 Methylphenidate 1724 / Fentanyl 9801 均为 CII；文末“Authorization will not extend to … commercial sale.”',
   note='官网 HTML 标题被截断为同类通知的共用 URL 模式；以 document_number 2026-24425 和 PDF/纯文本为准。',
   sha256=sha(src_dir/'pi_24425.txt')),
 S(id='SRC-PI-2026-24424', publisher='Federal Register / DEA（Public Inspection）',
   title='Bulk Manufacturer of Controlled Substances Application: Groff NA Hemplex LLC（Docket DEA-1799）',
   url='https://www.federalregister.gov/public-inspection/2026-24424/importer-manufacturer-or-bulk-manufacturer-of-controlled-substances-application-registration-etc',
   doc_type='notice_of_application', published='2026-12-01', published_time='2026-12-01T08:45:00-05:00',
   locator_hint='Filed 12/1/2026 8:45 am ET；Marihuana Extract 7350 / Marihuana 7360 / Tetrahydrocannabinols 7370，均为 CI，仅供内部使用和注册研究者。',
   sha256=sha(src_dir/'pi_24424.txt')),
 S(id='SRC-PI-2026-24391', publisher='Federal Register / FDA（Public Inspection）',
   title='Medical Devices; Radiology Devices; Classification of the Radiology Software for Opportunistic Evaluation of Low Bone Mineral Density（21 CFR 892；Docket FDA-2026-N-14391）',
   url='https://www.federalregister.gov/public-inspection/2026-24391/medical-devices-radiology-devices-classification-of-the-radiology-software-for-opportunistic',
   doc_type='final_order', published='2026-12-01', published_time='2026-12-01T08:45:00-05:00',
   locator_hint='Filed 12/1/2026 8:45 am ET；DATES：刊载日生效，但 classification was applicable on April 9, 2024',
   sha256=sha(src_dir/'pi_24391.txt')),
]

events = [
 E(event_id='EVT-20261130-DEA-TELEMED-SPECIAL-REG',
   title='DEA 公布远程医疗 Special Registration 终版规则：2027-01-01 生效；现有临时开方权限延续至 2027-08-15',
   title_en='DEA Final Rule on Special Registrations for Telemedicine (DEA-407)',
   agency='DEA', jurisdiction='Federal', policy_status='final', development_type='final_rule_public_inspection',
   event_date='2026-11-30', event_date_precision='day',
   dates=[
     D('public_inspection','2026-11-30',label='FR Public Inspection 备案 16:15 ET',time='16:15 ET'),
     D('fr_publication','2026-12-02',label='预定 FR 刊载日（文本尚未以正式 FR 页码出现）'),
     D('effective','2027-01-01',label='终版规则生效日'),
     D('effective','2027-08-15',label='21 CFR 1307.42 临时视听远程开方权限截止日（当日结束）'),
     D('comment_close','2027-08-15',label='要获得申请后、批准前的临时开方权限，须在此日或之前提交 Special Registration 申请'),
     D('effective','2028-01-01',label='药房报告特殊登记处方数据、处方额外要素、部分记录保存的合规日'),
     D('effective','2032-01-01',label='特殊登记持有人汇总报告的合规日（21 CFR 1304.61）'),
     D('announcement','2025-01-17',label='NPRM 刊载（90 FR 6541）'),
   ],
   topics=['regulatory','market_access','commercialization','patient_affordability'],
   channels=['Commercial','Medicare Part D','Medicaid','Exchange'],
   benefit=['pharmacy'],
   stakeholders=['Prescriber','Specialty pharmacy','Trade / GTN','Payer（ADHD 类别）','Manufacturer（CII）','Behavioral health payer','Patient services'],
   companies=[], products=['schedule III–V controlled substances','schedule II（仅 Advanced 登记，如精神科/安宁疗护等）'],
   evidence_level='A', impact=5, urgency=5,
   summary='DEA 在 2026-11-30 16:15 ET 将终版规则提交公众查阅（201 页，Docket DEA-407）。规则设立两类 Special Registration：普通登记允许合格执业者通过远程医疗开具 schedule III–V；Advanced 登记允许符合条件的专科执业者（如精神科、安宁疗护）开具 schedule II–V。规则 2027-01-01 生效，但 21 CFR 1307.42 的临时视听远程开方权限延续到 2027-08-15 当日结束。全国 PDMP 联查的提案未被采纳。',
   prior_state='NPRM 于 2025-01-17 刊载（90 FR 6541）。疫情后的临时远程开方安排仍在运行。NPRM 曾提议全国范围 PDMP 核查，以及 Advanced 登记对 mid-level practitioner 的委员会认证要求。',
   delta='① 终版规则落地，2027-01-01 生效；② 临时权限明文延续至 2027-08-15；③ 未采纳全国 PDMP 联查，改为查患者所在州、执业者所在州、有互惠协议的州，以及有理由认为患者可能配药的州；④ 取消对 MLP 的委员会认证硬性要求，改设其他合格路径；⑤ 药房报告和处方额外要素的合规日为 2028-01-01。',
   mechanism='未先做面对面评估就通过远程医疗开具管控药，必须持有相应 Special Registration（已面对面评估过的患者不需要）。药店将在 2028 年起报告特殊登记处方数据。schedule II 的远程开方仅限 Advanced 登记持有人。',
   implication='精神科、疼痛、安宁疗护和 ADHD 等依赖远程开方的渠道：需在 2027-08-15 前完成申请，以免临时权限结束后出现断档。药厂和药房：2028 年报告与处方格式变更会影响 specialty 配药流程。不能把 2027-01-01 理解成“远程开管控药当天全部停止”。',
   uncertainty={'priority':4,
     'known':'备案时间、生效日、过渡截止日、两类登记的管制品种范围、全国 PDMP 未被采纳，均已在 PI 文本中核对。',
     'missing':'正式刊载后的 FR 页码；Special Registration 与各州登记的最终收费表在文本中因“成本未知”仍有保留；系统上线细节（申请门户、药房报告接口）未附实施时间表。',
     'decisions':'远程精神/ADHD 渠道的 2027 年准入准备；药房 2028 年报告与处方要素改造。',
     'next_check':'2026-12-02 正式 FR 文本与页码；DEA Diversion Control 的申请说明或登记门户公告。'},
   misread_risk='规则 2027-01-01 生效，并不等于 1 月 1 日远程开管控药立即停止：1307.42 临时权限延续到 2027-08-15。另外，已做过面对面评估的处方不需要 Special Registration。全国 PDMP 联查是被否决的提案，不是终版要求。',
   claims=[
     C('C-DEA-TM-01','fact','ACTION 为 Final Rule；Docket DEA-407，RIN 1117-AB40；修订 21 CFR Parts 1300、1301、1304、1306。',['SRC-PI-2026-24421'],'标题与 AGENCY/ACTION 段；文首'),
     C('C-DEA-TM-02','fact','备案时间：Filed 11/30/2026，公众查阅 API 的 filed_at 为 2026-11-30T16:15:00-05:00；预定刊载日 2026-12-02。',['SRC-PI-2026-24421'],'Public Inspection API filed_at；PDF 文末 Publication Date: 12/2/2026'),
     C('C-DEA-TM-03','fact','设立 Telemedicine Prescribing Registration（合格执业者经远程医疗开具 schedule III–V）和 Advanced Telemedicine Prescribing Registration（合格专科执业者，例如精神科、安宁疗护医师，可开具 schedule II–V）。',['SRC-PI-2026-24421'],'SUMMARY 第 1 段'),
     C('C-DEA-TM-04','fact','规则生效日为 2027-01-01。21 CFR 1307.42 临时视听远程开方权限保持有效，直至 2027-08-15 当日结束。要获得“已申请但尚未获批”的临时权限，须在 2027-08-15 或之前提交申请（§1307.43）。',['SRC-PI-2026-24421'],'DATES：Effective dates 与 Temporary Authority 段；合规日期表之后的申请截止说明'),
     C('C-DEA-TM-05','fact','部分条款合规日晚于生效日：21 CFR 1304.04(i)(2) 记录保存、1304.60 药房报告特殊登记处方数据、1306.47 特殊登记处方的额外要素，均为 2028-01-01；1304.61 特殊登记持有人报告为 2032-01-01。',['SRC-PI-2026-24421'],'DATES 中 Compliance Dates 表'),
     C('C-DEA-TM-06','fact','DEA 未将 NPRM 中的全国 PDMP 联查写入终版，理由是“当前不可行”；终版要求核查患者所在州、执业者所在州、与上述任一州有互惠协议的州，以及有理由认为患者可能配药的州。',['SRC-PI-2026-24421'],'V. Summary of Changes from the NPRM；PDMP 段'),
     C('C-DEA-TM-07','fact','仅向已经做过面对面医学评估的患者开方，不需要申请本 Special Registration。',['SRC-PI-2026-24421'],'I. Executive Summary 第 2 段'),
     C('C-DEA-TM-08','inference','在 2027-08-15 前未完成申请的纯远程管控药渠道，临时权限结束后可能无法继续向未见过面的患者开 schedule II–V。',['SRC-PI-2026-24421'],'由 DATES 与 1307.42/1307.43 推出，非原文原句'),
   ],
   source_ids=['SRC-PI-2026-24421','SRC-PI-2026-24421-TXT']),

 E(event_id='EVT-20261201-FDA-HTLV-DRAFT-GUIDANCE',
   title='FDA 发布血液捐献 HTLV-I/II 检测草案指南：一次检测加白细胞去除/病原体降低可作为每次捐献检测的替代（尚未定稿）',
   title_en='FDA draft guidance: one-time HTLV testing of blood donors',
   agency='FDA', jurisdiction='Federal', policy_status='guidance_draft', development_type='fr_public_inspection',
   event_date='2026-12-01', event_date_precision='day',
   dates=[
     D('public_inspection','2026-12-01',label='FR Public Inspection 备案 08:45 ET',time='08:45 ET'),
     D('fr_publication','2026-12-02',label='预定刊载日'),
     D('comment_close','2027-02-01',label='刊载日后 60 天的评论截止（由 12/2 刊载日起算，日期为推算）',tentative=True),
   ],
   topics=['regulatory','supply'],
   channels=['All'], benefit=['medical'],
   stakeholders=['Supplier','Regulatory','Manufacturer'],
   products=['血液及血液成分（HTLV-I/II 检测）'],
   evidence_level='A', impact=2, urgency=2,
   summary='FDA 在 2026-12-01 08:45 ET 将草案指南提交公众查阅：若后续捐献采用上市前白细胞去除或经 FDA 批准的病原体降低技术，对献血者进行一次 HTLV-I/II 检测即可作为每次捐献都检测的替代方案。定稿后拟取代 2020 年 2 月的相关建议。评论期为正式刊载日后 60 天。',
   prior_state='现行建议见 2020 年 2 月文件 “Use of Serological Tests to Reduce the Risk of Transfusion-Transmitted HTLV-I/II”。',
   delta='草案提出“一次检测 + 后续白细胞去除或病原体降低”可作为替代路径；目前仍是草案，不是终版要求。',
   mechanism='血站可在定稿后选择替代检测方案，从而减少每次捐献的 HTLV 检测。',
   implication='血液中心和检测试剂供应商：关注评论期和定稿后的操作转换。对普通处方药支付政策没有直接作用。',
   uncertainty={'priority':2,'known':'这是草案指南通知，备案时间为 08:45 ET。','missing':'正式刊载后的精确评论截止日；定稿时间表。','decisions':'血站检测流程是否按草案准备评论或试点。','next_check':'2026-12-02 FR 正文的 DATES；FDA 指南页的 PDF。'},
   misread_risk='这是草案（Draft Guidance），不是已经强制实施的终版指南。替代方案是“可以”，不是“必须”。评论截止要等 12/2 正式刊载后起算 60 天。',
   claims=[
     C('C-HTLV-01','fact','这是草案指南的availability通知（Draft Guidance for Industry；Docket FDA-2018-D-3324）。FDA 认为：在后续捐献进行预储存白细胞去除或按说明书使用 FDA 许可的病原体降低技术时，对献血者进行一次 HTLV 检测是可接受的替代方案。',['SRC-PI-2026-24392'],'SUMMARY'),
     C('C-HTLV-02','fact','定稿后拟取代 2020 年 2 月“Use of Serological Tests to Reduce the Risk of Transfusion-Transmitted HTLV-I/II”中的部分建议。评论须在刊载日后 60 天内提交。备案时间为 2026-12-01 08:45 ET，刊载日 2026-12-02。',['SRC-PI-2026-24392'],'SUMMARY 末句；DATES；文末 Filed 行'),
   ],
   source_ids=['SRC-PI-2026-24392']),

 E(event_id='EVT-20261201-DEA-MYLAN-IMPORT-APP',
   title='DEA 公告 Mylan Technologies 申请进口甲基苯酯（CII）和芬太尼（CII）成品，仅用于分析检测与临床试验，不得商业销售',
   title_en='DEA importer application: Mylan Technologies Inc. (methylphenidate, fentanyl FDF)',
   agency='DEA', jurisdiction='Federal', policy_status='proposed', development_type='notice_of_application',
   event_date='2026-12-01', event_date_precision='day',
   dates=[
     D('public_inspection','2026-12-01',label='备案 08:45 ET',time='08:45 ET'),
     D('fr_publication','2026-12-02',label='预定刊载日'),
     D('comment_close','2027-01-04',label='刊载日后 30 天（由 12/2 起算，日期为推算）',tentative=True),
     D('announcement','2026-10-06',label='公司提交申请日（通知正文）'),
   ],
   topics=['supply','regulatory','competition'],
   channels=['All'], benefit=['pharmacy'],
   stakeholders=['Manufacturer（CII）','Regulatory','Wholesaler / Pharmacy'],
   companies=['Mylan Technologies Inc.（Viatris 体系）'], products=['Methylphenidate（CII，code 1724）','Fentanyl（CII，code 9801，成品剂型）'],
   evidence_level='A', impact=2, urgency=2,
   summary='Mylan Technologies Inc.（佛蒙特州 Saint Albans）于 2026-10-06 申请登记为进口商，拟进口甲基苯酯和芬太尼的国外成品剂型，用于与本公司在美国生产的成品做分析检测和临床试验比较。通知明确：批准范围不包括把 FDA 已批准或未批准的成品进口后用于商业销售。评论期为正式刊载日后 30 天。',
   prior_state='这是一项申请通知，不是已经批准的进口登记。',
   delta='申请已进入公众评论；物质仅限上述两个 CII 成品代码；用途限定为分析检测和临床试验。',
   mechanism='21 CFR 1301.34；21 U.S.C. 952(a)(2)。已登记的批量生产商可在评论期内提出异议或要求听证。',
   implication='对零售或批发供应没有直接变化。关注 CII 成品进口的竞品只需跟踪评论和最终登记决定。',
   uncertainty={'priority':2,'known':'申请日、物质代码和“不得商业销售”的限制已在原文核对。','missing':'是否批准、批准时间；评论截止的正式日期（待 12/2 刊载）。','decisions':'无需立即调整供应计划。','next_check':'12/2 FR 刊载后的评论截止日；随后的登记决定通知。'},
   misread_risk='不得读成 Mylan 已获准进口这些 CII 成品用于商业销售。通知写明用途仅限分析检测和临床试验，且“Authorization will not extend to the import of FDA-approved or non-approved finished dosage forms for commercial sale.”',
   claims=[
     C('C-MYL-01','fact','申请日期 2026-10-06；申请人为 Mylan Technologies Inc., 110 Lake Street, Saint Albans, Vermont 05478-2266；物质为 Methylphenidate（drug code 1724，CII）和 Fentanyl（CII）。',['SRC-PI-2026-24425'],'SUPPLEMENTARY INFORMATION 物质表'),
     C('C-MYL-02','fact','公司计划进口国外成品剂型（FDF），用于分析检测和临床试验，以便与本公司在国内生产的 FDF 比较。本登记不授权其他活动。批准不会延伸到为商业销售而进口 FDA 已批准或未批准的成品剂型。',['SRC-PI-2026-24425'],'物质表之后两段'),
     C('C-MYL-03','fact','备案时间为 2026-12-01 08:45 ET，刊载日 2026-12-02；已登记批量生产商可在刊载日后 30 天内提交评论或听证请求。',['SRC-PI-2026-24425'],'DATES；文末 Filed 行'),
   ],
   source_ids=['SRC-PI-2026-24425']),

 E(event_id='EVT-20261201-DEA-GROFF-BULK-APP',
   title='DEA 公告 Groff NA Hemplex 申请作为大麻提取物、大麻和四氢大麻酚（均为 CI）的批量生产商，仅供内部使用和注册研究者',
   title_en='DEA bulk manufacturer application: Groff NA Hemplex LLC',
   agency='DEA', jurisdiction='Federal', policy_status='proposed', development_type='notice_of_application',
   event_date='2026-12-01', event_date_precision='day',
   dates=[
     D('public_inspection','2026-12-01',label='备案 08:45 ET',time='08:45 ET'),
     D('fr_publication','2026-12-02',label='预定刊载日'),
     D('comment_close','2027-02-01',label='刊载日后 60 天（由 12/2 起算，日期为推算）',tentative=True),
     D('announcement','2026-09-23',label='公司提交申请日'),
   ],
   topics=['supply','regulatory'],
   channels=['All'], benefit=['medical'],
   stakeholders=['Manufacturer','Regulatory'],
   companies=['Groff NA Hemplex LLC'], products=['Marihuana Extract（7350）','Marihuana（7360）','Tetrahydrocannabinols（7370）'],
   evidence_level='A', impact=1, urgency=1,
   summary='宾夕法尼亚州约克的 Groff NA Hemplex LLC 于 2026-09-23 申请登记为 CI 大麻类物质的批量生产商，用于内部使用和向联邦注册研究者销售。评论期为刊载日后 60 天。',
   prior_state='申请尚未批准。',
   delta='进入公众评论，范围限于所列 CI 物质和已声明的用途。',
   mechanism='21 CFR 1301.33(a)。',
   implication='对处方药支付和药房渠道没有直接作用；只与联邦注册的大麻研究供应有关。',
   uncertainty={'priority':1,'known':'物质代码和用途限制已核对。','missing':'批准结果。','decisions':'一般商业准入决策不受影响。','next_check':'12/2 刊载后的评论截止日。'},
   misread_risk='这不是批准娱乐或医用大麻商业化销售的决定，也不是州药房法规的变化。',
   claims=[
     C('C-GRF-01','fact','申请日 2026-09-23；地址 2218 South Queen Street, York, Pennsylvania 17402；物质为 Marihuana Extract 7350、Marihuana 7360、Tetrahydrocannabinols（均为 CI）。公司获授权开展种植以批量生产，供内部使用和向联邦注册研究者销售；不授权其他活动。备案 2026-12-01 08:45 ET。',['SRC-PI-2026-24424'],'SUPPLEMENTARY INFORMATION；文末 Filed 行'),
   ],
   source_ids=['SRC-PI-2026-24424']),

 E(event_id='EVT-20261201-FDA-DEVICE-BMD-CLASS',
   title='FDA 将“用于伺机性评估低骨密度的放射软件”分类为 II 类（特殊控制）；分类自 2024-04-09 起已适用，本次是正式写入法规',
   title_en='FDA classifies radiology software for opportunistic low BMD evaluation as class II',
   agency='FDA', jurisdiction='Federal', policy_status='final', development_type='device_classification_order',
   event_date='2026-12-01', event_date_precision='day',
   dates=[
     D('public_inspection','2026-12-01',label='备案 08:45 ET',time='08:45 ET'),
     D('fr_publication','2026-12-02',label='预定刊载日；命令在刊载日生效'),
     D('effective','2024-04-09',label='分类实际适用日（正文：classification was applicable on April 9, 2024）'),
   ],
   topics=['regulatory','commercialization'],
   channels=['All'], benefit=['medical'],
   stakeholders=['Manufacturer','Regulatory','Provider'],
   products=['radiology software for opportunistic evaluation of low bone mineral density'],
   evidence_level='A', impact=1, urgency=1,
   summary='FDA 在 08:45 ET 提交的最终命令，将该软件分入 II 类（特殊控制）。命令在 FR 刊载日生效，但正文写明分类自 2024-04-09 起已适用。这是器械分类，不是药品支付政策。',
   prior_state='分类自 2024-04-09 已适用；本次是写入 21 CFR Part 892 的正式命令。',
   delta='法规文本将载明 II 类和特殊控制。',
   mechanism='器械分类命令；特殊控制成为成文要求。',
   implication='相关软件厂商关注成文特殊控制。对药品 formulary 或 MFP 没有作用。',
   uncertainty={'priority':1,'known':'适用日和 II 类决定已写明。','missing':'成文特殊控制的完整条款以刊载文本为准。','decisions':'器械法规事务，而非药品准入。','next_check':'12/2 刊载文本中的成文条款。'},
   misread_risk='不要把它当成 2026-12-01 才首次批准该软件。分类自 2024-04-09 已适用；本次主要是正式写入法规。',
   claims=[
     C('C-BMD-01','fact','FDA 将该器械分入 class II（special controls）。命令在联邦公报刊载日生效；“The classification was applicable on April 9, 2024.” 备案时间 2026-12-01 08:45 ET。',['SRC-PI-2026-24391'],'SUMMARY；DATES'),
   ],
   source_ids=['SRC-PI-2026-24391']),
]

gaps = [
  {'gap_id':'GAP-R02-01','kind':'time_uncertainty','item':'UnitedHealthcare Commercial Medical Policy Update Bulletin: December 2026',
   'url':'https://uhg1-prod.adobecqms.net/content/dam/provider/docs/public/policies/mpub-archives/commercial/medical-policy-update-bulletin-december-2026.pdf',
   'reason':'文件标注 12/01/2026，PDF CreationDate 为 2026-11-30 13:14 EST，只能证明文件生成时间。R01 抓取发生在 12/1 11:51 ET 之后，无法证明在 11:30 截止前已经公开，本快照仍排除。'},
  {'gap_id':'GAP-R02-02','kind':'time_uncertainty','item':'12/1 正式刊载的 FR 文件（NIH 会议通知、SAMHSA 实验室名单、ACF 信息征集等）',
   'reason':'publication_date 为 2026-12-01，但 API 没有给出当天上线的具体时刻。这些条目商业意义有限（会议通知、实验室名单、信息征集），未作为 CI 事件收入。存在“是否在 07:00 前已出现在 API 中”的时间不确定性。'},
  {'gap_id':'GAP-R02-03','kind':'time_uncertainty','item':'Wisevoter 等 12/1 对 Utah 340B 判决的转载',
   'reason':'只有日期、没有可验证的发布时间，不能证明在 11:30 前已公开；即使公开也只是对 11/30 判决的重复报道。'},
  {'gap_id':'GAP-R02-04','kind':'excluded_low_relevance','item':'同日 08:45 PI：FDA 日光灯 LED 豁免、个人禁令（Grummel）、临时线圈栓塞器械分类；DEA 对个别执业者的 Decision and Order（Blackstone PA、Kantwill DDS）',
   'reason':'已打开原文并确认不属于药品准入/定价/报销的商业情报范围（个人执法或非药品器械），故不建主事件。备案时间均在窗口内。'},
  {'gap_id':'GAP-R02-05','kind':'unchanged_verified','item':'CMS MFP 数据文件 ZIP',
   'url':'https://www.cms.gov/files/zip/selected-drug-list-mfp-data-file.zip',
   'reason':'2026-12-01 12:48 ET 再次下载，SHA-256 与 R01 快照完全相同（70b90c5daa3e733dc7a906f303dc2e6d7e1cd15ca2b58fafe22d494caa62fced），按规则跳过模型复读。'},
  {'gap_id':'GAP-R02-06','kind':'unchanged_verified','item':'FDA Press Announcements 列表',
   'url':'https://www.fda.gov/news-events/fda-newsroom/press-announcements',
   'reason':'页面外壳 HTML 哈希因动态片段变化，但 2026 年 11 月新闻稿标题列表与 R01 完全一致，最新仍为 11/23（Welgemda、Wilserdly）。窗口内没有新的 FDA 新闻稿。'},
  {'gap_id':'GAP-R02-07','kind':'unchanged_verified','item':'CMS Newsroom 首页',
   'url':'https://www.cms.gov/newsroom',
   'reason':'页面大小与 R01 抓取同为 47,865 字节，抽出的新闻链接集合相同。CMS press-releases 栏目本次返回 404，故无法用该子页做独立核对。'},
  {'gap_id':'GAP-R02-08','kind':'still_open','item':'CMS Final Guidance: Manufacturer Effectuation of the MFP in 2028（R01 GAP-04）',
   'reason':'本窗口仍未检索到终稿。'},
  {'gap_id':'GAP-R02-09','kind':'coverage','item':'Commercial/PBM 处方集与 Exchange 药品覆盖；其余 44 个州 Medicaid',
   'reason':'本窗口没有扩大覆盖。UHC 公告因时间不确定继续排除。'},
  {'gap_id':'GAP-R02-10','kind':'source_unavailable','item':'CMS Newsroom press-releases 与 media-release-database 子页、CMS RSS、部分 FDA weekly URL',
   'reason':'HTTP 404。已用 Newsroom 首页和 FDA Press Announcements 主列表替代核对。'},
]

checked = [
  {'source':'Federal Register Public Inspection current / available_on=2026-12-01','range':'备案时刻对照 07:00–11:30 ET','status':'完成。12/1 08:45 的药品/器械/DEA 相关文件已纳入或在缺口中说明；11/30 16:15 的 DEA 终版规则（早于 R01 截止但 R01 未收入）作为补录纳入，事件日保留 11/30。'},
  {'source':'Federal Register 12/1 正式刊载文本','range':'publication_date=2026-12-01','status':'完成（45 条）。无 CMS/FDA/DEA 药品支付类终版或拟议规则；其余为会议通知等，因上线时刻不确定且商业意义有限未建事件。'},
  {'source':'CMS MFP 数据文件 ZIP 与谈判价格页面','range':'与 R01 快照哈希比对','status':'完成，文件未变化（跳过模型）。'},
  {'source':'CMS Newsroom 首页','range':'与 R01 抓取比对','status':'完成，未见新稿。press-releases 子页 404。'},
  {'source':'FDA Press Announcements','range':'2026 年 11–12 月列表','status':'完成，最新仍为 11/23，与 R01 一致。'},
  {'source':'FDA Drug Alerts and Statements','range':'2026-12-01 抓取','status':'完成，未见窗口内新的药品警报。'},
]

batch = {
  'batch_id':'R02-A-window-2026-12-01-1130',
  'run_label':'R02 验收窗口（07:00–11:30 ET）增量核验',
  'collected_at':ACC,
  'coverage':{
    'cutoff':CUTOFF,
    'window_start':'2026-11-25',
    'window_end':'2026-12-01',
    'window_end_partial':True,
    'window_end_partial_until':'2026-12-01T11:30:00-05:00',
    'prior_cutoff':'2026-12-01T07:00:00-05:00',
    'checked':checked,
  },
  'items':[{'op':'add_source','source':s} for s in sources]+[{'op':'upsert_event','event':e} for e in events],
  'gaps':gaps,
  'token_usage':{
    'model':'规则核验（平台无法确认轻量模型或低推理强度，未调用模型）',
    'effort':'未提供 / 未调用',
    'calls':0,
    'input_tokens':'未提供',
    'output_tokens':'未提供',
    'notes':'下载、哈希、去重和日期计算由普通程序完成。MFP ZIP 哈希与 R01 相同，跳过模型复读。FDA 新闻稿列表与 CMS Newsroom 链接集合未变，只做规则比对。新出现的 DEA 终版规则和 08:45 PI 文本由人工对照原文定位后录入。'
  }
}

out = Path(__file__).resolve().parents[1]/'data'/'batches'/'03_R02-A-window-1130.json'
out.write_text(json.dumps(batch, ensure_ascii=False, indent=1), encoding='utf-8')
print('wrote', out, 'sources', len(sources), 'events', len(events), 'gaps', len(gaps))
