# START_HERE · 美国制药商业情报工作台 R03

## 首屏

- **手机可直接打开（匿名、只读，与 R02 站点分离）**  
  https://timkok.github.io/us-pharma-ci-workbench-r03/
- **一条值得点开的真实变化**  
  联合健康《Medical Benefit Specialty Medication Update Bulletin: December 2026》：自 **2027-01-01** 起，在 Commercial 与 Individual & Family Plans 中，**Filkri**（filgrastim-laha，Q5172）列为非首选（须先用 Nivestym 或 Zarxio），**Opdualag**（J9298）对皮肤黑色素瘤列为非首选（须先用 Keytruda / Keytruda Qlex / Opdivo / Opdivo Qvantig / Opdivo+Yervoy），**Vegzelma**（Q5129）对全部肿瘤适应证列为首选；IFP Site of Care 扩展生效 **2027-03-01**。  
  核对原文（PDF 第 2 页）：https://www.uhcprovider.com/content/dam/provider/docs/public/resources/news/2026/sdub/med-benefit-specialty-drug-update-bulletin-december-2026.pdf#page=2  
  这是相对 R02 11:30 截止的**旧事补录**（该 PDF 的 HTTP Last-Modified 为 2026-11-20 10:57:17 ET；公告日仍为 2026-12-01；本工作台首次收录为 R03 约 14:45 ET）。未找到 11 月同系列 PDF，故无页级旧版对照。
- **资料截止**：2026-12-01 14:45 ET（America/New_York，R03 实际截止，不是次日 07:00 正式晨报）。最近一次完整核查截止与本次相同（本轮监视失败数为 0）。眼前展示的是 **2026-12-01 14:45 ET 批次**，页面已标明“今天还没有启用中的 07:00 晨报”。
- **实际日程状态**：已交付可启用的工作日 07:00 ET 配置，**当前禁用**（`schedule` 已注释，工作流保持 disable）。本候选没有正式日程。本轮未启用长期云端任务。不能记“准时已验证”。

R02 原包与原站保持不变：https://timkok.github.io/us-pharma-ci-workbench/  
R02 文件夹：https://drive.google.com/drive/folders/1EmbYALJ28w9CqMr1rrIuuquLa8K6ooDj  
接手原包 source.zip：https://drive.google.com/file/d/1tr1meOn7jrHB60-mrEubVqQp_OYm-OjP/view  
原包 SHA-256：`d1720f0c13f59a212b1c2af3aecc5f6868b52bff23b9782fe3f20b6188f073ec`

## R02 原来怎样 → R03 改了什么 → 哪条测试证明改好了

| R02 原来怎样 | R03 改了什么 | 证明测试 |
| --- | --- | --- |
| 首页没有首屏「核对原文」深链；DEA 原文只链到 Public Inspection 落地页，无条款锚点、无 NPRM 旧版对照 | 首屏「核对原文」直达 SDUB PDF 第 2 页；DEA 详情提供 PDF `#page=1/2/3` 与 NPRM `#p-197` | 匿名 390px 会话：首页按钮 href 含 `uhcprovider.com` 与 `#page=2`；详情打开官方 PDF |
| 「今天最值得看」与「今天先看什么」混用事件日与头条 | 首页四问分开：今天先看什么 / 自上次晨报后（新事件 vs 旧事补录）/ 接下来要准备 / 哪件事还不能下结论；标明此为 14:45 批次而非 07:00 晨报 | 本地与公开站手机首页文案实测 |
| UHC 12 月商业公告因无法证明 11:30 前公开而被排除（GAP-R02-01） | 用官方 PDF 的 HTTP Last-Modified（2026-11-30 14:16:45 ET）证明早于 R02 截止，改为**旧事补录**；留下原判断、改因与新证据。不用聊天里的转述当来源 | 打开 PDF 正文 + 响应头记录；判断修订表见 data/judgment_revisions.json |
| 管道更新的成本与「0 token」易被误读 | 用量表分建设阶段 / 这一次更新 / 访客操作；平台未提供的字段写「未提供」；明确程序模型 API=0 **不等于** 整次 AI 任务为 0 token；展示未变的 MFP ZIP 及跳过的步骤 | usage_table.json；watch：4 个未变来源 skip_model，调用 0 |
| 筛选返回后路径可用，但 R03 需在新公开地址复测 | 保留搜索、组合筛选、排序、详情返回、简报夹 | 公开站匿名手机：`channel=Commercial&q=Filkri` 进入详情、加入简报、返回后筛选仍在；POST 等写方法为 0 |
| 无 R03 增量与故障截止规则的验收 | 真实增量（4 条旧事补录入库、0 实质修订）；相同批次再投递 created=0；R01/R02 冻结快照仍可还原；隔离通道失败时完整核查截止不前移，恢复后只补缺口 | 见 qa/test_report.md |

## 本轮核对过的两条高影响判断

1. **DEA 终规**（维持 R02）：生效 2027-01-01；临时权限至 2027-08-15；未采用 nationwide PDMP。原文 https://public-inspection.federalregister.gov/2026-24421.pdf#page=1 对照 NPRM `#p-197`。
2. **UHC 专科药步进 / 首选**（本轮新收录，证据级 A，有效期 2027）：见上。Leqvio 只证明 Status=Revised 与生效日，标准全文待核实（GAP-R03-01）。

## 增量计数（相对 R02 11:30 冻结快照）

- 入库新建主事件 4，全部按最早可证明公开时间记为**旧事补录**；相对上次截止的「新公开事件」0；实质修订 0；本批次重复报道 0；正式待核实事件 0（标准缺失记入缺口）。
- 生产库：33 主事件 / 1 更新 / 5 重复 / 47 来源 / 40 条修订 / 5 次运行。相同批次再投递：created 0，unchanged 5。

## 7 点前可见性

本候选没有已启用的正式日程。本次运行启动 2026-12-01 14:36:57 ET；资料截止与导出于 14:45 ET；公开仓库推送 14:50:05 ET；Pages 构建完成 14:50:43 ET；未登录手机会话首次看见该批次 14:50:51 ET。全部发生在下午，**不能记「准时已验证」。** 工作流 `weekday-morning-update` 已禁用（schedule 保持注释）。
