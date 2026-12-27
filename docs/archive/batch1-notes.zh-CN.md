# Batch 1 说明——基础

> Batch 1 的记录（总体计划 §41 “Batch 1 — Foundation”、§48）。Batch 1 是所有并行功能工作的前置条件（Gate A）。

## Batch 1 交付了什么

- **中央 ID 服务**（`src/domain/ids.ts`）：`createId(prefix)`，由 `crypto.randomUUID()` 支撑并带兜底；`isGeneratedId()` 辅助函数。所有持久化实体使用全局唯一 ID（规则 16）。
- **深拷贝／重映射**（`src/domain/clone.ts`）：`cloneSetupWithNewIds`／`cloneProjectWithNewIds` 在复制／作为副本导入时重新生成嵌套 ID 并重映射内部引用；由单元测试覆盖。
- **Schema 版本管理 + 迁移框架**：项目携带 `schemaVersion`；`src/domain/migrations/` 中确定性的版本化迁移（`v1-to-v2`、链式运行器）；旧的已保存 JSON 仍可无损加载（规则 8）；包含迁移 fixture 测试。
- **存储门面**（`src/utils/projectLibrary`）：项目持久化位于实现 `ProjectStore` 形态的同步门面之后，向以 IndexedDB 为主存储演进（计划 §5.1）；组件从不直接接触存储引擎。
- **验证框架**（`src/domain/validation.ts`）：可组合的纯验证器，返回结构化问题（`severity`／`code`／`entityId`／`message`），包括重复 ID 与悬空引用检查；仅在有意义的边界上运行。
- **测试基础设施**：Vitest 配 jsdom 环境与用于存储测试的 `fake-indexeddb`；领域测试位于 `src/domain/__tests__/` 与 `src/utils/__tests__/` 下。
- **CI**（`.github/workflows/ci.yml`）：每次 push／PR 时 install → typecheck → test → lint → build → GH_PAGES 子路径构建。
- **治理文档**：本文件、`AGENTS.md`（提炼的 agent 规则）、`docs/collaboration-boundaries.zh-CN.md`（四类状态 + 文档划分）、`docs/regression-checklist.md`（既有功能契约，包括打包的演示项目路径）。
- **总体计划已提交入库**，位于 `docs/IMPLEMENTATION_PLAN.md`；`AGENTS.md` 必须与之保持同步。

## 新依赖的理由（规则 31）

全部仅作为 **devDependencies 添加——零运行时依赖新增**：

| 依赖 | 理由 |
|---|---|
| `vitest` | 计划 §3.8／规则 7 要求的测试运行器（为每个领域计算／迁移写单元测试）；Vite 原生，无额外构建配置。 |
| `jsdom` | Vitest 的 DOM 环境，使与组件相邻的工具可以无界面测试。 |
| `fake-indexeddb` | 内存中的 IndexedDB 实现，使 CI 中无需浏览器即可确定性地测试存储门面。 |

## Batch 1 之外跟踪的后续事项

- 规范单位模块（`src/domain/units.ts`）的策略随第一个技术领域批次落地。
- IndexedDB 资产存储与自动保存／保存状态 UX 跟随项目存储迁移（计划 §5.2、§5.5）。
