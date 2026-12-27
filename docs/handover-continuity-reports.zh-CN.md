# 交接——连续性记录报告、DaVinci Resolve 元数据与拍摄日清单

下一个重要功能，已有规格但有意尚未启动。以下全部内容来自用户自己的描述，以及他们提供的模板，该模板随本文档一同收录为 [`resolve-metadata-template.csv`](resolve-metadata-template.csv)。**写任何代码之前先读那个文件**——列名就是契约。

## 它是什么

一个页面同时承担两项工作，因为在拍摄现场它们是同一项工作：

1. **连续性记录 / 场记报告。** 每个片段一行，边拍边记：场景、镜头、条次、是否为好条、里面发生了什么，以及拍摄时的摄影机设置。
2. **拍摄日清单。** 同一页面显示当天计划的镜头，让用户在拍完时逐个勾选，这样收工时一眼能看出漏了什么。应用已经知道计划了什么——这正是镜头表和排期的全部意义——所以清单是现有数据之上的视图，而不是第二份要维护的列表。

导出的是 CSV，可直接导入 DaVinci Resolve 的元数据导入器，它按文件名匹配，并把其他每一列附加到媒体池中匹配的片段上。

## 契约：CSV 必须与模板完全一致

Resolve **按表头名称**映射列。改名、按名称重排或美化过的表头会悄无声息地导入失败。模板的 29 列，顺序如下：

```
File Name, Production Company, Production Name, Director, DOP, Sound Mixer,
Script Supervisor, Date Recorded, Roll Card #, Environment, Location,
Day / Night, Scene, Shot, Take, Good Take, Description, Comments, Keywords,
Camera #, Camera Type, Camera FPS, Shutter Speed, ISO, White Point (Kelvin),
Focal Point (mm), Filter, Camera Aperture, Camera Notes
```

取自模板的细节，每一条都重要：

- **CRLF 换行。** 模板使用 CRLF；就写 CRLF。
- **模板第 2 行是指令行**（`clipname.mov`、`LAM`、`Who directed this?` 等），不是数据。我们的导出不得输出它。值得读一次，作为每一列期望什么的说明。
- **`Good Take` 是 `1` 或 `0`**，不是 `true`/`yes`。
- **`Date Recorded` 是 `YYYY_MM_DD`**——下划线，不是连字符。应用存储 ISO 日期，所以输出时需要转换。
- **`Environment` 是 `INT` 或 `EXT`**；`Day / Night` 是 `DAY` 或 `NIGHT`。注意该表头斜杠两侧的空格。
- **`Keywords` 是一个带引号字段内的逗号分隔列表**（`"Laptop, John"`），所以需要常规 CSV 引号处理——不要手工拼序列化器，并且要测试包含逗号和引号的值。
- 样本中 `Location`、`Environment`、`Day / Night` 和名称的值为大写。值得匹配；不值得强制。

UI **不必**长得像模板。用户说得很明确：“在我们的应用里当然可以更性感，但 CSV 导出应该像模板那样。”

## 用户要求的交互

> “用户可以为每个片段输入文件名，应用会猜下一个片段叫什么……大多数字段保持与上一个片段相同的信息，用户只需填新的内容”

两种行为，它们是该功能的核心：

**1. 文件名核对，而非实时输入。** *（2026-08-23 决定，修订原始简报——见下文“已作出的决定”。）* 文件名不进入记录的关键路径。在现场，负责连续性记录的人不知道摄影机的文件名——摄影助理知道，名称在收工时从卡上取得。因此：现场记录场景 / 镜头 / 条次 / 备注，之后在**核对环节**填写 `File Name` 列，在那里粘贴或导入当天的卡内清单，并按顺序与当天的条次匹配，每处不一致都可见且可在导出前解决。

递增猜测保留下来，但作为该环节内的便利，而不是横在用户与下一条之间的东西。覆盖真实情况的规则是：找到名称中最后一串数字并递增，保留补零宽度（`A001C009` → `A001C010`，`C0001` → `C0002`，以及模板自己的 `1.MTS` → `2.MTS`）。其他一切保持不变。把它做成领域层中纯粹、测试充分的函数——它看起来显而易见，却有一打边缘情况（完全没有数字；数字只在扩展名里；`9` → `10` 使字段变宽；名称以一串日期数字结尾）。

为什么这样改：摄影机文件名不像记录那样递增。片段计数器每张卡重置，ARRI/RED 把卷号和摄影机编码进名称，中止的条次仍消耗一个片段编号。错位一个片段的记录会让 Resolve 把*之后每一行*都附加到错误的镜头上——悄无声息，直到调色时才被发现。核对环节让这种错位在还能廉价修复的唯一时刻变得可见。

**2. 粘性列。** 新行继承上一行的每个值，用户只覆盖变化的内容。实际上，镜头不变时 `Take` 递增；`Shot` 变化时 `Take` 重置为 1；场景变化时，地点/内外景/日夜可能随之变化。逐列决定它延续、重置还是递增，并把该表明确写在领域层中，而不是散落在组件里。用户必须能一眼看出哪些值是继承的、哪些是输入的——继承但错误的元数据比空白元数据更糟，因为它错得理直气壮。

