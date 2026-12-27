[English](README.md) | 简体中文

# 文档索引

`docs/` 里有什么，以及哪份文档回答哪个问题。这里列出的全部是现行的；任何已被取代的都已移至 [`archive/`](#归档)。

## 现行文档

| 文档 | 它是什么 | 何时读它 |
| --- | --- | --- |
| [`collaboration-production-sync-2026-10-31.zh-CN.md`](collaboration-production-sync-2026-10-31.zh-CN.md) | 1.7.0 中的整部制作同步、被排除的媒体、本地导航、协议兼容性与安全审查。 | 你共享剧本与前期制作数据，或审查扩大的信任边界时。 |
| [`scriptcraft-writing-ports-2026-10-30.zh-CN.md`](scriptcraft-writing-ports-2026-10-30.zh-CN.md) | 已实现的写作端口、德文点击指南、v38 迁移、格式契约、安全审查与回归证据。 | 你使用或审查新的剧本写作工具时。 |
| [`scriptcraft-port-audit-2026-10-30.zh-CN.md`](scriptcraft-port-audit-2026-10-30.zh-CN.md) | 对照固定版本 ScriptCraft v0.5.0 的德文比较：现有端口、缺失功能、优先级、格式保真、安全与资产许可。 | 你决定接下来移植哪些 ScriptCraft 功能时。 |
| [`collaboration-plan-v4.zh-CN.md`](collaboration-plan-v4.zh-CN.md) | GitHub Pages 上当前无账号的 WebRTC 默认方案；无需用户安装、托管账号或连接配置。 | 你想了解当前协作架构及其网络限制时。 |
| [`collaboration-plan-v3.zh-CN.md`](collaboration-plan-v3.zh-CN.md) | 先前的中继架构，仍与可选的私有传输相关。 | 你运营私有中继或需要早期的设计推理时。 |
| [`collaboration-start-guide-de.zh-CN.md`](collaboration-start-guide-de.zh-CN.md) | 当前德文的逐步点击 Start/Join 指南。 | 你想无需设置就开始会话并邀请某人时。 |
| [`collaboration-direct-security-2026-10-30.zh-CN.md`](collaboration-direct-security-2026-10-30.zh-CN.md) | 无账号直接传输、加密边界、收到确认修复与剩余限制的审计。 | 你审查当前默认方案的安全与验证证据时。 |
| [`collaboration-security-2026-10-30.zh-CN.md`](collaboration-security-2026-10-30.zh-CN.md) | 安全发现、已实现的控制、攻击测试与受保护的公开部署要求。 | 暴露中继、共享邀请或改变协作协议之前。 |
| [`collaboration-second-audit-2026-10-30.zh-CN.md`](collaboration-second-audit-2026-10-30.zh-CN.md) | 第二次审计、已修复的数据丢失/生命周期/缓存/可用性缺陷与当前回归结果（德文）。 | 你想了解最新的详细协作审计及其限制时。 |
| [`IMPLEMENTATION_PLAN.zh-CN.md`](IMPLEMENTATION_PLAN.zh-CN.md) | 总计划与仓库级事实来源：产品范围、编号的工作流与批次，以及规则（整个代码库中的 § 引用都指向这里）。篇幅大——按节号导航。 | 你需要某功能的预期设计，或注释引用了 `§` 时。 |
| [`handover-2026-08-23.zh-CN.md`](handover-2026-08-23.zh-CN.md) | 最近一次会话结束时的工作状态，以及下一次会话应接手什么。 | 你开始一次会话并想了解当前前线时。 |
| [`codebase-audit-2026-08-24.zh-CN.md`](codebase-audit-2026-08-24.zh-CN.md) | 最新一轮：lint 债务清零、清理它暴露的缺陷，以及补全制作闭环的七个功能（日报、摄影机/录音报表、连续性记录活页夹、ALE、机位覆盖与排期检查、magic hour）。以对上一份审计开放清单的答复结尾。 | 你想了解诚实的当前状态与开放债务清单时。 |
| [`codebase-audit-2026-08-23b.zh-CN.md`](codebase-audit-2026-08-23b.zh-CN.md) | 先前的完整审计与随后的整改轮次。仍是测试层设计与 `FloorPlanContext` 加固背后推理的最佳记录。 | 你想了解当前测试网背后的*为什么*时。 |
| [`handover-continuity-reports.zh-CN.md`](handover-continuity-reports.zh-CN.md) | 连续性记录模块的规格——条次日志、拍摄日清单与 DaVinci Resolve 元数据 CSV——**现已建成**（`src/domain/continuity/`，架构 v24）。保留它是因为它记录了决策及其背后的推理，包括两个在构建中途修订的。列契约位于其旁边的 [`resolve-metadata-template.csv`](resolve-metadata-template.csv) 中。 | 你更改连续性记录 / Resolve 工作，或想知道它为何是这种形状时。 |
| [`testing-layers.zh-CN.md`](testing-layers.zh-CN.md) | 五个测试层中每层捕捉其他层不能捕捉的什么，以及新功能的测试属于哪里。建立在证据而非理论之上：连续性记录模块的缺陷分布，其中 1,400 个绿色单元测试漏掉了四个 bug 中的三个，因为它们位于接缝处。 | 你添加功能并想知道要测试什么，或不熟悉层中的测试刚失败时。 |
| [`regression-checklist.zh-CN.md`](regression-checklist.zh-CN.md) | 涵盖现有功能契约的手动 QA 清单。 | 发布之前，以及任何存储、画布或架构重构之后。 |
| [`collaboration-boundaries.zh-CN.md`](collaboration-boundaries.zh-CN.md) | 每件新状态必须被分配到的四种状态类别（共享/持久、个人、临时、派生）。 | 你添加状态并必须决定它属于哪里时。 |
| [`draft-curated-film-fixtures.zh-CN.md`](draft-curated-film-fixtures.zh-CN.md) | 精选影视灯具规格的未验证草稿，未接入应用。带有其自己的来源警告。 | 你处理灯具数据时——先读警告。 |
| [`screenshots/`](screenshots) | 根 `README.md` 使用的截图。 | 你改变了 README 展示的界面时。 |

## 归档

[`archive/`](archive) 是历史性的。那些文档在撰写时是准确的，保留它们是因为它们记录了事情为何是现在这样，但它们**不**被维护，不应被当作当前状态：

- `codebase-audit-2026-08-21.md`、`codebase-audit-2026-08-22.md`、
  `codebase-audit-2026-08-22b.md`、`codebase-audit-2026-08-23.md` — 较早的
  审计轮次，已被 `codebase-audit-2026-08-23b.md` 取代。08-23 那份
  值得记在心里而不是去读：它的大多数开放发现都在 b 轮次中关闭，
  它自己也这么说。
- `implementation-audit-2026-08-21.md` — 截至该日期对计划工作流的一次性状态扫查。
- `implementation-progress.md` — 已落地批次的持续记录；交接文档
  与最新审计现在承载这些内容。
- `batch1-notes.md` — Batch 1 基础交付了什么。
- `review-response-2026-08-23.md` — 对已推送状态的外部审查的逐点答复。
