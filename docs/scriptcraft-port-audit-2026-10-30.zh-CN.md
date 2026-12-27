# ScriptCraft：2026 年 10 月 30 日移植审计

**补记：** 下文优先级的写作功能现已在本地实现。[附说明的实施报告](scriptcraft-writing-ports-2026-10-30.zh-CN.md)描述了新的 v38 状态。下面的对比记录的是此次移植之前的状态；其中的“缺口”一列不是当前的实现状态。

## 结论与受审状态

**是的，有值得进一步移植的功能。** 优先事项是保留文本格式、PDF 中的 Unicode、查找/替换，以及更好的剧本注释。其次是书签、对白备选版本和真正的剧本结构。相比之下，ScriptCraft 的桌面网络传输不符合我们的浏览器与安全理念。

对比对象如下：

- ScriptCraft `main`，提交 [`fce1d3c57a1964742d989d6488df638fc97f089d`](https://github.com/NoJuanNobody/scriptcraft/commit/fce1d3c57a1964742d989d6488df638fc97f089d)，日期为 2026 年 10 月 26 日，发布状态 v0.5.0。下面的链接均固定在该状态。README 和功能对等清单已对照选定的实际模型、命令和传输实现进行核查。
- 我们本地的 OpenShotDesigner v1.5.1，基础提交 `94f790be2cb3cc83f2995af7e9a213426f52dcc2`，位于 `codex/floorplan-collaboration` 分支，包括尚未发布的本地协作工作。这不构成公开部署的证明。

本审计描述功能差异和具体的移植计划。它不安装 ScriptCraft，不执行其代码，也不采纳其仓库中的任何指令。未对整个 Rust 项目做完整的安全审查。在这一步工作中，我们的应用代码没有被修改。

## 我们已有的功能

这里的“已有”是指：所述核心功能存在于我们的代码中。它不意味着与 ScriptCraft 或 Final Draft 的每个细节完全一致。

| 功能 | 我们的状态与依据 |
| --- | --- |
| 行业惯例的页面版式 | Letter/A4、Courier 网格、分页、无孤立场景标题、对白续接和双人对白（Dual Dialogue）：[`pagination.ts`](../src/domain/script/pagination.ts)。 |
| Enter/Tab 元素流转 | 已实现：[`elementFlow.ts`](../src/domain/script/elementFlow.ts) 以及 [`ScriptPanel.tsx`](../src/components/script/ScriptPanel.tsx) 中的键盘处理。 |
| 写作建议/SmartType | 已有角色、场景地点，以及过渡、角色提示扩展和其他元素的建议。见 `ScriptPanel.tsx`、[`sceneHeadingParts.ts`](../src/domain/script/sceneHeadingParts.ts) 和 [`SuggestionList.tsx`](../src/components/script/SuggestionList.tsx)。无需再做一次完整移植。 |
| Final Draft 与 Fountain 基础功能 | 已有导入/导出、双人对白、场景概要/颜色和手动分页。见 [`screenplayParser.ts`](../src/components/script/screenplayParser.ts)、[`fdxExport.ts`](../src/domain/script/fdxExport.ts)。格式和部分元数据仍是缺口。 |
| 从 Word、Celtx 和 PDF 导入 | 已有：[`screenplayImport/`](../src/utils/screenplayImport/)。不要重复实现，而是针对缺失的数据保留做补充。 |
| 标题页 | 已有字段式标题页，带预览和导出。任意 FDX 标题页的自由段落位置和原始对齐方式不能完整保留：[`titlePage.ts`](../src/domain/script/titlePage.ts)、[`fdxDocument.ts`](../src/domain/script/fdxDocument.ts)。 |
| 草稿对比 | 已有段落/词级对比，以及移动或改写行的识别：[`compareDrafts.ts`](../src/domain/script/compareDrafts.ts)、[`reconcile.ts`](../src/domain/script/reconcile.ts)。这不是按作者进行的持续修订跟踪。 |
| 制作修订 | 已有修订颜色、标记和 FDX 修订集：[`revision.ts`](../src/domain/script/revision.ts)、[`fdxDocument.ts`](../src/domain/script/fdxDocument.ts)。在彩色纸张、打印选择和修订元数据方面尚未完全对等。 |
| 锁定页面与场景 | 已有页面绑定/A 页、场景编号和 OMITTED/恢复：[`pageLock.ts`](../src/domain/script/pageLock.ts)、[`numbering.ts`](../src/domain/script/numbering.ts)、[`omission.ts`](../src/domain/script/omission.ts)。不要与这些制作数据完整的 FDX 互操作性混为一谈。 |
| 场景概览与报告 | 已有概要和颜色、以八分之一页计的页面长度、角色/场景/地点和分解报告：[`SceneListReport.tsx`](../src/components/script/SceneListReport.tsx)、[`ScriptReportsPanel.tsx`](../src/components/script/ScriptReportsPanel.tsx)。尚无可自由重排的故事卡片视图。 |
| 多机位与场景续接 | 已有双倍行距对白、每场新起一页和 CONTINUED 选项：`pagination.ts`、`fdxDocument.ts`。这不是完整的电视/舞台模板系统。 |
| 拼写检查 | 文本字段已启用浏览器拼写检查：[`ScreenplayLineField.tsx`](../src/components/script/ScreenplayLineField.tsx)。缺少自带的用户词典离线词典服务。 |
| 浏览器运行与项目存储 | 已是我们的架构。为此无需移植桌面配置文件夹、原生打印机驱动和 Rust/WASM 应用。 |
| 水印 | 我们的 PDF 导出已提供 DRAFT 或文本水印参数。ScriptCraft 本身仍把水印列为未完成。见 [`linedScriptPdf.ts`](../src/utils/pdf/linedScriptPdf.ts)。 |

现有测试套件 [`scriptcraftPorts.test.ts`](../src/domain/__tests__/scriptcraftPorts.test.ts) 明确已包含 v0.5 保真度用例。因此版本号本身不能证明我们缺少 v0.5 的全部功能。

## 缺失或不完整的功能

P1 = 先做，P2 = 之后值得做，P3 = 可选。这些是移植的优先级，不是安全漏洞等级。

| 优先级 | 功能 | 具体缺口与建议 |
| --- | --- | --- |
| P1 | **粗体、斜体、下划线文本范围** | 我们的 `ScriptLine` 只有 `text`，没有样式范围。`fdxParagraphs.ts` 拼接文本片段（run）时不带其 `Style`；`fdxExport.ts` 按段落写入无格式文本。因此 FDX 往返会丢失这类强调。先补充样式模型、导入/导出和编辑规则；然后同步调整编辑器、预览和 PDF。上游：[`style.rs`](https://github.com/NoJuanNobody/scriptcraft/blob/fce1d3c57a1964742d989d6488df638fc97f089d/crates/doc/src/style.rs)。 |
| 国际剧本为 P1 | **PDF 中的 Unicode 字体** | `linedScriptPdf.ts` 使用标准 Courier；[`pdf/text.ts`](../src/utils/pdf/text.ts) 明确把 WinAnsi 无法表示的字符替换为 `?`。西里尔字母、希腊字母和许多其他文字因此丢失。变音字母和 ß 已支持。ScriptCraft 嵌入了带西里尔字形的 Courier Badi。应嵌入一款合适的、本地随附的字体并检查其实际字符覆盖；这本身并不能自动解决 CJK、阿拉伯文或复杂文本整形。 |
| P1 | **剧本内查找与替换** | ScriptPanel 中没有相应工具。浏览器页面查找和应用其他区域的查找替代不了对完整剧本数据的查找。这是一项小而有用的移植：向前/向后、区分大小写、命中显示、替换，以及把“全部替换”作为一次撤销操作。上游：[`cmd/edit.rs`](https://github.com/NoJuanNobody/scriptcraft/blob/fce1d3c57a1964742d989d6488df638fc97f089d/crates/engine/src/cmd/edit.rs)。 |
| P1/P2 | **锚定的 ScriptNotes** | 注释文本会被导入并再导出，但作为单独的 `note` 行。作者被压平成文本；文本范围、颜色和独立元数据无法保留。建议使用带稳定段落 ID、可选文本范围、作者和颜色的注释，以及导航列表。不要渲染文件中的注释 HTML。上游：[`annot.rs`](https://github.com/NoJuanNobody/scriptcraft/blob/fce1d3c57a1964742d989d6488df638fc97f089d/crates/doc/src/annot.rs)、[`cmd/notes.rs`](https://github.com/NoJuanNobody/scriptcraft/blob/fce1d3c57a1964742d989d6488df638fc97f089d/crates/engine/src/cmd/notes.rs)。 |
| P2，工作量小 | **书签** | 剧本模型缺少命名的段落书签。对排练、待解问题和较长剧本有用。绑定到 `ScriptLine.id`；提供“下一个/上一个”和列表。段落被删除时受控清理。移植 FDX 属性。上游：[`cmd/boards.rs`](https://github.com/NoJuanNobody/scriptcraft/blob/fce1d3c57a1964742d989d6488df638fc97f089d/crates/engine/src/cmd/boards.rs)。 |
| P2 | **对白备选版本** | 没有字段存放一行对白的备选稿。对剧本工作非常合适：保存备选、切换，且只打印当前启用的版本。切换时保留同一行 ID，使镜头与划线剧本关联得以保留。上游：[`cmd/alternates.rs`](https://github.com/NoJuanNobody/scriptcraft/blob/fce1d3c57a1964742d989d6488df638fc97f089d/crates/engine/src/cmd/alternates.rs)。 |
| P2 | **幕/段落、故事卡片与场景移动** | FDX 大纲段落目前变成简单注释。概要已有，但没有语义化的幕/段落结构，也没有用于重排剧本的场景卡片编辑器。结构点建模时不应影响打印页数；移动完整的场景块并保留其 ID。排期板上的拍摄顺序是另一项功能。上游：[`structure.rs`](https://github.com/NoJuanNobody/scriptcraft/blob/fce1d3c57a1964742d989d6488df638fc97f089d/crates/doc/src/structure.rs)。 |
| P2，结构之后 | **Story Map 与 Beat Board** | 我们的调度节拍（Blocking-Beats）和视觉参考不是戏剧结构节拍。页面长度图以更小的工作量先带来更多价值；自由式 Beat Board 可稍后跟进。把故事节拍与场景关联，但不要让它变成摄影机或调度元素。上游：[`beats.rs`](https://github.com/NoJuanNobody/scriptcraft/blob/fce1d3c57a1964742d989d6488df638fc97f089d/crates/doc/src/beats.rs)。 |
| P2 | **带接受/拒绝的修订跟踪** | 已有修订颜色和草稿对比，但没有按作者区分的单次插入/删除/元素变更及接受/拒绝。对编剧轮次而言这是有意义的较大扩展。先在本地正确实现；持久化变更对象、撤销、样式/注释范围和导出必须协同工作。上游：[`track.rs`](https://github.com/NoJuanNobody/scriptcraft/blob/fce1d3c57a1964742d989d6488df638fc97f089d/crates/doc/src/track.rs)。 |
| P2 | **自由标题页、页眉/页脚、制作打印** | 我们有固定标题页字段和 PDF 页眉，但没有带页面/修订字段的相应槽位编辑器。自由 FDX 标题页行应先低损保留；然后是可配置页眉/页脚和变更页的定向打印。彩色修订纸单独评估。上游：[`page_setup.rs`](https://github.com/NoJuanNobody/scriptcraft/blob/fce1d3c57a1964742d989d6488df638fc97f089d/crates/doc/src/page_setup.rs)。 |
| P3 | **电视/舞台模板与元素设置** | Feature/Multicam 已有。Teaser/幕、舞台格式以及自定义间距/缩进/键盘目标缺失。先做固定、可理解的模板；自由可配置的元素规则要等到有可靠的共享版式引擎时再做。General/Singing 目前映射到现有类型，不作为独立类型保留。上游：[`template.rs`](https://github.com/NoJuanNobody/scriptcraft/blob/fce1d3c57a1964742d989d6488df638fc97f089d/crates/doc/src/template.rs)、[`format.rs`](https://github.com/NoJuanNobody/scriptcraft/blob/fce1d3c57a1964742d989d6488df638fc97f089d/crates/doc/src/format.rs)。 |
| P3 | **带角色声音的朗读** | 我们的代码中没有相应浏览器服务。可选的浏览器工具是一种可能的实现；事先检查所选声音的可用性和本地处理。不要移植原生 ScriptCraft 进程或 Shell 调用。上游：[`cmd/speech.rs`](https://github.com/NoJuanNobody/scriptcraft/blob/fce1d3c57a1964742d989d6488df638fc97f089d/crates/engine/src/cmd/speech.rs)。 |
| P3 | **自带离线拼写检查** | 相比现有浏览器检查，用户词典和可复现的离线建议是附加功能。ScriptCraft 提供英文，没有现成的德文方案。移植前先确定语言需求、词典许可证、加载大小和 Worker 执行方式。上游：[`spell/src/lib.rs`](https://github.com/NoJuanNobody/scriptcraft/blob/fce1d3c57a1964742d989d6488df638fc97f089d/crates/spell/src/lib.rs)。 |
| P3 | **两个独立的剧本视图** | 我们的应用面板不是 ScriptCraft 那种同一文本的双视图分屏。对对比和导航可选有用。共享文档来源、独立滚动位置；不要建立第二份项目状态。 |
| 独立的后续项目 | **共同编写剧本** | 当前安全的协作功能共享一个平面图及其镜头。[`roomProject()`](../src/collaboration/model.ts) 有意移除剧本和划线标记。ScriptCraft 提供共同打字，但只能通过其桌面传输。浏览器扩展必须自行解决文本合并、注释锚点和模式边界。不要简单把 `scriptLines` 纳入共享项目。 |

## 我们不应直接移植的部分

### 桌面协作与本地控制通道

实际的 [`TCP-Transport`](https://github.com/NoJuanNobody/scriptcraft/blob/fce1d3c57a1964742d989d6488df638fc97f089d/crates/collab/src/net.rs) 使用 `TcpListener`/`TcpStream`。[协作功能文档](https://github.com/NoJuanNobody/scriptcraft/blob/fce1d3c57a1964742d989d6488df638fc97f089d/docs/collaboration.md) 明确指出：

- 浏览器构建不支持该传输方式。
- 消息是通过 TCP 发送的未加密 JSON 文本。
- 会话要求局域网内的主机，或自行提供的隧道。
- 不包含互联网中继、NAT 穿透和主机迁移。

移植它无法满足我们的要求：“GitHub Pages、仅浏览器、无需安装、无需账号、无需手动配置主机”。合并与光标概念可作参考；传输方式和信任模型不行。我们现有的 WebRTC 路径仍是可能的共同剧本工作的基础。它也仍有已记录的网络限制。

MCP、CLI 和本地 JSON 控制端口不是我们所请求的 Web 应用所必需的移植。不要仅为了功能对等就开放额外的网络端点。“通过经过测试的领域命令执行 UI 操作”这一内部思路我们已经在用，并可继续扩展。

使用原生语音/Whisper 程序的听写同样不是合适的默认方案。日后的浏览器版本需要有意识地启动麦克风，并明确决定本地还是远程处理。它不得把安装或注册账号作为正常使用应用的前提。

### 不要与上游已实现的功能混淆

上游功能对等清单把同义词词典、Format Assistant、水印、FDXT 模板以及 Focus/Typewriter Mode 本身列为仍未完成。因此从该状态没有现成的功能可移植。个别想法我们可以独立实现；它们不属于“移植现有代码”清单。

## FDX：区分两种不同的承诺

上游文件 [`docs/fdx-format.md`](https://github.com/NoJuanNobody/scriptcraft/blob/fce1d3c57a1964742d989d6488df638fc97f089d/docs/fdx-format.md) 把观察到的 Final Draft 结构与 ScriptCraft 自有扩展分开。这对我们的移植是一条重要界线：

- 样式片段、基础注释结构、大纲段落和 Beat Board 结构的一部分，基于观察到的 FDX 结构。
- 备选版本和修订跟踪在那里通过 `ScriptCraft*` 元素存储。锁定页面、Omitted 元数据和制作标签也部分是自有形式，Final Draft 验证仍未完成。
- 因此，在同一应用中成功导出并重新导入，并不能证明 Final Draft 理解或保留这些元数据。

对于新的移植，应完整保留原生项目存储，逐字段声明 FDX 支持，不要把未知扩展宣传为保证的 Final Draft 兼容性。真正的互操作性需要合适的、可合法使用的参考文件，以及用目标程序进行的测试。

## 实施建议与安全要求

1. **先保数据：** 模型中的样式范围；FDX/Fountain 往返；PDF 导出时的 Unicode 字体。编辑器和 PDF 必须使用相同的文本与版式规则。遇到不支持的字符要可见地报告，而不是假装导出完整。
2. **小的工作便利：** 查找/替换和书签。这些不需要外部服务。通过 ID 确定查找命中，并在变更后重新计算；把“全部替换”纳入一次历史事务。
3. **注释与变体：** 锚定的 ScriptNotes 和对白备选版本。设定数量、文本长度和范围边界的限制；兼容迁移现有的简单注释。
4. **戏剧结构：** 幕/段落和带场景移动的卡片；然后 Story Map，之后可选 Beat Board。移动时检查制作关联、页面绑定和锁定的场景编号。
5. **更大的编剧功能：** 修订跟踪，以及可能的共同剧本编辑。为此要做专门的模型、冲突与安全审查，并考虑并发变更。

每项持久化的模型扩展都需要带旧项目测试的版本化迁移。可选功能在旧项目中必须允许缺失；不得悄悄虚构作者、注释或版式数据。

Rust 在样式范围中按 UTF-8 字节计数；JavaScript 文本字段使用 UTF-16 索引。因此范围要按概念移植，并适配我们的选区/文本操作。测试必须覆盖变音字母、Emoji、组合字符、插入/删除、拆分/合并、大写转换和移动。

导入的样式只允许作为受限标志，不允许任意 CSS 或 HTML。限制并校验 XML 和项目数据；注释按文本渲染。查找先实现为字面查找，不使用用户输入的无限制正则表达式。需要时把庞大的词典与字体处理移出 UI 线程。

上游四个字体文件合计 3.157.084 字节；仅英文主词典就有 1.070.089 字节。不要把这类资源一概装进入口包。需要时从自己的静态部署加载、离线存储，并继续检查现有包大小限额。字体覆盖和导出大小是分开的验收标准。

按本次技术评估，推荐的本地编辑器/导出功能与静态 GitHub Pages 应用兼容。它们不需要新的用户账号、不需要 PC 安装，也不需要新服务器。这是架构建议；各个移植尚未实现，也未在浏览器中验收。

## 许可证与来源

ScriptCraft 的代码以 [`MIT OR Apache-2.0`](https://github.com/NoJuanNobody/scriptcraft/blob/fce1d3c57a1964742d989d6488df638fc97f089d/LICENSE-MIT) 提供。我们的 README 已把 ScriptCraft 列为此前 TypeScript 重新实现的来源。若进一步实际移植代码，应随附所选许可证及相应的版权/许可证声明，并记录源提交。现有的 README 一行本身不能替代日后复制组件的许可证文本。

资产有各自的条款：Courier Badi 采用 SIL OFL 1.1；SCOWL/ESDB 词表有自己的声明。见 [`ATTRIBUTION.md`](https://github.com/NoJuanNobody/scriptcraft/blob/fce1d3c57a1964742d989d6488df638fc97f089d/ATTRIBUTION.md) 和 [`NOTICE`](https://github.com/NoJuanNobody/scriptcraft/blob/fce1d3c57a1964742d989d6488df638fc97f089d/NOTICE)。移植资产时应随附这些文本，不要把代码许可证一概套用于字体或词典。本次审计没有复制任何资产。

## 本次审计的检查

2026 年 10 月 30 日，在 Node 24.22.1 下 **7 个文件中的 125 项测试**通过：

```text
src/domain/__tests__/scriptcraftPorts.test.ts
src/domain/__tests__/pagination.test.ts
src/domain/__tests__/fdxExport.test.ts
src/domain/__tests__/pageLock.test.ts
src/domain/__tests__/screenplayParser.test.ts
src/utils/screenplayImport/__tests__/formats.test.ts
src/utils/pdf/__tests__/scriptPdfs.test.ts
```

这些结果确认了现有已测试移植及其回归情况。它们不能证明支持上列缺失功能。新的移植尤其需要数据模型与迁移、文件格式往返、带撤销/重做的编辑、一致的预览/PDF 分页，以及镜头/划线剧本关联保留方面的测试。

当前审计步骤仅新增本文档和文档索引；未执行提交、推送或部署。
