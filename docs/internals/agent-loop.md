---
title: "智能体循环与事件"
original_url: https://twotimespi.dev/internals/agent-loop/
---

# 智能体循环与事件

Tau 的核心是一个小型引擎，每个前端都根据它发出的事件流进行渲染。

**智能体循环**把消息、工具和模型服务商的流式响应组织成一连串反映处理进度的**事件**。正是这个小巧、可复用的引擎，让智能体在对话之外还能调用工具，并根据结果继续行动。


## 循环做什么 { #what-the-loop-does }

每一轮，循环都会依次完成以下步骤：

1. 取出当前的系统提示词、对话记录、可用工具和所选模型。
2. 请求模型服务商以流式方式返回响应。
3. 随着文本和工具调用陆续到达，发出相应事件。
4. 汇总本轮的助手消息。
5. 执行助手请求调用的工具。
6. 将工具结果追加到对话记录。
7. 根据工具结果、队列中的消息，以及宿主可选的 `finish_turn` 决策，决定接下来如何运行。

靠着“调用工具 → 把结果交回模型 → 继续运行”这个循环，模型可以先读取文件，看到内容后再决定要改哪里。


## 以工具结果结束运行 { #terminating-tool-results }

通常，一次工具调用会触发下一次模型请求。工具也可以返回 `AgentToolResult(..., terminate=True)`，直接提交最终答案，省去这次后续请求。与 Pi 一样，只有当同一非空批次内的工具全部执行完毕、工具结果钩子也已运行，并且**每个最终结果**都选择终止时，该批次才会触发终止。工具执行过程中的局部更新不参与判断。如果只有部分工具选择终止，循环会继续。队列中用于调整当前任务的引导消息（steering）和随后处理的跟进消息（follow-up）仍会得到响应。`terminate` 标志只保留在工具执行事件中，不写入对话记录里的消息。详见[提交最终结果与终止工具](../guides/extensions.md#final-submissions-and-terminating-tools)。


## 由宿主决定如何结束一轮 { #host-controlled-turn-finalization }

可移植的 `AgentHarnessConfig` 和 `run_agent_loop()` 都接受 `finish_turn` 回调。它在助手消息和工具结果写入对话记录之后、`TurnEndEvent` 发出之前运行。例如，下面的代码只要发现一次成功提交就结束本次运行，即便同一批次还有其他工具，或队列里还有工作：

```python
from tau_agent import AgentHarnessConfig, AgentTurnContext, AgentTurnDecision
from tau_agent.provider import CancellationToken


def finish_turn(
    turn: AgentTurnContext, signal: CancellationToken | None
) -> AgentTurnDecision | None:
    if turn.message.stop_reason in {"error", "aborted"}:
        return None
    if any(
        result.tool_name == "submit_results" and not result.is_error
        for result in turn.tool_results
    ):
        return AgentTurnDecision(action="end")
    return None


config = AgentHarnessConfig(
    provider=provider, model=model, system=system, tools=tools,
    finish_turn=finish_turn,
)
```

回调可以是同步的，也可以是异步的。它会收到当前的取消令牌（直接调用循环且未提供令牌时为 `None`），以及一个 `AgentTurnContext` 对象，内含以下字段：

- `message` 是已定稿的助手响应。
- `tool_results` 是一个元组，包含本轮已定稿并写入对话记录的工具结果。
- `messages` 是一个元组，包含截至此刻的完整对话记录。
- `new_messages` 是一个元组，只包含本次调用的消息，包括本次传入的提示消息，不含先前的历史消息。

这些字段提供的是浅快照。元组可以防止增删其中的元素，但消息对象本身仍与原记录共享，没有经过深拷贝。请将它们视为只读数据。

返回 `None` 会保留默认调度行为。也可以显式返回以下决策：

- `AgentTurnDecision(action="end")` 依次发出 `turn_end` 和 `agent_end`，随即正常结束运行，不再轮询引导或跟进队列。队列中的消息留待后续运行处理。这次结束会被视为成功完成。
- `AgentTurnDecision(action="continue")` 确保模型接下来还会收到一次请求。如果工具调用、引导消息或跟进消息已经触发了下一次请求，那一次就满足要求，不会重复发送。否则，循环仅凭已有上下文发起请求。此决策也可以覆盖整批工具结果的终止请求。

即使助手响应出错或中止，回调也会运行，包括循环因取消或达到轮数上限而生成消息的情形。这些情况下，回调的返回值会被忽略，运行仍会强制结束。反复返回 `continue` 可能让循环一直运行下去，直到达到 `max_turns` 或被取消。回调抛出的异常会向上传递给宿主，不能用于正常结束运行。框架退出时会重置自己的运行状态。

这套调度约定沿用 Pi 的 `finishTurn`，在 Python 中采用相应的命名和带类型的数据类。`finish_turn` 是智能体框架的 API，`CodingSessionConfig` 和扩展钩子均不提供这个选项。智能体核心也无需引入特定前端或服务商的策略。


## 循环不负责什么 { #what-the-loop-does-not-do }

CLI 参数、Textual 控件、会话文件的位置以及资源发现都由 `tau_coding` 管理。因为这些细节留在循环之外，各种前端都可以复用同一个循环。


## 以事件为先的设计 { #event-first-design }

每个关键步骤都可以通过事件观察到。因此，打印模式、Rich 渲染器和 Textual TUI 可以共用同一个核心。前端只根据统一事件渲染，无需处理模型服务商返回的原始数据块。可移植的 `tau_agent.events.AgentEvent` 事件流包含：

- `AgentStartEvent` / `AgentEndEvent` 标记一次运行的开始和结束。
- `TurnStartEvent` / `TurnEndEvent` 标记一轮的开始和结束。一轮包含一次助手响应及相应的工具结果。
- `MessageStartEvent` / `MessageUpdateEvent` / `MessageEndEvent` 描述一条消息从开始、更新到结束的生命周期，与 Pi 兼容。
- `ToolExecutionStartEvent` / `ToolExecutionUpdateEvent` / `ToolExecutionEndEvent` 描述一次工具执行的开始、进度更新和结束。

流式响应的细节嵌套在 `MessageUpdateEvent.assistant_message_event` 中。这些与服务商无关的子事件分别描述文本、思考内容和工具调用的开始、增量更新与结束。服务商完成请求或返回失败时，`MessageEndEvent` 会交付记录了最终状态的助手消息。

`tau_coding.events.CodingSessionEvent` 在这条通用事件流上增加了前端和 SDK 用户需要的会话事件，包括 `agent_settled`、队列更新、上下文压缩、会话条目或会话信息变更、思考级别变更，以及自动重试。扩展观察到的事件名称相同。会话到扩展的适配器会为 `turn_start` 补上从零开始的 `turn_index` 和以毫秒为单位的 `timestamp`，并为 `turn_end` 补上对应的轮次索引。完整的事件数据表见[扩展指南](../guides/extensions.md#events)。

消息内容以最终的 `AssistantMessage` 为准。它按原有顺序将文本、思考内容和工具调用保存为内容块。界面利用嵌套的更新事件及时渲染，保存会话和向服务商重放历史时则使用定稿后的结构化消息。

`AssistantMessage` 还可以保存用单调时钟测得的两项响应时间：一项将等待服务商事件的时长累加到响应完成，另一项只累加到首次收到文本、思考内容或工具调用输出。计时只覆盖等待服务商事件的时间，两次读取事件之间用于前端渲染或写入存储的时间不会计入。用量与耗时配对保存，以便统计实际输出速度和首个 token 的响应时间（TTFT）。

`provider` 字段记录 Tau 配置的服务商。如果网关还报告了实际处理这次请求的后端，`response_provider` 就会记录它。例如，通过 Hugging Face 发起请求时，`provider` 仍为 `huggingface`，而 `response_provider` 会指明实际选中的推理服务商（Inference Provider）。OpenRouter 的流式聊天响应也遵循同一约定。`provider` 仍为 `openrouter`，只有路由元数据能明确识别后端时才填写 `response_provider`。元数据缺失或含义不明确时，该字段留空。

因为双方约定的是**事件**，前端只需发送提示词、消费事件流，并把观察到的内容画在界面上。

→ 具体的 API 用法见[构建自己的前端](custom-frontend.md)。循环在整个系统中的位置见[架构概览](architecture.md)。