## 应用已经知道什么——不要让他们输入两遍

这正是要在应用内构建它、而不是用电子表格的原因。29 列中大多数可以预填：

| CSV 列 | 项目中已有的来源 |
| --- | --- |
| Production Company | `project.productionCompany` |
| Production Name | `project.title` |
| Director | `project.director` |
| DOP | `project.cinematographer` |
| Sound Mixer、Script Supervisor | `project.people`——按角色/部门匹配 |
| Date Recorded | 正在记录的 `ProductionDay`（转换为 `YYYY_MM_DD`） |
| Environment、Location、Day / Night | 场景的地点关联及其标题——排期已经解析出某一天的地点 |
| Scene | `shot.sceneNumber` |
| Shot | `shot.shotNumber` |
| Description | `shot.framingDescription` / `shot.name` |
| Camera # | `shot.cameraLabel` |
| Camera Type | 镜头背后的 `CameraElement.cameraModel` |
| Camera FPS | `shot.frameRate` |
| ISO、Camera Aperture、Filter | `CameraElement.iso`、`.aperture`、`.ndFilter` |
| Shutter Speed | 从 `CameraElement.shutterAngle` 和帧率推导，或存储快门速度 |
| Focal Point (mm) | `shot.lensMm` |
| Camera Notes | `shot.equipmentNotes` |

只有 `File Name`、`Roll Card #`、`Take`、`Good Take`、`Comments`、`Keywords` 和 `White Point (Kelvin)` 没有现有来源。`White Point` 是 `CameraElement` 上唯一真正的缺口——该列表上的其他一切都已建模。

做这件事时遵循本项目规矩：应用不知道的值保持空白。不要往连续性记录报告里写一个看似合理的默认值。

## 计划外镜头——给它们编号，绝不围绕它们重新编号

记录必须能接受从未计划过的内容的条次：补拍、保险条、“反正都到这儿了”的插入镜头。如果条次只能挂在计划的 `Shot` 下，那么现实偏离排期的第一天，就是记录停止被使用的那一天。

两条规则，一同决定：

**编号复用场景算法，采用场景自己的惯例。** 已经上了场记板、连续性记录或 Resolve 导入的编号不可更改——与 [`src/domain/script/numbering.ts`](../src/domain/script/numbering.ts) 顶部为锁定场景编号已写下的理由相同，并且原样适用于镜头。

有两种惯例在用，两者都支持，因为两者都是真实存在的：

- **`scene/index`**——`1/1`、`1/2`、`1/3`。这是本应用实际写入的：`addShot` 和 Renumber 操作产生它，每个现有项目都包含它。`1/3` 之后的补拍是 `1/4`；挤在 `1/1` 和 `1/2` 之间的是 `1/1A`，然后 `1/1B`，两者之间是 `1/1AA`。
- **`sceneLetter`**——`1A`、`1B`、`1C`，许多制作项目给机位覆盖编号的方式。`1F` 之后的补拍是 `1G`，绝不是 `2`，那是另一场。

`insertedShotNumber` 遵循场景已经使用的惯例，而不是强加一种。在编号为 `1/1, 1/2` 的场景里把补拍编号为 `1A`，在唯一重要的意义上是错的——它在场记板上含糊不清。

*对本决定第一版的更正，记录于 2026-08-23：* 斜杠形式 `1/1A` 最初在此被拒绝，理由是斜杠已经是场景/镜头记法。那个前提是对的，结论是错的——斜杠**在本应用自己的存储数据中**已经是场景/镜头记法，所以 `1/1A` 根本不是新分隔符。它是现有记法加上锁定场景的字母惯例应用于序号，这正是用户所提议的。无论哪种惯例，字母代数都与场景模块共享；两种惯例之间只有“末尾追加”规则不同。

**来源是一个标志，不是编号的一部分。** 镜头携带 `unplanned: true`，UI 显示徽章。它不能存在于字符串中的三个理由：编码自身历史的编号在镜头日后加入计划时就得改变；收工报告需要按它筛选；以及送往 Resolve 的 `Shot` 列应恰好读作场记板上的内容——`1G`，而不是 `1/1G`。

**计划与实际保持两个集合。** 计划外镜头绝不能事后加入计划。如果它加入了，清单就再也无法报告 4C 被漏掉——它只会显示一切都覆盖了的一天。收工报告需要两份列表：计划了但没拍的，以及拍了但没计划的。

## 缺失的数据模型

没有条次记录。`Shot` 有 `takesCount: number` 和一个 `status`，仅此而已——所以没有地方放条次的文件名、好条/NG 标志或备注。

需要一个新的 `Take` 实体，最自然地放在项目上（条次属于拍摄日，一个镜头可以跨两天覆盖）：

```
id, shotId, productionDayId, takeNumber, fileName, isGoodTake,
comments, keywords[], rollCard, cameraOverrides?, loggedAt
```

要做对的事情：

