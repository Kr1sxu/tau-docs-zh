---
title: "构建自己的前端"
original_url: https://twotimespi.dev/internals/custom-frontend/
---

# 构建自己的前端

进阶用法：在自己的界面中消费事件流，驱动 Tau 的编程会话。

!!! warning "进阶内容"

    本章适合准备在 Tau 核心之上开发**新前端**的读者。示例使用 Python，并假定你已读过[架构概览](architecture.md)。如果想直接使用 Tau，请参阅[交互式会话](../guides/tui.md)。

Tau 的 Textual 应用只是其中一种前端实现。自定义界面与内置 TUI 使用相同的基本构件。`CodingSession` 管理编程智能体的运行环境，`AgentEvent` 描述助手输出的文本、工具调用、结果和错误，前端状态则由界面自己维护。

```text
CodingSession   — owns the coding-agent environment
AgentEvent      — describes assistant text, tool calls, results, errors
Frontend state  — belongs to your UI
```

可复用的 `tau_agent` 包独立于终端框架、控件、快捷键、配置路径，以及斜杠命令的交互方式。开发前端时，请直接对接 `tau_coding.session.CodingSession`，无需依赖 Textual 控件。

`CodingSession` 提供运行环境，包括服务商和模型、工具、持久化存储、技能、提示词模板、项目上下文、斜杠命令处理和上下文压缩。你的前端负责用户交互，包括输入提示词、渲染对话记录、输入命令、取消操作，以及提供选择器。


## 最小事件循环 { #minimal-event-loop }

```python
async for event in session.prompt(user_text):
    render_event(event)
```

事件流产出与服务商无关的 `CodingSessionEvent`，包括 `tau_agent.events` 中可移植的 `AgentEvent` 和 `tau_coding.events` 中的会话级事件。前端应根据这些事件渲染，无需读取服务商特有的数据块。收到 `agent_start` 时进入运行状态，等到 `agent_settled` 再退出该状态。仅收到 `agent_end` 还不足以判断会话已经空闲，因为接下来可能触发自动压缩、重试，或继续处理队列中的任务。服务商失败时，前端会收到一条 `stop_reason` 为 `"error"` 的助手消息，随后仍按正常顺序收到本轮和本次运行的生命周期事件。见[智能体循环与事件](agent-loop.md)。


## 运行中的引导与后续跟进 { #steering-and-follow-ups }

如果用户在智能体运行期间提交输入，应将消息加入队列。这时无需再启动一次运行：

```python
async for event in session.prompt(user_text, streaming_behavior="steer"):
    adapter.apply(event); redraw(state)
```

如果希望提示词等到本次运行原本即将结束时再处理，请使用 `streaming_behavior="follow_up"`。如果已有一个 `session.prompt(...)` 调用仍在运行，而新的调用没有指定 `streaming_behavior`，新调用会被拒绝，以防两次运行同时修改同一份对话记录。`QueueUpdateEvent` 携带队列中待处理的文本，前端可以用它更新角标或状态提示。


## 斜杠命令 { #slash-commands }

斜杠命令由 `tau_coding` 处理。在把输入当作提示词之前，先调用：

```python
result = session.handle_command(text)
```

如果 `result.handled` 为真，前端就按返回结果执行相应操作（`exit_requested`、`clear_requested`、`new_session_requested`、`compact_summary`、`message`）。帮助或状态信息应显示在界面上，并与持久保存的对话记录分开。如果 `result.compact_summary is not None`，则调用 `await session.compact(result.compact_summary)`。空字符串表示“原样使用内置提示词”。

`/skill:<name>` 有意采用了提示词展开机制。请将它原样传给 `session.prompt(...)`，由会话在运行开始前展开，不走斜杠命令的处理流程。


## 恢复和切换会话 { #restoring-and-switching-sessions }

使用 `session.messages` 初始化界面上可见的对话记录。内置的 `TuiState.load_messages()` 可供参考。`ToolResultMessage` 保留了编辑补丁等结构化元数据，因此前端可以直接渲染恢复后的工具结果，无需自行读取 JSONL。

切换会话时，使用 `tau_coding.session_manager.SessionManager`。先调用 `list_sessions(session.cwd)` 列出会话，再调用 `await session.resume(session_id)` 恢复选中的会话。也可以通过 `storage=jsonl_session_storage(record.path)` 加载一个新的 `CodingSession`。最后，根据 `session.messages` 重建界面上的对话记录。


## 取消操作、选择器和快捷键 { #cancellation-pickers-keybindings }

- 调用 `session.cancel()` 请求取消，然后继续消费事件，直到事件流结束。
- 从会话中直接读取选择器需要的数据，包括 `command_registry.list_commands()`、`skills`、`prompt_templates`、`available_model_choices`、`available_models`、`available_providers`、`thinking_level`、`available_thinking_levels` 和 `session_manager`。切换到其他服务商的模型时，先调用 `set_provider(...)`，再调用 `set_model(...)`。
- 快捷键和主题由**前端自行决定**。内置应用通过 `tau_coding.tui.load_tui_settings()` 读取 `~/.tau/tui.json`，自定义界面可以自行选择是否采用这份配置。


## 应避免的依赖 { #what-not-to-depend-on }

避免让前端依赖 `CodingSession` 的私有属性、服务商特有的响应数据块、Textual 的内部实现或原始 JSONL 结构。读写会话请使用 `SessionManager` 和 `CodingSession`。构建前端只需依赖公开的事件、消息、工具、智能体框架和会话接口。

!!! note "说明"
    这些系统的完整分阶段开发日志收录在仓库的 [`dev-notes/`](https://github.com/huggingface/tau/tree/main/dev-notes) 目录中。详见[贡献指南](https://twotimespi.dev/contributing/)。
