# Open Shot Designer — vNext 实施计划

> **状态：** 已评审的主计划——已于 2026-08-21 对照完整的产品讨论核查  
> **用途：** 仓库层面的事实来源，供人类开发者和 AI 编程智能体使用。  
> **品牌：** 改品牌一事有意推迟。架构必须保持与产品名称无关，以便日后更改品牌时无需触及领域逻辑或持久化的项目模式。  
> **核心方向：** 模块化、本地优先的制作规划套件，支持可选的自托管协作。  
> **关键原则：** 剧本是可选的。无论是演唱会、广播、广告、采访、现场活动、演播室拍摄、照片拍摄，还是独立的平面图，本软件都必须同样好用。  
> **实施规则：** 在逐步替换旧有架构约束的同时保留当下有用的工作流；不要进行大爆炸式重写。

## 如何使用本文档

这是**主产品/架构计划**，并不要求每个编程智能体在触碰一个文件之前先读完 3,000 多行。

推荐的智能体工作流：

1. 阅读第 **1–5** 节，了解产品理念、不可妥协的规则、核心实体和存储边界。
2. 阅读所分配工作流对应的章节。
3. 阅读第 **39–44** 节，了解智能体协调、依赖关系、里程碑关卡和 QA 期望。
4. 阅读可追溯性检查清单中的相关行。
5. 只实施所分配的切片，并将 PR/任务链接回适用的章节。

应根据本文档中锁定的规则生成一份更短的 `AGENTS.md`，并保持其与这些规则同步。

### 章节地图

```text
1–5    产品理念、规则、核心模型、存储/协作边界
6–11   画布、素材库、架构、演唱会、广播、桁架
12–16  剧本、拍摄地、排期、制作日、通告单
17–24  灯具、DMX、连接、线缆、信号、供电、吊装、后勤
25–34  视觉参考与协作
35–38  未来的运营模块和可复用模板
39–44  智能体执行、依赖关系、关卡、风险、QA
45–49  部署契约、理念、决策、可追溯性
```

---

# 1. 产品愿景

Open Shot Designer 应从一个镜头/平面图工具演进为一个模块化的制作规划套件，其中所有制作数据都能相互连接，而不强迫用户进入某一种工作流。

同一套项目模型应支持：

- 叙事电影
- 纪录片
- 广告
- 音乐视频
- 演唱会拍摄
- 广播 / OB
- 演播室制作
- 现场活动
- 采访
- 照片拍摄
- 不带任何剧本的技术平面图

系统应连接：

```text
Project
├── People
├── Locations / Venues
├── Plans
├── Setups
├── Shots / Cues
├── Production Days
├── Equipment
├── Assets
│
├── Optional Script
│   ├── Script Scenes
│   ├── Characters
│   └── Breakdown
│
└── Optional Live Production
    └── Run-of-Show Cues
```

长期工作流应允许：

```text
Script / Venue / Brief
        ↓
Locations & Plans
        ↓
Setups / Stage / Camera Positions
        ↓
Shots / Cues / Coverage
        ↓
Schedule / Production Days
        ↓
Call Sheets / Crew Sheets
        ↓
Equipment / Fixtures
        ↓
DMX / Power / Cables / Signal / Rigging
        ↓
Logistics
        ↓
Shoot-Day / Show-Day Tracking
```

一切都是可选的，但一切都应能与其他一切对话。

## 1.1 产品模块家族

随着套件扩展，避免把右侧面板/导航变成一份互不相关的标签页的平铺列表。

将能力归入六个概念家族：

| 家族 | 包含 |
|---|---|
| **Plan（规划）** | 平面图、走位、拍摄地/场馆、舞台/园区设计、标注 |
| **Create（创作）** | 剧本、AV 剧本、拆解、镜头、分镜、视觉参考 |
| **Schedule（排期）** | 制作日、排期板、流程单、通告单/演职表、现场/演出日 |
| **Technical（技术）** | 器材、灯光、灯具、DMX、线缆、信号、供电、吊装 |
| **Logistics（后勤）** | 箱子、机架、手推车、重量、体积、车辆、进场/撤场 |
| **Collaborate（协作）** | 分享、评论、在线状态、权限、修订/活动 |

这些是信息架构家族，**不是彼此独立的数据库**。

UI 可以将它们呈现为分组导航、工作区或上下文工具；确切的导航设计可以演进。

重要规则是：

> 添加一个新模块不应要求为每位用户再添加一个永久可见的顶层标签页。

## 1.2 工作区预设，而非彼此独立的应用

> **已于 2026-12-03 被取代。** 预设和按项目控制模块可见性已被移除：每个项目都是一个开放的平面图项目，拥有全部工作区。以下文本作为历史保留；存续下来的规则是，任何工作区都不得成为另一个工作区运作的前提。

该套件应支持项目/工作区预设，用于配置默认可见的模块，而不改变底层项目允许包含的内容。

初始预设应包括：

```text
Blank Floor Plan
Shot Planning / Blocking
Narrative Film
Documentary
Commercial / AV Script
Interview
Concert / Live Event
Broadcast / OB
Studio Production
Photo Shoot
Custom
```

示例：

**Shot Planning / Blocking（镜头规划 / 走位）**保留当前快速工作流：

```text
Plan
Shots
Storyboard
Equipment
Inspector
Export
```

它可以预置 Camera A + Actor A + Shot 1，与当前快速上手体验相匹配，而不要求有剧本。

**Narrative Film（叙事电影）**可以显示：

```text
Script
Breakdown
Plans
Shots
Storyboard
Schedule
Call Sheets
Equipment
```

**Concert / Live Event（演唱会 / 现场活动）**可以显示：

```text
Venue
Stage / Plan
Cameras
Run of Show
Lighting
DMX
Power
Cables / Signal
Rigging
Logistics
Production Day
```

**Blank Floor Plan（空白平面图）**可以只显示：

```text
Plan
Inspector
Assets
Annotations
Export
```

用户必须能够日后启用或隐藏模块。预设是 UX/工作区配置，**不是硬性的数据模型限制**。

建议概念：

```ts
interface WorkspaceProfile {
  preset:
    | "blank"
    | "shot_planning"
    | "narrative"
    | "documentary"
    | "commercial"
    | "interview"
    | "concert"
    | "broadcast"
    | "studio"
    | "photo"
    | "custom";

  enabledModules: ModuleId[];
}
```

任何持久化实体都不应仅仅因为其模块被隐藏就变得无效。

---

# 2. 不可妥协的架构规则

这些规则也应复制到仓库层面的 `AGENTS.md` 中。

1. **除非明确是剧本功能，否则任何功能都不得要求有剧本。**
2. **任何核心功能都不得要求有协作服务器。**
3. 静态独立构建必须保持可用，包括在技术上可行的情况下支持 GitHub Pages。
4. 业务/领域计算必须位于 React 组件之外。
5. 避免新增 `any` 类型。
6. 每次持久化模式变更都需要迁移。
7. 每项重要的领域计算都需要单元测试。
8. 现有的已保存项目/导入必须继续能够加载。
9. 在适当的情况下，UI 必须支持鼠标和触控。
10. 触控笔/Pencil 支持必须使用同一套画布架构，而不是一个独立的应用模式。
11. 不要在随机组件内部创建一次性的 SVG 制作符号。
12. 所有制作平面图符号都通过共享的素材库（Asset Library）。
13. 缺失的技术数据必须保持为 `unknown`；绝不要悄悄将其替换为 `0`。
14. 以明确的规范单位存储技术量，仅在显示/导出时转换；绝不要混用隐含的公制/英制值。
15. 吊装和电气计算是规划辅助工具，不是工程或安全认证。
16. 每个持久化实体都必须使用全局唯一 ID。
17. 重型二进制素材不得直接嵌入协作项目状态中。
18. 即使在同步服务器存在之前，设计新数据结构时也必须考虑协作。
19. 离线工作必须保持可能。
20. 改品牌必须是呈现/配置层面的事，而不是领域模型层面的事。
21. 避免庞大的跨领域上下文对象。
22. 协作框架必须是我们的/可自托管的；不要让 Firebase、Supabase 或其他托管 SaaS 成为必需依赖。
23. 持久化项目状态和临时在线状态必须分开。
24. 协作撤销/重做绝不得意外撤销其他用户的远程更改。
25. 项目数据应可划分为合理的协作文档；不要假设只有一个庞大的 CRDT 文档。
26. 素材必须通过 ID/元数据引用，而不是以 base64 嵌入主项目状态中。
27. 在切实可行的情况下，技术源数据必须保留来源/版本元数据。
28. 绝不要从型号名称中发现的任意数字推断灯具功率（例如，型号编号不是瓦数）。
29. 外部图片/内容集成必须使用明确的提供方适配器，并尊重来源署名/许可；不要抓取第三方库。
30. 当在线提供方不可用时，静态/独立模式必须优雅降级。
31. 新增依赖需要在 PR/任务说明中提供简短的书面理由；在合理的情况下保留有意保持精简的前端。
32. 智能体不得悄悄选择或更改产品许可证、品牌名称、CRDT 库、后端技术栈、拖放库或身份验证策略。
33. 高频协作数据（光标移动、视口、实时选择）绝不得持久化到正常的项目历史中。
34. 本地优先协作必须容忍暂时的网络中断，并在重新连接后协调一致。
35. 每个外部来源的数据库快照都必须记录来源、版本/日期，以及适用的署名/许可证信息。
36. 平面图/画布引擎必须在没有剧本、排期、器材、账号或服务器连接的情况下保持可用。
37. 报告、清单和生成的文书应源自规范的项目数据；存储明确的覆盖/快照，而不是隐藏的重复副本。
38. 持久化的本地偏好、仅限本地会话的 UI 状态、共享项目状态和广播在线状态必须保持彼此不同。

---

## 2.1 当前仓库基线

本计划基于当前代码库，当重大架构变更落地时必须更新。

当前重要特征：

```text
React + Vite + TypeScript
Very small dependency footprint
Current package metadata declares GPL-3.0
Browser-local project library
localStorage project persistence
Large FloorPlanContext spanning many domains
No dedicated automated test runner yet
No collaboration backend
No IndexedDB persistence layer yet
No CRDT/local-first sync layer yet
Existing screenplay parser and lined-script workflow
Existing shot/camera synchronization
Existing equipment panel
Existing cable plan elements
Existing basic power planning
Existing basic DMX patching
Existing GitHub Pages deployment
```

催生本计划的已知架构压力点：

- `FloorPlanContext` 已成为一个宽泛的跨领域上下文，应逐步分解。
- 项目/素材持久化需要超越 `localStorage`，尤其是对于分镜/参考媒体。
- ID 目前在多处生成，需要一个统一策略。
- 当前 DMX 通道占用是通用的灯具类型猜测，而不是确切的灯具模式数据。
- 当前 DMX 分配逻辑在真正用于制作之前需要边界/间隙测试。
- 当存在权威的灯具数据时，当前供电估算必须停止依赖通用/型号编号启发式方法。
- 当前 `SceneSetup` 概念混淆了剧本场景、物理拍摄地和机位覆盖设置；在排期和协作扩展之前，需要将这些概念分开。
- 当前仓库/软件包许可证是 GPL-3.0。未来的商业/许可证方向已推迟，但实施智能体不得在没有单独的明确决策/法律审查的情况下更改许可证或移除声明。

---

# 3. 阶段 0 — 稳定现有应用

> **术语：** 以下阶段章节描述的是逻辑能力/依赖阶段。第 41 节的**实施批次（Implementation Batches）**是为并行 AI/人类开发推荐的实际排序。当两者不同时，以依赖关卡和实施批次来控制执行顺序。

在开展重大的新功能工作之前先做这件事。

## 3.1 中央 ID 系统

用共享的 ID 工具替换临时拼凑的 ID 生成方式。

示例：

```ts
createId("shot")
createId("camera")
createId("setup")
createId("location")
createId("asset")
createId("fixture")
```

首选的底层实现：

```ts
crypto.randomUUID()
```

如有需要，带一个安全的回退方案。

### 必需的修复

复制一个设置必须重新生成嵌套 ID 并重新映射所有内部引用。

深拷贝/重新映射操作必须处理：

- 设置 ID
- 镜头 ID
- 摄影机 ID
- 演员 ID
- 灯光 ID
- 道具 ID
- 线缆 ID
- 剧本台词行
- 剧本标记
- AV 剧本行
- 分镜/画面引用
- 元素引用
- 主体引用
- 父级/分组引用
- 未来的端口/连接引用

### 验收标准

- 复制一个复杂的设置。
- 不残留重复的持久化 ID。
- 副本内部的所有链接都指向复制出的实体，而不是原件。
- 项目范围内的查找不会发生冲突。

---

## 3.2 项目模式版本化

每个已保存的项目都必须包含：

```ts
interface Project {
  schemaVersion: number;
  id: string;
  ...
}
```

添加：

```text
src/domain/migrations/
  index.ts
  v1-to-v2.ts
  v2-to-v3.ts
  ...
```

### 要求

- 迁移是确定性的。
- 旧的项目 JSON 导入仍能加载。
- 迁移失败产生有用的错误信息。
- 在测试中保留迁移夹具文件。

### 旧版 `SceneSetup` → vNext 迁移策略

不要试图自动从旧项目推断出一个完美的规范化制作结构。

初始迁移应优先考虑**无损保留**：

1. 每个旧版 `SceneSetup` 都成为一个 vNext 设置/平面图表示，且不丢失元素、镜头、剧本标记、背景图片、网格/画布状态或走位数据。
2. 不要自动判定旧版的墙/家具是一个可复用的拍摄地主平面图（Location Master Plan）。将它们保留在迁移后的设置中，直到用户明确将其提升/提取为主平面图。
3. 尽可能保留现有的剧本文本和剧本行 ID。
4. 仅在场景边界/编号能够安全映射的地方创建/链接规范的 `ScriptScene` 实体；含糊的情况应保持可审查，而不是去猜测。
5. 旧版自由文本的拍摄地标题可以播种生成建议的 `Location` 实体，但别名/合并在含糊时需要审查。
6. 现有的摄影机↔镜头、剧本标记↔镜头和分镜关系必须存续。
7. 迁移测试必须覆盖带剧本和不带剧本的项目。

这可以防止规范化项目悄悄改变现有的制作。

---

## 3.3 拆分领域类型

摆脱一个庞大的 `src/types/index.ts`。

目标结构：

```text
src/domain/
  project/
  people/
  locations/
  plan/
  shots/
  script/
  scheduling/
  equipment/
  fixtures/
  dmx/
  cable/
  signal/
  power/
  rigging/
  logistics/
  moodboard/
  assets/
  collaboration/
```

每个领域拥有：

- 类型
- 纯逻辑
- 序列化/迁移辅助函数
- 验证
- 测试

---

## 3.4 拆解 `FloorPlanContext`

逐步进行。

**增长冻结（2026-08-26）。** 在下述拆分发生之前，不得向 `FloorPlanContext.tsx` 添加新的 action、派生值或状态字段。新的 action 是作用于 `(project) => project` 的领域 reducer，在需要的地方消费；新的派生值位于 `src/domain/` 中，并由渲染它们的组件调用。该文件一直随着每个功能增长——在这条规则出台前的几天里大约增长了两百行——而每次添加都使最终的切割变得更难。拆分仍然会在某个功能迫使它发生时进行，但只有在文件先停止增长之后。

提取领域/服务边界，例如：

```text
ProjectService
PlanService
ShotService
ScriptService
EquipmentService
ScheduleService
AssetService
UserPreferencesService
```

除非必要，不要立即用一个新的状态库替换一切。

在添加另一个依赖之前，先评估独立的 React context/reducer。

### 重要

诸如此类的函数不得位于 UI 组件内部：

```text
autoPatchFixtures()
calculateCableLength()
buildCharacterReport()
calculateRigLoad()
computeDayEquipment()
scheduleScene()
```

---

## 3.5 类型安全改进

逐步向严格的 TypeScript 迈进。

目标：

```json
{
  "strict": true
}
```

在代码库准备好之前，不要全局开启它。

为现有的 `any` 逃逸创建一个可追踪的清理清单。

还要审查 `allowJs: true` 是否仍然需要。仅当现有代码已迁移/测试通过时才逐步禁用宽松的编译器选项；不要在一个庞大的无关 PR 中翻转严格程度。

---

## 3.6 验证框架

引入可组合的领域/项目验证，而不是分散的仅 UI 检查。

概念上：

```ts
interface ValidationIssue {
  severity: "error" | "warning" | "info";
  code: string;
  entityId?: string;
  message: string;
}

validateProject(...)
validatePlan(...)
validateSchedule(...)
validateDmxPatch(...)
validateConnections(...)
validatePowerPlan(...)
validateRiggingPlan(...)
```

**错误**的示例：

- 一个项目/文档内重复的持久化 ID
- 悬空的必需引用
- 无效的模式/迁移结果
- 打开项目所需的损坏的素材引用

**警告**的示例：

- DMX 冲突
- 缺失器材重量
- 线缆连接器不匹配
- 排期/演员可用性冲突
- 设置引用了一个已分离/缺失的主平面图
- 技术估算使用了通用回退

