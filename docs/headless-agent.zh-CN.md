# 无界面自动化与 MCP

在源码检出目录中，使用最新版 Node.js 22，并以 `npm ci` 安装依赖后运行这些工具。两个接口都在你选定的文件上离线工作。从应用导出 `.osd` 项目以携带其媒体，或使用独立的项目 JSON 备份。两个世代的 `.osd` 都被接受。

## 命令行

```sh
node --import tsx scripts/project-agent.ts inspect --project production.osd
node --import tsx scripts/project-agent.ts shots --project production.osd --setup <setup-id>
node --import tsx scripts/project-agent.ts validate --project production.osd
node --import tsx scripts/project-agent.ts apply --project production.osd --changes changes.json --output reviewed.osd
```

使用 `inspect` 返回的 setup 与拍摄地 ID。CLI 把 JSON 结果写到 stdout，把错误写到 stderr。退出码 `0` 表示成功，`1` 表示命令失败，`2` 表示验证发现了项目错误。

`changes.json` 示例

```json
[
  {"type":"production_details","updates":{"title":"Night Shoot","director":"Alex"}},
  {"type":"document_language","language":"de"},
  {"type":"setup_location","setupId":"<setup-id>","locationId":"<location-id>"}
]
```

制作详情接受 `title`、`director`、`cinematographer` 与 `productionCompany`。文书语言接受 `en` 与 `de`。用 `null` 作为拍摄地 ID 可清除某个 setup 的拍摄地。

一批中的所有编辑都必须成功，结果才会发布。在支持硬链接的本地文件系统上选择一个新的输出路径。该工具对 `.osd` 输入生成带引用媒体的 `.osd` v2 输出，对 JSON 输入生成 `.json` 输出。JSON 备份保留其媒体引用。检查结果，并通过应用的项目导入流程打开它。

## MCP

在支持本地 stdio 的 MCP 客户端中使用以下配置形式。脚本与项目文件使用绝对路径。Windows 上的 JSON 路径可以使用正斜杠。

```json
{
  "mcpServers": {
    "open-shot-designer": {
      "command": "node",
      "args": [
        "/path/to/OpenShotDesigner/node_modules/tsx/dist/cli.mjs",
        "/path/to/OpenShotDesigner/scripts/project-mcp.ts",
        "--project", "/path/to/production.osd"
      ]
    }
  }
}
```

该服务器公开 `inspect_project`、`list_shots` 与 `validate_project`。要公开 `apply_project_changes`，把 `"--output", "/path/to/reviewed.osd"` 追加到启动参数。该工具接受与 CLI 相同格式的 `changes` 数组。每次调用都会读取配置的源文件。要继续编辑生成的副本，用该副本作为源重启服务器，并选择一个新的输出路径。

MCP 客户端提供 agent 与模型。本地服务器公开项目操作，独立于浏览器、其 IndexedDB 库以及任何协作会话运行。选择一个你愿意把其制作数据提供给所配置客户端的文件。

## 实现范围

- 存储与包自动化遵循实现计划 §5.1、§5.2.2 与 §5.3。编辑在项目文件上使用既有的领域命令。
- 持久化 schema 保持当前版本。这些工具在读取较旧文件时运行既有迁移。
- 官方 MCP 服务器 SDK 处理协议协商与 stdio。Zod 在 MCP 与 CLI 之间共享输入验证。两者都是本地工具的 dev 依赖。
- 集成测试覆盖 CLI 迁移与故障处理、MCP 协商与工具调用，以及包往返中的媒体保留。
- 独立构建与 GitHub Pages 构建使用既有的浏览器入口。自动化入口是本地 Node.js 进程。
- 变更针对单独导出中的共享持久化项目文档。实时协作、在线状态与浏览器偏好在文件工作流之外。
