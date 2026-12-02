---
title: "架构概览"
original_url: https://twotimespi.dev/internals/architecture/
---

# 架构概览

Tau 怎样划分为三层？为什么层与层之间的边界如此重要？

Tau 有意保持小巧，按层组织代码。它最重要的设计是划清**边界**。可复用的智能体核心无需了解终端、文件路径或界面渲染。所有应用专属的功能都围绕核心构建。


## 三个包 { #three-packages }

```text
tau_coding  →  tau_agent  →  tau_ai
```


### `tau_ai` 与模型通信 { #tau_ai }

`tau_ai` 负责对接各模型服务商的流式 API。它把 OpenAI、Anthropic 等服务商的响应转换为 Tau 统一的、**与服务商无关的事件流**。这样，上层代码无需关心实际使用了哪家服务商。


### `tau_agent` 可移植的智能体核心 { #tau_agent }

`tau_agent` 包含智能体可复用的部分，包括消息、工具、事件、[智能体循环](agent-loop.md)、驱动循环的框架（harness），以及会话的基本构件。为了保证可移植性，这个包**不得导入** CLI、Rich、Textual 或资源加载代码。


### `tau_coding` 编程应用 { #tau_coding }

有了 `tau_coding`，Tau 才成为可以直接运行的编程智能体。它负责 CLI、[内置工具](../reference/tools.md)、[项目指令](../guides/project-instructions.md)、[技能与提示词](../guides/skills-and-prompts.md)、[会话的磁盘存储](../guides/sessions.md)、模型服务商配置，以及基于 Textual 的终端用户界面（TUI）。


### 本地后端的边界 { #local-backend-boundary }

本地推理由应用层 `tau_coding` 负责。分阶段构建的扩展运行时同时维护服务商注册表和本地后端注册表，后者会追踪后端来自哪个扩展源、属于哪一代运行时。后端返回带类型的配置、状态、进度、诊断信息和能力信息。Textual 适配器负责展示这些数据，并处理取消、确认和空闲状态检查。每个后端都与其来源所拥有的服务商实现精确配对。即便另一个扩展覆盖了同名注册项，它也无法使用或重置原来源的集成。详见[本地后端指南](../guides/local-inference.md)。

第 6 阶段引入了第二个模拟后端并长期保留，同时用一个仅用于测试的 Ollama 适配器验证这条边界。发现服务商和查询后端状态可以使用不同的端点。通用的模型状态足以表示“已安装”和“运行中”，`NoAuth` 也无需专用的后端 API。取消刷新时，等待时间有上限。旧一代运行时退出后，即使它的任务随后才完成，也无法再发布结果。修改路由器状态留到后续阶段实现。

TUI 和打印模式在启动时共用一套考虑项目信任状态的准备流程。先加载受信任的内置组件和符合条件的扩展，恢复可安全使用的动态快照，再解析显式指定的服务商和模型，最后构建候选运行时。因此，即使 llama.cpp 服务器暂时离线，已保存的快照仍能支持显式指定该后端的启动方式。系统不会自动把本地后端当作后备选项。


## 依赖方向 { #dependency-direction }

依赖沿着 `tau_coding → tau_agent → tau_ai` 单向传递。界面代码消费核心发出的事件，渲染工作始终由界面完成。`AgentHarness` 是可复用的智能体核心，`CodingSession` 提供编程智能体的运行环境，TUI 是其中一种前端。

```text
AgentHarness = reusable brain
CodingSession = coding-agent environment
TUI = one possible frontend
```


## 为什么要划清边界 { #why-the-boundary-matters }

核心独立于界面，所以同一个智能体既可以驱动打印模式，也可以驱动 Textual TUI，还可以接入你自己编写的前端。这些前端消费的都是同一条事件流。这样的分层也让 Tau 容易读懂：每一层只回答一个问题，读者可以单独研究其中一层。

→ 接下来可读：[智能体循环与事件](agent-loop.md) · [设计原则](design-principles.md) · [构建自己的前端](custom-frontend.md)

!!! note "深入阅读"

    各阶段的开发日志、设计文档和架构决策记录（ADR）收录在仓库的 [`dev-notes/`](https://github.com/huggingface/tau/tree/main/dev-notes) 目录中。详见[贡献指南](https://twotimespi.dev/contributing/)。
