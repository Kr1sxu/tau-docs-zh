---
title: "主题"
original_url: https://twotimespi.dev/guides/themes/
---

# 主题

使用 JSON 主题文件调整 Tau 终端界面的外观，既可以改动一个颜色，也可以自定义整套配色。

Tau 的终端用户界面（TUI）使用 JSON 文件定义主题。内置主题（`tau-dark`、`tau-light`、`high-contrast`）以 JSON 形式随软件包分发，与自定义主题共用同一个解析器。编写主题时，可以参考 [`src/tau_coding/tui/themes/`](https://github.com/huggingface/tau/tree/main/src/tau_coding/tui/themes) 中的文件。


## 添加自定义主题 { #adding-a-custom-theme }

将 `.json` 文件放入以下任一主题目录：

- `~/.tau/themes/`：所有项目均可使用。
- `<project>/.tau/themes/`：仅当前项目可用。与用户目录中的主题重名时，优先使用项目主题。

Tau 在启动时查找主题。添加或编辑文件后，请重启 Tau。启动时遇到无效的主题文件，Tau 会给出提示，跳过该文件后继续启动。可以用 `/theme <name>`、`/theme` 选择器或 Textual 命令面板选择主题。选中的主题保存在 `~/.tau/tui.json`，详见[配置](../reference/configuration.md#tui-settings)。


## 主题格式 { #theme-format }

```json
{
  "name": "my-theme",
  "dark": true,
  "syntax_theme": "ansi_dark",
  "vars": {
    "base": "#1e1e2e",
    "text": "#cdd6f4",
    "teal": "#94e2d5"
  },
  "colors": {
    "screen_background": "base",
    "screen_text": "text",
    "completion_selected": "bold base on teal",
    "…": "all color fields are required"
  },
  "roles": {
    "user": { "border": "teal", "body": "text on base" },
    "…": "all roles are required"
  }
}
```

- `name`（必填）：名称必须唯一，不能包含 `/`，也不能与内置主题同名。
- `dark`（可选）：指定是否为深色主题。省略时根据 `screen_background` 的亮度判断。它会影响工具结果颜色等深浅主题之间的渲染细节。
- `syntax_theme`（可选）：围栏代码块使用的 Pygments 样式，也可设为 `ansi_dark` 或 `ansi_light`。默认值由 `dark` 决定。
- `vars`（可选）：定义命名颜色。Tau 会按空白字符拆分 `colors` 和 `roles` 的值，将与变量名匹配的词替换为变量值，因此支持 `"bold base on teal"` 这样的复合 Rich 样式。变量名不能与 Rich 的样式关键字（如 `on`、`bold`、`dim`）冲突，每个变量值也只能包含一个颜色值。
- `colors`（必填）：必须给出完整调色板，包括表示状态的 `success`、`error` 和控制工具调用文本颜色的 `tool_success_text`、`tool_error_text`。完整字段列表见 `src/tau_coding/tui/themes/__init__.py` 中的 `THEME_COLOR_FIELDS`，内置主题的 JSON 文件展示了所有字段的实际用法。大多数颜色需要由 Rich 和 Textual 共同渲染，请选用两者都接受的格式，如六位十六进制颜色 `#94e2d5`。只有 Rich 使用的 `tool_success_text`、`tool_error_text` 字段和 `completion_*` 样式字符串可以使用专属语法，其他字段不接受 Rich 的 `bright_red`、`grey50` 或 Textual 的 `ansi_red`、`#ff000080` 等写法。
- `roles`（必填）：为对话记录中的每种角色设置 `border` 和 `body` 样式。角色包括 `user`、`assistant`、`tool`、`error`、`status`、`thinking`、`skill`、`custom`（扩展消息）、`branch_summary` 和 `compaction_summary`。`body` 是一个 Rich 样式字符串，可以设置背景色（如 `"#cdd6f4 on #1e1e2e"`）。它的颜色也会用于外围的 Textual 控件，因此与调色板颜色一样，需要采用两个库都接受的格式。`border` 决定每个对话记录块旁边竖条的颜色。工具执行完毕后，`success` 或 `error` 的颜色会覆盖 `tool` 的边框色。

校验时会一次列出文件中的所有问题，方便集中修正新主题。
