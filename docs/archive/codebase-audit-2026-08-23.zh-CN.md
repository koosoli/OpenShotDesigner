# 代码库审计 — 2026-08-23

对整个代码库的一次全新梳理，而不是重读此前的审计（`codebase-audit-2026-08-21.md`、`-08-22.md`、`-08-22b.md`）。记录代码的状态、本轮修复了什么、什么仍未解决，以及接下来最大的收益在哪里。

## 总体

架构撑得很好，比文件大小暗示的还要好。领域层是真实的：60 个测试文件、684 个通过的测试，重要的业务逻辑——排期、报表、供电、线缆、吊装、剧本、迁移、组动画——都在 React 之外且有测试。存在十九次 schema 迁移，每次都无损、确定性且有 fixture 测试，旧项目仍可加载。“未知保持未知”规则以不寻常的纪律被遵守：供电、吊装和后勤都传播缺失数据而不是用零替代，示例制作特意带一个无值的消费者和一个无值的负载，让该行为可见。

弱点集中且可识别：四个庞大的组件、一个只迁移了一半的状态提交模式，以及没有 linter。

| 指标 | 值 |
|---|---|
| 源码（不含测试） | 约 64,900 行 |
| 测试 | 60 个文件中 684 个 |
| 最大组件 | InspectorPanel 6,105 · FloorPlanContext 4,123 · FloorPlanCanvas 3,274 · EquipmentPanel 2,648 |
| `any` 逃逸 | 129 |
| 入口 bundle | 1,608 kB（gzip 415 kB）——本轮前为 2,838 kB |
| 无测试的领域 | assets、fixtures、reports（部分）、shots、storage |

## 本轮已修复

| 严重度 | 发现 | 修复 |
|---|---|---|
| 高 | **通告单列不出演员，除非剧本场景被排期。** `castPersonIdsForDay` 只走 `scene` 块，所以一个排期 setup 或镜头的制作——应用存在的意义所支持的剧本可选路径（rule 1）——在演员站在平面图上时打印“No cast scheduled”。内置示例制作正是这样做的，所以该缺陷随演示一起发布了 | 派生移到 `src/domain/reports/dayCast.ts` 并扩展到全部三种块类型：场景的角色、已排期 setup 上的演员，以及已排期镜头所属 setup 上的演员。13 个测试 |
| 高 | **入口 chunk 中有 1.23 MB fixture 快照。** `offlineCatalog.ts` 静态导入 `generated/fixture-db.json`，所以每个首次访客在首屏绘制前都下载整个 fixture 数据库，无论他们是否打开过 fixture 选择器 | 动态导入，挂载后开始。入口 chunk 2,838 → 1,608 kB（gzip 498 → 415 kB）；快照现在是单独的 1,232 kB chunk，gzip 到 91 kB |
| 中 | **Gear 和 Power 面板从不订阅 fixture 目录**，所以在线目录刷新已经会让陈旧瓦数留在屏幕上——这是活 bug，不只是懒加载快照的阻塞项 | 两者都通过 `useFixtureCatalog()` 订阅 |
| 中 | **`removePerson` 留下悬空引用**，在任务指派人和通告单接送中 | 两者都被清理，就像演员指派和地点联系人已经做到的那样 |
| 中 | **路径点 id 在六处铸造为 `wp-${Date.now()}`**——同一毫秒创建的两个路径点会冲突，这破坏 React key *和*拖动定位，因为拖动按 id 打 patch（rule 16） | 六处全部使用 `createId('wp')` |

## 未解决的发现

