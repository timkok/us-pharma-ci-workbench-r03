# 美国制药商业情报工作台 · R03

公开只读站点（与 R02 站点完全分离）：https://timkok.github.io/us-pharma-ci-workbench-r03/

R02 原站保持不变：https://timkok.github.io/us-pharma-ci-workbench/

本仓库是 R02 原包的独立副本。不要向 `timkok/us-pharma-ci-workbench` 推送。

## 本地启动

```bash
# 解压 source.zip 后，在含 app/ 的目录：
python3 -m http.server 8766 -d app
# 浏览器打开 http://127.0.0.1:8766/
```

生产数据在 `source/data/store/`。冻结快照：

- R01：`source/data/snapshots/snapshot_2026-12-01T0700ET.store.json`（2026-12-01 07:00 ET）
- R02：`source/data/snapshots/snapshot_2026-12-01T1130ET.store.json`（2026-12-01 11:30 ET）

恢复：`node pipeline/cli.mjs restore --from data/snapshots/<file>`

日更监视（哈希比对，未变文件跳过模型）：`PCI_CUTOFF='2026-12-01T14:45:00-05:00' node pipeline/cli.mjs watch`

工作日 07:00 ET 日程配置见 `.github/workflows/weekday-morning-update.yml`，**当前为禁用**（`schedule` 已注释）。不要在未获授权时启用。
