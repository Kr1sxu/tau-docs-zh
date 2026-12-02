---
title: "命令行接口（CLI）"
original_url: https://twotimespi.dev/reference/cli/
---

# 命令行接口（CLI）

这里列出了 Tau 的命令行命令和选项。

`tau` 默认启动交互式 TUI。其他用法通过子命令和选项指定。

```text
tau [OPTIONS] [PROMPT] [COMMAND] [ARGS]
```

- 不带参数运行 `tau` 会打开[交互式 TUI](../guides/tui.md)。
- 提供位置参数 `PROMPT` 会打开 TUI，并将这段提示词作为第一轮输入提交。
- 在 TUI 中，可以通过 `/local` 配置已注册的本地后端。打印模式会提示这项配置只能在交互界面中完成。
- 指定 `-p/--print`（或使用 `--mode`）可以在[打印模式](../guides/print-mode.md)下运行同一个位置参数中的提示词。
- 请把选项放在提示词之前。Tau 会将最后一个已识别选项后面的所有内容视为提示词，即使某些词看起来像选项。只有恰好由两个参数构成的 `tau WORD --help` 是例外。其帮助行为见下文。

以交互方式启动时，标准输入和标准输出都必须连接终端。如果输入或输出被重定向，包括 `/dev/null` 或已经读完的管道，Tau 会在准备会话和启动 TUI 前报错，并说明处理方式。脚本和管道可用 `--print` 或 `--mode text|json|transcript`。使用 JSONL RPC 时指定 `--mode rpc`。查看帮助或运行实用命令无需终端。

`tau --help` 显示 CLI 帮助。恰好写成 `tau WORD --help` 时，如 `tau sessions --help` 或 `tau skills --help`，显示的也是通用帮助。无法识别的词不会因此成为子命令，例如 CLI 中没有 `tau skills`。若要把这些词作为提示词原文提交，可用引号括起来（`tau "skills --help"`），也可写成 `tau -- skills --help`。在更长的提示词里，或在打印模式选项后的提示词里，`--help` 都按字面含义保留。

启动 TUI 或文本打印模式时，如果 PyPI 上有新版 `tau-ai`，Tau 可能会显示一条不打断工作的更新提示。TUI 中，若已有缓存结果，提示会以亮黄色出现在对话记录的第一项。如果到了每日检查的时间，则先打开 TUI，再在后台检查，收到 PyPI 响应后才显示提示。运行 `tau update` 可以升级。设置 `TAU_NO_UPDATE_CHECK=1` 可关闭检查。`tau --version`、`tau update`、`tau sessions` 和 `tau export` 这些实用命令不会执行检查。升级后，TUI 还会在对话记录里显示一次版本说明，介绍新功能与修复。


## 命令 { #commands }

| 命令 | 作用 |
| --- | --- |
| `tau` | 打开交互式 TUI。 |
| `tau "<prompt>"` | 打开 TUI 并提交初始提示词。 |
| `tau update` | 使用管理当前环境的安装工具升级 Tau。在 Windows 上，通过 uv 安装的工具会将更新交给另一个进程，等 Tau 退出后才开始。最终结果见命令输出的日志路径。 |
| `tau update --models` | 强制刷新 models.dev 目录，缓存到 `~/.tau/models-store.json`，保留当前 Tau 版本。 |
| `tau install <source> [--force]` | 将可信的本地扩展或 Git 扩展安装到 `~/.tau/extensions/`。指定 `--force` 会替换已有安装。 |
| `tau sessions` | 列出已建立索引的会话，包括 ID、标题、模型和工作目录。 |
| `tau export <ref> [dest] [--format html\|jsonl]` | 按会话 ID 或 JSONL 路径导出，默认为 HTML。 |
| `tau --export <ref> [dest]` | 与 `tau export` 相同，但使用顶层选项。 |
| `tau providers` | 列出已配置的服务商及其认证方式。 |
| `tau [setup options] setup` | 创建或更新兼容 OpenAI 的服务商。 |


## 选项 { #options }

