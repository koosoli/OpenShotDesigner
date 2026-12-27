[English](README.md) | 简体中文

# Open Shot Designer

<div align="center">

<img src="logo/big.png" alt="Open Shot Designer" width="340" />

**规划镜头。协调制作。让故事始终连贯。**

[试用在线应用](https://koosoli.github.io/OpenShotDesigner/) · [功能参考](docs/feature-reference.zh-CN.md) · [更新日志](CHANGELOG.md)

[![Version](https://img.shields.io/badge/version-1.29.0-5252cc)](CHANGELOG.md)
[![Live Demo](https://img.shields.io/badge/Live_Demo-Try_it_now-00C853)](https://koosoli.github.io/OpenShotDesigner/)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-support-ffdd00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/koosoli)
[![Sponsor on GitHub](https://img.shields.io/badge/Sponsor-GitHub%20Sponsors-ea4aaa?logo=githubsponsors&logoColor=white)](https://github.com/sponsors/koosoli)

</div>

Open Shot Designer 是一款免费、开源、本地优先的制作规划套件。走位排演一场戏、设计机位覆盖、排好拍摄日程，并把计划一路带到片场和剪辑台。它在浏览器中运行，独立工作不需要账号或服务器。

剧本是**可选的**。同一套工具可用于电影、纪录片、广告、音乐视频、访谈、演唱会、广播、现场活动、照片拍摄或技术平面图。各工作区可以独立使用，也可以在需要时彼此连接。

![全屏平面图与机位走位](docs/screenshots/workspace-floor-plan.png)

## 一部制作，互联的工作区

平面图上的一台摄影机，可以同时是镜头表、分镜和划线剧本里的同一个镜头。可以排期场次、机位设置或镜头；从计划中推导器材和每日需求；并把实际拍到的内容对照计划记录下来。改动会在相关视图之间流动，不要求每个部门都用上每一个工具。

### 规划并可视化镜头

用摄影机、演员、灯光、布景和移动路径搭建带比例的**平面图**。让走位动起来，在 **Live 3D** 中预览场景，并用虚拟摄影机取景器探索构图、截取分镜图。灯光模拟是定性预览，不是校准过的曝光计算。[3D 预览详情](docs/scene-lighting-and-print.zh-CN.md)

![启用模拟灯光的全屏 Live 3D 视图](docs/screenshots/workspace-live-3d.png)

![启用模拟灯光的摄影机取景器](docs/screenshots/viewfinder-lighting-current.png)

**镜头表**和**分镜**为同一套机位覆盖提供制作表格或视觉化的呈现。分镜可以包含画稿、设备相机照片和取景器截帧，包括摄影机运动的帧。

![全页镜头表工作区](docs/screenshots/workspace-shot-list.png)

![全页分镜工作区](docs/screenshots/workspace-storyboard.png)

### 编写、分解并划线剧本

编写或导入剧本，创建划线机位覆盖，并把镜头连接到平面图。剧本工作区还包含 A/V 剧本（音画双栏剧本）、场次分解、修订、飞页（sides）和报表。支持 Fountain 与 Final Draft 工作流；见[编写与格式指南](docs/scriptcraft-writing-ports-2026-10-30.zh-CN.md)。

![全页剧本编辑器](docs/screenshots/workspace-screenplay.png)

![全页划线剧本工作区](docs/screenshots/workspace-script.png)

### 排期并筹备拍摄

在**排期板**上安排场次、机位设置和镜头，带每日总量、用餐和转场横幅以及冲突警告。从那里进一步生成通告单、制作时间线、单行表、演职出勤表、机位覆盖和日报。演职人员与拍摄地为文书提供数据；预算和每日需求视图把费率、排期人员和器材汇集在一起。记录实际支出，并与估算对照。

![全页制作排期工作区](docs/screenshots/workspace-schedule.png)

![贯穿筹备、拍摄与后期的制作时间线](docs/screenshots/workspace-production-timeline.png)

![全页通告单工作区](docs/screenshots/workspace-call-sheet.png)

![全页制作预算工作区](docs/screenshots/workspace-budget.png)

对于现场活动和广播，可以用带定时的提示点、段落和部门备注构建**流程单**，并用机位覆盖矩阵规划各机位的职责。

### 把计划带上片场、带进剪辑

**连续性记录**对照计划镜头跟踪每一条拍摄，并高亮缺失的机位覆盖。记录补拍镜头和实际摄影机设置，然后为 DaVinci Resolve 或 Avid 导出片段元数据。Resolve 按文件名匹配，所以导入前要把记录与摄影机卡的清单核对一致。连续性活页夹按场次保存服装、发型、化妆和道具备注及照片，并标记潜在的不一致。现场视图把镜头进度和拍摄控制放在手边。[Resolve 工作流](docs/feature-reference.zh-CN.md#直达-davinci-resolve)

![全页连续性工作区](docs/screenshots/workspace-continuity.png)

### 规划技术制作

从计划构建器材清单，并处理灯具数据、DMX 配接、线缆路由、吊装和配电。**技术连接**工作区绘制广播、AV 和 IT 的信号流图，并从图中推导配接表。未知的技术数值保持未知；配电和吊装计算是规划辅助，不是工程或安全认证。拍摄地、后勤、视觉参考和任务补齐了制作办公室的其余工作。

![全页器材工作区](docs/screenshots/workspace-gear.png)

**任务板**按状态、负责人、截止日期和优先级让制作工作一目了然。

![全页制作任务板](docs/screenshots/workspace-tasks.png)

### 构建并导出制作文件夹

**导出与打印工作室**从实时项目数据组装整个制作文件夹：蓝图、镜头表、分镜、通告单、排期、技术报表等。把各节拖到顺序里，预览完整文件夹，然后**重新排序或移除单个页面**。设置页面方向和比例，添加封面、目录和页码，并把结果下载或打印为 PDF。

可以引入外部 PDF、Word 文档和 JSON Canvas 看板，或把选定的 PDF 页面合并进文件夹。Word 内容会重排，Canvas 链接以标签形式出现；当原始版式必须精确时请用 PDF。可以导出单个文档或制作包，也可以保存带媒体的 `.osd` 包，在设备之间迁移项目和文件夹布局。[制作档案工作流](docs/feature-reference.zh-CN.md#组装并打印制作档案)

![显示制作文件夹与单个页面排序的导出与打印工作室](docs/screenshots/workspace-export-studio.png)

### 需要时再协作

可选的实时协作会同步共享的制作数据；图片和文件附件保留在本地。不用协作也可以独立使用。[协作范围与限制](docs/collaboration-production-sync-2026-10-31.zh-CN.md)

完整的工作区、功能和工作流详情见[功能参考](docs/feature-reference.zh-CN.md)。上面的截图使用的是内置的示例制作；创建项目时选择 **Start with the example scenes**（从示例场次开始）。

---

## 使用方法

1. **创建或打开一个项目**：从仪表盘（顶栏的网格按钮）进入——首次运行应用时它会自动打开。
2. **选择当前场次**：从场次列表中选，或新增一场。
3. **可选：导入剧本**：在 Script（剧本）标签页导入（`.fountain`、`.fdx`、`.txt`，或直接粘贴）——它会被重排为标准剧本版式。
4. **添加一个房间**——绘制平面图轮廓，或拖入一张参考图。
5. **给剧本划线**——高亮一个镜头覆盖的文本并按 **Make Shot**（生成镜头）；一台摄影机落到平面图上，文本旁出现一条划线。用 **Line existing shot…**（为已有镜头划线…）挂上你已经创建好的镜头。
6. **走位排演**——拖动元素、缩放/旋转它们，并添加路径点来规划移动。
7. **细化机位覆盖**——拖动划线的手柄来延长它，在主体出画处添加波浪线，并标记延续到下一页的镜头。
8. **填满分镜板**——把画稿拖到帧上，或打开取景器，在堪景时用你的相机拍摄。
9. **组建演职队伍**——在 Crew（演职）标签页添加人员并指派关键角色；导演和摄影指导（DP）会直接流进每一份导出。
10. **排期**——在 Schedule（排期）标签页把场次、机位设置或镜头拖到拍摄日上，然后填写每一天的通告单。
11. **定价**——在 Crew（演职）标签页给人员定费率，在 Budget（预算）标签页给器材定费率；天数来自你刚建好的排期。
12. **润色与呈现**——调整显示设置，然后导出划线剧本、分镜、蓝图 PNG、PDF、CSV，或给团队的完整包。

刚上手？**Templates → Fill empty modules with examples**（模板 → 用示例填充空模块）会把一部完整的示例制作载入当前项目尚缺的部分——演职、拍摄日、通告单、拍摄地、任务、视觉参考、吊装和配电。它只填充为空的部分，绝不触碰你已经做好的任何内容。

## 剧本划线——速查

| 操作 | 方法 |
| --- | --- |
| 从剧本生成镜头 | 选中任意文本（一个词到多段台词）→ **Make Shot**（生成镜头） |
| 为已有镜头划线 | 镜头表中该镜头上的剧本图标，或选择栏中的 **Line existing shot…**（为已有镜头划线…） |
| 触摸选择 | 点第一行，再点最后一行 |
| 延长 / 缩短划线 | 选中划线，拖动任一端的圆形手柄（或 **Extend to selection**（延长到选区）） |
| 标记出画 | 选中划线，高亮那一段 → **Squiggle selection**（为选区加波浪线） |
| 延续到下一页 | 选中划线 → **Continues next page**（延续到下一页）（添加箭头） |
| 在划线上描述镜头 | 在划线的描述字段中输入，或设置镜头的构图备注 |
| 移除划线 | 悬停划线 → 垃圾桶图标（同时移除镜头），或 **Unline**（取消划线）以保留镜头 |

## 键盘快捷键

| 快捷键 | 操作 |
| --- | --- |
| `?` | 切换键盘快捷键浮层 |
| `Ctrl/⌘ + Z` | 撤销 |
| `Ctrl/⌘ + Shift + Z` | 重做 |
| `Delete` / `Backspace` | 删除所选元素 |
| `Ctrl/⌘ + D` | 复制所选元素 |
| `R` | 旋转（按所选路径点） |
| `Shift + Space` | 快速素材搜索 |
| `Space` / `Enter` | 快门（取景器的实时相机运行时） |
| `Esc` | 取消选择 / 关闭浮层 |

## 导出格式

| 格式 | 你得到什么 |
| --- | --- |
| **划线剧本** | 带每场划线、镜头气泡和描述的剧本，两侧页边都有场号，可选标题页。默认只打印**划线部分**（跳过材料处以 `⋯` 表示）——切换到 "Full screenplay"（完整剧本）可打印全本 |
| **分镜** | 该场各帧按板上顺序排列的联系表，带镜头号、机位、描述，没有画稿处为空帧 |
| **器材清单** | 单场或全场的主器材车包——打印表（PDF）或 CSV/Excel 电子表格 |
| **PNG** | 高分辨率蓝图渲染（1×/2×/3×），带载有你的制作标志的标题栏 |
| **打印视图（PDF）** | 可直接上纸的版式——从浏览器打印或"另存为 PDF" |
| **CSV** | 镜头表电子表格（按场，或全场一个文件），或作为电子表格的 AV 剧本 |
| **AV 剧本** | 独立的音画双栏表，带镜头数和总时长 |
| **通告单** | 按天的一张表，含演职报到时间、拍摄地及其地图、按场标题分组的排期、演员、交通与接送、天气、安全和次日预告 |
| **预算** | 打印表，含线以上/线以下合计、每个类别、按税率分列的增值税和未定价清单——或 CSV 电子表格 |
| **排期板 / 日历 / 机位覆盖** | 以副导演板、日历或多机位覆盖网格呈现的排期 |
| **剧本报表** | 按场、角色和拍摄地分解，外加演职出勤表 |
| **飞页（Sides）** | 按天或按选区的飞页，Courier 字体，可按角色筛选 |
| **联系表** | 部门、演员表和住宿表 |
| **DMX 配接** | 域（universe）配接表，含模式、起始/结束地址和占用跨度 |
| **连续性 / Resolve 元数据** | 作为 **DaVinci Resolve 元数据 CSV** 的拍摄记录（Media Pool → 右键 → Import Metadata…）——表头逐字节一致、CRLF、无 BOM——外加可打印的连续性报表和杀青检查清单 |
| **完整包** | 以上所有有数据的项，一次打印任务 |
| **JSON** | 完整项目备份——导入即可恢复或分享 |
| **Google Drive** | 把 `.osd` 项目保存到 Drive 并从项目仪表盘重新打开（用 Google 登录；需要联网，其余一切保持离线） |
| **Nextcloud / WebDAV** | 在你自己的 Nextcloud/WebDAV 服务器上保存和打开 `.osd` 项目（服务器地址 + 应用密码；需要联网） |
| **通过云端共享** | 从 Drive 或 Nextcloud 打开的项目会保存回同一个文件。如果期间有人也保存过，两个版本会合并：任一方的改动都保留，只有你们双方改得不一样的值才逐项交给你裁决 |
| **排期 CSV 导入** | Schedule → Import CSV：来自其他工具或电子表格的单行表或排期板导出；场号会与剧本匹配 |
| **Final Draft 标签** | 在 Final Draft 的 Tagger 中标记的分解元素会随 `.fdx` 导入一同到达 |

项目存储在浏览器的 IndexedDB 中（以 `localStorage` 为回退），图片存放在内容寻址的素材库中，所以在清除站点数据或迁移到另一台机器之前，**请先下载一份 JSON 备份**。

## 技术栈

- [React 19](https://react.dev) + [TypeScript](https://www.typescriptlang.org)
- [Vite 6](https://vitejs.dev)
- [Tailwind CSS v4](https://tailwindcss.com)
- [lucide-react](https://lucide.dev) 图标
- 零后端——浏览器内 IndexedDB 优先的本地存储（以 `localStorage` 为回退）；图片存放在内容寻址的素材库中。

## 快速开始

```bash
# 安装依赖
npm install

# 启动开发服务器 (http://localhost:3000)
npm run dev

# 类型检查、lint（ESLint）并验证源码编码
npm run lint

# 运行一次测试套件
npm test

# 生产构建
npm run build

# 重新生成 src/generated/ 中内置的 fixture 快照
npm run fixtures:build

# 从一个全新的演示项目刷新制作图库
npm exec --no -- playwright install chromium
node scripts/capture-production-gallery.mjs

# 截取更多工作区截图
node scripts/capture-screenshots.mjs

# 在本地预览生产构建
npm run preview
```

> 注意：现有的 `node_modules` 可能已经存在；如果没有，`npm install` 会把一切装好。

## 无头自动化与 MCP

使用本地 CLI 检查导出的项目、列出镜头、核查引用，并批量应用受支持的编辑。MCP 客户端可以通过 stdio 使用同样的操作。见[设置与示例](docs/headless-agent.zh-CN.md)。

## 部署到 GitHub Pages

本仓库包含一个开箱即用的工作流（`.github/workflows/deploy.yml`）。它以正确的 base 路径构建应用，并在每次推送到 `main` 时发布到 GitHub Pages。

启用方法：

1. 把本仓库推送到 GitHub。
2. 前往 **Settings → Pages**。
3. 在 **Build and deployment → Source** 下选择 **GitHub Actions**。
4. 完成——每次推送到 `main` 都会自动重新部署到 <https://koosoli.github.io/OpenShotDesigner/>。

## 项目结构

```
src/
├── components/
│   ├── canvas/        # 平面图：演员、摄影机、道具、灯光、道路、网格、分镜缩略图
│   ├── script/        # 剧本解析器、划线剧本页、剧本面板
│   ├── storyboard/    # 分镜板标签页
│   ├── shotlist/      # 镜头表（卡片 + 制作表格）
│   ├── equipment/     # 器材清单（电子表格 + 卡片、预设、套包）
│   ├── schedule/      # 排期板、日历、通告单、机位覆盖矩阵
│   ├── contacts/      # 演职、演员与联系人，含关键角色指派
│   ├── budget/        # 预算、费率卡、每日需求
│   ├── locations/     # 拍摄地，带免密钥的 OpenStreetMap 选点器
│   ├── tasks/         # 任务板
│   ├── moodboard/     # 视觉参考、拼贴、色板
│   ├── logistics/     # 箱包、容器、装箱物品
│   ├── continuity/    # 拍摄记录、拍摄日检查清单、Resolve 元数据导出
│   ├── rigging/       # 桁架段、马达、悬挂载荷
│   ├── power/         # 电源、回路、每段桁架载荷、相位平衡
│   ├── reports/       # 可打印的通告单、预算、排期板、飞页、分解表、联系表
│   ├── viewfinder/    # 模拟取景器 + 实时设备相机
│   ├── inspector/     # 平面图与场次设置，以及所选元素检查器
│   ├── dashboard/     # 项目仪表盘（创建 / 打开 / 管理制作）
│   ├── timeline/      # 走位播放条
│   ├── toolbar/       # 顶部导航栏、左侧工具面板、快速搜索
│   └── export/        # 打印与导出工作室
├── domain/            # 业务逻辑，与框架无关并有单元测试
│   ├── people/        # 演职、演员、关键制作角色
│   ├── script/        # 分解、飞页、省略、划线对账
│   ├── scheduling/    # 天数、块、日历、机位覆盖、可打印排期板
│   ├── budget/        # 费率卡、增值税、推导的预算合计
│   ├── reports/       # 通告单、每日拍摄地、每日需求、演职出勤表
│   ├── fixtures/      # 灯具目录、OFL 适配器、自定义配置
│   ├── cable/         # 含设备移动的路由长度、信号流
│   ├── power/         # 载荷、余量、分组、相位平衡
│   ├── rigging/       # 桁架载荷
│   ├── continuity/    # 拍摄条目、粘性列、文件名对账、Resolve CSV
│   ├── shots/         # 镜头编号，含永不重排计划的插入镜头
│   ├── plan/          # 组动画、自由绘制、可见性、台词
│   ├── migrations/    # 带版本的、无损的项目模式迁移
│   └── …              # locations、logistics、moodboard、tasks、assets、storage
├── context/           # 全局状态（项目、剧本、选择、历史）
├── constants/         # 预设（构图、道具、灯光、曝光）
├── utils/             # 项目库、分镜顺序、导出辅助、图片工具、断点
└── types/             # 共享的 TypeScript 类型
```

业务逻辑位于 `src/domain/` 而不是组件中，每次持久化模式变更都附带一个带版本的迁移和一个 fixture 测试，缺失的技术数据保持 `unknown`，而不是用 `0` 替代。

## 许可证

在 [GNU General Public License v3.0](LICENSE) 下发布。

剧本分页规则、双人对话版式、Final Draft 元素流和词级草稿对比遵循
[ScriptCraft](https://github.com/NoJuanNobody/scriptcraft)（MIT OR
Apache-2.0），以 TypeScript 重新实现。
扩展的剧本编写工具遵循同一来源。内置的 Courier
Badi 字体使用 SIL OFL 1.1；见[第三方声明](THIRD_PARTY_NOTICES.md)。

## 支持

Open Shot Designer 是免费的——如果它对你的制作有帮助，不妨支持一下开发：

- [在 GitHub 上赞助](https://github.com/sponsors/koosoli)
- [Buy Me a Coffee](https://buymeacoffee.com/koosoli)
