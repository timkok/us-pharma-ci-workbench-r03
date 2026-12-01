# R03 五项实测

时区一律 America/New_York（UTC-5，当日为 EST）。

## 1. 匿名手机打开已部署的 R03 公开链接

- 环境：Playwright Chromium，viewport 390×844，is_mobile，未登录、无 cookie。
- 本地预先验收：http://127.0.0.1:8766/ 于 2026-12-01 约 14:47 ET，9 项全部通过（首页时间戳与四问、核对原文深链至 SDUB PDF `#page=2`、详情新旧与日期五分、加入简报、返回后 `channel=Commercial&q=Filkri` 仍保留、无 POST/PUT/PATCH/DELETE）。见 evidence/r03_ui_results.json。
- 公开站验收：2026-12-01 **14:50:51–14:50:53 ET**，同一套 9 项全部通过。见 evidence/r03_ui_results_public.json、screenshots/r03_public_mobile_home.png。
- 匿名访客不能编辑、导入或发布：静态 GitHub Pages，写方法未发出；对公开 URL 的 POST/PUT 由服务器拒绝或忽略。

## 2. 真实更新并读回

- 从 R02 11:30 冻结 store 恢复后摄入 `R03-A-update-2026-12-01-1445`。
- 首次摄入：created 4，updated 0，evidence_appended 1（DEA 条款来源），sources_added 7，failed 0。
- 相对 R02 截止的分类：新公开事件 0；旧事补录 4（四份 UHC 12 月公告的 HTTP Last-Modified 均早于 2026-12-01 11:30 ET）；实质修订 0；本批次重复 0。
- 生产库：33 主事件 / 1 更新 / 5 重复 / 47 来源。
- 导出于 2026-12-01 14:45 ET 写入 data.js。公开站于 14:50:43 ET Pages 状态为 built；14:50:51 ET 匿名手机会话读回 33 主事件、14:45 批次与 SDUB 原文深链。

已核实变化及原文：见 data/delivery/claim_to_source_map.json。

## 3. 相同批次再投递 + 快照还原

- 再投递同一 JSON：created 0，updated 0，unchanged 5，sources_added 0，failed 0。主事件数仍为 33，修订记录数仍为 40（只新增一次运行记录，runs 4→5）。
- 恢复 R01 07:00 store：24 主事件，且不含 DEA 远程医疗终规。冻结 JSON SHA-256 仍为 `1b5438b5b876803af86270c44dc606d0464d9d85278e5a88238ad5a376429d34`。
- 恢复 R02 11:30 store：29 主事件，含 DEA，不含 UHC SDUB。然后已把生产库恢复为 R03 摄入后状态。

## 4. 隔离来源故障与恢复

- 隔离监视：CMS-MFP-ZIP 仍 unchanged + skip_model；故意不可达源 fetch_failed。规则：failed>0 时最近完整核查截止保持为 R02 11:30，不前移到 14:45。
- 隔离摄入 `--fail EVT-20261201-UHC-MA-MPUB-DEC2026`：status=partial，failed=1；其他 UHC 事件与 DEA 保留；`last_full_success` 仍为 R02 批次 `RUN-20261201T175416-0900bb`。
- 恢复后再摄入：created 1（只补该缺口），unchanged 4，masters 33。

## 5. 早上 7 点可见性（不能记「准时已验证」）

本候选**没有**已启用的正式晨报日程。本轮未启用 cron、未重跑生产晨报、未使用模拟时钟。

| 步骤 | 实际时间（America/New_York） | 证明到哪一步 |
| --- | --- | --- |
| 本轮 AI 任务启动 | 2026-12-01 14:36:57 ET | 运行记录 `20261201T193657Z-45fc6e07` |
| 资料截止 / 管道导出 | 2026-12-01 14:45 ET | data.js `published_at_label`、store 运行记录 |
| 公开仓库推送 | 2026-12-01 14:50:05 ET（2026-12-01T19:50:05Z） | `timkok/us-pharma-ci-workbench-r03` main |
| GitHub Pages 构建完成 | 2026-12-01 14:50:43 ET | API status=built，GET 200；POST/PUT 405 |
| 未登录手机会话首次看见该批次 | 2026-12-01 14:50:51 ET | Playwright 390px 匿名会话，9/9 通过 |

只有页面时间戳或接口回执、且查验发生在 7 点之后，加上候选没有正式日程，故**不能**记「准时已验证」。已交付可启用、当前禁用的工作日配置。
