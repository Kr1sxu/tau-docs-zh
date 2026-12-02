---
title: "设计原则"
original_url: https://twotimespi.dev/internals/design-principles/
---

# 设计原则

几条贯穿项目的原则，让 Tau 保持小巧、可移植、易读。

Tau 在开发中始终遵循这些原则，因此即使代码库不断增长，读者仍然容易上手。


## 分层要小，行为要清楚 { #small-layers-beat-magic }

每个包各司其职。`tau_ai` 处理模型的流式响应，`tau_agent` 运行智能体循环，`tau_coding` 实现应用。每一层都可以单独阅读和测试，无需先弄懂其他层。见[架构概览](architecture.md)。


## 事件就是接口约定 { #events-are-the-contract }

智能体通过一条与服务商无关的事件流报告进度。前端根据这些事件渲染，无需解析服务商特有的数据块，也无需跟踪核心内部的控制流程。打印模式、TUI 和自定义前端由此可以共用一个核心。见[智能体循环与事件](agent-loop.md)。


## 核心保持可移植 { #the-core-stays-portable }

`tau_agent` 不得依赖 Textual、Rich、CLI、配置目录、斜杠命令或应用专属资源。这些都由 `tau_coding` 在核心外部组织。可复用的智能体核心不会向上调用界面代码。


## 工具就是带类型的普通函数 { #tools-are-ordinary-typed-functions }

一个工具有名称、描述、定义输入格式的 JSON Schema，以及一个返回结构化结果的异步执行函数。实现不依赖框架的隐式行为，读懂、测试和添加工具也就很直接。见[内置工具](../reference/tools.md)。


## 会话可以持久保存，也便于查看 { #sessions-are-durable-and-inspectable }

每段对话都以只追加的 JSONL 格式保存在磁盘上。会话历史是一棵树，既可以从中恢复会话，也可以创建分支。上下文压缩只改变**当前生效的上下文**，完整记录仍保留原样。文件格式简单，可以直接打开阅读。见[会话指南](../guides/sessions.md)。


## 明确说明与 Pi 的细微差异 { #small-product-divergences-are-explicit }

Tau 大体沿用 Pi 的极简设计，将智能体核心、编程会话和前端分开。少数面向用户的便利功能有意采用了不同的做法。以会话自动命名为例，第一条用户消息写入存储后，Tau 会请求当前使用的服务商和模型生成一个短标题，再把标题保存为会话元数据。命名属于应用工作流程，因此由 `tau_coding` 实现，`tau_agent` 的可移植框架无需参与。[Pi 项目](https://pi.dev)


## 文档跟随实现 { #documentation-follows-implementation }

Tau 分多个小阶段构建，每个阶段都有文档，读者可以据此追溯系统的演进。这几页介绍最终形成的设计，各阶段的原始记录收录在仓库的 [`dev-notes/`](https://github.com/huggingface/tau/tree/main/dev-notes) 目录中。见[贡献指南](https://twotimespi.dev/contributing/)。
