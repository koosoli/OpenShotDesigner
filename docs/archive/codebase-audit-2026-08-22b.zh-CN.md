# 代码库审计 — 2026-08-22（第二轮）

`codebase-audit-2026-08-22.md` 的后续，与一个功能批次（灯光附件、剧组职位、供电分组、导出完整性）并行进行。记录本轮修复了什么、发现了什么并留待解决，以及随请求而来的两个设计问题的答案。

## 本轮已修复

| 严重度 | 发现 | 修复 |
|---|---|---|
| 高 | `src/domain/power/types.ts` 含有一个原始 Latin-1 `0xA7` 字节，根本**不是有效的 UTF-8**。`scripts/check-encoding.mjs` 看不到它：它用 `readFileSync(file,'utf8')` 读取，会悄悄替换为 U+FFFD，且只匹配双重编码模式 | 字节已修复；检查器现在对任何 U+FFFD 都报错，这是无效字节能到达它的唯一方式 |
| 高 | 同一次渲染内的多次提交写入会丢失——`updateElement` / `updateMultipleElements` 从渲染时的 `activeSetup` 重建整个 setup，所以一次渲染里的两次变更意味着第二次丢弃第一次（审计发现 1） | `FloorPlanContext` 中新加 `commitSetupUpdate()`，从最新已提交的项目派生下一个 setup；两条元素路径都用它 |
| 高 | `await` 之后的陈旧闭包覆盖：地点反向地理编码把一个在约 1 秒网络往返之前捕获的 `locations` 数组写了回去，视觉参考多文件上传把卡片累加到一块陈旧的板上、每个文件提交一次（审计发现 2） | `updateProjectMeta` 现在接受函数式 patch；`updateLocation`、`pickPin`、`updateBoard`、`updateBoardWith`、`addImageFiles` 和调色板提取都从 `prev` 打 patch。上传先存完所有文件，再提交一次 |
| 中 | 整组旋转手柄在组枢轴上渲染了一个**不可见的 `r=18` 旋转命中目标**——也就是压在组自身内容之上。在选中组的中间附近按下会开始旋转而不是拖动。单元素旋转手柄的实时角度徽章也在 pointer-down 组内，把抓取区域向右扩展了约 30 px | 枢轴现在是 3 px 的非交互标记；旋转只有偏移旋钮，带触摸尺寸的透明光晕。角度徽章为 `pointer-events-none` |
| 中 | 摄影机 FOV 锥体和灯光光束默认开启，所以第一张带几盏灯和几台摄影机的平面图没法看 | 全新安装时两者都默认关闭。已保存的偏好不受影响——这是本地偏好，不是项目状态，所以不涉及迁移 |
| 中 | 排期板条目标签、颜色和机位覆盖行是在 `SchedulePanel` 内部计算的（rule 4），因此无法复用——这就是为什么“完整包”导出里没有排期 | 抽到 `src/domain/scheduling/stripboardPrint.ts`，带 13 个测试；排期标签页和导出器现在共用一份实现 |

## 同一轮关闭的功能层面缺口

- **灯具工具**新增了 cucoloris（cookie）、branchaloris 和 barn-door / framing shutter，带俯视字形、shutter 切角控制、搜索关键词，并正确排除在 DMX 编址、功率估算和器材清单的 flag 分支之外。
- **剧组页面**（原 Contacts 标签页）新增了 key-crew 区块，按职位指派 Director、DP 和另外十一位负责人。指派存为该人的 `role`——没有第二张表——Director / DP 镜像进导出已经在渲染的旧字段 `Project.director` / `.cinematographer`，所以剧组页面和场景检查器不会漂移。检查器字段通过 datalist 提供剧组列表，同时仍接受自由文本，因为一个制作可能在有剧组名单之前就先定下导演。
- **供电**新增了每条 truss run 和每个 distro zone 的负载，以及三相 leg 指派和相位平衡读数（spread %、最忙的 leg、未设 leg 的回路上的瓦数）。未知在各处都保持未知：没人指派的 leg 被排除而不是压到 L1 上，什么都不知道时 `imbalanceRatio` 是 `null`，而不是一个虚假安心的 0 %。
- **完整包导出**现在也打印排期板和机位覆盖矩阵，并在 UI 中说明其内容，以免空章节被误认为丢失的章节。

## 已回答的设计问题

**“Scene Inspector 还是个好名字吗，它的内容属于那里吗？”**
部分不是，面板已据此改名。它实际上是共用一个标签页的两个面板：

1. *Selected element*——真正的检查器。这就是“inspector”的含义，它是对的。
2. *No selection*——平面图、场景和**项目**设置：场景与环境、地点、制作详情、显示与标签、图层、去杂、参考图片。

