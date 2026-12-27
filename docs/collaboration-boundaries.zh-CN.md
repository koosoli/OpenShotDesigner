# 协作边界——四类状态

> 依据总体计划 §5.7 + 规则 26（`docs/IMPLEMENTATION_PLAN.md`）的设计说明。每一份新增状态都必须恰好归入其中一类。当某个属性既可能是共享的、也可能是个人的（例如临时图层可见性）时，要把选择写明确——绝不能让它意外落进 React state。

## 1. 共享／持久化的项目数据

随项目保存，存在协作时同步，属于项目历史的一部分。

本代码库中的具体例子：

- 摄影机位置、演员／道具／灯具放置、平面图几何体与走位路径
- 剧本文本、剧本行／标记、AV 剧本行、划线剧本范围
- 镜头（含状态、分镜帧引用）、摄影机↔镜头关联
- 设备清单条目、线缆平面图元素、DMX 配接数据、供电规划数据
- 制作元数据、制作文档与封面版式、制作文件夹的章节与页面顺序、已移除的页面引用、文档位置、章节选项与导入的 PDF 元数据。明确选定的 3D 打印帧作为章节选项共享。Live 3D 摄影机与控制器是本地会话状态。PDF 字节随原生项目包一同传输，并留在本地资产存储中，与文档图片一样。协作者可以从该章节的预览处替换缺失的附件。
- 照片封面的画框、裁切与标题位置是共享项目数据。未裁切的照片是本地存储中被引用的资产，随原生项目包一同传输。没有该资产的协作者能看到共享的标题，并可以在本地附加一张照片。

## 2. 持久化的本地用户／设备偏好

仅为此用户／设备在重新加载后保留；**绝不**是协作性的制作数据。

具体例子：

- 主题选择（深色／浅色）
- 用户偏好的 `displaySettings` 开关（网格可见性、测量单位显示等）
- 侧边栏／面板宽度、个人面板布局
- 最近／收藏的资产、上次使用的工具偏好
- 可能的上次个人视口／缩放恢复状态

## 3. 短暂的本地会话／界面状态

仅存在于当前会话；既不是持久化项目数据，也不是在线状态（presence）。

具体例子：

- `selectedElementIds`（画布上的当前选择）
- `activeRightTab`／打开的是哪个检查器标签页
- 模态框的开／关状态、当前文档与编辑器选择、导出对话框状态、上下文菜单打开状态
- 进行中的拖动手势、短暂的文本选择
- 走位动画的当前播放游标

## 4. 短暂的协作者在线状态（未来）

广播给协作者，断开连接即消失，**绝不**进入持久化的项目历史（规则 33）。

例子：远程光标、其他用户的实时视口、他们当前的选择、“谁正在输入”、当前工具、跟随用户状态。

## 候选的协作式文档划分

不要假设一个巨大的 CRDT 文档（规则 25）。候选划分如下，由 Batch 3A 探针细化：

```text
project-meta        → metadata, permissions summary
people              → contacts/cast assignments
script              → screenplay text, scenes, characters, breakdown
locations           → location/venue entities (+ master plans later)
plans               → one document per PlanDocument/Setup (geometry, elements)
shots               → shots, cameras, storyboard ordering
schedule            → production days, schedule blocks
equipment           → equipment profiles/inventory, day packages
technical           → DMX patch, connections, cable routes, power topology
moodboard           → boards/cards (asset blobs stay OUT of all documents)
comments            → comment threads
```

目标：移动一把椅子不得同步无关的剧本／媒体状态；各部门可以并发工作；离线编辑在有用的边界上合并；大资产留在 CRDT／项目 JSON 之外（仅以资产 ID 引用）。

## 协作式撤销原则

撤销的作用范围限于本地用户自己的操作。按下撤销绝不能回退另一位协作者独立的远程编辑。这约束了我们现在如何组织操作历史——把撤销条目设计为本地操作记录，而不是整份文档的快照。
