# Jicofo 部署工具与发布技能设计

## 意图

参考 `jitsi-meet-electron` 的 `deploy/` 版本台账工具和发布技能，为 Jicofo 建立可复用的自动版本分配、Maven archive 构建发布及用户手动部署交接流程。

## 目标与边界

- 在 `deploy/` 提供通用版本分配工具及对应测试，避免并发/重复分配造成版本冲突。
- 提供 Jicofo 服务部署脚本；部署动作由用户明确执行，GitHub Actions 和技能不通过 SSH 直接部署。
- 新增 `.github/workflows` 发布 workflow：分配版本、构建 Maven archive、发布版本化资产并记录版本台账。
- 新增 `skills/jitsi-jicofo-help`：先检查部署参数完整性，再按仓库 workflow 触发并跟踪 Actions；成功后提示用户执行部署脚本，失败时如实报告。
- 本次不改 Jicofo 运行时代码，不自动连接服务器或执行远程部署。

## 约束与默认

- 沿用参考仓库的 `deploy/version-ledger.cjs` 思路，结合 Jicofo Maven 项目和 archive 产物适配版本格式与发布流程。
- 默认 workflow 发布 `mvn install` 生成的 Jicofo archive ZIP；版本分配结果用于发行版本/资产命名，不擅自改动 Maven `-SNAPSHOT` 源版本。
- 部署目标参数由部署脚本显式接收，并在技能中检查；缺失/不完整时停止，不猜测或填充。
- Actions dispatch 成功不等于发布成功；技能必须等到 workflow 终态后再作结论。

## 考虑过的方案

1. **完整闭环（采用）**：版本工具、部署脚本、Actions 发布 workflow、help 技能一起新增。优点是路径完整；工作量较大，故以现有 Maven archive 作为发布资产。
2. **仅工具与技能**：改动较小，但仓库当前没有可触发的 workflow，技能无法完成所述 Actions 流程。
3. **仅本地部署工具**：不涉及 Actions，无法满足发布触发与结果交接需求。

## 待实施细节

实现者需检查仓库既有 Debian/archive 打包脚本与 systemd 服务约定，确定部署脚本参数和安全检查；测试版本台账边界、部署参数校验及 workflow 顺序。文档和测试不得包含真实凭据。
