# 代码库审计 — 2026-08-22

`codebase-audit-2026-08-21.zh-CN.md` 的后续。运行了两轮并行审查：StudioBinder 功能对等比较（通告单、剧本写作、AV 剧本、镜头表、分镜、视觉参考、拆解、排期、sides、联系人、任务板、日历）与存储、context、剧本、排期、画布、service worker 与编码的正确性审计。本文记录同一轮中修复了什么、什么仍开放，按严重程度排序。

## 本轮修复

| 严重程度 | 发现 | 修复 |
|---|---|---|
| P0 | “字体显示奇怪符号”：10 个文件以双重编码 UTF-8（Windows-1252 往返）+ BOM 提交 | 字节已修复，BOM 已剥离，`.gitattributes` + `.editorconfig`，`npm run lint` / CI 中的 `scripts/check-encoding.mjs` |
| P0 | IndexedDB 保存失败是悄无声息的（保存状态通道没有订阅者） | Provider 订阅并引发存储警告；写入在项目切换、`visibilitychange`、`pagehide`、`beforeunload`、卸载时刷新 |
| 高 | 自动保存在每次指针移动时序列化整个项目 | 300 ms 防抖，带上述刷新点 |
| 高 | `updatedAt` 在读取时捏造，因此“最近项目”是任意的 | `Project.updatedAt` 由 `writeProject` 盖戳；摘要按它排序 |
| 高 | 每次原始文本编辑 / 重新导入都铸造新行 id → 所有划线被丢弃，每个已排期场景被盖 OMITTED | `reconcileScriptLineIds` 为存活行保留 id（场景标题按编号匹配） |
| 高 | 复制项目使划线与场景条孤立（项目级行在机位设置之后克隆） | 先构建共享行映射；场景 id 与 `scheduleBlocks[].scriptSceneId` 跟随它；已添加测试 |
| 高 | 地理编码没有超时；单元测试命中 Nominatim | 8 s `AbortSignal.timeout`，测试为 `fetch` 打桩 |
| 高 | 捏合的第二根手指放置元素 / 开始拖拽；元素长按菜单从未打开 | 忽略非主要触控指针；长按也从元素选择武装 |
| 高 | 删除行后时间线拖拽死亡；调整大小越过轴会失控 | 测量标题通道；每手势冻结 px/day |
| 中 | Service worker 缓存名从未改变 → 过期外壳、无界缓存增长 | 构建 id 由 Vite 插件盖戳，激活时清除旧缓存，导航网络优先 |
| 中 | IndexedDB 打开挂起时应用从不渲染 | 5 s 打开超时，`onblocked`、`onversionchange` → localStorage 回退 |
| 中 | `updateAVScriptRow` 在状态更新器内分发 `updateShot` | 提升到更新器之外 |
| 中 | 全局快捷键从 select、contentEditable 与文本选择中偷走 Ctrl+C / Delete | 守卫已扩展 |
| 中 | 今天标记使用 UTC | 本地 `todayIso()` |
| 中 | “Clear cache & reset”未经确认擦除 localStorage | 确认对话框 |
| 中 | 权限提示期间关闭取景器时摄像头流泄漏 | 如果 promise 解决时模态框已关闭，停止轨道 |
| 中 | 入门项目保存时没有 `schemaVersion`，手工 id | 使用 `CURRENT_PROJECT_SCHEMA_VERSION` + `createId` |

## 开放发现（尚未处理）

1. **同一渲染多提交写入丢失** — 机位设置变更从渲染时的 `activeSetup` 而非 `prev` 构建（`FloorPlanContext.tsx` `commitSetupState`、`updateElement`；`createCameraAndShot` 返回 `shotId: ''`）。把所有机位设置更新通过函数式 `setProject` 更新器路由。
2. **`await` 后过期闭包覆盖**，在 `LocationsPanel`（地理编码）、`MoodBoardPanel`（多文件上传竞态）中。使用函数式 meta 更新。
3. **`readProject` 隐藏不可迁移项目**，`writeProject` 把它们盖为当前。在仪表板中呈现 `MigrationError.issues`。
4. **逐行 `sceneNumber` 是过期缓存** — 在 `setScriptLines` 中重新计算；编辑器场景编号仍产生重复，且没有 `5A/5B` 插入方案。
5. **解析器误分类**（`JENNA (WHISPERING)`、双人对话 `^`、全大写动作行、`I/E.` 标题）— `screenplayParser.ts` 尚无测试。
6. **多元素拖拽期间捏合**使移动未记录在撤销中；拖拽状态没有 `pointerId`。
7. **ScriptPanel 监听器绑定** — 标签切换后划线机位覆盖文本选择死亡；原始 textarea 在撤销时未重新同步。
8. `ISO_DAY_PATTERN` 接受不可能的日期；已删除的流程单提示在机位覆盖矩阵中残留；无效的演职通告文本不产生警告。
9. 包是一个 2.6 MB chunk — 模块级 `lazy()` 仍待办（保持 GitHub Pages 基础路径完好）。
10. `FloorPlanContext` 中仍有手工 id（`newShotId`、`newMarkId`、…），`duplicateCurrentSetup` 保留元素/镜头 id。
11. 巨型热点（`InspectorPanel` 约 5.3k 行、`FloorPlanContext` 约 4k、`FloorPlanCanvas` 约 2.5k、`EquipmentPanel` 约 2.5k）与约 170 处 `any` 逃逸 — 与上一份审计相比未变。

## StudioBinder 对等 — 本轮后仍缺失

- 剧本拆解**标记 UI**（选择文本 → 元素类别、元素管理器、合并角色 UI）。领域 + 报表 + 测试存在；只缺 UI。
- 通告单：逐人通告时间、部门备注、分区显示/隐藏与模板、次日预览、12/24 h 与 °C/°F 切换、天气服务商。
- 可打印排期板 / 单行表；自动排期辅助（按拍摄地 / INT-EXT / 日-夜分组、按页数八分之一自动日断点 — 八分之一必须先变得可编辑）。
- 镜头表列可见性 + 过滤控件（状态存在，无 UI）、逐镜头拍摄地/录音/器材列、用户颜色标签；分镜图像仍以 base64 嵌入（规则 26 债务）。
- 分镜 / 视觉参考图像工具（裁剪、标注、文本卡、复制看板）。
- 导出定制（页眉/页脚、水印、纸张尺寸、封面页）。
- 一切依赖协作的（共享链接、评论、交付状态）— 按计划推迟。