规则：

- 导入/迁移在替换一个有效的已保存项目之前运行结构验证。
- 在可能的情况下，UI 警告链接回受影响的实体。
- 领域验证器是纯粹的/可测试的。
- 不要在每次指针移动时运行昂贵的全项目验证；增量验证或在有意义的提交边界处验证。

---

## 3.7 品牌中立性

即使改品牌已推迟，也要从领域/存储代码中移除可避免的品牌耦合。

创建一个小的呈现层品牌配置，例如：

```ts
interface BrandingConfig {
  productName: string;
  shortName: string;
  logoAsset?: string;
  website?: string;
}
```

规则：

- 不要仅仅因为产品日后改名就重命名持久化的模式字段。
- 如果可能使用稳定的中立命名空间，不要把产品名称烘焙进新的 IndexedDB 对象存储名称中。
- 导出可以显示当前配置的品牌，但项目数据保持品牌中立。
- 仓库/软件包改名是一个独立的未来任务。
- 审查序列化器、导出、标题、本地存储键和 UI 文本中现有的硬编码产品/作者名称；将真正的品牌移入配置，同时保持旧版存储迁移兼容。

---

## 3.8 测试基础设施

推荐：

- Vitest —— 领域/单元测试
- React Testing Library —— 重要的组件行为
- Playwright —— 工作流/冒烟/视觉测试

CI 最终应运行：

```text
npm ci
npm run typecheck
npm run test
npm run build
npm run e2e-smoke
```

---

# 4. 阶段 1 — 核心制作领域模型

项目是中心，而不是剧本。

## 4.1 拍摄地 / 场馆

```ts
interface Location {
  id: string;
  name: string;
  aliases?: string[];

  /** Optional parent for venue areas / sub-locations such as Arena → Backstage. */
  parentLocationId?: string;

  type:
    | "location"
    | "studio"
    | "stage"
    | "venue"
    | "arena"
    | "outdoor"
    | "other";

  address?: string;
  contactIds?: string[];
  notes?: string;

  masterPlanId?: string;
  referenceAssetIds: string[];
}
```

未来的增补可能包括：

- 停车
- 装卸区
- 剧组基地（unit base）
- 供电可用性
- 互联网
- 通行说明
- 纬度/经度
- 日照说明
- 紧急信息

---

## 4.2 平面图文档

平面图不得要求有剧本场景。

```ts
interface PlanDocument {
  id: string;
  name: string;

  locationId?: string;

  baseElements: PlanElement[];
  layers: PlanLayer[];
}
```

示例：

- 公寓主平面图
- 主舞台
- 竞技场广播园区
- 演播室平面图
- 采访设置
- 空的自定义绘图

---

## 4.3 设置（Setup）

```ts
interface Setup {
  id: string;
  name: string;

  locationId?: string;
  basePlanId?: string;

  scriptSceneId?: string; // explicitly optional

  /**
   * Ordering only. Canonical shot membership is carried by Shot.setupId.
   */
  shotOrderIds: string[];

  overlayElements: PlanElement[];
}
```

### 叙事示例

```text
Kitchen Master Plan
├── Scene 17 — Wide Setup
├── Scene 17 — Close-Up Setup
└── Scene 29 — Night Setup
```

### 演唱会示例

```text
Main Stage
├── Camera Layout
├── Broadcast Layout
├── Lighting Plot
└── Cable / Power Layout
```

不需要剧本。

### 设置排期规则

一个 `Setup` **不归某一个制作日所有**。不要将规范的 `productionDayId` 直接存储在 `Setup` 上。

设置、场景、镜头或 cue 通过 `ScheduleBlock` 引用来排期。这允许：

- 在日子之间移动工作，而不改变底层的创作/技术实体
- 在必要时将一个场景/设置拆分到多天
- 将一个设置复用于彩排日和拍摄/演出日
- 未来有多个排期版本

---

## 4.4 剧本场景是一个独立的可选实体

不要让 `Setup` 本身代表规范的剧本场景。

```ts
interface ScriptScene {
  id: string;
  sceneNumber: string;
  heading: string;

  intExt?: "INT" | "EXT" | "INT_EXT" | "OTHER";
  locationId?: string;
  subLocation?: string;
  timeOfDay?: string;

  synopsis?: string;
  pageLengthEighths?: number;

  characterIds: string[];
  breakdownItemIds: string[];
}
```

单个 `ScriptScene` 可以有：

- 零个设置
- 一个设置
- 多个设置
- 分布在几个设置中的镜头
- 跨越不止一个制作日的排期块

同一个 `Location` 可以链接到许多剧本场景。

---

## 4.5 拆解条目

使用可复用的结构化拆解实体，而不是把一切都埋在文本标签里。

```ts
interface BreakdownItem {
  id: string;
  category:
    | "prop"
    | "wardrobe"
    | "vehicle"
    | "sfx"
    | "vfx"
    | "makeup"
    | "animal"
    | "stunt"
    | "sound"
    | "music"
    | "extras"
    | "special_equipment"
    | "other";

  name: string;
  notes?: string;
  sourceScriptLineIds?: string[];
}
```

拆解条目可以链接到场景、角色、部门、排期日和器材需求。

---

## 4.6 镜头成为独立的制作实体

今天，镜头紧紧嵌套在场景设置之下。vNext 模型应允许镜头即使在没有剧本、甚至尚未创建平面图时也能存在。

概念上：

```ts
interface Shot {
  id: string;
  name: string;

  setupId?: string;
  scriptSceneId?: string;
  segmentId?: string;

  cameraId?: string;

  /** One or more lined-script/range references; do not reduce coverage to one line ID. */
  scriptCoverageIds?: string[];

  screenDurationSeconds?: number;

  /** Production-time planning; distinct from final screen duration. */
  estimatedSetupMinutes?: number;
  estimatedShootMinutes?: number;
  estimatedResetMinutes?: number;

  status: "planned" | "ready" | "shooting" | "taken" | "omitted";
}
```

现有的镜头字段——镜头（lens）、景别、运动、帧率、分镜、主体、摄影机标签、备注和排序——仍是迁移后领域的一部分。

### 规范归属规则

避免将同一关系作为可独立编辑的数据保存在两个地方。

例如：

- `Shot.setupId` 是规范的归属关系；`Setup.shotOrderIds` 仅控制排序。
- 如果一个镜头属于一个其 `scriptSceneId` 已知的设置，通常应通过设置推导场景，而不是在镜头上冗余存储相同的场景 ID。
- `Shot.scriptSceneId` 对于在被分配到设置之前就已与剧本链接的镜头，或对于明确的镜头级剧本链接，仍然有用。
- `Location` 通常应通过链接的设置/剧本场景推导，除非存在有意的镜头级拍摄地覆盖。
- 排期分配位于排期块中，而不是镜头本身上。

引用完整性辅助函数/测试必须在复制/删除/导入/迁移后检测悬空 ID。

---

## 4.7 非剧本制作段落

现场、广播、纪录片和广告工作通常需要一个既不是剧本场景、也不是单个 cue 的分组概念。

添加一个可选的通用制作段落：

```ts
interface ProductionSegment {
  id: string;
  name: string;

  kind:
    | "song"
    | "act"
    | "interview"
    | "presentation"
    | "commercial_segment"
    | "sequence"
    | "custom";

  plannedDurationSeconds?: number;
  locationId?: string;

  notes?: string;
}
```

示例：

```text
Song 1
Artist Entrance
Interview with CEO
Awards Block
Product Beauty Sequence
Halftime Segment
```

一个段落可以拥有/链接：

- 镜头
- 机位覆盖分配
- 流程单 cue
- 设置
- 参考/视觉参考卡片

这为无剧本项目提供了一流的组织结构，而不假装它们有剧本场景。

---

## 4.8 人员

创建一个通用的“人员/联系人”领域，可支持：

- 工作人员（Crew）
- 演员（Cast）
- 出镜人员（Talent）
- 场馆联系人
- 供应商
- 客户
- 嘉宾
- 艺人
- 技术人员

避免每个模块各有一套互不相关的通讯录。

概念上：

```ts
interface Person {
  id: string;
  displayName: string;

  kind?: "crew" | "cast" | "talent" | "contact" | "client" | "artist" | "other";

  department?: string;
  role?: string;

  email?: string;
  phone?: string;

  notes?: string;
}
```

`Character` 和 `Person` 有意不同：

- **Character（角色）** = 剧本/故事实体
- **Person（人员）** = 真实的演员/出镜人员/工作人员/联系人

演员分配（cast assignment）将它们链接起来，而不是将它们合并为一个对象。

未来的 **CollaborationUser/Account（协作用户/账号）**也是一个独立的身份：

- 协作用户 = 经身份验证可编辑/查看软件的人
- 制作 `Person` = 列在制作的演员/工作人员/联系人数据中的人

当同一个人两者都是时，它们可以可选地链接，但不得共享一个规范的 ID/模型。嘉宾编辑者不应自动出现在工作人员名单中，工作人员联系人也不应自动获得软件访问权。

在需要时使用明确的演员/出镜人员分配：

```ts
interface CastAssignment {
  id: string;
  characterId: string;
  personId: string;
  notes?: string;
}
```

对于无剧本的制作，出镜人员可以只是一个 `Person`，没有任何 `Character`。

---

## 4.9 工作区 / 模块激活

在基础实体存在之后再实施工作区预设。

重要：

- 模块可见性不等于数据删除。
- 打开一个演唱会项目不得将剧本标签页强加进用户的工作流。
- 打开一个叙事项目不得永久隐藏技术模块。
- 用户可以切换到自定义工作区。
- 项目模板可以预先填充有用的图层、报告和素材类别。

验收示例：

```text
New Project → Blank Floor Plan
```

直接打开一个真正干净的平面图工作区，没有强制的演员/摄影机/镜头预置。

当前快速的 Camera A + Actor A + Shot 1 预置移至 **Shot Planning / Blocking（镜头规划 / 走位）**（以及可选的 Narrative）预设，而不是被移除。

```text
New Project → Concert / Live Event
```

打开时带场馆/舞台/摄影机/现场制作工具，没有强制剧本。

```text
New Project → Narrative Film
```

打开时带剧本/机位覆盖工具，但仍可使用 DMX、供电、线缆和后勤。

---

## 4.10 器材身份与平面图放置

不要让平面图元素本身成为一件/一类器材的唯一身份。

将这些概念分开：

```text
Equipment Profile / Catalog Item
    What it is
    Model/specification
    Physical/technical data

Equipment Inventory Item (optional)
    A specific owned/rented unit
    Asset tag / serial / supplier

Plan Placement
    Where an instance appears on a plan

Equipment Requirement
    How many are needed for a setup/day/package
```

概念上的通用档案：

```ts
interface EquipmentProfile {
  id: string;
  category: string;

  manufacturer?: string;
  model?: string;

  dimensions?: Dimensions;
  weightKg?: number;
  powerWatts?: number;

  portDefinitions?: ConnectionPortDefinition[];

  source?: SourceMetadata;
}
```

`FixtureProfile` 为灯光控制数据扩展/特化这一概念。

这种分离对以下事项很重要：

- 器材清单
- 多次复用同一型号
- 端口/信号流
- 供电计算
- 吊装重量
- 后勤
- 排期/当日器材包
- 未来的库存/序列号追踪

当不存在外部数据集时，用户必须能够为摄影机、辅助器材、音频、视频、广播、供电和后勤装备创建/编辑**自定义器材档案**。

外部数据集应丰富同一套内部档案模型，而不是创建平行的不兼容目录。

制作平面图**符号仍然是视觉定义**。它们可以提供视觉端口锚点位置，但在有器材/灯具档案时，权威的连接器/协议数据来自该档案。

---

## 4.11 单位和物理量

为技术计算选择规范的内部单位。

推荐方向：

```text
Length / dimensions: millimeters (or one explicitly chosen SI base)
Plan/world coordinates: one documented physical scale
Mass: kilograms
Power: watts
Current: amperes
Voltage: volts
Angles: degrees
Time durations: seconds/minutes with explicit field names
```

显示/导出可以转换为：

```text
m / cm / mm
ft / in
kg / lb
```

规则：

- 每个计算 API 都明确其单位。
- 导入数据在适配器边界处转换。
- 用户更改显示单位绝不改变存储的物理含义。
- 报告声明所用的单位。
- 现有的平面图网格/单位偏好迁移到这套系统中。

---

## 4.12 规范关系图

这张关系图是各主要领域如何连接的概念性事实来源。

```text
PROJECT
│
├── Location / Venue
│     ├── masterPlanId ───────────────► PlanDocument
│     └── reference assets
│
├── ScriptScene (optional)
│     ├── locationId ─────────────────► Location
│     ├── characterIds
│     └── breakdown items
│
├── PlanDocument
│     └── reusable base geometry/layers
│
├── Setup
│     ├── basePlanId ─────────────────► PlanDocument
│     ├── locationId ─────────────────► Location
│     ├── scriptSceneId? ─────────────► ScriptScene
│     └── scene/setup overlay elements
│
├── ProductionSegment (optional no-script grouping)
│     ├── locationId? ────────────────► Location
│     └── cues / coverage
│
├── Shot
│     ├── setupId? ───────────────────► Setup
│     ├── scriptSceneId?* ────────────► ScriptScene
│     ├── segmentId? ─────────────────► ProductionSegment
│     ├── cameraId?
│     └── script coverage refs?
│
├── RunOfShowCue
│     └── segmentId? ─────────────────► ProductionSegment
│
├── ProductionDay
│     └── ordered ScheduleBlock refs
│            └── exactly one target:
│                ScriptScene / Setup / Shots / Cue / Segment / Manual event
│
├── EquipmentProfile
│     ├── dimensions / weight / power
│     └── logical port definitions
│
├── Plan placement / technical element
│     ├── visual symbol
│     └── equipmentProfileId? ────────► EquipmentProfile / FixtureProfile
│
└── Technical graph
      ├── fixture mode / DMX patch
      ├── port-to-port connections
      ├── cable routes
      ├── power topology
      ├── rigging loads
      └── logistics containers
```

`*` `Shot.scriptSceneId` 用于镜头需要直接的剧本链接、而非从其设置推导时，如规范归属规则所述。

### 派生视图规则

以下内容通常应从规范数据**派生**，而不是作为独立副本维护：

```text
Character report
Location report
Scene report
Department report
Equipment manifest
Day equipment package
DMX report
Cable manifest
Power report
Rigging/load report
Logistics summary
Call-sheet defaults
DOOD
One-line schedule
```

生成/发布的文档可以存储一个明确的冻结修订版加上覆盖项，但可编辑的源数据仍然是规范的。

---

## 4.13 来自平面图元素的语义链接

平面图对象应是真实制作实体的视觉**放置**，而不是在存在结构化数据时仍是孤立的标签。

示例：

```text
Actor placement
  → characterId?       (scripted)
  → personId?          (unscripted talent / real person)

Camera placement
  → equipmentProfileId?
  → equipmentInventoryItemId?
  → associated shot(s) / camera identity

Light placement
  → fixtureProfileId?
  → fixtureModeId?
  → inventory item?
  → DMX patch

Prop placement
  → breakdownItemId?
  → equipment/inventory item? when appropriate

Truss placement
  → trussProfileId?

Cable route
  → connectionId / endpoint port refs

Stage / PA / video / broadcast equipment placement
  → equipmentProfileId?
```

规则：

- 即使某个条目未链接，人类可读的名称仍可编辑且有用。
- 链接不得要求通用/自由绘图必须有数据库档案。
- 一旦链接，报告应使用稳定的实体/档案 ID，而不是名称匹配。
- 删除平面图放置必须遵循明确的关系规则；不得悄悄删除可复用的档案、角色、人员或拆解条目。
- 删除镜头/摄影机关系应保留当前用户在有意耦合处的期望，但迁移/重构必须使级联行为明确且经过测试。

正是这一语义链接层，使一次平面图编辑能够供给镜头表、器材、DMX、供电、吊装、线缆和后勤，而无需手工复制数据。

---

# 5. 阶段 2 — 存储架构

主要持久化存储应从 localStorage 迁移到 IndexedDB。

## 5.1 存储抽象

```ts
interface ProjectStore {
  list(): Promise<ProjectSummary[]>;
  load(id: string): Promise<Project>;
  save(project: Project): Promise<void>;
  delete(id: string): Promise<void>;
}
```

独立实现：

```text
IndexedDbProjectStore
```

---

## 5.2 素材存储抽象

```ts
interface AssetStore {
  put(blob: Blob, metadata?: AssetMetadata): Promise<AssetRef>;
  get(id: string): Promise<Blob>;
  delete(id: string): Promise<void>;
}
```

素材包括：

- 分镜
- 视觉参考图片
- 拍摄地照片
- 制作 logo
- 导入的剧本
- 蓝图图片
- 参考图片
- PDF
- 附件
- 缩略图

不要将大型 base64 blob 直接存储在项目文档中。

保留当前注重存储空间的图片行为：