1. **setup 提交迁移只完成了 3/25。** `commitSetupUpdate` 从最新已提交的项目派生下一个 setup；`commitSetupState` 接收预先构建好的一个，25 个调用点仍从渲染时的 `activeSetup` 构建它。通过那些路径的两次同渲染写入仍会丢失第一次。`updateElement`、`updateMultipleElements` 和 `updateSetupMeta` 已转换；add/delete/duplicate/group/paste 没有。
2. **`liveSetupRef` 从不清理。** 它在每次提交时写入，由 `commitCurrentState` 在拖动释放时读取。今天 `dragChangedRef` 守卫意味着陈旧 ref 现实中无法被消费，但没有什么强制这一点。在切换 setup 时和它被消费后清理它，会让不变量显式化而不是偶然。
3. **没有 linter。** `npm run lint` 是 `tsc --noEmit` 加编码检查。八条 `eslint-disable` 注释——其中七条是 `react-hooks/exhaustive-deps`——抑制的是没有东西在运行的规则，所以没人知道那些依赖列表是否正确。最近两轮修复的三个 bug 是陈旧闭包 bug，`exhaustive-deps` 按构造就能标记。
4. **`screenplayParser.ts` 仍无测试**，已知的误分类（`JENNA (WHISPERING)`、双人对白 `^`、全大写动作行、`I/E.` 标题）无论哪边都未核实。它是每个导入剧本的入口。
5. **未测试的领域：** `assets`、`fixtures`（adapter 有测试，store 没有）、`shots`、`storage`。`storage` 是会疼的那个：它是每个项目都要经过的 IndexedDB 门面。
6. **机位覆盖单元格比它的 cue 活得久**（从上次审计带过来）。删除 run-of-show cue 会隐藏行，但让单元格永远留在 `coverageMatrix.cells` 中；打印生成器仍在一个 `Row abcdef` 存根下输出它们。
7. **供电消费者可以指向已删除的 truss。** 它诚实降级（“Truss no longer on the rig”），但既然 `removePerson` 立了模式，引用应在删除时清理。
8. **四个组件承载太多。** InspectorPanel 6,105 行，实际上是 switch 里的十二个检查器；FloorPlanContext 4,123 行，是整个应用的状态。两者都还在增长——本轮大多数功能都加到了它们身上。
9. **129 个 `any` 逃逸**，集中在画布和检查器，那里元素联合类型靠手工收窄。
10. **已提交的 fixture 快照与文档。** `implementation-progress.md` 仍说“licensing review still pending before shipping a committed snapshot”，但 `src/generated/fixture-db.json` 已提交。Manifest 确实正确记录了来源（provider、snapshotId、retrievedAt、license、count——rule 35），所以这是要解决的文档/决定不一致，而不是数据问题。

## 接下来值得做的想法

按投入价值排序。

**1. 添加带 `react-hooks` 和 `jsx-a11y` 的 ESLint。** 可用的单一最高杠杆改动。它在到达应用之前抓到主导最近两轮的确切 bug 类——陈旧闭包和缺失的 effect 依赖——并让现有的 `eslint-disable` 注释有意义。仅 dev 依赖，所以 rule 31 的理由很便宜：它是标准 React 工具链，替代已经漏掉真 bug 的手工审查。

**2. 完成 `commitSetupUpdate` 迁移。** 二十二个调用点，每个都是到函数式 updater 的机械改动。它永久关闭未解决发现 1，而不是一次一条路径，这是“我们修复了注意到的两条路径”和“这一类 bug 消失了”的区别。

**3. 拆分 `InspectorPanel`。** 它是十二个元素检查器和一个平面图设置视图共用一个文件。`inspector/elements/LightInspector.tsx`、`CameraInspector.tsx`、`RoadInspector.tsx`……加上抽出的共享 `RubricSection` 和字段原语，每个 200–500 行且可独立阅读。无行为变更，让接下来十二个功能更便宜。

**4. 测试 `screenplayParser` 和存储门面。** 解析器是用户数据的前门，存储门面是其下的一切地基；两者目前都未核实。解析器测试套件还会判定四个疑似误分类是否真实。

**5. 继续代码分割。** 入口 chunk 仍有 1.6 MB。打印/导出视图（`PrintableShotPlan` 2,087 行加十个报表视图）、取景器和排期工作区都是自然的 `lazy()` 边界，首屏绘制时没人需要。保持 GitHub Pages base path 完好。

**6. 引用完整性辅助函数。** `removePerson` 现在正确做到了；truss、回路、地点、角色和 cue 删除各自临时处理或根本不处理。领域层里一个有测试的 `removeEntity(refs, kind, id)` 会关闭发现 6 和 7，并阻止下一个出现。

**7. 产品想法，按它们多常能挣回成本的大致顺序：**
   - **平面图上的太阳和一天中的时间。** 纬度、日期和时间给出外景的真实太阳角度；地点图钉已经提供坐标。这是应用中其他任何东西都无法替代的规划信息。
   - **通告单上的逐人到场时间。** 本轮添加的接送列表是它的一半；另一半是逐人到场时间列，这正是让通告单真正可签发的东西。
   - **镜头表列可见性和过滤器。** 状态存在但没有 UI。
   - **Breakdown 标记 UI**——选择文本，标记元素类别。领域、报表和测试都存在；只缺交互。它是剩下最大的 StudioBinder 对等缺口。
   - **分镜图片移出项目状态。** Rule 26 债务：帧仍是项目中的 base64，这让大项目保存沉重。素材存储已经存在，视觉参考已经在用它。