无选中视图现在标题为 **Plan & Scene Settings**，带明确的“nothing selected”一行，*Production Info* 标题为 **Production Details (whole project)**。最后一组是唯一真正放错地方的：项目标题、导演、DP、制作公司、logo 和日期是全项目范围的，不是逐场景的，而用户把“scene inspector”读作场景范围是合理的。Director 和 DP 现在在 Crew 标签页有了真正的家，并在此镜像；把标题/logo/公司移到 dashboard 会是下一步，但那是值得慎重决定的导航变更，而不是折进本轮。

**“机位覆盖页面能用吗？”** 能。`CoverageMatrixEditor` 增删摄影机列、从当前场景的摄影机自动发现列、从 run-of-show cue 列表加自由添加的手工行取行、编辑每个单元格、重命名和删除行，并通过 `CoverageMatrixPrintView` 打印——现在也出现在完整包里。还剩一个真正的瑕疵，列在下面。

## 后续批次已修复

| 严重度 | 发现 | 修复 |
|---|---|---|
| 高 | **首次运行的项目没有带示例数据**。`FloorPlanContext` 手写了它的起始项目，只有示例场景和剧本，而 dashboard 的 `createProject({withSampleScenes:true})` 构建了地点、剧组、排期、任务和视觉参考。于是用户打开的第一个项目 Schedule 和 Crew 页面是空的 | 起始项目走同一个工厂。`src/utils/__tests__/sampleProject.test.ts` 现在断言每个模块都有示例数据，所以两条路径无法再次分叉 |
| 中 | **组关键帧在画布上不可见也不可编辑。** 播放能用，但没什么画出路径，检查器只暴露 beat 和 rotation，所以没法看或设定一组移动到哪里。新关键帧还生成在前一个之上，解析到相同位置——一个动画组看起来是静止的 | 带编号、可拖动关键帧圆点的虚线运动路径；拖动时实时姿态预览；新关键帧生成时避开上一个 |
| 中 | `RubricSection` 把它的 `badge` / `headerRight` 插槽渲染在折叠开关 `<button>` **内部**。那些插槽经常是按钮（“Add movement waypoint”），所以 DOM 无效，有些点击落到外层控件上——按“Add waypoint”可能反而折叠该节 | 两个插槽都移到开关外；标题栏保持键盘可访问 |

## 未解决的发现（未处理）

1. **机位覆盖单元格比它的 cue 活得久。** 删除一个 run-of-show cue 会在编辑器里隐藏该行（`rows` 过滤未解析的键），但单元格永远留在 `coverageMatrix.cells` 里，打印生成器仍在一个 `Row abcdef` 存根下输出它们。决定一种行为——删除 cue 时清理，或保留并显示为孤儿——并在两处都应用。
2. **新链接的引用完整性。** 供电消费者可以指向已删除的 truss，通告单接送可以指向已删除的联系人。两者都会诚实降级（“Truss no longer on the rig”、“contact removed”）而不是消失，但引用应在删除时清理，就像 `removePerson` 已经清理自己的那样。在 `RiggingPanel` 删除 truss 会让 `PowerConsumer.trussElementId` 悬空。报表会诚实降级（“Truss no longer on the rig”），但引用应在删除时清理，就像 `removePerson` 已经清理它的引用那样。
3. **剩余的同渲染提交路径。** `commitSetupState` 仍接收预先构建好的 setup，约 25 个调用点从渲染时的 `activeSetup` 构建它。两个最高频的已修复；其余（add/delete/duplicate/group/paste）应迁移到 `commitSetupUpdate`。`createCameraAndShot` 仍返回 `shotId: ''`。
4. `codebase-audit-2026-08-22.md` §“Open findings”中上面未列的其他一切保持不变：`readProject` 隐藏的不可迁移项目（3）、陈旧的逐行 `sceneNumber`（4）、未测试的剧本解析器误分类（5）、拖动中捏合的撤销缺口（6）、ScriptPanel 监听器重绑（7）、`ISO_DAY_PATTERN` 接受不可能的日期（8）、2.8 MB 单 bundle chunk（9）、`FloorPlanContext` 中的手写 id（10），以及巨型组件加约 170 个 `any` 逃逸（11）。

## 值得排队的改进想法

- **代码分割 bundle。** 一个 chunk 里 2.8 MB / gzip 498 kB 是首次加载最大的成本。打印/导出视图、fixture 目录和排期工作区是自然的 `lazy()` 边界，且都不在首屏绘制路径上。保持 GitHub Pages base path 完好。
- **引用完整性清扫。** `removePerson` 正确清理它的引用；truss、回路、地点、角色和 cue 的删除各自临时处理或根本不处理。领域层里一个单一的 `removeEntity(refs, kind, id)`，测试一次，就能关闭发现 2 并防止下一个。
- **供电：inrush 和每源降额。** 现在负载按 truss 和相位分组，下一个显而易见的规划辅助是每灯具 inrush 倍数和发电机降额系数——两者都是显式的用户输入，永不推断。
- **通告单上的 key crew。** 负责人现在是结构化数据了；通告单刊头仍没有 Director / DP / 1st AD 一行。那是在 `keyCrewDisplayName` 之上一个小的、纯增量的渲染改动。