- 生成缩略图/预览。
- 在适当时缩小分镜/参考捕获图。
- 尽可能将宽高比/裁剪元数据与原始素材引用分开保存。
- 避免在每次保存时反复重新压缩图片。
- 允许未来在保留原始全分辨率媒体与优化的制作副本之间作策略选择。

## 5.2.1 内容寻址素材与去重

在切实可行的情况下，使用 SHA-256 内容哈希作为素材身份的一部分。

好处：

- 避免多次存储相同的图片/文件。
- 可靠的离线/共享素材引用。
- 更容易的服务器去重。
- 稳定的缓存键。

概念性引用示例：

```text
asset://sha256/8fd781fc...
```

素材元数据应包括：

```text
id
contentHash
mimeType
byteSize
width/height where applicable
createdAt
source/provenance where applicable
thumbnail refs
```

实现可以使用内部 UUID 加内容哈希；不要将存储路径暴露为持久 ID。

### 素材生命周期 / 清理

大型媒体需要明确的生命周期规则。

- 当素材 blob 被当前项目、命名修订版、已发布文档或共享记录引用时，绝不要删除它。
- 通过稳定 ID 追踪/引用素材，而不是根据文件名猜测。
- 日后为未引用的缩略图/原图提供保守的孤儿清理路径。
- 素材清理必须在本地/共享项目和命名修订版之间都安全。
- 共享服务器垃圾回收必须强制执行授权和保留规则。

---

## 5.2.2 版本化的项目包导入/导出

保持当前的 JSON 兼容性，但添加一种未来的完整项目包格式，可包含引用的素材。

概念上：

```text
project-package/
  manifest.json
  project.json
  assets/
  thumbnails/
```

要求：

- 版本化清单（manifest）
- 校验和
- 导入验证
- 缺失素材报告
- 能够将共享项目导出为可移植的本地副本
- 能够将本地项目变为共享项目，而不必要地改变其概念身份
- 检测导入时的项目 ID 冲突

当导入一个其项目 ID 已存在的包时，提供明确的语义，例如：

```text
Restore / Replace existing project
Import as a new copy
Cancel
```

`Import as a new copy`（作为新副本导入）必须使用与项目复制相同的深层 ID 重新映射规则，以免意外复用全局唯一的实体身份。

---

## 5.3 静态模式要求

当未配置服务器时：

```text
Standalone Mode

Projects → IndexedDB
Assets   → IndexedDB
Auth     → none
Sync     → none
```

该应用仍应强大且有用。

## 5.4 PWA / 真正离线的应用外壳

仅靠 IndexedDB 并不能使应用在没有网络时可加载。

在存储迁移稳定之后添加 service-worker/PWA 策略：

- 缓存应用外壳。
- 缓存捆绑/静态的灯具数据库。
- 缓存制作符号。
- 在浏览器允许时支持添加到主屏幕。
- 保持缓存/版本迁移明确。
- 绝不要不加区分地缓存经身份验证/共享的 API 响应。

目标：先前已安装/打开过的独立构建，在没有互联网连接的拍摄地仍可使用。

## 5.5 自动保存、恢复和保存状态 UX

本地优先必须让人感到可信。

要求：

- 向 IndexedDB 进行防抖/事务性自动保存
- 稳定的 `createdAt` / `updatedAt` 元数据
- 可见的保存状态，例如 `Saved locally`、`Saving…`、`Offline`、`Syncing…`、`Up to date`
- 在切实可行时从中断的写入中恢复
- 绝不要用部分解析/导入的数据覆盖有效项目
- 在提交破坏性迁移之前先导入到临时/暂存表示中
- 将上一个有效版本保留足够长的时间，以便从迁移/导入失败中恢复

不要在每次指针移动事件时频繁保存；合并高频画布更新。

## 5.6 可选的本地文件/文件夹提供方

作为后续增强，在提供方抽象之后评估浏览器 File System Access API 或等效的浏览器能力。

潜在好处：

- 明确的 `Save project package to disk`（将项目包保存到磁盘）
- 在受支持的浏览器上直接使用本地制作文件夹
- 更容易的手动备份/版本控制

要求：

- IndexedDB 仍然是可移植的回退方案。
- 不受支持的浏览器不得失去功能。
- 文件系统权限对于正常使用绝不是强制的。

---

## 5.7 为协作做好准备的数据边界 — 现在设计，稍后同步

尽管完整的协作服务器要晚得多才来，数据模型从一开始就必须可划分。

不要假设整个制作应成为一个庞大的同步文档。

候选的协作边界：

```text
Project metadata document
People / contacts document
Script document
Location documents
Plan / Setup documents
Schedule document
Equipment inventory document
Technical patch documents
Mood-board documents
Comment threads
```

最终拆分应基于实际的编辑模式和性能测试。

目标：

- 移动一把椅子不应迫使同步无关的剧本/媒体状态。
- 剧本编辑不应锁定或搅动一个大型平面图文档。
- 不同部门可以并发工作。
- 离线编辑可以在有用的边界处合并。
- 大型素材保持在 CRDT/项目 JSON 状态之外。

### 共享项目与本地偏好、本地会话、在线状态之别

有**四种**有用的状态类别。

#### 共享/持久化项目数据

```text
Camera position
Plan geometry
Script edits
Shots
Schedule
DMX patch
Cable routes
Comments
Mood-board cards
Production metadata
```

#### 持久化的本地用户/设备偏好

```text
Theme
Sidebar/panel widths
Personal panel layout
Recent/favorite assets
Last-used local tool preferences
Local-only UI settings
Possibly last personal viewport/zoom restore state
```

这些会在重新加载后为该用户/设备保留，但**不是**协作制作数据。

#### 临时的本地会话/UI 状态

```text
Open modal
Active right-panel tab
In-progress drag gesture
Current playback cursor
Transient text selection
Context-menu open state
Export dialog state
```

这既不是持久化项目数据，也不是协作在线状态。

#### 临时的协作者在线状态

```text
Cursor
Live viewport
Current selection
Who is typing
Current tool when useful
Follow-user state
```

在线状态在用户断开连接时消失，不应进入项目历史。

当某个属性合理地既可以是共享的也可以是个人的（例如临时的图层可见性）时，应明确这一选择，而不是意外地同步当前恰好位于 React 状态中的任何东西。

### 协作撤销原则

在技术上可行的情况下，撤销应限定于本地用户自己的操作。用户按下撤销不得还原另一位协作者独立的远程编辑。

这一要求必须在实施实时协作之前影响状态/历史设计。

---

# 6. 阶段 3 — 平面图引擎 2.0

## 6.1 图层系统

添加真正的平面图图层。

初始默认值：

```text
Architecture
Production
Lighting
Rigging
Cables
Annotations
References
```

每个图层支持：

- 可见
- 隐藏
- 锁定
- 不透明度
- 打印/导出可见性
- 重新排序

用户可以创建自定义图层。

---

## 6.2 自由手绘 / Pencil 支持

创建一个独立的标注图层。

工具：

- 钢笔
- 荧光笔
- 橡皮擦
- 自由手绘箭头
- 套索
- 笔画选择

使用浏览器 Pointer Events。

在可用时支持：

```text
pointerType
pressure
getCoalescedEvents()
```

### 要求

- 鼠标可用。
- 触控可用。
- Apple Pencil/触控笔可用。
- Pencil/触控笔绘图与手指平移/缩放手势互不打架。
- 绘图时仍可使用双指捏合/缩放和平移。
- 尽可能应用浏览器支持的防误触（palm-rejection）/手势启发式方法。
- 当活跃的笔笔画正在进行时，长按上下文菜单不得触发。
- 绘图不能意外删除/移动平面图器材。
- 撤销/重做支持笔画。
- 在适当时应简化/压缩笔画数据，以免长时间绘图会话使项目大小爆炸。
- 绘图可导出。
- 标注图层可以隐藏或锁定。

---

## 6.3 触控友好的上下文菜单

桌面端：

- 右键单击

触控端：

- 长按

初始操作：

```text
Open in Inspector

Lock
Unlock

Cut
Copy
Paste
Duplicate

Bring Forward
Send Back

Group
Ungroup

Hide
Show

Add Comment

Delete
```

显示的操作应取决于当前选择。

在小型/触控屏幕上，上下文菜单可以呈现为底部面板（bottom sheet），而不是微小的桌面弹出框。触控目标必须保持舒适可用，且 `Open in Inspector`（在检查器中打开）操作应突出显示。

当从空间画布上下文菜单调用 `Paste` 时，优先粘贴到调用点附近（同时为多条目选择保留相对位置），而不是总是粘贴到一个无关的默认坐标。

---

## 6.4 分组

引入真正的平面图分组：

```ts
interface PlanGroup {
  id: string;
  childIds: string[];
}
```

适用于：

- 桌子 + 椅子
- 鼓组
- 摄影机平台
- FOH 塔
- 灯光包
- 舞台平台（stage riser）
- 器材推车

## 6.5 可复用的平面图组合件

一个复杂的可复用条目不应总是变成一个庞大的 SVG。

添加诸如此类的概念：

```ts
interface PlanAssemblyDefinition {
  id: string;
  name: string;
  category: string;

  children: AssemblyChildDefinition[];
}
```

组合件是由普通平面图元素/符号构成的可复用分组。

好的候选：

- FOH 塔
- 鼓组
- 摄影机平台
- 音乐节舞台起始件
- 采访设置
- 视频村（video village）
- 广播解说位置
- 标准灯光包

用户应能够：

```text
Insert assembly
→ keep grouped
→ ungroup/edit
→ optionally save modified group as custom assembly
```

这比将每个复杂的制作对象都绘制成一个整体图标更易维护。

---

## 6.6 共享的墙体与洞口几何

平面图画布和可打印的镜头平面图从同一领域投影推导水平墙体切口。一扇其已保存位姿与墙体对齐且能容纳在墙体内的门或窗，会在墙体中心线上产生一个规范化区间。这支持现有的已保存平面图，而无需更改其模式。绘制在远离墙体处的洞口仍可作为独立的平面图元素使用。

只读 3D 预览拉伸可见的墙体，并使用相同的水平洞口区间。它将平面图比例转换为毫米，并为墙、门和窗使用明确标注的预览高度。这些假设和旋转角度仅限于预览内部。预览使用正交 SVG 投影，不需要渲染器依赖。

在支持两个视图中的墙体托管编辑之前，添加明确的宿主墙引用和局部洞口偏移，并迁移旧版平面图中无歧义的匹配。将墙基标高、墙高、洞口高度和窗台标高建模为明确的尺寸，缺失值保持未知。弧墙接头仍是一个独立的实施步骤。

编辑器还提供一个停靠的实时 3D（Live 3D）视图。它在编辑 2D 画布时保持打开，并使用与预览对话框相同的建筑投影。开关和视角是会话 UI 状态。