| 选项 | 说明 |
| --- | --- |
| `-p, --print` | 在非交互式打印模式下运行位置参数中的提示词。 |
| `-m, --model TEXT` | 指定要向服务商请求的模型。 |
| `--provider TEXT` | 指定已配置的服务商名称。 |
| `-t, --thinking LEVEL` | 为本次运行指定初始[思考级别](../guides/context.md#thinking-modes)（`off` 至 `max`），临时覆盖已记住的默认值。模型不支持时会报错。 |
| `--cwd PATH` | 指定内置工具的工作目录。 |
| `--mode [text\|json\|transcript\|rpc]` | 选择无界面运行模式。`rpc` 启动基于 JSONL 的子进程协议。 |
| `--session TEXT` | 在 TUI 或打印模式中按 ID 恢复会话。 |
| `--new-session` | 启动新会话，跳过默认会话的恢复。 |
| `--session-id TEXT` | 为新建的打印模式会话指定确切 ID，若 ID 已存在则报错。 |
| `--system-prompt TEXT_OR_PATH` | 用文字或现有 UTF-8 文件替换 Tau 的基础系统提示词。 |
| `--append-system-prompt TEXT_OR_PATH` | 追加文字或现有 UTF-8 文件，可多次指定。 |
| `--auto-compact-threshold INT` | 当粗略估算的 token 数超过此值时自动压缩。 |
| `-e, --extension PATH` | 加载[扩展](../guides/extensions.md)文件或目录，可多次指定。 |
| `--no-extensions` | 禁用扩展目录自动发现。用 `-e` 显式指定的路径仍会加载。 |
| `--project-extensions` | 同时加载可信的 `<project>/.tau/extensions`。既要信任项目，也要通过此选项明确允许执行项目扩展代码。 |
| `-a, --approve` | 仅在本次调用中信任受保护的项目输入。 |
| `-na, --no-approve` | 仅在本次调用中拒绝受保护的项目输入。 |
| `-v, --version` | 显示版本号并退出。 |

`tau install` 接受本地 Python 文件、本地包目录、Pi 风格的 `git:github.com/owner/repository[@ref]` 来源，以及常规 HTTP/SSH Git URL。有关包目录结构、依赖和安全事项，请参阅[安装扩展](../guides/extensions.md#install-an-extension)。

`--approve` 和 `--no-approve` 互斥，两者都不会写入信任记录。交互式信任的适用范围、无界面模式的默认行为、受保护的资源，以及信任机制与沙箱之间的区别，见[项目信任](https://twotimespi.dev/guides/project-trust/)。


### 系统提示词输入 { #system-prompt-input }

`--system-prompt` 替换 Tau 的默认基础提示词。可重复指定 `--append-system-prompt`，按命令行上的先后顺序追加各段内容。解析后的各份内容之间恰好留一个空行。与其他可识别的选项一样，这些选项也应放在位置参数提示词之前。

```bash
tau --system-prompt "You are a focused reviewer." \
  --append-system-prompt ./team-rules.md \
  --append-system-prompt "Report risky changes first." \
  -p "review this repository"
```

对于这两个选项，如果参数对应的路径存在，Tau 就把它当作 UTF-8 文件读取。如果路径不存在，其值会原样用作提示词。路径指向目录、文件不可读或 UTF-8 编码无效时，启动会终止，错误信息会指明选项和路径。检查文件时会展开 `~`。

即使自定义了基础提示词，Tau 仍会加入追加文本、发现的项目指令、符合条件的技能（启用 `read` 工具时）、当前日期和工作目录。这些选项对打印模式和交互式启动都有效。与 `--session` 一起使用时，会作用于恢复会话后的下一次模型请求。选项本身不会写入会话历史，日后恢复时若仍需要，请再次传入。

Tau 也会在项目级或用户级 `.tau` 目录中发现 `SYSTEM.md` 和 `APPEND_SYSTEM.md`。命令行指定的替换文本优先于可信项目和用户的 `SYSTEM.md`。追加内容则会累积，依次为用户级 `APPEND_SYSTEM.md`、可信项目的 `APPEND_SYSTEM.md`，最后是按命令行顺序传入的各项追加值。修改文件后可运行 `/reload`。这些文件属于 Tau 自身的配置，不从 `.agents` 中加载。路径、优先级、诊断信息和项目信任注意事项见[系统提示词文件](configuration.md#system-prompt-files)。


### 在打印模式中恢复会话 { #resume-in-print-mode }

同时使用 `--print` 和 `--session`，就能以非交互方式给已有对话追加一条跟进消息。Tau 会载入会话中保存的工作目录、服务商、模型和历史消息。

```bash
tau --print --session <session-id> "Follow-up message"
```

显式指定的 `--provider`、`--model` 和系统提示词选项会在本次调用中覆盖已保存的启动选择。在 TUI 中配置好本地后端之后，打印模式下应显式传入服务商和实际发现的模型全名。

```bash
tau --provider llama.cpp --model <model-id> --print "summarize this project"
```

无界面运行时，Tau 不会执行 `/local` 配置，也不会自行选择模型。若 llama.cpp 暂时离线，以端点为键保存的安全快照可以支持显式指定本地模型的启动。首次使用某个显式指定的模型时，仍然需要先发现该模型。`--session` 不可与 `--new-session` 或 `--session-id` 同用。指定未知会话 ID 时会报错退出。

`--resume`、`--prompt`、`-o/--output` 和 `-x` 均已移除。使用时会报错并给出替代选项，分别为 `--session`、`--print`、`--mode` 和 `-e/--extension`。


### 服务商配置选项 { #provider-setup-options }

Tau 的配置模式可注册兼容 OpenAI 的服务商。请将以下选项放在末尾的 `setup` 参数之前。

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `--provider TEXT` | `openai` | 要创建或更新的服务商名称。 |
| `--model TEXT` | 默认模型 | 该服务商的默认模型。 |
| `--base-url TEXT` | OpenAI URL | 兼容 OpenAI 的基础 URL。 |
| `--api-key-env TEXT` | `OPENAI_API_KEY` | 保存 API 密钥的环境变量。 |
| `--timeout-seconds FLOAT` | `60.0` | HTTP 超时。 |
| `--max-retries INT` | `2` | 遇到暂时性故障时的重试次数。 |
| `--max-retry-delay-seconds FLOAT` | `1.0` | 重试间隔。 |
| `--set-default / --no-set-default` | set-default | 将该服务商设为默认值。 |

示例：

```bash
tau --provider local \
  --base-url http://localhost:11434/v1 \
  --api-key-env LOCAL_API_KEY \
  --model qwen \
  setup
```

另见 [RPC 协议](https://twotimespi.dev/reference/rpc/)、[斜杠命令](slash-commands.md)（在会话中使用）和[键盘快捷键](keybindings.md)。
