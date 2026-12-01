# 如何启动（R03）

## 公开站点（匿名手机）

https://timkok.github.io/us-pharma-ci-workbench-r03/

R02 原站未改：https://timkok.github.io/us-pharma-ci-workbench/

## 从 source.zip 本地启动

```bash
unzip source.zip -d /tmp/pci-r03-clean
cd /tmp/pci-r03-clean
# 若压缩包根目录含 source/app：
python3 -m http.server 8766 -d source/app
# 浏览器打开 http://127.0.0.1:8766/
```

管道（在 `source/` 目录）：

```bash
PCI_CUTOFF='2026-12-01T14:45:00-05:00' node pipeline/cli.mjs status
PCI_CUTOFF='2026-12-01T14:45:00-05:00' node pipeline/cli.mjs watch
PCI_CUTOFF='2026-12-01T14:45:00-05:00' node pipeline/cli.mjs export
node pipeline/cli.mjs restore --from data/snapshots/snapshot_2026-12-01T0700ET.store.json
node pipeline/cli.mjs restore --from data/snapshots/snapshot_2026-12-01T1130ET.store.json
```

工作日 07:00 ET 日程：见仓库 `.github/workflows/weekday-morning-update.yml`。`schedule` 已注释，工作流保持禁用。不要在未指定本候选前启用长期云端任务。