实时 3D 支持指针环绕（orbit），以及人员、摄影机、灯光、道具和平面图符号的示意体积。门扇和窗扇使用与墙体切口相同的推断洞口区间。编辑器、可打印平面图和 3D 预览共享一份 TypeScript 移植，移植自 ConstructCAD 的直墙 L 形和 T 形接头计算，源自
[cc_geom wall geometry](https://github.com/francisreboucas/constructcad/blob/e9978dd4d9a5158c1ae4bd2b237a0a48df657aea/crates/cc_geom/src/wall.rs)。
该移植覆盖直墙中心线。弧墙、墙体图层和持久化的接头元数据是未来的工作。

门和窗的吸附将洞口容纳在墙体内。墙体编辑在洞口能容纳时，在同一历史操作中携带附着的洞口。模式 39（Schema 39）存储明确的墙 ID，并迁移具有唯一匹配的旧版洞口。含糊的旧版洞口保持其现有的几何行为。

墙链（Wall Chain）遵循 ConstructCAD 的直墙工具。第一次单击设置一个锚点，后续单击放置线段。编辑器以平面图的单位预览长度，将分支吸附到墙轴，并接受键入的长度和角度。洞口工具默认要求一面有效的墙。Alt 单击允许自由放置。实时 3D 使用 ConstructCAD 的鼠标映射进行环绕、平移和滚轮缩放。参考资料是
[wall_tool](https://github.com/francisreboucas/constructcad/blob/e9978dd4d9a5158c1ae4bd2b237a0a48df657aea/crates/cc_app/src/tools.rs)
和 [view3d](https://github.com/francisreboucas/constructcad/blob/e9978dd4d9a5158c1ae4bd2b237a0a48df657aea/crates/cc_app/src/view3d.rs)。

墙检查器通过平面图当前单位的校准长度字段编辑端点。起点和方向得以保留。

3D 预览可以为当前设置下载一个 ConstructCAD `.ccmacro`。运行 `ccad --lang en --save-as floor-plan.ccad script floor-plan.ccmacro`，替换为下载的文件名。该宏以一个全新的英文 ConstructCAD 项目为目标，并以平面图校准的宽度和厚度创建可编辑的墙体以及托管的门和窗。它会报告因独立存在、含糊或太靠近墙端而被跳过的洞口。此交接单向覆盖建筑，并使用预览的高度假设。适配器使用
[ConstructCAD command interface](https://github.com/francisreboucas/constructcad/blob/e9978dd4d9a5158c1ae4bd2b237a0a48df657aea/docs/commands.md)。

参考：[ConstructCAD's shared parametric model and wall-hosted openings](https://github.com/francisreboucas/constructcad#features-mvp)。

---

# 7. 阶段 4 — 素材库 2.0

这应是一个专门的工作流。

## 7.1 统一的制作符号注册表

```ts
interface PlanSymbolDefinition {
  id: string;
  category: string;
  subCategory: string;

  name: string;
  keywords: string[];

  svg: string;

  defaultWidth: number;
  defaultHeight: number;

  /** Optional real-world default size for scaled floor plans. */
  defaultPhysicalSize?: {
    widthMm?: number;
    depthMm?: number;
  };

  rotationAnchor?: { x: number; y: number };

  /**
   * Visual anchor positions only. Logical port definitions come from
   * EquipmentProfile / FixtureProfile.
   */
  portAnchors?: PlanPortAnchor[];
}
```

### 规则

UI 图标和制作平面图符号是彼此独立的系统。

- UI 图标：Lucide 或标准 UI 图标集。
- 平面图符号：专门构建的 OSD 制作符号。

---

## 7.2 图标审查

每个现有的平面图素材都必须分类：

```text
KEEP
MINOR REDESIGN
FULL REDESIGN
REMOVE
```

每个符号都必须在以下比例下进行视觉审查：

```text
25%
50%
100%
200%
```

一个技术细节很丰富、但缩小后就看不清的 SVG，是一个失败的制作平面图符号。

## 7.3 符号视觉语言

在批量制作 SVG 之前，先定义一份简短的符号风格指南：

- 俯视 / 正交平面图可读性
- 一致的描边层级
- 一致的方向/朝向标记
- 在正常平面图缩放比例下细节最少
- 在有用处提供可选的安装/连接点
- 可预测的标签区域
- 主题安全的对比度
- 打印/PDF 安全的外观
- 通用符号中不加不必要的厂商品牌标识

## 7.4 灯光 / 灯具符号族

由于 OFL 是技术数据源，而不是平面图符号集，因此要创建我们自己的通用俯视灯光符号族。

初始符号族应包括：

```text
Fresnel
Profile / ellipsoidal
PAR
HMI
LED panel / softlight
Tube
Practical
Moving head — spot
Moving head — wash
Moving head — beam
Strobe
Batten / pixel bar
Follow spot position
Generic automated fixture
```

现有的辅助器材/光线修饰符号（如旗板、柔光、反光板和灯架）仍是制作符号库的一部分。

安装在灯具上的配件使用有序的修饰器堆栈。柔光箱、灯笼、Fresnel 附件、格栅/蛋格、色片、束光筒、反光罩、柔光和遮扉必须改变共享的平面图/导出符号。光束变化只能由明确的修饰器数据推导；缺少光束角或透射率时保持为
`unknown`。

光度规划接受在已知距离和光源/调光器上下文下的明确勒克斯/英尺烛光参考值。它可以推导平方反比估算和随比例变化的光锥标签，但标签是独立的、需主动开启，默认关闭。
不得从灯具名称、功率或无来源预设推断任何输出值。
计算带有仅供规划的免责声明，并在显示边界暴露勒克斯和英尺烛光，同时以勒克斯和毫米作为规范存储单位。

选定的 `FixtureProfile` 决定确切的型号/模式/数据；符号族决定可读的平面图外观。

---

## 7.5 Quick Asset Search 集成

符号注册表成为 Quick Asset Search 的搜索来源。

关键词/同义词应使诸如：

```text
mix
```

这样的搜索能找到：

```text
FOH Mixing Position
Audio Console
Monitor Console
Vision Mixer
```

以及：

```text
truss circle
```

能找到相关的圆形/弧形桁架资产。

支持别名、类别筛选以及未来的收藏/最近使用项，而不复制符号。

---

# 8. 家居 / 建筑资产扩展

## 厨房

添加：

- 地柜
- 吊柜
- 转角柜
- 厨房岛台
- 水槽
- 双槽水槽
- 炉灶 / 灶台
- 烤箱
- 冰箱
- 冷冻柜
- 洗碗机
- 抽油烟机
- 吧凳
- 食品储藏柜

## 浴室

添加：

- 马桶
- 小便池
- 洗手盆
- 双人洗手台
- 浴缸
- 淋浴
- 步入式淋浴
- 坐浴盆
- 浴室柜

## 通用建筑

添加：

- 结构柱
- 楼梯
- 螺旋楼梯
- 电梯
- 坡道
- 接待台
- 柜台
- 搁架
- 衣柜
- 储物柜
- 办公桌
- 会议桌
- 长凳
- 餐桌
- 餐厅卡座
- 吧台

---

# 9. 演唱会 / 现场制作资产重新设计

现有的现场/演唱会符号应进行统一的视觉改造。

## 9.1 舞台

添加或重新设计：

- 舞台台面
- 舞台升降台
- 舞台平台
- 伸展台
- B 舞台
- 舞台楼梯
- 舞台坡道
- 舞台侧翼
- 后台区域
- DJ 升降台
- 鼓手升降台
- 键盘升降台
- 移动升降台
- 舞台屋顶 / 屋顶结构标记
- 舞台左 / 舞台右技术区域

---

## 9.2 观众 / 场馆

添加：

- 舞台前护栏
- 防撞护栏
- 人群通道
- 安保通道
- 无障碍观看平台
- 座位区
- 站立区
- 摄影机坑位
- 摄影坑位

---

## 9.3 音频

添加/重新设计：

- 线阵列
- 地面堆叠
- 超低音阵列
- 延时堆叠/塔
- 舞台监听
- IEM 机架
- FOH 音频调音台
- 监听调音台
- 音频机架
- 舞台接口箱
- 模拟/数字分线器
- 麦克风位置
- 音箱支架
- Monitor World 区域
- PA 吊挂位置
- 延时塔 / 延时音箱位置

---

## 9.4 后台乐器 / 表演者位置

添加/重新设计常见的舞台规划资产：

- 鼓组
- 键盘 / 钢琴
- 吉他音箱
- 贝斯音箱
- 效果器板
- 麦克风支架
- 人声麦克风位置
- DI / 小型舞台接口箱
- DJ 桌 / DJ 位置
- 表演者 / 艺人位置标记

这些是平面图符号/放置项；在有用处，确切的自有/租赁器材可以链接到 `EquipmentProfile`。

---

## 9.5 视频

添加：

- LED 墙
- LED 处理器
- 投影幕
- 投影机
- 视频切换台
- 摄影机调色位置
- 回放站
- 图形站
- 监视器墙
- 视频机架

---

## 9.6 FOH / 调音塔

不要把它做成一个通用图标。

支持：

- FOH 区域
- FOH 塔
- 音频位置
- 灯光位置
- 视频位置
- 广播位置
- 平台
- 栏杆/护栏
- 出入楼梯
- 线缆入口 / 线缆出口点
- 发电机 / 配电区域

理想情况下，这些可以组合成可复用的组/模板。

---

# 10. 广播资产重新设计

添加/重新设计：

## 摄影机

- 演播室摄影机
- 广播基座
- PTZ
- ENG 摄影机
- RF 手持机
- 摇臂
- 吊臂
- 索道摄影机
- 机器人摄影机
- 解说摄影机
- 美颜摄影机

## 控制

- CCU
- RCP
- 视频切换台
- 调色员位置
- 回放 / EVS
- 图形站
- 路由器
- 跳线盘
- 监视器墙

## 车辆 / 驻地

- OB 转播车
- OB 卡车
- 卫星车
- RF 车辆
- 发电机卡车
- 制作拖车
- 技术拖车

## 场馆位置

- 解说桌
- 采访位置
- 混合采访区
- 新闻平台
- 摄影机平台
- 广播平台
- 线缆桥

---

# 11. 阶段 5 — 桁架构建器

桁架必须超越作为通用平面图道具的定位。

## 11.1 桁架配置与放置的桁架元素

将可复用的桁架规格与放置的单件分开。

```ts
interface TrussProfile {
  id: string;

  manufacturer?: string;
  model?: string;

  geometry: "box" | "triangle" | "ladder" | "other";

  lengthMm?: number;
  widthMm?: number;
  heightMm?: number;

  selfWeightKg?: number;

  source?: SourceMetadata;
}
```

```ts
interface TrussElement {
  id: string;
  profileId?: string;

  x: number;
  y: number;
  rotation: number;

  lengthOverrideMm?: number;
}
```

从通用配置开始，之后允许确切的厂商配置。

仅仅拥有桁架配置并不意味着包含结构/承载能力表。

## 11.2 桁架件

支持：

- 方形桁架
- 三角桁架
- 梯形桁架

部件：

- 直段
- 90° 转角
- 可变转角
- T 型接头
- X 型接头
- 弧形
- 圆形桁架
- 门式架
- 地面支撑塔

构建器行为应支持：

- 端点吸附
- 感知旋转的连接
- 连接链选择
- 段长编辑
- 清晰的已连接/未连接状态
- 成组/移动连接的组件而不丢失几何形状

---

## 11.3 吊装物品

添加：

- 电机 / 葫芦
- 吊点
- 下垂段
- 夹具
- 安全绳
- 吊索标记
- 吊装备注

---

## 11.4 吊挂位置 / 点载荷标注

即使在支持结构工程之前，平面图也应知道计划载荷连接在**哪里**。

允许：

- 灯具在桁架上的连接位置
- 电机/吊点位置
- 用户输入的点载荷标注
- 按桁架段/吊挂位置的载荷小计
- 缺失载荷数据警告

这些仅是规划/文档值，不得呈现为结构批准。

---

## 11.5 计划吊挂质量

初始报告：

```text
Truss self weight
Lighting fixtures
PA / speakers
Video / LED equipment
Scenery / other mounted equipment
Motors / hoists where applicable
Clamps
Safeties
Cable allowance
Accessory weight
Other user-entered weight
-------------------------
Total planned suspended mass
```

载荷模型必须足够通用，使**任何已知重量的器材**都能成为计划吊装载荷；不得硬编码为仅灯光灯具。

在线缆路线/配置提供可靠的长度和每米重量数据时，吊装线缆重量可以由线缆模型推导。否则使用明确的手动预留量，并如此标注。

### 安全边界

软件可以计算计划的附加载荷。

除非未来存在经认证的工程系统，否则不得声称结构安全。

可接受的输出示例：

> 计划附加载荷：428 kg

不可接受：

> 此桁架配置是安全的。

---

# 12. 阶段 6 — 剧本智能

现有的剧本解析器应扩展而不是替换。

## 12.1 角色目录

```ts
interface Character {
  id: string;
  canonicalName: string;
  aliases: string[];
}
```

将：

```text
JOHN
JOHN (V.O.)
JOHN (O.S.)
JOHN (CONT'D)
```

规范化为规范角色 `JOHN`，同时保留扩展/显示信息。

---

## 12.2 角色自动完成

编辑角色剧本元素时：

```text
AN
```

建议：

```text
ANNA
ANDREW
ANDRE
```

选择建议应链接到角色实体。

---

## 12.3 地点实体解析

场景标题示例：

```text
INT. JOHN'S APARTMENT - KITCHEN - NIGHT
```

潜在的规范化结构：

```text
INT/EXT: INT
Location: JOHN'S APARTMENT
Sub-location: KITCHEN
Time: NIGHT
```

不要默默过度规范化。

在含糊处提供用户可见的合并/创建选择。

支持安全的实体维护：

- 重命名规范地点
- 重命名规范角色
- 添加/删除别名
- 合并重复实体
- 在破坏性合并前显示哪些剧本场景/机位会受影响
- 在适当处保留原始剧本呈现文本

---

## 12.4 地点自动完成

输入：

```text
INT. KIT
```

应使用前缀/模糊匹配建议现有项目地点。

选择地点后，编辑器还可以建议常见的时间限定词，如：

```text
DAY
NIGHT
MORNING
EVENING
CONTINUOUS
LATER
```

选择建议会将场景链接到规范 `Location`；它不仅仅是粘贴一个无关的重复字符串。

全局重命名/合并操作必须安全地更新链接的场景标题呈现，同时在适当处保留别名/原始导入信息。

---

## 12.5 剧本分解标签

允许将文本标记为：

- 角色
- 道具
- 服装
- 车辆
- SFX
- VFX
- 化妆
- 动物
- 特技
- 声音
- 音乐
- 群演
- 特殊器材
- 其他

不要激进地自动标记任意动作行文本。建议可以协助用户，但分解分类仍可审查/编辑。

---

## 12.6 角色报告

包括：

- 所有场景
- 地点
- 剧本页数/八分之一页
- 对白数量
- 在可能处估算的银幕时间字段
- 已排期的制作日
- 以该角色为特色的镜头
- 首次出现
- 最后出现
- 服装备注
- 连续性记录备注
- 演员分配

---

## 12.7 地点报告

包括：

- 场景
- INT/EXT
- DAY/NIGHT
- 剧本总页数/八分之一页
- 演员
- 道具
- 特殊要求
- 已排期天数
- 该地点的镜头/机位
- 与该地点关联的器材/技术要求
- 平面图/主平面图状态
- 地址/场馆备注

---

## 12.8 分解到制作的动作

报告不得是死胡同的 PDF/表格。

从地点报告或剧本场景，允许诸如以下动作：

```text
Create Location
Link to Existing Location
Create Master Floor Plan
Open Master Floor Plan
Create Setup From This Scene
Create Setup At This Location
Create Production Segment At This Location
Create Unscripted Shot Plan At This Location
Show All Setups At This Location
Show Scheduled Days
```

这实现了剧本分解、地点、平面图、镜头和排期彼此喂给对方、而不是成为彼此分离的数据库的目标。

---

## 12.9 场景报告

包括：

- 标题
- 地点
- 演员
- 剧本页数/八分之一页
- 梗概
- 道具
- 服装
- 化妆
- 车辆
- 群演
- 动物
- 特技
- SFX
- VFX
- 声音/音乐
- 特殊/技术器材
- 平面图状态
- 镜头数量

---

## 12.10 部门分解报告

从同一结构化分解数据生成按部门筛选的报告。

初始部门/类别：

```text
Cast
Locations
Props
Wardrobe
Hair / Makeup
Vehicles
Extras
Animals
Stunts
SFX
VFX
Camera
Lighting
Grip
Sound
Power
Cables / Signal
Other / Custom
```

重要：

- 不要为每份报告维护同一分解项的单独手动副本。
- 报告是规范场景/分解/器材数据之上的筛选/派生视图。
- 允许导出/打印，并快速导航回源场景/项。

### 页数/八分之一页准确性

在剧本页数/八分之一页信息是估算而非从权威分页读取时，将其标注为估算。不要将近似分页呈现为确切的制作页数。

---

## 12.11 Day Out Of Days (DOOD)

一旦角色 ↔ 场景 ↔ 制作日链接存在，就生成经典的 Day Out Of Days 报告。

它应从结构化排期数据派生，而不是手动维护。

至少支持：

- 工作
- 待命
- 开始
- 结束
- 在制作模型支持时的旅行/休息日状态

确切的术语/呈现可以根据制作用户反馈完善。

---

# 13. 阶段 7 — 可复用的主地点 / 场馆

一个地点/场馆可以拥有可复用的主平面图。

示例：

```text
Apartment Kitchen — Master

Walls
Doors
Windows
Permanent cabinets
Power outlets
Fixed furniture
```

多个场景机位引用它。

场景特定的覆盖层包含：

- 演员
- 摄影机
- 灯光
- 旗板
- 线缆
- 道具
- 备注

同一系统必须适用于：

- 电影拍摄地
- 影棚
- 演唱会场馆
- 竞技场
- 剧院
- 广播驻地
- 会议空间
- 体育场

## 13.1 主平面图传播语义

主平面图与机位之间的关系必须可预测。

默认行为：

```text
Location Master Plan
    fixed / reusable environment

Setup Overlay
    actors
    cameras
    lighting
    cables
    scene-specific props
```

当主平面图变更时，链接的机位默认应看到更新后的基础几何形状。

提供明确的逃生通道：

- 当机位必须独立时，**从主平面图分离/克隆**
- 用于场景特定临时变更的**本地覆盖层/覆盖**
- 清晰指示哪些对象来自主平面图、哪些来自机位覆盖层

不要默默将主平面图几何形状复制到每个机位中，否则之后的编辑会无形地分叉。

---

## 13.2 命名修订 / 机位冻结

添加面向用户的命名快照，与撤销/重做区分。

示例：

```text
Location Master — Site Visit 1
Lighting Plot — Client Approved
Setup A — Before Rehearsal
Broadcast Plan — Rev 3
```

一个修订存储足够的结构化状态以：

- 恢复
- 作为新修订/机位复制
- 之后比较元数据/变更摘要
- 在实验继续时保护已批准的平面图

规则：

- 撤销/重做 = 短期编辑历史
- 命名修订 = 有意的制作里程碑
- 服务器备份 = 灾难恢复

不要混淆这三个系统。

在协作模式下，命名修订应记录作者/时间，并且可以安全创建而不将其他用户冻结在当前实时文档之外。

---

# 14. 阶段 8 — 排期 / 排期板

引入：

```ts
interface ProductionDay {
  id: string;
  date?: string;
  name: string;

  crewCall?: string;

  /** Optional target/override; calculated wrap can be derived from schedule blocks. */
  plannedWrap?: string;

  notes?: string;

  scheduleBlockIds: string[];
}
```

优先使用可辨识联合类型，而不是一个带有许多无关可选 ID 的对象：

```ts
type ScheduleBlock =
  | { id: string; kind: "scene"; scriptSceneId: string; estimatedMinutes?: number }
  | { id: string; kind: "setup"; setupId: string; estimatedMinutes?: number }
  | { id: string; kind: "shots"; shotIds: string[]; estimatedMinutes?: number }
  | { id: string; kind: "cue"; cueId: string; estimatedMinutes?: number }
  | { id: string; kind: "segment"; segmentId: string; estimatedMinutes?: number }
  | {
      id: string;
      kind: "manual";
      label: string;
      manualType?: "meal" | "move" | "rehearsal" | "load_in" | "strike" | "other";
      estimatedMinutes?: number;
    };
```

这可以防止无效组合，例如一个块意外同时指向场景、提示和机位。

一个排期块可以代表：

- 剧本场景
- 机位
- 镜头
- 演出流程提示
- 手动事件
- 用餐
- 转场
- 排练
- 进场装台
- 撤台

---

## 14.1 排期器 UI

支持在以下之间拖放：

```text
UNSCHEDULED
```

和：

```text
DAY 1
DAY 2
DAY 3
```

支持两者：

- 场景级排期
- 机位级排期
- 镜头级排期

一个场景可以展开以暴露单个镜头。

排期器警告/辅助应包括：

- 场景拆分到多天
- 地点/转场影响
- 当可用性数据存在时的演员可用性冲突
- DAY/NIGHT 或 INT/EXT 筛选器
- 未排期的场景/镜头
- 缺失预计制作时间
- 缺失地点分配

不要引入不透明的自动排期。建议应保持可解释且由用户控制。

对于转场，之后可选支持路线/旅行时间提供商：

```text
Location A → Location B
estimated travel time / distance
```

这必须保持基于提供商且可选；用户总是可以手动输入转场时间，离线排期也必须仍能工作。

### 制作日卡片摘要

每一天/每一列应能一目了然地显示：

```text
Date / Shoot Day
Crew Call
Primary Location(s)
Scenes / Segments
Page Count where relevant
Cast/Talent
Estimated Working Time
Meal
Company Move indicators
Estimated Wrap
Warnings
```

细节从排期块和制作日元数据派生，而不是手动复制。

## 14.2 剧本顺序与拍摄顺序

当副导演重新安排拍摄排期时，绝不要覆盖叙事/剧本顺序。

保持不同的概念：

```text
Script / editorial order
Shot-list custom order
Schedule / shooting order
Storyboard order
```

视图可以按其中任何一个排序，但在排期中移动某物不得默默重新编号剧本或破坏用户的镜头表顺序。

## 14.3 副导演排期板 / 单行表视图

除大型日卡片外，提供紧凑的面向制作的排期呈现。

有用字段：

- 场景号 / 段落
- INT/EXT
- DAY/NIGHT
- 地点
- 页数/八分之一页计数
- 演员
- 简短梗概
- 预计制作时间
- 已排期日/顺序

传统的颜色惯例可以作为可配置预设提供，但状态绝不能仅依赖颜色。

---

## 14.4 制作时间估算

不要混淆：

```text
Shot screen duration
```

与：

```text
Setup time
Shoot time
Reset time
Move time
```

单独添加制作估算。

## 14.5 日级派生数据契约

一个 `ProductionDay` 应能在没有重复手动输入的情况下派生：

- 当天排期的场景/机位/镜头
- 地点/场馆
- 所需演员/艺人
- 在分配处的工作人员/部门要求
- 所需器材
- 灯具/DMX 包
- 电力要求
- 线缆包
- 吊装包
- 后勤包
- 预计工作时长

这个派生的日模型喂给通告单、工作人员表、后勤以及之后的现场/演出日模式。

---

# 15. 阶段 9 — 制作日 / 演出流程

## 15.1 通用制作日时间线

示例：

```text
08:00 Load-in
10:00 Camera build
11:00 Cable
13:00 Lunch
14:00 Line check
15:30 Camera rehearsal
17:30 Doors
20:00 Show
22:30 Strike
```

---

## 15.2 演出流程

独立的现场制作视图。

演出流程提示是更小的定时/排序事件，可以可选地属于一个 `ProductionSegment`，如一首歌、一幕或颁奖环节。

概念性提示：

```ts
interface RunOfShowCue {
  id: string;

  segmentId?: string;

  label: string;
  plannedStart?: string;
  plannedDurationSeconds?: number;

  order: number;

  cameraNotes?: string;
  lightingNotes?: string;
  audioNotes?: string;
  videoNotes?: string;
  stageNotes?: string;
  productionNotes?: string;
}
```

演出流程是一个**规划/协调时间线**，而不是试图成为现场演出控制控制台。

示例：

```text
20:00:00 Intro VT
20:01:40 Artist Entrance
20:03:00 Song 1
20:07:30 MC
20:09:00 Song 2
```

每个提示可以包含：

- 摄影机分配
- 灯光提示
- 音频备注
- 视频提示
- 舞台动作
- 制作备注

## 15.3 多机位覆盖矩阵

对于演唱会、体育、演播室和现场制作，允许在段落/提示级别规划摄影机职责。

示例：

```text
             Verse        Chorus       Solo
CAM 1        Singer MS    Singer MCU   Singer
CAM 2        Guitar       Guitar CU    Guitar solo
CAM 3        Drums        Drums        Drums
CAM 5        Jib wide     Jib sweep    Audience
```

这与单个 `Shot` 对象互补：一些现场制作规划的是**机位覆盖职责**，而不是确定性的逐镜头剪辑。

机位覆盖示例：

```text
CAM 1 — Singer MCU
CAM 2 — Guitar CU
CAM 3 — Drummer
CAM 5 — Jib wide
CAM 7 — Audience
```

---

# 16. 阶段 10 — 通告单 / 制作表

从制作日数据生成文档。

## 16.1 派生默认值 + 可编辑覆盖

通告单/工作人员表应主要从规范项目/日数据生成，而不是成为用户必须手动保持同步的另一个数据库。

示例：

```text
ProductionDay locations → call-sheet locations
Scheduled scenes → scene table
Scene cast → required cast
People/contact data → crew contacts
Day equipment → equipment notes
```

允许针对例外情况的明确文档级覆盖。

存储覆盖，而不是每个生成字段的重复隐藏副本。

支持文档生命周期元数据：

```text
Draft
Published
Superseded
```

以及可打印/PDF 导出。

在协作部署中，发布通告单应创建稳定修订，以便之后的排期编辑不会默默改变已发出的文档。

## 电影模板

包括：

- 制作
- 拍摄日/日期
- 工作人员集合时间
- 第一个镜头 / 计划开始
- 用餐
- 预计收工
- 天气字段
- 日出/日落字段
- 地点、地址和地图/参考链接字段
- 停车 / 驻地 / 装卸通道
- 场景
- 页数
- 所需演员 / 艺人
- 个人集合时间和状态/备注
- 排期
- 特殊器材 / 部门备注
- 紧急信息
- 在配置或安全提供时的最近医院 / 医疗点
- 联系人
- 安全备注
- 交通 / 转场
- 可选镜头摘要
- 通用备注

## 演唱会 / 广播模板

包括：

- 场馆
- 进场装台
- 工作人员集合时间
- 技术检查
- 试音
- 排练
- 用餐 / 餐饮
- 开门
- 演出
- 撤台
- 部门联系人
- 摄影机分配
- 特殊技术/器材备注
- 通讯 / 无线电 / 对讲频道备注
- 停车
- 装卸码头
- 驻地/基地或驻地备注
- 在相关处的转场 / 交通
- 证件
- 紧急信息

---

# 17. 阶段 11 — Open Fixture Library 集成

将 OFL 用作技术数据源，而不是应用的内部模式。

### 重要的视觉规则

OFL **不应**被视为我们的平面图图标库。应用维护其自己连贯的平面图符号族。

示例：

```text
OSD symbol family: Moving Head Wash
        +
FixtureProfile: Manufacturer / Model / Mode
        =
A plan-readable symbol backed by real technical data
```

在有真实物理尺寸时，提供可选的尺寸准确的占地/比例，同时保留可读的符号呈现。

## 17.1 内部灯具配置

```ts
interface FixtureProfile extends EquipmentProfile {
  categories: string[];

  /**
   * Exact control modes from the selected fixture data source.
   */
  modes: FixtureMode[];

  optics?: {
    beamAngleMinDeg?: number;
    beamAngleMaxDeg?: number;
    fieldAngleMinDeg?: number;
    fieldAngleMaxDeg?: number;
  };

  colorTemperatureK?: {
    min?: number;
    max?: number;
  };

  source?: FixtureProfileSource; // provider, source id, snapshot/version/date
}

interface FixtureMode {
  id: string;
  name: string;
  channelCount: number;

  /** Optional normalized channel-function detail when available. */
  channels?: FixtureChannelDefinition[];
}
```

---

## 17.2 适配器

```text
OFL data
   ↓
OFL Adapter
   ↓
FixtureProfile
   ↓
Application
```

绝不要将原始 OFL JSON 假设散布到 UI/领域代码中。

在可能处将 OFL 电力/DMX/物理连接器映射到通用 `EquipmentProfile.portDefinitions` / 连接模型中，以便线缆/信号/电力规划不需要第二个仅灯光的连接器系统。

## 17.2.1 一个灯具配置，多个模块

不要将同一技术规格复制到多个模块中。

| 灯具 / 器材数据 | 由谁消费 |
|---|---|
| 厂商 / 型号 | 器材清单、标签、报告 |
| 物理尺寸 | 平面图占地、间隙参考、后勤 |
| 重量 | 吊装/载荷规划、后勤 |
| 功耗 | 电力规划 |
| 电源连接器 | 电力/线缆规划 |
| DMX/控制连接器 | 线缆/信号规划 |
| 选定的 DMX 模式/通道占地 | DMX 配接 |
| 光束/光场数据 | 在适用处的灯光平面图可视化 |
| 来源/版本元数据 | 报告、故障排除、数据更新 |

如果灯具配置变更，派生模块应从规范配置加上明确的每实例覆盖重新计算。

每实例覆盖必须可见且有意；不要默默分叉配置副本。

---

## 17.3 构建时灯具快照

添加诸如以下的构建脚本：

```text
scripts/build-fixture-db.ts
```

生成紧凑的静态灯具数据。

好处：

- 与 GitHub Pages 兼容
- 离线操作
- 版本化的灯具数据库
- 可复现的构建
- 清晰的来源/出处跟踪

生成或保留一个灯具数据清单，包含：

```text
provider
snapshot version/date
source revision if available
license/attribution metadata
generated-at timestamp
schema adapter version
```

对于静态构建，对灯具数据大小做基准测试。如果加载完整目录变得昂贵，生成：

```text
compact searchable fixture index
+ lazy-loaded manufacturer/model detail chunks
```

而不使在线访问成为强制。完整的选定快照在所需数据/应用资源缓存后仍必须可离线使用。

---

## 17.4 自定义灯具

用户必须能够为 OFL 中不存在的器材创建自定义配置。

缺失的物理数据保持未知。

---

## 17.5 未来的灯具 / 场景互操作性

在 OFL 集成稳定后，评估基于标准的导入/导出，而不是创建仅专有的灯具交换。

优先探索：

- GDTF 灯具导入
- MVR 场景/设备交换

要求：

- 将这些放在适配器之后。
- 不要使 GDTF/MVR 对正常项目成为强制。
- 将导入数据映射到内部 `FixtureProfile`、器材、吊装和连接模型中。
- 在有用处保留未知字段/源数据，而不污染核心领域类型。
- 在声称兼容之前添加灯具数据一致性夹具/测试。

---

# 18. 阶段 12 — DMX 2.0

在现有 DMX 工作基础上构建。

灯光实例最终应引用：

```text
fixtureProfileId
fixtureModeId
dmxProtocol
dmxUniverse
dmxAddress
```

---

## 18.1 域视图

可视化的 512 通道域。

示例：

```text
1         50       100       150

[ Fixture 1 ]
1────────34

                [ Fixture 2 ]
                65────────80
```

功能：

- 拖动灯具块
- 自动配接
- 查找空闲范围
- 碰撞高亮
- 选择灯具
- 跳转到平面图对象
- 从平面图跳转到 DMX
- 模式变更更新占地
- 跨域验证

### 自动配接策略

支持明确的策略，而不是一个魔法算法：

- 紧凑 / 第一个可用
- 保留现有已配接灯具并填补间隙
- 从选定的域/地址开始
- 顺序溢出到后续域
- 保留用户选定的灯具/组顺序
- 仅重新配接选定的灯具

不再适合其分配范围的灯具模式变更必须产生清晰的警告和建议的解决方案，而不是默默与下一个灯具重叠。

冲突/不适合状态应除颜色外使用图标/文本/图案以满足无障碍。

---

## 18.2 感知协议的域映射

在内部，将 DMX 域的核心概念与网络传输/寻址分开。

支持未来映射到：

- sACN / E1.31
- Art-Net

规则：

- 不要将现有任意的 32 域 UI 限制硬编码到领域模型中。
- 协议特定的有效范围属于协议适配器/验证。
- 项目的显示编号惯例必须明确。
- 导出/报告必须说明编号惯例，以避免差一的域混淆。

---

## 18.3 现有分配器修复

在生产使用前，测试/修复：

- 灯具占地跨越通道 512
- 间隙适配逻辑
- 域溢出
- 无效起始地址
- 模式变更导致碰撞

---

## 18.4 DMX 报告

生成：

- 灯具表
- DMX 配接
- 域摘要
- 灯具模式报告
- CSV/PDF 导出

---

# 19. 阶段 13 — 技术端口 / 连接系统

每个可连接的技术对象都可以暴露端口。

不要将物理连接器与其承载的信号/协议混为一谈。

例如：

```text
BNC        + SDI
XLR5       + DMX512
RJ45       + Ethernet / Art-Net / sACN / Dante
optical    + fiber transport
CEE32      + 3-phase power
```

概念上：

```ts
interface ConnectionPortDefinition {
  id: string;
  name: string;

  connectorType:
    | "BNC"
    | "HDMI"
    | "XLR3"
    | "XLR5"
    | "RJ45"
    | "LC_FIBER"
    | "SMPTE_FIBER"
    | "SPEAKON"
    | "SOCAPEX"
    | "POWERCON"
    | "POWERCON_TRUE1"
    | "SCHUKO"
    | "CEE16"
    | "CEE32"
    | "CEE63"
    | "CEE125"
    | "OTHER";

  signalType:
    | "SDI"
    | "HDMI_VIDEO"
    | "ANALOG_AUDIO"
    | "AES_EBU"
    | "SPEAKER_LEVEL"
    | "DMX512"
    | "ETHERNET"
    | "DANTE"
    | "AES67"
    | "ARTNET"
    | "SACN"
    | "SMPTE_CAMERA"
    | "TIMECODE"
    | "GENLOCK"
    | "TALLY"
    | "INTERCOM"
    | "NDI"
    | "SMPTE_ST2110"
    | "MADI"
    | "POWER_AC"
    | "OTHER";

  direction: "input" | "output" | "bidirectional";
}
```

这些枚举是可扩展的；不要将第一份列表视为详尽无遗。

因此逻辑/传输协议和物理连接器应独立验证。

示例：

摄影机：

```text
SDI OUT 1
SDI OUT 2
TC IN
Audio IN
DC IN
```

灯具：

```text
DMX IN
DMX OUT
Power IN
```

控制台：

```text
Network
DMX
Power
```

---

# 20. 阶段 14 — 线缆管理 2.0

现有的线缆绘制应成为真正的连接图。

将端点从自由文本标签升级为：

```ts
from: {
  elementId: string;
  portId?: string;
}

to: {
  elementId: string;
  portId?: string;
}
```

保留显示标签以便使用。

引入可复用的线缆规格，而不是仅依赖枚举名称：

```ts
interface CableProfile {
  id: string;
  name: string;

  connectorA?: string;
  connectorB?: string;

  supportedSignalTypes?: string[];

  standardLengthsM?: number[];
  weightPerMeterKg?: number;

  notes?: string;
}
```

这允许：

- 相同信号、不同连接器端
- 转接器/混合线缆
- 线缆库存长度
- 之后更准确的后勤重量

在数据已知处验证连接器和信号/协议兼容性。

线缆定义应能够独立描述两端，因为转接器和混合线缆存在。

示例：

- 对不兼容的连接器类型发出警告。
- 当方向已知时，对输出到输出或输入到输入的连接发出警告。
- 允许有意的转接器/转换器，而不是阻碍合法工作流。

---

## 20.1 自动线缆长度

使用平面图比例和走线路径。

计算：

```text
Horizontal routed path
+ vertical allowance
+ user-configurable slack
```

示例：

```text
Measured: 16.8 m
Slack: 15%
Required: 19.3 m

Recommended cable:
20 m SDI
```

---

## 20.2 标准线缆长度 / 库存推荐

允许项目或器材包定义可用的标准长度。

示例：

```text
5 m
10 m
20 m
30 m
50 m
```

计算出的 19.3 m 需求可以推荐 20 m 线缆，但用户可以覆盖它。

不要默默假设全球标准长度。

---

## 20.3 线缆清单

示例：

```text
12G SDI

5 m  × 2
10 m × 4
20 m × 7
50 m × 1
```

---

## 20.4 线缆束

支持共享路线：

```text
Bundle A

2× SDI
1× Ethernet
1× XLR
```

潜在的未来添加：

- 线缆坡道
- 交叉
- 危险标记
- 卷筒/线盘分配

---

# 21. 阶段 15 — 信号流

从连接的端口生成信号流图。

示例：

```text
CAM A
  ↓ SMPTE
CCU 1
  ↓ SDI
ROUTER
  ↓
VISION MIXER
  ↓
PROGRAM
```

适用于：

- 广播
- 视频村
- 现场制作
- 音频
- 灯光网络
- 流媒体

---

# 22. 阶段 16 — 电力规划 2.0

在有真实配置数据处，替换粗糙的器材名称估算。

引入：

```text
Power Source
Distro
Circuit
Cable
Consumer
```

配置应至少支持：

- 120 V / 20 A
- 230 V / 16 A
- 230 V / 32 A
- 400 V 三相 / 16 A
- 400 V 三相 / 32 A
- 400 V 三相 / 63 A
- 400 V 三相 / 125 A
- 发电机
- 电池
- 自定义

### 旧估算器迁移规则

不要通过从灯具/型号名称中提取任意数字标记来推导功率。例如，型号名称中的 `S60` 本质上不是 `60 W`。

电力优先级：

```text
Authoritative fixture/equipment profile
→ User-entered override
→ Curated generic fallback
→ Unknown
```

绝不要默默猜测。

任何通用余量系数、同时使用系数或电路利用率假设都必须在报告/计算设置中可见/可配置，而不是隐藏为魔法常数。例如，不要假设广播车辆是自供电的，除非其配置/项目明确如此说明。

计算：

- 总载荷
- 电路载荷
- 余量
- 相位分布
- 过载警告
- 电源总计

生成可打印/可导出的**电力报告**，包含假设、电源/电路载荷、警告和缺失数据标记。

仅为规划工具；不声称电气认证。

未来的高级计算可以包括：

- 电压降
- 线缆尺寸指导
- 发电机载荷
- 电池运行时间
- 相位平衡可视化

这些需要明确的假设、单位和安全边界。

---

# 23. 阶段 17 — 吊装重量规划

OFL 和内部灯具配置可以在已知处提供真实灯具质量。

示例：

```text
FRONT TRUSS

Truss self weight       126 kg
Fixtures                238 kg
Clamps                    21 kg
Safeties                  10 kg
Cable estimate            34 kg
Other                     18 kg
--------------------------------
TOTAL                    447 kg
```

### 规则

- 缺失的重量显示为缺失。
- 不要把缺失的重量当作零。
- 允许手动覆盖。
- 保留来源元数据。
- 不要宣称结构安全。

生成一份可打印/可导出的**吊装 / 计划负载报告**，包含每根桁架/每个吊挂位置的小计、重量缺失警告，并清楚说明安全边界。

---

# 24. 第 18 阶段 — 器材物流

扩展器材数据：

```ts
weightKg?: number;
dimensions?: Dimensions;
packedDimensions?: Dimensions;
caseId?: string;
```

创建物流容器：

- 箱体
- 机架
- 推车
- 托盘
- 卡车
- 厢式货车

容器/车辆定义可包括：

```text
空重 / 皮重
外部尺寸
可用内部尺寸或可用容积
已知时的最大载荷
备注 / 进出限制
```

当容量未知时，不要计算载荷/容积利用率百分比。

允许嵌套：

```text
Truck 1
├── Camera Case 1
├── Camera Case 2
├── Lighting Cart
└── Cable Cases
```

计算：

- 重量
- 容积
- 数量
- 车辆利用率

### 实体容积与打包容积

不要把一台灯具的实体包围盒等同于它的运输/物流容积。

要区分：

```text
实体尺寸 / 未打包包围容积
打包尺寸
箱体/机架/推车尺寸
托盘尺寸
车辆可用容积
```

如果只知道灯具的原始尺寸，就把结果标为未打包/包围估算，而不是假装它是实际的装车容积。

当有可靠的线缆规格时，线缆物流可从线缆清单推导重量（`length × weight-per-meter`）。

---

## 24.1 与排期关联的物流

因为器材与场景/机位设置/拍摄日相连，所以要生成：

```text
第 3 天所需的器材
```

并识别出要到后续拍摄日才需要的器材。

生成：

- 器材清单
- 箱体/机架/推车内容物
- 车辆装载汇总
- 每日物流包
- 重量/尺寸缺失警告

未来可能性：

- 每箱内容物/核对清单
- 进场状态
- 撤场/归还状态
- 部门归属
- 仅在日后有正当理由时才做条码/二维码集成
- 进场核对清单
- 撤场核对清单
- 装车清单
- 部门包

---

# 25. 第 19 阶段 — 视觉参考

视觉参考成为一等项目实体。

```ts
interface MoodBoard {
  id: string;
  title: string;
  sections: MoodBoardSection[];
}
```

卡片支持：

- 图片
- 说明文字
- 标签
- 来源 URL
- 色彩备注
- 镜头备注
- 灯光备注
- 一般备注

卡片可链接到：

- 项目
- 角色
- 拍摄地
- 剧本场景
- 机位设置
- 镜头

输入方式：

- 上传
- 拖放
- 剪贴板粘贴
- 图片 URL

外部图片搜索必须保持基于服务商且为可选。

服务商接口概念：

```ts
interface ReferenceImageProvider {
  search(query: string): Promise<ReferenceImageResult[]>;
}
```

规则：

- 用户上传/粘贴/本地图片保持一等地位。
- 不依赖抓取。
- 在有要求时保留来源 URL/服务商/署名元数据。
- 某个服务商不可用绝不能弄坏视觉参考模块。
- 不要围绕某个特定的第三方静态图片服务来架构系统。
- 搜索界面应与服务商无关：查询 → 缩略图/结果 → 查看来源 → 把参考图加入视觉参考。
- 视服务商/许可规则而定，一个结果可以作为资产导入，也可以存为来源/链接引用；不要假设每个搜索结果都可以永久复制。

可选的后续增强：

- 自动提取色板
- 主色标签
- 镜头/灯光标注
- 按场景/拍摄地/角色对参考图分组

---

# 26. 第 20 阶段 — 协作架构基础

协作接口应尽早考虑，但服务器可以在核心模型稳定之后再实现。

两种一等运行模式：

## 部署目标

该架构应从一套前端代码库支持三种实际部署：

```text
A. 静态独立版
   GitHub Pages / 静态网站托管
   IndexedDB + 本地资产
   无协作服务器

B. 静态前端 + 单独托管的协作服务器
   对演示/内部部署在技术上有用
   需要配置 API/WebSocket/CORS 端点

C. 一体化自托管部署
   Web 前端 + API + 实时 + 数据库 + 资产存储
   首选的完整协作部署
```

不要假设 Web 前端是从 `/` 提供服务的；GitHub 项目页面/子路径部署必须始终是 CI/冒烟测试的一部分。

## 独立模式

```text
IndexedDB 项目
IndexedDB 资产
无登录
无服务器
无同步
```

## 联网模式

```text
账号
共享项目
实时同步
共享资产
评论
在线状态
权限
备份
```

同一套前端应同时支持两者。

配置了协作服务器，绝不能自动使本地项目的创建/编辑依赖登录。

默认理念：

```text
本地项目 → 无需账号
共享项目 → 身份验证或授权的访客链接
```

托管/企业部署日后可选择更严格的策略，但那是部署策略，而不是烘焙进核心应用的技术依赖。

项目仪表盘应清楚区分：

```text
本地
共享 / 已同步
共享项目的离线副本
同步问题
```

把本地项目变成共享项目，应保留其制作身份并创建所需的远程/同步元数据，而不是迫使用户重建或重新导入项目。

---

# 27. 第 21 阶段 — 协作的仓库 / 包布局

仅在核心稳定之后，才考虑演进为：

```text
apps/
  web/
  server/

packages/
  domain/
  fixture-data/
  symbols/
  sync/
```

避免把这次迁移与所有其他重构同时进行。

---

# 28. 第 22 阶段 — 自托管协作服务器

不要要求：

- Firebase
- Supabase
- 外部协作 SaaS
- 第三方项目数据库

参考部署形态：

```text
Web/API 服务器
实时 WebSocket 服务器
关系型数据库（PostgreSQL 是当前领先的参考选择）
资产存储
```

确切的后端框架/数据库实现，在协作探针/基准测试之前仍是一个推迟的架构决策；不要把参考形态理解为允许某个智能体悄悄把项目绑定到一套技术栈。

资产存储：

- 默认使用本地文件系统
- 日后可选 S3 兼容对象存储

目标：

```bash
docker compose up -d
```

应该就足以完成一次标准部署。

---

## 28.1 协作安全 / 数据完整性关口

在把共享部署公开暴露之前，要定义并测试：

- 身份验证/会话处理
- 如果存在密码，则做密码哈希
- 在每个服务器操作上强制执行项目级 ACL
- 已验证身份的 WebSocket 连接
- 面向公开生产部署的 HTTPS/TLS，包括安全的 WebSocket 传输
- 适合所选身份验证模型的安全 cookie/令牌处理
- 已签名/不可猜测的分享令牌
- 分享链接撤销
- 上传大小限制
- MIME/类型校验
- 资产授权
- 速率限制/滥用控制
- 服务器/数据库迁移
- 备份与恢复流程
- 针对安全相关操作的审计日志
- 适合所选身份验证模型的 CORS/CSRF 策略
- 前端构建中不嵌入任何机密

自托管并不意味着安全可以推迟。

---

# 29. 第 23 阶段 — 本地优先的实时同步

创建一个抽象：

```ts
interface CollaborationProvider {
  connect(projectId: string): Promise<void>;
  disconnect(): void;
}
```

独立模式实现：

```text
NoCollaborationProvider
```

联网模式实现：

```text
RealtimeCollaborationProvider
```

使用一个成熟的 CRDT 或本地优先同步库，而不是自己发明冲突解决算法。

产品/服务器/权限模型仍由我们掌握。

同步设计还必须涵盖：

- 协作文档边界
- 同步文档的本地持久化
- 重连/重试行为
- 重复操作防护
- 跨服务器/客户端版本的模式迁移
- 资产上传/下载队列
- 缺失远程资产的占位符
- 部分/离线资产可用性
- 上传中断后的恢复
- 同步/协议版本协商，使不兼容的客户端/服务器版本安全地失败，而不是损坏数据

### 合并后的语义校验

CRDT 可以合并并发编辑，但无法判断合并后的制作计划在操作上是否有效。

在本地/远程变更合并之后，重新运行相关的领域校验器。

例如：

- 两处灯具编辑现在在 DMX 上重叠
- 两处排期编辑造成了可用性冲突
- 一个被删除的器材规格留下了一个悬空的平面图引用
- 一个线缆端点不再存在
- 一个吊装项丢失了必需的重量数据

把这些作为需要用户注意的领域警告呈现出来，而不是试图把它们藏成低层级的同步冲突。

---

# 30. 第 24 阶段 — 在线状态

在线状态是临时的，不应污染项目历史。

在线状态数据可包括：

- 在线用户
- 当前选区
- 光标
- 视口
- 编辑指示
- 当前工具
- 跟随用户模式

示例：

```text
Marc 正在编辑 Fixture 14
```

可能的界面：

```text
O K M +2
```

以及：

```text
跟随 Marc
```

---

# 31. 第 25 阶段 — 评论与审阅

评论是持久的项目数据，也应在**独立/本地项目**中可用。

联网协作增加了同步的作者身份、提及和通知；它不会重新定义评论模型。

仅本地的项目在被共享之前，可以使用一个简单的本地作者身份。

评论可以附加到：

- 镜头
- 摄影机
- 灯具
- 线缆
- 剧本行
- 排期块
- 视觉参考卡片
- 拍摄地
- 平面图坐标
- 机位设置
- DMX 灯具/配接

支持：

- 线程
- 回复
- 提及
- 解决/重新打开
- 时间戳
- 作者
- 日后可选的通知

---

# 32. 第 26 阶段 — 权限

从简单开始。

项目角色：

```text
所有者
管理员
编辑者
评论者
查看者
```

部门专属权限如果确实需要，可以日后来做。

不要在第 1 版过度构建权限复杂度。

---

# 33. 第 27 阶段 — 分享

初始用户体验：

```text
分享项目

邀请：
name@example.com

权限：
查看者 / 评论者 / 编辑者 / 管理员

[复制链接]
```

所有者控制链接是：

```text
仅限受邀的特定用户
任何持有链接的人 — 查看者
任何持有链接的人 — 评论者   （可选的部署策略）
```

日后可选：

```text
任何持有链接的人
查看者
```

未来可能的控制项：

- 过期
- 密码
- 访客访问
- 域名限制

部署可选择允许通过链接受邀的访客以临时显示身份加入，而无需创建永久账号。

访客访问仍必须有权限范围且可撤销。

电子邮件投递必须是一个可选的通知/邀请适配器；即使没有配置 SMTP/电子邮件服务商，自托管分享也应能通过复制一个安全链接来工作。

---

## 33.1 共享项目活动 / 版本历史

不要把原始的 CRDT 内部细节暴露为面向用户的历史系统。

日后提供一个更高层级的项目活动/历史模型，能够显示有意义的事件，例如：

```text
Oli 移动了 Camera A
Marc 把 Fixture L14 改为 Mode 7
Nora 更新了第 3 天的排期
通告单 Rev 2 已发布
命名版本“Client Approved”已创建
```

要求：

- 用户可读的活动，而不是数百万次指针更新
- 在可能时链接回受影响的实体
- 保留命名版本/发布事件
- 服务器审计/安全事件与正常的创作活动保持分离

这补充了本地撤销或命名平面图版本，但不取代它们。

---

# 34. 第 28 阶段 — 离线协作

离线编辑必须是一个刻意设计的功能。

连接丢失：

```text
离线
变更已保存在本地
```

重新连接：

```text
同步中
```

然后：

```text
已是最新
```

这对以下场景尤其重要：

- 电影片场
- 体育场馆
- 地下室
- 仓库
- 户外拍摄地
- 偏远拍摄地
- 转播综合区

---

# 35. 现场 / 演出日模式 — **已部分建成（2026-08-24）**

> **已建成。** 条次日志和拍摄日核对清单随模式 v24 落地
> （`domain/continuity/`），日终制作报告、
> 摄影机报告和录音报告于 2026-08-24 落地
> （`domain/reports/dailyProgress.ts`、`domain/continuity/setReports.ts`）。
> DPR 以第一条和最后一条已记录条次（TAKE LOGGED）来框定这一天，
> 并如此说明——应用里没有摄影机胶卷时钟，
> 发明一个就意味着两个
> 每个条次多按几次按钮，而日志就是这样停止被记录的。
>
> **未建成：**当前/下一个镜头、实时镜头状态、提示点跟踪。那些是
> “操作视图”那一半，需要它们自己的流程单界面。

在排期稳定之后，引入一个操作视图。

协作应增强这个模式，但绝**不能**是必需的；现场/演出日跟踪也必须能在独立/本地模式下工作。

可能的功能：

- 当前镜头
- 下一个镜头
- 镜头状态：已计划 / 就绪 / 拍摄中 / 已拍摄 / 已省略
- 条次
- 实际开始/结束时间
- 备注
- 连续性照片
- 排期提前/落后
- 已完成/剩余镜头
- 当前提示点
- 即将到来的提示点
- 日终制作报告
- 场景/机位设置的实际开始和结束时间
- 排期提前/落后指示

这把前期制作桥接进制作。

---

# 36. 连续性模块 — **已建成（2026-08-24）**

> **已建成。**`domain/continuity/binder.ts` 和连续性面板的活页夹
> （Binder）标签页：服装、发型、化妆和道具备注并附照片，
> 链接到角色、场景和机位设置，并以剧本日（SCRIPT DAY）为键——
> `ScriptScene.scriptDay`——这样相隔数周拍摄的场景可以互相对照检查。
> `continuityConflicts` 报告活页夹与自身不一致之处，
> 并刻意不判断两段描述是否匹配。
>
> **未建成：**匹配镜头对比（两帧并排），它需要
> 分镜/参考界面，而不是活页夹。

潜在实体：

- 服装
- 发型/化妆
- 道具
- 连续性照片
- 剧本日
- 场景连续性
- 匹配镜头

这应与角色、场景、机位设置和拍摄日数据相连。

---

# 37. 太阳规划 — **已建成（2026-08-24）**

> **已建成。**`domain/sun/`，带 NOAA 位置算法、平面图叠加层
> 及其一天中时刻拖动条、检查器中的黄金时段和民用暮光标记，以及通告单上的
> 魔幻时段（`CallSheetDaylight.goldenHourMorning` / `goldenHourEvening`）。日出和
> 日落是推导加覆盖；魔幻时段仅推导，因为
> 覆盖说的是地平线的某种情况，而不是太阳的
> 高度角。
>
> 一切都通过拍摄地的时区来解析
> （`domain/sun/scenePlan.ts`）。在 2026-08-24 之前并非如此：叠加层
> 和读数都从机器的挂钟时间构建它们的时刻，所以
> 从欧洲为东京的一个拍摄地规划 18:00，算的是欧洲
> 18:00 的太阳。
>
> **未建成：**在线星历服务商。不需要——
> 计算是本地的，这正是它能在静态构建中保持工作的东西
> （规则 3 和 30）。

拍摄地/制作日数据日后可包括：

- 日出
- 日落
- 黄金时段
- 太阳方向
- 外景朝向
- 拍摄地备注

有用的界面可包括：

- 平面图上的太阳方向箭头/叠加层
- 外景平面图的一天中时刻拖动条
- 黄金时段标记
- 日期/拍摄地来源以及时间戳/假设显示

让这保持可选并基于服务商。当服务商不可用时，手动规划仍然可用。

---

# 38. 未来的可复用制作模板

这与早期的**工作区预设**不同。工作区预设改变显示哪些模块；可复用的制作模板包含实际可复用的制作数据/配置。

可复用模板最终应支持：

- 整个制作项目
- 电影拍摄地 / 拍摄地总平面图
- 场馆
- 舞台
- 摄影机套装
- 灯光套装
- 演职人员名单
- DMX 灯具系统
- 转播综合区
- 平面图组装（例如 FOH 塔 / 采访机位设置）
- 器材/物流包
- 通告单配置

---

## 38.1 性能、触控与无障碍预算

复杂的演唱会/转播项目对当前画布的压力会比简单的电影场景更大。

在每个主要版本发布之前，对代表性项目做基准测试，覆盖：

- 画布平移/缩放
- 多选
- 大型线缆走线
- 数百个灯具对象
- 大型 OFL 搜索结果
- 剧本编辑
- 排期拖放
- IndexedDB 加载/保存
- 协作更新

不要在没有测量的情况下，在本文档中发明永久的数值性能阈值。从 QA 夹具建立基线并跟踪回归。

触控 QA 至少必须包括：

- iPad 级平板电脑
- 可用时的 Pencil/触控笔
- 纯触控交互
- 桌面鼠标/键盘

无障碍要求：

- 非画布控件可通过键盘到达
- 足够的对比度
- 不要把颜色用作唯一的冲突/状态指示
- 按钮/图标有无障碍标签
- 适合平板电脑的触控目标尺寸

---

## 38.2 现有功能回归契约

现代化工作必须保留或刻意迁移现有能力，包括：

### 项目

- 项目仪表盘 / 多个制作
- 重命名 / 复制 / 下载 / 删除项目的工作流
- JSON 导入创建/恢复一个项目，而不悄悄覆盖另一个打开的制作
- 现有的样本/演示项目路径
- 制作元数据/标志行为

### 平面图 / 走位

- 平面图画布、真实世界比例、网格和测量
- 摄影机 / 演员 / 道具 / 建筑 / 灯光 / 形状 / 轨道 / 线缆
- 背景/参考蓝图和布景照片
- 移动 / 调整大小 / 旋转交互
- 摄影机/演员走位路径、路径点、每个路径点的旋转和播放
- 与正确的摄影机/关键帧位置关联的分镜缩略图
- 撤销/重做和键盘快捷键
- 全屏面板/工作区行为

### 摄影机 / 镜头行为

- 感知传感器的 FOV / 取景器
- 现有的摄影机设置，如镜头/传感器/画幅比/帧率/高度/与曝光相关的取景器设置
- 在浏览器权限支持时，实时设备摄影机取景器/捕捉
- 当前支持时的安全/动作参考线和分镜叠加层行为
- 镜头表卡片/表格
- 全场景视图
- 在镜头之间插入的行为
- 重新排序 / 重新编号
- 条次/状态编辑
- 重新指派摄影机**而不破坏现有的走位位置**
- 摄影机 ↔ 镜头选区同步
- 多机位工作流

### 分镜

- 分镜有其自己的排序，独立于镜头表顺序
- 当前支持时，每个镜头和每个摄影机关键帧/路径点的分镜
- 拖放/浏览图稿
- 把设备摄影机捕捉放入预期的画格
- 画幅比行为
- 图片优化/缩小
- 分镜打印/接触印相表导出

### 剧本

- 剧本编辑器行为和格式化工作流
- 当前支持时，现有的剧本键盘/元素流行为（Enter/Tab 式转换）
- Fountain/纯文本和 Final Draft/FDX 导入路径
- 场号解析
- 原始 Fountain/页面视图模式
- 划线剧本选择，包括现有的词/范围精度，以及剧本范围 ↔ 镜头链接
- 现有的划线手柄/调整
- 现有的画外/波浪线和续接标记
- 能够给现有镜头划线而无需重建它
- 现有的取消划线/删除语义，包括在刻意取消划线时保留镜头
- AV 双栏剧本和双向 AV 行 ↔ 镜头链接
- 触控文本选择行为

### 器材

- 从平面图内容推导的器材清单
- 活动场景和全场景/总视图
- 自定义器材
- 摄影机套装 / 可展开套件
- 现有的部门/搜索/筛选工作流
- 现有的器材电子表格/CSV/Excel 式/打印导出

### 响应式 / 导出

- 响应式/移动面板和底部抽屉行为
- 触控捏合/平移行为
- 深色/浅色主题
- 划线剧本、分镜、平面图蓝图、器材和镜头表导出工作流
- 支持时现有的划线剧本导出选项，如仅划线部分与完整剧本
- 当前支持时的 PNG / 打印 PDF / CSV / JSON 输出
- GitHub Pages 构建

如果一个替代架构改变了现有的工作流，PR/任务必须记录迁移和用户可见的行为。

至少保留一条轻量的捆绑/演示项目路径，使首次使用的用户和自动冒烟测试无需导入他们自己的制作，就能演练这套工具。

---

# 39. 智能体工作流归属

推荐的并行智能体职责：

| 智能体 | 归属 |
|---|---|
| 核心架构 | ID、模式、迁移、存储、状态/上下文提取 |
| 画布用户体验 | 图层、上下文菜单、分组、徒手绘制、触控/Pencil |
| 资产库 | 符号注册表、SVG 设计、图标审计、家居/现场/转播资产 |
| 剧本 | 解析器改进、角色、拍摄地、自动完成、拆解 |
| 拍摄地 | 场馆/拍摄地域、总平面图、叠加层 |
| 排期 | 制作日、排期板、拖放、流程单 |
| 报告 | 通告单、制作单、拆解导出 |
| 器材目录 | 通用器材规格、自定义器材、套装、清单、实体/技术元数据 |
| 灯具 / DMX | OFL 适配器、灯光灯具规格/模式、DMX 域 |
| 线缆 / 信号 | 端口、连接器/协议、线缆、线束、清单、信号流 |
| 供电 / 吊装 | 供电模型、桁架负载、安全边界 |
| 物流 | 重量、容积、箱体、机架、车辆、每日需求 |
| 视觉参考 | 参考、资产、链接 |
| 协作 | 同步抽象、服务器、分享、在线状态、权限 |
| QA | 迁移夹具、单元测试、工作流测试、视觉回归、性能 |

## 39.1 智能体协调规则

- 一个工作流一次拥有一个领域。
- 智能体不应在其指派范围之外进行机会主义的全仓库重构。
- 共享领域变更需要明确的接口/任务交接。
- 避免两个智能体同时编辑同一个遗留热点。
- 小的、可审查的提交/PR 优于一次巨大的功能倾倒。
- 每个 PR/任务应说明：
  - 范围
  - 数据模型变更
  - 迁移影响
  - 新依赖
  - 新增的测试
  - 独立模式/GitHub Pages 影响
  - 协作就绪影响
- 不要在只有界面存在时就把一个功能标记为完成。

---

# 40. 依赖图

不要让每个智能体同时修改同一批遗留结构。

```text
                         CORE MODEL
                             │
        ┌────────────────────┼────────────────────┐
        │                    │                    │
     SCRIPT                CANVAS              EQUIPMENT
        │                    │                    │
   BREAKDOWN              ASSETS              FIXTURES/OFL
        │                    │                    │
     LOCATIONS ─────── MASTER PLANS              DMX
        │                    │                    │
        └───────────────┐   PORTS/CONNECTIONS ───┘
                        │          │
                     SCHEDULE    CABLE/SIGNAL
                        │          │
                    CALL SHEET    POWER
                        │          │
                        └───── RIGGING
                                  │
                              LOGISTICS
                                  │
                           COLLABORATION
```

协作接口要尽早设计。

完整的协作实现，要等持久模型足够稳定之后再来。

---

## 40.1 里程碑关口

带编号的阶段描述能力；这些关口决定后续工作何时可以安全加速。

## 关口 A — 基础安全

在大规模并行功能扩张之前必需：

```text
中央 ID
模式版本控制/迁移
存储抽象
IndexedDB 项目/资产
自动保存/恢复契约
测试运行器 + CI
静态托管/子路径回归测试
领域边界
为协作准备好的文档边界设计
现有项目迁移夹具
```

## 关口 B — 制作模型稳定

在排期/报告/技术模块大量铺开之前必需：

```text
Location/Venue
PlanDocument
Setup
Independent Shot
ProductionSegment
ScriptScene
People
BreakdownItem
EquipmentProfile 基础
工作区预设
总平面图链接
规范关系规则
```

关口 B 之后，在太多后续领域围绕未经测试的同步假设硬化之前，运行**第 3A 批协作架构探针**。

## 关口 C — 技术图稳定

在高级线缆/供电/物流自动化之前必需：

```text
EquipmentProfile / FixtureProfile
器材身份与平面图放置
物理连接器与信号/协议模型
端口
连接
线缆走线
DMX 灯具模式
TrussProfile / 吊装负载身份
实体重量/尺寸单位
```

## 关口 D — 协作可公开就绪

在邀请外部制作用户使用托管部署之前必需：

```text
本地优先同步
离线/重连测试
ACL 强制执行
资产授权
备份/恢复
安全审查
模式/客户端-服务器兼容性
迁移策略
```

---

## 40.2 关键风险登记表

以下领域值得明确审查，而不是用普通的功能乐观主义对待：

| 风险 | 缓解措施 |
|---|---|
| 模式变更期间遗留项目损坏 | 版本化迁移 + 已保存的迁移夹具 + 备份 |
| 巨大的 React/状态单体进一步膨胀 | 在主要模块扩张之前做领域/服务提取 |
| 媒体压垮浏览器存储 | IndexedDB + 资产分离 + 内容寻址 |
| 协作改装太晚 | 在基础中定义文档边界/共享与本地偏好与会话与在线状态 |
| CRDT 文档变得过大/变更频繁 | 按编辑领域分区，并对真实项目做基准测试 |
| 演唱会/转播平面图变慢 | 代表性性能夹具 + 画布性能分析 |
| 技术计算器暗示不安全的确定性 | 明确的未知值、假设、警告，不宣称认证 |
| 外部灯具/参考数据发生变化 | 适配层 + 来源/版本清单 + 测试 |
| 第三方许可阻碍商业方向 | 来源/署名登记表 + 自有平面图符号 |
| 离线共享资产部分失败 | 资产队列、重试、占位符和恢复设计 |
| 两个智能体以不同方式重构同一热点 | 工作流归属 + 可审查的 PR 边界 |
| 同一关系独立存储在多个实体中 | 规范归属规则 + 引用完整性测试 + 派生视图 |

---

# 41. 推荐的实施批次

## 第 1 批 — 基础

先做：

- 中央 ID 系统
- 深克隆/重映射
- 模式版本控制
- 迁移框架
- 领域文件夹结构
- 存储抽象
- IndexedDB 项目仓库
- IndexedDB 资产仓库
- 初始上下文/服务提取
- 校验框架 / 引用完整性检查
- 测试基础设施
- CI 类型检查/测试/构建
- 为协作准备好的文档边界设计
- 共享项目与本地偏好与本地会话与在线状态的分离规则
- 规范单位/数量策略
- 自动保存/保存状态契约
- 现有功能回归基线
- 品牌中立配置

---

## 第 2 批 — 画布 + 资产基础

在第 1 批结构清楚之后，可以大体并行运行。

### 画布

- 图层系统
- 触控上下文菜单
- 徒手标注
- Apple Pencil/触控笔支持
- 分组
- 可复用的平面图组装
- 在 IndexedDB 存储稳定之后，PWA/离线应用外壳基础
- 静态托管/子路径/深链接冒烟测试

### 资产库

- 符号注册表
- 资产元数据
- 图标审计
- 符号视觉语言指南
- 快速资产搜索注册表集成
- 开始家居资产
- 开始演唱会重新设计
- 开始转播重新设计

### 资产工作流延续关口

资产库智能体/工作流在第 2 批之后并行继续。

在相关的制作套件测试版被视为视觉完整之前：

```text
✓ 每个现有平面图符号都已审计
✓ 家居/厨房/浴室扩展已完成
✓ 演唱会/舞台/FOH/后台套装已完成
✓ 转播/OB 套装已完成
✓ 通用灯具符号家族已完成
✓ 适用时桁架符号已迁移到模块化桁架系统
✓ 已添加快速资产搜索元数据/关键词
✓ 缩放/主题/打印检查已完成
```

不要仅仅因为注册表基础设施存在，就关闭图标/资产工作流。

---

## 第 3 批 — 制作模型

- Location/Venue 实体
- 总平面图
- 独立于剧本的通用 Setup
- 独立的 Shot 实体和规范关系规则
- 面向非剧本工作的 ProductionSegment
- People/联系人模型和 Character↔Person 指派边界
- 通用 EquipmentProfile / 自定义器材基础
- 语义平面图元素链接
- 可选的 ScriptScene 链接
- 本地评论/审阅实体基础
- 数据迁移
- 工作区预设/模块可见性模型
- 空白 / 镜头规划 / 叙事 / 纪录片 / 广告 / 演唱会 / 转播项目预设

---

## 第 3A 批 — 早期协作架构探针

这是一个**限时验证探针**，而不是完整的协作产品。

在第 3 批核心关系/存储模型足够稳定可供测试之后运行它。

目标：

- 评估入围的 CRDT/本地优先方案
- 验证提议的协作文档边界
- 同步一个最小的项目元数据文档
- 同步一个代表性的 Plan/Setup 文档
- 同步本地评论/审阅备注
- 测试两个浏览器客户端并发编辑不同的平面图元素
- 测试两个客户端都离线、做编辑，并以不同顺序重新连接
- 验证本地撤销不会回退一个无关的远程编辑
- 测量代表性平面图操作的文档大小/变更量
- 验证模式/版本元数据和恢复行为

探针明确**不在范围之内**的：

```text
最终身份验证
最终权限界面
电子邮件邀请
生产就绪的资产服务
通知系统
企业部署
```

交付物：

```text
协作架构决策记录
选定/批准的同步方向，或再运行一次探针的理由
文档边界建议
测得的风险 / 性能观察
核心领域/存储抽象所需的变更
```

不要在没有明确架构决策的情况下，悄悄把一个探针依赖变成永久的生产依赖。

---

## 第 4 批 — 剧本 + 拍摄地

并行工作：

### 剧本

- Character 实体
- 角色自动完成
- 拍摄地解析/自动完成
- 拆解标签
- 角色/拍摄地/场景报告

### 拍摄地

- 总平面图
- 可复用的场馆平面图
- 场景/机位设置叠加层
- 总平面图传播 / 分离语义
- 命名的机位设置/总平面图版本
- 拍摄地报告

---

## 第 5 批 — 排期

- ProductionDay
- ScheduleBlock
- 未排期池
- 拖放
- 场景/机位设置/镜头/段落排期
- 剧本顺序与拍摄顺序
- AD 排期板 / 单行表
- 制作时间估算
- 流程单 + ProductionSegment/Cue 关系
- 多机位现场机位覆盖矩阵
- 制作日时间线

---

## 第 6 批 — 报告

- 电影通告单
- 演唱会/转播演职人员单
- 派生默认值 + 明确覆盖
- 草稿/已发布/已被取代的版本
- 单行表
- 角色报告
- 拍摄地报告
- 场景拆解
- 部门报告
- 数据允许时的演职出勤表

---

## 第 7 批 — 灯具 / DMX

- 内部 FixtureProfile
- OFL 适配器
- 静态灯具快照
- 自定义灯具编辑器
- 修复当前分配器的边缘情况
- 可视化域视图
- 自动配接策略 / 模式变更校验
- 感知 Art-Net / sACN 协议的域映射
- 配接报告
- 灯具来源/版本清单
- 未来的 GDTF/MVR 适配器探针仅在 OFL 路径稳定之后

---

## 第 8 批 — 桁架 / 线缆 / 信号 / 供电

并行的专业工作：

### 吊装

- TrussProfile + 模块化桁架构建器
- 端点吸附/连接的组装
- 电机/吊点
- 通用化的器材吊装负载
- 计划负载报告

### 线缆 / 信号

- 物理连接器与信号/协议模型
- 端口系统
- CableProfile 模型
- 连接图
- 线缆长度
- 线束
- 线缆清单
- 信号流视图

### 供电

- 区域供电规格
- 配电箱/电路模型
- 负载计算
- 相位/余量报告

---

## 第 9 批 — 物流

- 器材尺寸
- 器材重量
- 打包尺寸
- 箱体
- 机架
- 推车
- 托盘
- 厢式货车/卡车
- 与拍摄日关联的需求
- 车辆载荷/可用容积数据
- 实体容积与打包容积
- 重量/容积利用率总计
- 物流报告/清单

---

## 第 10 批 — 视觉参考

- 参考模型
- 分区
- 图片卡片
- 资产链接
- 标签
- 来源 URL
- 实体链接
- 独立/本地资产
- 与服务商无关的可选参考图片搜索适配器

---

## 并行轨道 — 协作生产化

在**第 3A 批验证了同步方向之后**开始这条轨道。然后它可以与第 4–10 批并行推进。

不要等每个技术模块都完成；相反，只在每个新领域的持久模型稳定之后，才把该领域接入协作。

工作包括：

- 生产协作接口/服务商
- 服务器应用
- 数据库
- 共享资产存储
- 实时同步
- 身份验证/访客访问
- 在线状态
- 同步现有的本地评论/审阅线程
- 配置了的地方的提及/通知
- 权限
- 项目分享
- 离线同步/重连加固
- Docker 部署
- 备份/恢复
- 安全/公开部署关口

建议的分阶段：

```text
C1  同步/服务器骨架 + 一个核心项目/平面图文档
C2  共享资产 + 身份验证 + 项目 ACL
C3  分享 + 评论 + 在线状态 + 访客链接
C4  离线/重连加固 + 版本兼容性
C5  随着稳定的剧本/排期/技术/视觉参考文档落地而集成它们
C6  面向公开使用的安全/备份/部署加固
```

协作工作流绝不能仅仅为了让不稳定的功能领域可同步就重写它们；使用基础中建立的服务商/文档接口。

---

# 42. 完成定义

一个功能不是因为它渲染出来了就完成了。

在适用时它必须包括：

```text
✓ 领域类型
✓ 规范关系 / 引用完整性行为
✓ 持久化
✓ 迁移
✓ 撤销/重做
✓ 复制/粘贴
✓ 触控行为
✓ 键盘行为
✓ 导出行为
✓ 测试
✓ 深色/浅色主题
✓ 独立模式
✓ 协作兼容性
✓ 相关时的离线/重连行为
✓ 相关时的项目包/导出行为
✓ 文档
```

技术计算另外要求：

```text
✓ 输入校验
✓ 数据缺失行为
✓ 单元测试
✓ 明确的单位
✓ 相关时的安全免责声明
```

---

# 43. 资产智能体核对清单

对每个现有平面图符号：

```text
[ ] 识别类别
[ ] 保留 / 小幅重新设计 / 全面重新设计 / 移除
[ ] 检查尺寸/默认大小
[ ] 检查旋转行为
[ ] 检查 25% 时的视觉清晰度
[ ] 检查 50% 时的视觉清晰度
[ ] 检查 100% 时的视觉清晰度
[ ] 检查 200% 时的视觉清晰度
[ ] 添加搜索关键词
[ ] 适当时添加连接器端口
[ ] 测试深色/浅色主题可见性
[ ] 测试打印/导出
```

现场/转播/桁架符号应受到特别审查。

---

# 44. QA 场景

维护代表性的测试项目。

## 叙事电影夹具

包含：

- 导入的剧本
- 多个场景
- 反复出现的拍摄地
- 角色
- 镜头
- 分镜
- 排期
- 通告单

## 演唱会夹具

包含：

- 场馆总平面图
- 舞台
- FOH 塔
- 摄影机
- PA
- 桁架
- 灯具
- DMX
- 供电
- 线缆
- 流程单
- 演职人员单
- 物流

无剧本。

## 转播夹具

包含：

- 演播室/体育场馆
- 机位
- CCU
- 路由器
- 切换台
- 回放
- 线缆图
- 信号流图

不需要剧本。

## 简单平面图夹具

包含：

- 公寓
- 厨房
- 浴室
- 家具
- 手绘标注

无剧本、排期、账号或服务器。

这个场景必须始终保持受支持。

## 协作冲突夹具

两个用户/设备：

- 打开同一个共享项目。
- 独立离线。
- 移动不同的平面图元素。
- 编辑不同的排期块。
- 添加评论。
- 以不同顺序重新连接。

预期：

- 独立的编辑存活。
- 项目不损坏。
- 在线状态数据不作为项目历史持久化。
- 本地撤销不移除无关的远程工作。
- 缺失的资产干净地恢复/重试。

## 迁移夹具

维护来自每个已发布模式版本的已保存示例。

预期：

- 旧文件打开。
- 迁移是确定性的。
- 核心镜头/剧本/平面图关系保持完整。
- 迁移后导出产生当前模式。

---

# 45. GitHub Pages / 静态构建契约

在技术上合理的地方，静态构建应继续支持：

- 平面图
- 走位
- 镜头
- 分镜
- 剧本
- 剧本拆解
- 排期
- 制作日
- 通告单生成
- 流程单
- 器材
- 静态 OFL 灯具数据库
- DMX 规划
- 供电规划
- 线缆规划
- 信号规划
- 桁架重量汇总
- 物流计算
- 使用本地资产的视觉参考
- 本地评论 / 审阅备注
- 导出
- IndexedDB 项目库
- 离线/本地运行
- 实现后的 PWA/应用外壳缓存

仅服务器功能：

- 用户账号
- 共享项目
- 实时协作
- 共享资产
- 邀请
- 权限
- 服务器备份
- 在线状态
- 共享评论/通知

前端必须检测协作服务是否已配置。

GitHub Pages/静态构建在技术上可以连接一个单独托管的协作 API（如果明确配置了），但 GitHub Pages 本身**不**提供后端。当不存在协作端点时，独立模式行为必须保持默认。

CI 应测试项目子路径路由/基础 URL，使应用不会意外假设它托管在 `/`。

### 静态托管深链接策略

分享/项目链接在静态托管上必须刷新安全。

选择并测试一种受支持的策略，例如：

- 面向静态构建的基于哈希的客户端路由，或
- 适当时生成的静态托管 `404.html`/重定向回退

一体化的服务器部署可使用正常的历史回退路由。

不要发布一个只有从 SPA 内部导航过去才有效、但从电子邮件/消息直接打开就 404 的分享链接。

---

# 46. 产品理念

该应用永远不应变成以剧本为中心。

叙事工作流：

```text
剧本
→ 剧本场景
→ 拍摄地
→ 机位设置
→ 镜头
→ 制作日
```

演唱会工作流：

```text
场馆
→ 舞台 / 平面图
→ 摄影机 / 灯光 / 音频
→ 提示点
→ 流程单
→ 制作日
```

转播工作流：

```text
场馆 / 演播室
→ 摄影机平面图
→ 技术连接
→ 信号流
→ 排期
```

简单规划工作流：

```text
空白平面图
→ 绘制
→ 添加摄影机 / 家具 / 备注
→ 导出
```

所有这些都是同等有效的一等工作流。

---

## 46.1 明确推迟的决策 / 不要悄悄决定

这些决策被刻意**不**由本计划定版：

- 产品更名/名称
- 开源与封闭/商业许可方向
- 确切的未来产品层级
- 确切的 CRDT/本地优先库
- 确切的协作后端框架
- 确切的身份验证实现
- 确切的数据库 ORM/查询层
- 确切的拖放库
- 是否添加 Zustand 之类的前端状态库
- 支持哪些可选的在线参考图片服务商
- 支持哪些天气/地图/太阳服务商
- GDTF/MVR 兼容性的最终范围

智能体可以研究/提议这些选择，但绝不能在没有明确项目决策的情况下，把一个重大的不可逆选择烘焙进架构。

---

## 46.2 第三方数据 / 许可卫生

因为未来的分发模式尚未决定：

- 保留一份机器可读或有文档记录的第三方代码/数据依赖清单。
- 记录捆绑数据集和符号的许可/署名义务。
- 除非其使用得到许可，否则不要复制制造商或第三方的图稿。
- 优先使用我们自己的通用制作平面图 SVG 符号。
- 在实际可行时保留导入/来源数据的出处。
- 在公开/商业发布里程碑之前，审查分发/许可影响。

这对灯具数据库、标准交换文件、参考图像和任何未来捆绑的媒体尤其重要。

---

## 46.3 决策日志

当一个推迟的架构选择真正做出时，保持这张表更新。

| 决策 | 状态 | 备注 |
|---|---|---|
| 产品保持剧本可选 | 已锁定 | 核心要求 |
| 模块化工作区预设 | 已被取代 2026-12-03 | 所有者决策：每个项目显示每个工作区；没有项目类型。导航器的可折叠分组取代按项目的模块可见性 |
| 独立/静态模式保持一等地位 | 已锁定 | 在技术上合理时兼容 GitHub Pages |
| IndexedDB 取代 localStorage 作为主要项目/媒体存储 | 已锁定方向 | 迁移实现仍必需 |
| 协作可自托管且不要求外部 SaaS | 已锁定 | 确切技术栈推迟 |
| 共享项目状态与本地偏好、本地会话状态和临时在线状态分离 | 已锁定 | 协作基础 |
| 大型资产存储在主要同步项目状态之外 | 已锁定 | 仅资产引用 |
| OFL 通过适配器/内部 FixtureProfile 使用 | 已锁定 | OFL 不是平面图符号库 |
| 制作平面图符号是我们自己的连贯 SVG 系统 | 已锁定 | 通用、可读、来源安全 |
| 更名 | 已推迟 | 暂不要重命名仓库/模式 |
| 当前仓库许可元数据 | 当前基线 | GPL-3.0；智能体绝不能悄悄更改 |
| 未来产品许可/商业模式 | 已推迟 | 需要单独的法律/产品决策 |
| 确切的 CRDT/本地优先库 | 已推迟 | 承诺之前先研究/基准测试 |
| 确切的后端/身份验证技术栈 | 已推迟 | 必须满足自托管/安全目标 |
| 确切的可选图片/天气/地图服务商 | 已推迟 | 仅服务商适配器 |

---

# 47. 最终指导原则

> **一切都是可选的，但一切都可以连接。**

一部剧本可以创建场景。

一个场景可以使用一个拍摄地。

一个拍摄地可以提供一个可复用的总平面图。

一个机位设置可以使用那张平面图。

一个镜头可以链接到一个机位设置和剧本行。

一台灯具可以链接到一个源自 OFL 的灯具规格。

灯具规格可以提供 DMX 占用、尺寸、重量、供电和连接器。

那些值可以喂给：

- DMX 配接
- 吊装负载汇总
- 供电规划
- 线缆需求
- 物流

排期决定那些资源何时被需要。

协作允许多个部门在同一批制作实体上工作，而不重复信息。

这一切都不要求一部剧本存在。

---

# 48. 立即的下一步行动

在主要功能实现开始之前，完成**第 1 批**并创建/验证：

1. `AGENTS.md`
2. 中央 ID 服务
3. 深克隆/重映射测试
4. 项目模式版本
5. 迁移框架
6. 领域文件夹骨架
7. 存储接口
8. IndexedDB 项目/资产存储
9. 测试基础设施
10. CI 校验
11. 为协作准备好的文档边界设计说明
12. 品牌中立配置
13. 现有功能回归测试核对清单
14. 从这份总计划提炼出的 `AGENTS.md`
15. Shot ↔ Setup ↔ ScriptScene ↔ Segment ↔ ScheduleBlock 的核心关系/归属规则
16. 明确的遗留 `SceneSetup` 迁移测试夹具
17. 自动保存/保存状态契约
18. 带重复/悬空引用检查的校验框架

只有那时才开始并行功能智能体。

这防止未来的工作把当前的遗留结构扩展成一个不可维护的单体。


---

# 49. 讨论覆盖 / 可追溯性核对清单

本节的存在，专门是为了让未来的审查者能确认实施计划仍反映原始的产品决策。

| 讨论过的要求 | 在计划中的覆盖 |
|---|---|
| 软件在没有剧本时也能工作 | 核心规则、核心模型、QA 夹具、工作区预设 |
| 现有的演示/样本项目路径保持可用 | 现有功能回归 + QA |
| 当前快速的 Camera A + Actor A + Shot 1 工作流通过镜头规划预设保留 | 工作区预设 + 回归契约 |
| 电影 / 纪录片 / 广告工作流 | 产品愿景 + 预设 |
| 规划 / 创建 / 排期 / 技术 / 物流 / 协作模块家族 | 产品模块家族 |
| 演唱会拍摄工作流 | 演唱会资产、流程单、技术模块 |
| 转播 / OB 工作流 | 转播资产、信号/线缆、技术平面图 |
| 独立的空白平面图 | 预设 + QA + 静态契约 |
| 可复用的拍摄地 / 场馆 | 总拍摄地 / 场馆 |
| 剧本角色自动完成 | 剧本智能 |
| 剧本拍摄地自动完成 | 剧本智能 |
| 角色拆解报告 | 剧本智能 |
| 拍摄地拆解报告 | 剧本智能 |
| 场景 / 部门拆解 | 剧本智能 |
| 拆解可以创建/链接平面图/机位设置 | 拆解到制作的行动 |
| 排期场景/机位设置/镜头 | 排期 / 排期板 |
| 拖放到制作日上 | 排期界面 |
| 电影通告单 | 通告单 / 制作单 |
| 演唱会/转播演职人员单 | 通告单 / 制作单 |
| 演职出勤表 | 剧本/排期报告 |
| 流程单 | 制作日 / 流程单 |
| 现场/演出日跟踪 | 未来的操作模式 |
| Open Fixture Library 集成 | 灯具集成 |
| OFL 重量/尺寸/供电/连接器/模式 | FixtureProfile |
| OFL 是数据，不是我们的图标库 | 灯具视觉规则 |
| 我们自己连贯的灯具符号 | 资产库 + 灯具符号映射 |
| 自定义灯具 | 灯具集成 |
| 未来的 GDTF 互操作性 | 灯具互操作性 |
| 未来的 MVR 互操作性 | 灯具互操作性 |
| 可视化 DMX 域 | DMX 2.0 |
| 确切的灯具模式通道占用 | FixtureProfile + DMX |
| 现有的 DMX 分配器错误已修复 | DMX 分配器测试 |
| Art-Net / sACN 映射 | 感知协议的域映射 |
| 桁架重新设计 / 更多桁架部件 | 桁架构建器 |
| 桁架灯具重量总计 | 吊装重量规划 |
| 不虚假宣称结构安全 | 吊装安全边界 |
| 器材重量和容积 | 物流 |
| 箱体 / 机架 / 托盘 / 厢式货车 / 卡车 | 物流 |
| 与排期关联的器材需求 | 物流 + 拍摄日派生数据 |
| 线缆走线规划 | 线缆管理 2.0 |
| 线缆长度 + 余量 | 线缆管理 2.0 |
| 线缆清单 | 线缆管理 2.0 |
| 真实的端口到端口连接 | 技术端口系统 |
| 信号流图 | 信号流 |
| 供电规划 | 供电规划 2.0 |
| 欧洲 + 美国供电规格 | 供电规划 2.0 |
| 不把型号当瓦数猜测 | 供电迁移规则 |
| 演唱会舞台资产改版 | 演唱会资产重新设计 |
| FOH / 调音塔 | 演唱会资产重新设计 |
| 演唱会后台 / 表演者舞台资产 | 演唱会资产重新设计 |
| 监听世界 | 演唱会资产重新设计 |
| PA / 延时 / 超低音 | 演唱会资产重新设计 |
| 转播资产改版 | 转播资产重新设计 |
| 更多厨房平面图资产 | 家居资产 |
| 更多浴室平面图资产 | 家居资产 |
| 在 iPad/触控笔上自由绘制 | 平面图引擎 2.0 |
| Pencil/手指手势共存 | 绘制要求 |
| 触控上下文菜单 | 平面图引擎 2.0 |
| 从上下文菜单锁定/解锁/复制/粘贴 | 上下文菜单行动 |
| 从上下文菜单在检查器中打开 | 上下文菜单行动 |
| 视觉参考 | 视觉参考 |
| 可选的参考图片搜索服务商 | 视觉参考服务商适配器 |
| 不依赖第三方静态图片库 | 视觉参考规则 |
| 通过可分享的项目链接协作 | 分享 |
| 实时多用户编辑 | 本地优先的实时同步 |
| 协作假设通过双客户端/离线探针尽早验证 | 第 3A 批协作架构探针 |
| 生产协作可以在探针之后并行推进，而不是等待所有技术模块 | 协作生产化并行轨道 |
| 自有/可自托管的协作服务器 | 协作服务器 |
| 不强制 Firebase/SaaS | 架构规则 |
| 附加到制作实体的评论 | 评论与审阅 |
| 在线状态 / 选区 / 跟随用户 | 在线状态 |
| 权限 | 权限 |
| 离线编辑和重连同步 | 离线协作 |
| 资产在同步的项目 JSON 之外 | 资产存储 |
| 资产去重/内容寻址 | 存储架构 |
| GitHub Pages 保持有用 | 静态构建契约 |
| 仅服务器的协作功能分离 | 静态构建契约 |
| IndexedDB 迁移 | 存储架构 |
| PWA/离线应用外壳 | 存储架构 |
| 当前巨大的上下文被分解 | 第 0 阶段 |
| 稳定的全局唯一 ID，包括剧本/AV 实体 | 第 0 阶段 |
| 重复的嵌套 ID 已修复 | 第 0 阶段 |
| 模式迁移 | 第 0 阶段 |
| 测试 / 更强的 CI | 第 0 阶段 |
| 产品更名推迟 | 页眉 + 推迟的决策 |
| 架构保持更名中立 | 品牌中立性 |
| AI 智能体接收图标审计职责 | 资产智能体核对清单 |
| AI 智能体接收归属/依赖规则 | 智能体工作流 + 协调 |
| 未来的连续性 | 未来的连续性模块 |
| 未来的太阳规划 | 未来的太阳规划 |
| 可复用的制作模板 | 未来的模板 |
| 非剧本制作段落 / 歌曲 / 幕 | 核心制作领域 + 流程单 |
| 剧本顺序与拍摄顺序保持分离 | 排期 / 排期板 |
| 经典紧凑的排期板 / 单行表 | 排期 / 排期板 |
| 命名的机位设置/总平面图版本（“冻结”） | 总拍摄地 / 命名版本 |
| 部门拆解报告 | 剧本智能 |
| 可复用的复合平面图组装 | 平面图引擎 / 资产库 |
| 确切的桁架规格/自重数据 | 桁架构建器 |
| 吊装负载包括 PA/视频/布景，而不只是灯光 | 桁架构建器 / 吊装 |
| 通用器材规格与平面图放置分离 | 核心制作领域 |
| 平面图元素链接到规范的角色/人员/器材/灯具/拆解项，而不是依赖名称 | 核心制作领域 / 语义平面图链接 |
| 物理连接器与所承载的协议分离 | 技术端口 / 连接系统 |
| DMX 自动配接策略和模式变更警告 | DMX 2.0 |
| 实体与打包的物流容积 | 器材物流 |
| 派生的通告单数据 + 可编辑的覆盖 | 通告单 / 制作单 |
| 已发布的通告单稳定版本 | 通告单 / 命名版本 |
| 无需强制永久账号的访客协作 | 分享 |
| 静态前端 + 可选的单独服务器部署 | 协作架构 / 静态契约 |
| 分享/深链接在静态托管上直接打开时有效 | 静态构建契约 |
| 作为副本导入与恢复语义避免 ID 碰撞 | 存储 / 项目包导入 |
| 人类可读的共享项目历史 | 协作 / 活动历史 |
| 自动保存/恢复/保存状态 | 存储架构 |
| 可选的本地文件/文件夹项目服务商 | 存储架构 |
| 协作账号身份与演职人员 Person 分离 | 核心制作领域 / 协作 |
| 公司转场旅行时间计算作为可选服务商 | 排期 / 排期板 |
| 供电 / 吊装 / 物流技术报告 | 技术规划模块 |
| 协作合并后的语义领域校验 | 本地优先的实时同步 |
| 带公制/英制显示转换的规范单位 | 核心制作领域 |
| 现场/演出日模式在没有协作服务器时也能工作 | 未来的现场 / 演出日模式 |
| 评论/审阅备注在独立模式下工作，并在共享时同步 | 评论与审阅 |
| 当前 GPL-3.0 许可是基线；未来的许可决策推迟 | 仓库基线 / 决策日志 |

如果未来的版本移除了这些行中的一行或对其做了实质改变，要在决策日志/发布说明中记录原因，而不是悄悄丢弃该要求。