- `Shot` 上的 `takesCount` 变为派生值，否则两者会漂移。优先派生它并迁移存储值；如果保留，其中一个就是谎言。
- 引用完整性：删除镜头、场景或制作日必须带走其条次。`src/domain/integrity.ts` 是既定模式——遵循它，并把测试加在现有测试旁。
- 指向已不存在镜头的条次应被标记而不是悄悄丢弃，就像供电页面现在标记其灯具已被删除的用电设备那样。
- 这需要一次**模式迁移**（当前 v23）。`src/domain/migrations/` 中的每次迁移都是纯粹、确定性且有夹具测试的；与之匹配。

## 清单那一半

页面应为选定的制作日显示：当天排期的每个镜头、其条次数，以及是否有条次被标记为好条。勾掉一个镜头实际上是“这个镜头有好条”——所以从条次派生清单状态，而不是存储第二个可能与之不一致的标志。在收工时呈现缺口：已排期但完全没有条次的镜头，以及有条次但没有好条的镜头。那份列表正是副导演在一天结束时真正想要的。

`src/domain/reports/dayCast.ts` 是“无论是按场景、机位覆盖还是镜头排期，都从排期派生一天的某种东西”的好模型——同样的三种块类型也适用于这里。

## 它在应用中的位置

- 右侧栏中的新模块，在 OPERATIONS 下、Run of Show 旁。模块可见性按工作区配置——见 `isModuleEnabledIn`。
- 一个打印部分，与刚刚添加的供电、吊装、后勤和流程单相同的方式：`src/components/reports/` 中的 `ContinuityPrintView`，同时导出组件和 `buildContinuityPrintModel(project, dayId)`，外加 `PrintableShotPlan` 中的一个标签页和面板上的 Print 按钮。打印的连续性记录报告和打印的日终清单都是真实的纸质文档。
- CSV 导出应放在其他导出器旁（`src/utils/exportShotList.ts` 是最接近的先例——它包含 `exportShotListToCsv` 和 `exportProjectToCsv`），行构建必须位于领域层，以便无需 DOM 即可测试。

## 真正验证它

构建一个*看起来*正确的 CSV 不是交付物——把它导入 Resolve 才是。在称之为完成之前，请用户在真实项目上通过 **Media Pool → 右键 → Import Metadata…** 把导出往返一遍。失败模式是无声的：Resolve 导入文件却什么都不附加，因为某个表头不匹配。

建议的测试：与模板逐字节一致的表头行；CRLF；包含逗号和引号的 `Keywords` 值；`Good Take` 为 `1`/`0`；日期格式；补零情况下的文件名递增；粘性列继承，包括条次编号重置。

## 附录——用户原话的简报

逐字保留，因为以上一切都是对它的诠释：

> “make it possible to write continuity reports compatible with davinci resolve, that page can also be a checklist to tick off to see that every shot has been done of the shooting day. ok here is what i meant, check this file, i can import it into davinci resolve for metadata, if i do that, every file name found will be connected with the corresponding meta data, for that the field need to be named like in my file like "Production Company". so it would be cool if the user could just type in the file name per clip and the app will guess what the next clip will be called… most fields remain populated with the same information as the previous clip, and the user can just fill out what is new. in our app it can of course look more sexy but the csv export should be like the template.”

这种读法让三件事变得清楚，以防上文各节把它们模糊化：

- **文件名是连接键，也是每行都要输入的那一个字段。** 它必须是卡上摄影机的实际文件名，包括扩展名（`1.MTS`、`A001C002_230815_R1AB.mov`），因为 Resolve 把字符串与媒体池中已有的片段匹配。如果素材在导出后改名，连接就断了——在 UI 中该字段旁说明这一点。
- **输入应该是例外，而不是常态。** 目标是：输入文件名，扫一眼继承的行，改动一两个变化的字段，下一个。如果记录一条需要几秒以上，它就不会在现场被使用，清单那一半也会随之过期。
- **模板只是导出的规格。** 屏幕上的页面由我们设计；离开应用的字节不是。

## 本交接初稿之后作出的决定

记录下来，以免重新争论。两者都在 2026-08-23 与用户讨论并达成一致。

1. **文件名移出关键路径**——现场按场景/镜头/条次记录，之后与卡内清单核对。取代下文简报中原先“为每个片段输入文件名”的流程。用户明确同意这一变更。
2. **支持计划外镜头，按场景已使用的惯例编号，并以 `unplanned` 标志标记。** 在本应用自己的 `scene/index` 编号中，这意味着 `1/3` 之后的补拍是 `1/4`，挤在 `1/1` 和 `1/2` 之间的是 `1/1A`——用户提议的形式。其背后的不可更改原则是用户自己的，不可修订：新增镜头绝不能扰动既有编号。
3. **计划外镜头绝不事后加入计划。** 展开已排期的机位覆盖或场景只产生其上计划的镜头，所以给已排期的机位覆盖添加补拍不能悄悄把它纳入——否则清单就无法报告实际漏掉的镜头。明确写出 id 的 `shots` 块确实会排期它；那是有人决定计划它，这是不同的行为。

用户有意把应用扩展到前期制作之外，所以“Cineplan 在现场打开吗？”已有答案——是的，这是设计使然。在权衡 UI 时，不要把现场使用当作假设。
