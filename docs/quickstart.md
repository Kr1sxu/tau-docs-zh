---
title: "快速开始"
original_url: https://twotimespi.dev/quickstart/
---

# 快速开始

安装 Tau，连接模型，运行你的第一次编程会话。

从零开始完成本页的步骤，大约只需几分钟。


## 1. 安装 Tau { #1-install-tau }

Tau 需要 Python 3.12 或更高版本。安装程序使用 [`uv`](https://docs.astral.sh/uv/) 创建隔离环境。如果系统里还没有 `uv`，安装程序会先安装它。

在 macOS 或 Linux 上运行：

```bash
curl -LsSf https://twotimespi.dev/install.sh | sh
```

在 Windows 上，打开 PowerShell 并运行：

```powershell
irm https://twotimespi.dev/install.ps1 | iex
```

安装程序会在安装 `uv` 前给出提示，全程无需 `sudo`。它还会验证安装后的 `tau` 命令，并在 `PATH` 更新需要重启 shell 时提醒你。如果想先检查脚本，可以下载并阅读 [`install.sh`](https://twotimespi.dev/install.sh) 或 [`install.ps1`](https://twotimespi.dev/install.ps1)。

用以下命令验证安装：

```bash
tau --version
```

!!! tip "已经有包管理器了？"

    可以直接运行 `uv tool install tau-ai`、`pipx install tau-ai` 或 `python -m pip install tau-ai` 安装 Tau。


### 升级 Tau { #upgrade-tau }

对于常规安装，运行以下命令即可。Tau 会识别并复用管理当前环境的安装工具。

```bash
tau update
```

如果环境中有 uv 或 pipx 的安装记录，Tau 会复用对应工具。对于 uv 工具，Tau 会明确指定最新稳定版，以免之前固定的版本号阻止更新。对于常规 Python 安装，Tau 根据标准包元数据选择 uv 或 pip，并更新当前实际运行 Tau 的那个 Python 环境。遇到可编辑安装、从 URL 直接安装、Conda/Pixi 安装或无法识别的安装方式时，更新会停止。

如果通过 `uv tool install --editable .` 安装的是本地源码，请在拉取更新后重新执行：

```bash
uv tool install --editable --force .
```

可编辑安装会立即反映源码变动，但包元数据（包括版本号）、依赖和入口点要等 uv 重新安装工具时才会刷新。


## 2. 连接模型 { #2-connect-a-model }

Tau 需要连接一个 AI 模型。**服务商**是托管模型的服务，例如 OpenAI 或 Anthropic。先启动 Tau，再通过 `/login` 连接服务商。

```bash
tau
```

然后，在 Tau 内运行以下任意一条命令：

```text
/login              # choose a provider
/login openai       # save an OpenAI API key
/login openai-codex # authenticate a Codex/ChatGPT subscription
```

Tau 内置了 OpenAI、Anthropic、OpenAI Codex、OpenRouter 和 Hugging Face 的配置入口。如果想切换模型，或添加兼容 OpenAI 的自定义端点和本地端点，请参阅[服务商与模型](guides/providers-and-models.md)。


## 3. 开始会话 { #3-start-a-session }

进入打算处理的项目目录，再运行 Tau：

```bash
cd my-project
tau
```

这会打开交互式终端界面。输入一个请求，按 **Enter** 提交：

```text
explain what this project does
```

Tau 会以流式方式显示回答，并按需读取文件、执行命令。接下来，可以试一个需要修改代码的请求：

```text
add a docstring to every function in src/utils.py
```

你会实时看到每次工具调用，例如 `read`、`edit` 和 `bash`。

!!! tip "最先用得上的快捷键"

    **Enter** 提交，**Esc** 取消当前运行，**Ctrl+K** 打开命令面板，**Ctrl+D** 退出。完整列表见[键盘快捷键](reference/keybindings.md)。


## 4. 稍后继续 { #4-come-back-later }

Tau 会保存每次会话。用以下命令查看会话列表：

```bash
tau sessions
```

可以恢复当前目录最近的会话，也可以从列表中选择：

```bash
tau --session <session-id>
```

在 TUI 中，也可以通过 `/resume` 打开会话选择器。恢复会话、创建分支和导出记录的方法见[会话管理](guides/sessions.md)。


## 单次运行模式 { #one-shot-mode }

如果不需要界面，可以只执行一个提示词，将结果写到标准输出。这种模式适合脚本和管道。

```bash
tau -p "summarize the changes in the last commit"
```

详见[打印模式与脚本](guides/print-mode.md)。


## 接着读什么 { #where-to-go-next }

- **[核心概念](concepts.md)**：了解一次请求背后发生了什么。
- **[交互式会话](guides/tui.md)**：熟悉 TUI 的日常操作。
- **[服务商与模型](guides/providers-and-models.md)**：学习切换模型、添加服务商和使用本地模型。
