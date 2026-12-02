---
title: "核心概念"
original_url: https://twotimespi.dev/concepts/
---

# 核心概念

了解 Tau 背后的几个概念：智能体、服务商、工具、会话、技能、上下文和思考模式。

Tau 由少数几个基本概念构成。理解它们之后，就能读懂其余文档，也能看懂智能体本身如何工作。


## 智能体循环 { #the-agent-loop }

发送提示词后，Tau 就会启动**智能体循环**。它向模型请求回答，逐步输出响应。如果模型请求使用**工具**，Tau 就执行工具，把结果交回模型，请它继续，如此往复，直到模型完成工作。这个循环是编程智能体的核心。见[Tau 工作原理：智能体循环](internals/agent-loop.md)。


## 服务商与模型 { #providers-and-models }

**服务商**是托管 AI 模型的服务，例如 OpenAI、Anthropic、OpenAI Codex、OpenRouter、Hugging Face，或任何兼容 OpenAI 的端点。**模型**是实际回答你的具体模型，例如 `gpt-5.5` 或 `claude-sonnet-4-6`。使用时选择一组“服务商 + 模型”，两者都可以在会话进行中切换。见[服务商与模型](guides/providers-and-models.md)。


## 工具 { #tools }

**工具**决定了智能体能在项目中采取哪些行动。Tau 内置四种工具：`read`、`write`、`edit` 和 `bash`。模型决定何时调用，Tau 在你的工作目录中执行，并以流式方式返回结果。见[内置工具](reference/tools.md)。


## 会话 { #sessions }

**会话**包含一段持续的对话，以及智能体在这段对话中做过的所有事。会话以只追加的文件保存到磁盘，日后可以**恢复**。会话历史呈树状，因此也可以从先前的任意位置创建**分支**，尝试不同方向，或将会话**导出**为 HTML 或 JSONL。见[会话管理](guides/sessions.md)。


## 项目指令（`AGENTS.md`） { #project-instructions-agentsmd }

通过 **`AGENTS.md`** 文件，可以给智能体提供长期适用于项目的说明，例如项目约定、容易踩的坑和测试运行方式。Tau 自动发现这些文件，将其纳入系统提示词。见[项目指令](guides/project-instructions.md)。


## 技能与提示词模板 { #skills-and-prompt-templates }

**技能**是描述某项任务做法的 Markdown 文件，通过 `/skill:<name>` 调用。**提示词模板**是可以按名称调用的提示词，支持可选变量，省去重复输入的工作。两者都可以在用户级配置，供所有项目使用，也可以仅配置给某个项目。见[技能与提示词模板](guides/skills-and-prompts.md)。


## 上下文与压缩 { #context-and-compaction }

模型一次能“看到”的文本量有限，这个范围叫作**上下文窗口**。长会话会填满窗口。Tau 会估算用量，在需要时自动**压缩**，即概括较早的消息，让对话能继续。也可以通过 `/compact` 手动触发。见[上下文管理](guides/context.md)。


## 思考模式 { #thinking-modes }

有些模型可以在回答之前花更多精力“思考”。对于支持此功能的模型，Tau 允许循环切换**思考模式**（off → minimal → low → medium → high → xhigh → max），也可以选择显示实时输出的推理内容。见[上下文管理中的思考模式](guides/context.md#thinking-modes)。


## 两种使用界面 { #two-interfaces }

Tau 默认运行**交互式 TUI**，也支持**打印模式**（`-p`），用于非交互地执行单个提示词。两者共用同一套会话环境。见[交互式会话](guides/tui.md)和[打印模式](guides/print-mode.md)。
