---
title: "扩展"
original_url: https://twotimespi.dev/guides/extensions/
---

# 扩展

用普通的 Python 模块扩展 Tau，自定义工具、斜杠命令、钩子、对话框和消息渲染方式。

扩展是用来自定义 Tau 会话的 Python 模块。它们可以添加工具和斜杠命令、定义仅在当前进程生效的服务商、观察智能体的事件流，还可以拦截工具调用、工具结果和用户输入。这套设计沿用了 Pi 的扩展系统，并针对 Python 作了适配。


## 快速入门 { #quick-start }

创建 `~/.tau/extensions/greet.py`：

```python
from tau_agent.messages import TextContent
from tau_agent.tools import AgentTool, AgentToolResult


async def run_greet(tool_call_id, arguments, signal=None, on_update=None):
    return AgentToolResult(
        content=[TextContent(text=f"Hello, {arguments.get('who', 'world')}!")],
    )


def setup(tau):
    tau.register_tool(
        AgentTool(
            name="greet",
            label="Greet",
            description="Greet someone.",
            parameters={
                "type": "object",
                "properties": {"who": {"type": "string"}},
            },
            execute_fn=run_greet,
            prompt_snippet="Greet someone by name.",
        )
    )
```

启动 `tau` 后，模型就可以调用 `greet`。每个扩展模块都要定义 `setup(tau)`。Tau 会在启动时调用它一次，并通过参数传入扩展 API。


## 安装扩展 { #install-an-extension }

从 Git 安装你信任的扩展，命令形式与 Pi 相同：

```bash
tau install git:github.com/owner/repository
tau install git:github.com/owner/repository@v1.2.0
tau install https://github.com/owner/repository.git
```

Tau 会将仓库克隆到 `~/.tau/extensions/<repository>`，并在下次启动时加载它。可以指定标签、分支或提交作为安装时使用的 Git 引用。要替换已安装的扩展，需要显式允许覆盖：

```bash
tau install git:github.com/owner/repository@v1.3.0 --force
```

也可以从本地文件或包目录安装：

```bash
tau install ./my_extension.py
tau install ./my-extension
```

本地文件会复制到 `~/.tau/extensions/`。如果复制的是目录，其中必须包含 `extension.py`，或在 `pyproject.toml` 中声明 `[tool.tau].extensions`，这样 Tau 无需 `-e` 参数也能发现扩展。复制时会跳过本地虚拟环境、版本控制元数据和 Python 缓存目录。

安装器会检查发现扩展所需的元数据，检查期间不会导入扩展。它目前没有包注册表，也不提供 Python 依赖安装、移除或更新命令。若扩展需要额外依赖，请自行安装到 Tau 的 Python 环境中。扩展能以当前用户的权限执行任意 Python 代码，请在安装前审阅源码。


## 扩展存放位置 { #where-extensions-live }

| 位置 | 加载条件 |
|---|---|
| `~/.tau/extensions/` | 默认加载 |
| `<project>/.tau/extensions/` | 只有在项目已获准信任**并且**指定了 `--project-extensions` 时才加载 |
| 任意文件或目录 | 用 `tau -e PATH` 加载，可多次指定 |


### 受信任的内置扩展 { #trusted-built-in-extensions }

Tau 的某些功能可以用 `BuiltInExtension` 声明，并随软件包分发。内置扩展使用同一套运行时，无需为服务商或命令单设处理分支。它的同步函数 `setup(tau)` 接收标准扩展 API，可以注册工具、命令、仅限当前进程的服务商和钩子，也可以使用将来加入的扩展能力。

每次准备新的扩展运行时时，都会先加载一次内置扩展，再加载用户扩展、显式指定的扩展和受信任的项目扩展。`--no-extensions` 只会关闭文件系统中的自动发现，随 Tau 分发的内置扩展照常加载。内置扩展属于已安装软件包中的受信任代码，不计入从项目环境读取的输入，因此仅加载内置扩展不会触发项目信任判断。

内置扩展声明默认隐藏，仍然会生效，只是不计入常规的扩展名称统计。详细运行时元数据会保留 `built-in` 来源、稳定的来源 ID `built-in:<name>`，以及隐藏标记。初始化发生异常时，Tau 会隔离错误、记录诊断，并撤销该来源已完成的全部注册。重新加载、恢复会话、新建会话或更换当前工作目录时，Tau 都会启用新一代运行时。旧一代退出时，以前获取的 API 随之失效，该代的注册项会被移除，它发起的服务商刷新任务也会被取消。核心的通用加载逻辑无需检查内置功能的名称。

在扩展目录中，`*.py` 文件都被视作扩展。含有 `extension.py` 的子目录则被视作包形式的扩展，可以通过相对导入（`from . import helper`）引用同目录下的模块。名称以 `_` 开头的项会被跳过。

较大的扩展通常把代码放在包中（例如采用 `src/` 布局）。这时可以在 `pyproject.toml` 中声明入口文件，无需将 `extension.py` 放在目录根部：

```toml
[tool.tau]
extensions = ["src/my_ext/extension.py"]
```

同一目录中同时存在清单和 `extension.py` 时，清单优先。Tau 将每个声明的入口文件按包加载，以入口文件的父目录为包根，因此仍可通过相对导入引用同级模块。若入口名为 `extension.py`，扩展沿用其父目录名。若入口采用其他名称，扩展沿用文件名。

使用 `tau -e` 时请注意：直接指定入口**文件**会以独立模块方式加载，没有包上下文，相对导入便会失败。扩展一旦用到同级模块，就请传入目录：可以传包目录本身。如果通过清单声明了入口，则可以传仓库根目录。

在决定是否信任项目前，内置扩展、用户全局扩展和通过 `-e` 显式指定的扩展都可以处理 `project_trust` 事件。该事件包含规范化的当前工作目录、模式、界面可用性，以及有上限的分类计数，不暴露受保护的内容。处理函数返回 `ExtensionTrustResult("approve" | "decline" | "defer", remember=...)`。Tau 采纳第一个明确的决定。处理出错时则安全地转交后续处理。如果选择记住决定，Tau 会在加载项目前保存它，其适用范围仅限当前工作目录的精确路径。项目扩展不能批准其所属项目。

加载完内置扩展后，文件系统中的扩展仍按既有优先级加载。扩展名、工具名或命令名冲突时，最先注册的生效。`--no-extensions` 会关闭目录自动发现，通过 `-e` 显式指定的路径和受信任的内置扩展仍会加载。
执行 `/reload` 时，Tau 先等待旧一代扩展的 `session_shutdown(reason="reload")` 完成，清除其界面，然后重新导入所有扩展并再次运行 `setup`，最后等待新一代扩展的 `session_start(reason="reload")` 完成。扩展可以利用这两个生命周期钩子停止和重启后台任务，并重新挂载界面。

> **安全说明。** 扩展可以在会话中执行任意 Python 代码，因此 Tau 默认关闭项目扩展。启用它们需要同时批准项目信任并指定 `--project-extensions`。项目信任机制不提供进程、文件系统、网络、凭据、工具或模型隔离，也无法隔离提示词注入。


## 扩展 API { #the-extension-api }

```python
def setup(tau):
    # registration
    tau.register_tool(agent_tool)            # tau_agent.tools.AgentTool
    tau.register_provider(dynamic_provider)  # process-local
    tau.register_command("name", handler, description="...")
    tau.add_prompt_guideline("Never commit directly to main")
    tau.add_prompt_section("Review procedure", "Read the diff, then run tests.")
    tau.on("event_name", handler)            # or @tau.on("event_name")

    # message rendering (register in setup; send once running)
    tau.register_message_renderer("my-ext:status", render_status)

    # actions — valid once the session is bound, not during setup
    tau.send_user_message("text", deliver_as="follow_up")  # or "steer"
    tau.send_custom_message("text", custom_type="my-ext:status", details={...})
    await tau.append_entry("my-ext:records", {"key": "value"})
    await tau.set_label(entry_id, "checkpoint")  # None or empty clears
    tau.notify("message", "info")            # "info" | "warning" | "error"
    tau.set_inference_provider("deepinfra")   # Hugging Face route; None resets

    # read-only context
    tau.context.cwd, tau.context.model, tau.context.provider_name
    tau.context.available_providers             # callable provider IDs
    tau.context.available_model_choices         # ModelChoice(provider_name, model)
    tau.context.inference_provider             # fixed route or last automatic observation
    tau.context.inference_provider_mode        # "automatic" or "fixed"
    tau.context.session_id, tau.context.session_name
    tau.context.thinking_level, tau.context.system_prompt
    tau.context.paths                 # resolved TauPaths snapshot
    tau.context.project_trusted       # bool: were this cwd's project inputs approved?
    tau.context.project_trust_resolution  # full ProjectTrustResolution, or None
    tau.context.is_running, tau.context.has_ui
    tau.context.transcript   # parent conversation, deep-copied AgentMessages

    # host-framed sidebar sections (see "Sidebar sections" below)
    sidebar = getattr(tau.context.ui, "sidebar", None)
    if sidebar is not None and sidebar.supported:
        sidebar.set_section("status", title="Status", content=["[green]ready[/green]"])

    # interactive UI dialogs (async; see "UI dialogs" below)
    await tau.context.ui.select("Title", ["a", "b"])   # -> str | None
    await tau.context.ui.confirm("Title", "message")   # -> bool
    await tau.context.ui.input("Title", "placeholder") # -> str | None
    tau.context.ui.notify("message", "info")           # same as tau.notify
```

`context.available_providers` 和 `context.available_model_choices` 提供当前运行时实际可用的服务商和模型，与 Tau 模型选择器使用的清单一致。缺少可用凭据的服务商会被略过。模型选项也包含扩展注册的动态服务商，以及运行时刷新得到的账户专属模型目录（如果存在）。每个选项都是不可变的 `ModelChoice(provider_name, model)`，扩展可以筛选返回的 ID，而无需访问服务商凭据或会话内部的可变状态。

面向特定服务商的扩展可以调用 `set_inference_provider(route)`，为当前会话选择 Hugging Face 的推理服务商路由。传入服务商名称会把 `context.inference_provider_mode` 设为 `"fixed"`，Tau 会在请求中携带指定的后缀，并在恢复会话后继续使用它。传入 `None` 会清除固定路由并切换到 `"automatic"` 模式，后续每次请求只发送模型 ID。其他服务商不接受这项操作。

请结合模式解读 `context.inference_provider` 的值。固定模式下，它表示请求实际使用的路由。自动模式下，它只记录 Hugging Face 最近一次报告的服务商（如果有），供诊断使用。Tau 不会把这个值当作后续请求的后缀。

`setup` 必须用普通 `def` 定义，不能用 `async def`。事件处理函数可以是同步或异步函数，接收的参数都是 `(event, context)`。每次分发事件时都会创建新的上下文。会话绑定前调用操作方法会抛出 `ExtensionError`，因此请在 `setup` 中注册处理函数，等到相应事件发生时再执行操作。


#### 解析后的文件系统路径 { #resolved-filesystem-paths }

`tau.context.paths` 是当前会话的只读 `TauPaths` 快照。如果宿主提供了 `TauResourcePaths.paths`，Tau 以该对象为准，保留自定义的 `TauPaths.home` 和 `TauPaths.agents_home` 路径。否则，Tau 按 `TauPaths(home=resource_paths.root, agents_home=resource_paths.agents_root or ~/.agents)` 推导快照。换言之，`root`/`home` 决定 Tau 用户数据和扩展目录的位置，`agents_root`/`agents_home` 决定 `.agents` 资源的位置，两者都与项目 `cwd` 分开。使用 `ExtensionRuntime(paths=custom_paths)` 时，即使尚未调用 `load`，也可以读取构造时传入的路径。随后调用 `load` 后，则以它的 `TauResourcePaths` 快照为准。

快照属于当前这代扩展。执行 `/reload` 或其他会启用新一代扩展的替换操作后，从旧一代保存的上下文随即过期，连读取 `context.paths` 都会抛出 `ExtensionError`。请从新一代的上下文重新读取 `context.paths`。


#### 创建子会话 { #building-child-sessions }

扩展可以通过 `CodingSession.load(CodingSessionConfig(...))` 在同一进程中创建自己的 `CodingSession`，例如为子智能体工具建立会话。以下两项配置决定子会话如何继承信任和限制工具：

- **项目信任。** 无界面的子会话会自行判断项目信任。默认配置为 `trust_default="ask"` / `trust_interactive=False`，因此子会话会将项目视为不受信任。即便用户已在父会话中批准该仓库，子会话也会在没有提示的情况下跳过项目技能、`AGENTS.md` 和项目扩展。可以显式传递父会话已有的决定：

  ```python
  child = await CodingSession.load(
      CodingSessionConfig(
          ...,  # provider, model, storage, cwd, resource_paths for the child
          trust_override="approve" if tau.context.project_trusted else "decline",
      )
  )
  ```

  `tau.context.project_trust_resolution` 提供完整、不可变的 `ProjectTrustResolution` 对象，包含 `trusted`、`source`、`saved_path` 等字段，可用于诊断。请勿无条件批准，否则即使用户拒绝了某个仓库，其项目输入也会被载入所有子会话。

- **允许使用的工具。** `CodingSessionConfig.tools` 只会替换内置工具集，随后还会加入所有由扩展注册的工具。`CodingSessionConfig.allowed_tool_names=frozenset({"read", "bash"})` 会按名称筛选*最终组合出的工具列表*，首次加载和每次 `/reload` 时都会重新筛选。这样扩展工具无法绕过限制，宿主也无需重复施加限制。默认值 `None` 保留全部工具，未知名称会被忽略。如果子会话也不应获得任何技能，可同时设置 `skills_enabled=False`。


### 注册本地后端 { #local-backend-registrations }

扩展可以将服务商层与不依赖特定服务商的本地后端配对：

```python
def setup(tau):
    tau.register_provider(provider)
    tau.register_local_backend(backend)
```

后端声明结构化的文本、密钥和选项字段，并提供异步的配置、刷新和状态查询操作，还可选择提供诊断、重置或模型管理操作。宿主负责渲染这些值，处理确认、取消和空闲状态检查。后端代码接触不到 Textual 控件。配置作为单一事务提交，若校验失败或不满足安全状态条件，先前的配置会保留。对象的表示形式和宿主诊断信息均不会显示密钥。

后端和服务商必须由同一来源在同一代运行时中注册。如果另一个来源覆盖了服务商，仍可查看该后端，但无法通过被覆盖的服务商层使用、重置或管理模型。运行时退出或重新加载时，会取消旧一代的后端任务并忽略迟到的结果。详见[本地后端指南](local-inference.md)。



### 动态服务商 { #dynamic-providers }

`register_provider` 安装完整的 `DynamicProvider` 层，其所有权归调用它的扩展来源和当前这代运行时。服务商可以从没有任何模型的休眠状态启动。它必须提供且只提供一种运行机制：`OpenAICompatibleTransport` 描述对象或自定义的运行时工厂。已知的元数据用 `ProviderModel` 表示，未知字段保留为 `None`。

认证方式需显式声明，可选 `RequiredApiKey`、`OptionalApiKey` 或 `NoAuth`。已保存的凭据优先于配置指定的环境变量。密钥可选且未提供，或无需密钥时，请求会省略 `Authorization`。Tau 不会自行生成本地密钥。静态传输层或模型请求头不能提供 `Authorization`，自定义认证方案必须通过认证策略在运行时解析。服务商对象的表示形式和诊断信息都不会暴露解析出的密钥、请求头或自定义的认证来源信息。创建运行时遇到自定义认证异常时，宿主会用对应类别的错误替代原异常。若用的是 Tau 自带的必需密钥策略，凭据缺失时仍会报告具体的处理方法。注册期间，嵌套的 JSON 兼容性元数据会被递归冻结，只在创建运行时传输对象时才复制为普通 JSON 容器。

服务商发现以快照为单位。`refresh_models` 回调返回完整的 `ProviderModelSnapshot`，注册表校验通过后，以原子操作一次发布整份快照。并发调用只有在服务商层相同且 `allow_network` 策略一致时才共用同一次发现，各调用仍有各自的超时期限。允许联网和禁止联网的请求始终独立。当最后一个等待方超时，或任务被显式取消时，对应项会在返回前移出合并表，因此立即重试会启动新的发现任务。Tau 只发出一次取消请求，并从发出请求起最多等待 0.25 秒，以免再次取消时打断回调的 `finally` 清理逻辑。重新加载、替换会话和最终关闭都要等待这段协作式清理。重新加载或替换操作一旦发布新状态，就会暂缓处理调用方的取消请求，直到旧状态清理完毕，再返回已生效的结果。这样调用方不会收到误以为发布已回滚的取消信号。在发布前，替换操作仍负责管理本次的候选服务商。如果在旧一代关闭或新一代启动时发生取消或失败，所有候选服务商都会恰好关闭一次，当前使用的服务商则保持打开。成功时，所有权只移交一次。最终关闭由同一个持续到完成的任务执行。只有在扩展注册表和会话持有的每个运行时服务商各自关闭一次后，才会向上传播取消信号。超过等待上限仍在运行的回调会被标记为“已隔离”，不会被记录成“已清理完毕”。进程级监督器会保留对任务及其所属运行时代注册表的引用，直到回调真正结束。来源被替换或退出后，旧回调无法再发布结果。遇到超时、输出格式错误或其他失败时，当前快照会保留。

动态服务商定义只在运行时叠加生效。Tau 不会将它们写入 `catalog.toml`、`providers.json`、会话或通用扩展存储。宿主为每个入口分配的规范路径决定服务商归属，显示名称不参与判断。加载器在导入任何扩展之前会冻结所有已发现的来源 ID，扩展在导入或初始化时即使改变入口或其父目录的符号链接指向，也无法改变归属。去重检查、每一次 API 注册，以及初始化失败后的完整清理，都使用已保存的 ID。因此，分别加载的同名扩展会形成独立的服务商层。同一运行时中重复指定完全相同的入口来源时，会保留最先加载的那一次。工具和命令的名称注册表仍然采用先注册者优先的规则。移除一个来源会恢复它原先覆盖的完整服务商层，连同持久化配置中原有的服务商定义原样恢复。这些接口不依赖前端，回调不得返回 Rich 或 Textual 的对象。

第 6 阶段加入了长期保留的第二个模拟后端，以及一个仅供测试的小型 Ollama 适配器，用于验证这些接口约定。受信任的内置 `llama.cpp` 服务商使用相同的接口。此版本未提供生产环境可用的 Ollama 后端。发现服务商和查询后端状态可以使用不同的协议端点，`NoAuth` 也是正式支持的选项。关于连接、缓存和故障排查，请参阅[本地推理指南](local-inference.md)。路由器管理和对 Hugging Face 模型执行变更操作不在这一阶段的范围内。


### 工具 { #tools }

`register_tool` 接收一个普通的 `tau_agent.tools.AgentTool`，其中包括名称、标签、描述、手写的 JSON Schema `parameters` 映射，以及异步函数 `execute_fn(tool_call_id, arguments, signal=None, on_update=None)`。为工具提供 `prompt_snippet`，它就会列入系统提示词的 “Available tools”（可用工具）一节。提供 `prompt_guidelines` 则可以加入该工具的使用指南。若以 `read`、`write`、`edit` 或 `bash` 这样的内置工具名注册工具，就会替换对应的内置工具。

长时间运行的工具可以流式报告进度。执行函数若声明了 `on_update` 参数，就会收到一个接受 `AgentToolResult` 的回调。每次调用都会产生一个 `tool_execution_update` 事件，并更新终端界面的实时进度行。没有声明该参数的执行函数照常工作。

终端界面默认以 `name {arguments}` 的截断形式显示不认识的工具调用。可以为工具提供 `render_call`，签名为 `(arguments) -> str | None`，用一行更易读的文字显示调用（对应 Pi 的 `renderCall`）。例如，子智能体工具可以显示其 `description` 参数，而无需展示整段原始 JSON。返回 `None` 会回退到通用的显示格式。渲染器发生错误时，Tau 会捕获错误并为每个工具记录一次诊断，界面仍可继续运行。

工具执行期间，终端界面会在该行显示动画：用点字转轮替换行首标记（`→ ` 或 `▸ `），并在一秒后于行尾实时显示耗时（`… (1m 23s)`）。请让 `render_call` 只输出一行，并以 `▸ ` 等标记开头，方便转轮替换。

对于与具体工具无关的行为指南，可用 `add_prompt_guideline(text)` 在系统提示词的 Guidelines（指南）一节加一行。构建提示词时会去重。指南变化后，执行 `/reload` 会重建提示词。

如果需要始终提供结构化上下文，可用 `add_prompt_section(title, body)` 追加一节格式自由的内容。它会接在层叠组合的用户与项目 `APPEND_SYSTEM.md` 文件，以及 `--append-system-prompt` 所提供的内容之后。标题可以为 `None`。若提供标题，则会渲染为 Markdown 二级标题。正文可包含段落、列表和代码块，无需改写成指南中的单个列表项：

````python
def setup(tau):
    tau.add_prompt_section(
        "Review procedure",
        """Read the complete diff before editing.

```bash
uv run pytest
```
""",
    )
````

各节按扩展加载顺序和注册顺序组合。正文为空或标题跨行的节会被忽略，同时记录一条资源诊断。这些注册项属于各自的扩展来源。若初始化失败、执行 `/reload` 或当前这代扩展退出，它们会与该扩展提供的其他内容一起移除。


#### 最终提交与可终止轮次的工具 { #final-submissions-and-terminating-tools }

自定义工具可以提交最终答案，并通过返回 `terminate=True` 跳过模型原本会自动生成的后续回复：

```python
return AgentToolResult(
    content="Results submitted.",
    details={"summary": "All checks passed", "actionItems": ["Ship it"]},
    terminate=True,
)
```

请先验证并接受提交，再返回此标记。如果提交失败，应抛出工具错误，让模型有机会修正。调用方可以直接读取结果的 `details` 中的结构化值，无需再解析一条助手回复，也省去了让模型仅为说一句“已提交”而额外发起的调用。

这遵循 Pi 的**批次**规则：助手在同一批次中调用的所有工具，都必须在最终结果中显式设置 `terminate=True`，本轮才会结束。同批的其他工具仍会执行完毕。如果有些工具要求终止、另一些没有，批次结束后会照常继续。判定依据是工具结果钩子处理后的最终结果，进度更新不计入。排队的引导消息和后续消息仍可触发下一次回复。结果、消息、轮次和运行事件都会正常发出，运行时不会人为生成取消事件。`terminate` 仅属于运行时元数据，不会存入对话记录的 `ToolResultMessage`。

Tau 没有专门用于结束轮次的内置 `terminate` 或 `finish_turn` 工具。请按用途给工具命名，例如 `submit_results`。可通过以下命令运行完整示例 [`structured_output.py`](https://github.com/huggingface/tau/blob/main/examples/extensions/structured_output.py)：

```bash
tau -e examples/extensions/structured_output.py
```

可以向 Tau 提出“概括这个仓库并提交结构化输出”。示例在 `details` 中返回 `headline`、`summary` 和 `actionItems`，并按普通工具结果文本渲染，不会写入外部文件。将它作为最后一个操作单独调用，便可避免混合批次继续运行。

需要由宿主更严格地控制何时停止时，可移植的智能体运行框架还接受 [`finish_turn` 回调](../internals/agent-loop.md#host-controlled-turn-finalization)。该回调属于运行框架的配置接口，不属于扩展注册接口。


### 命令 { #commands }

`register_command(name, handler, *, description, usage, aliases)` 用来添加斜杠命令。处理函数同步执行，接收 `(args: str, context)`，可以返回一个向用户显示的 `str`。内置命令不能被覆盖。扩展命令会自动出现在终端界面的补全列表中。


### 界面对话框 { #ui-dialogs }

`tau.context.ui` 向扩展提供宿主的交互式对话框，对应 Pi 的 `ctx.ui`。三个对话框方法都是 `async` 方法：

```python
choice = await tau.context.ui.select("Deploy to", ["staging", "prod"])
ok     = await tau.context.ui.confirm("Deploy?", "This ships to production.")
name   = await tau.context.ui.input("Release name", "e.g. v1.2.0")
```

- `select(title, options, *, timeout=None) -> str | None`：打开选择器，返回选中项，取消时返回 `None`。
- `confirm(title, message, *, timeout=None) -> bool`：打开是非确认框，只有用户确认才返回 `True`。
- `input(title, placeholder="", *, timeout=None) -> str | None`：打开文本输入框，返回输入的文本。提交空输入会得到空字符串，取消则返回 `None`。
- `timeout` 的单位是**秒**。超时后对话框会自动关闭，按上述顺序分别返回各自的取消默认值（`None`/`False`/`None`）。

没有交互式前端时（如打印模式、`-p` 或测试中），每种对话框都会立即返回其取消默认值，因此扩展可以直接调用它们。如果需要根据是否已连接实际界面执行不同逻辑，可检查 `tau.context.ui.has_ui` 或 `tau.context.has_ui`。

**从斜杠命令打开对话框。** 命令处理函数同步执行，无法直接 `await` 对话框。可以在正在运行的事件循环上创建任务，让处理函数立即返回：

```python
import asyncio

def _handler(args, context):
    async def _menu():
        choice = await context.api.context.ui.select("Action", ["deploy", "cancel"])
        if choice and choice != "cancel":
            context.api.send_user_message(f"run {choice}")
    asyncio.get_running_loop().create_task(_menu())
    return None  # any returned text opens a modal the user must dismiss first

def setup(tau):
    tau.register_command("menu", _handler)
```

该任务与会话共用事件循环，因此可以安全地在任务中等待对话框返回。工具执行函数本身已经是 `async` 函数，可以直接使用 `await tau.context.ui...`。



### 侧边栏分区 { #sidebar-sections }

扩展可通过 `tau.context.ui.sidebar` 在 Tau 的交互式会话侧边栏中添加分区，无需查询控件的私有 ID 或导入 `TauTuiApp`。请在前端桥接接口就绪后，从 `session_start` 注册分区：

```python
def setup(tau):
    turn_count = 0

    def show(context):
        sidebar = getattr(context.ui, "sidebar", None)
        if sidebar is not None and sidebar.supported:
            sidebar.set_section(
                "turns",
                title="extension status",
                content=[f"[green]{turn_count}[/green] completed turns"],
            )

    @tau.on("session_start")
    def started(event, context):
        show(context)

    @tau.on("turn_end")
    def finished(event, context):
        nonlocal turn_count
        turn_count += 1
        show(context)  # replacing the same key updates it in place

    @tau.on("session_shutdown")
    def stopped(event, context):
        sidebar = getattr(context.ui, "sidebar", None)
        if sidebar is not None:
            sidebar.remove_section("turns")
```

- 如需兼容较旧版本的 Tau，可以用 `getattr` 检查 `sidebar` 属性是否存在。在当前版本中，打印模式、无界面模式或将 `sidebar_position` 设为 `"off"` 时，`sidebar.supported` 均为 `False`。没有可见侧边栏时调用这些方法不会产生任何效果，也不会出错。
- `set_section(key, *, title, content)` 按键名添加或替换当前扩展的分区。分区键在扩展之间相互隔离，因此两个扩展都可以使用 `"status"`。更新已有分区会保留其位置。移除后重新添加，则会把该分区排在已有的扩展分区之后。
- `content` 可以是一组使用 Rich 标记的显示文本行，也可以是 `factory(theme) -> textual.widget.Widget` 工厂。能用文本行时，优先使用文本行：无需导入 Textual，换行、宽度、滚动、标题、分隔线和左右摆放都由宿主负责。工厂会使用当前主题重新创建控件，与其他扩展控件一样享有故障隔离。
- `remove_section(key)` 移除指定分区。重新加载、替换会话或关闭时，宿主也会清除所有扩展分区。终端宽度不足导致侧边栏自动隐藏时，分区会保留，终端变宽后即可再次显示。

完整示例见 `examples/extensions/sidebar_status.py`。


### 组件控件 { #component-widgets }

> 这组接口允许扩展直接在终端界面挂载自己的 **Textual 控件**，不必把交互内容表达成字符串。它有意将 Textual 纳入扩展的公共接口：“组件”的类型就是 `textual.widget.Widget`。开发者需要针对 Tau 锁定的 Textual 版本编写扩展。当 Textual 升级大版本时，核心和扩展需要协同适配不兼容变更。自行管理对话的扩展（例如子智能体扩展）可以用这些接口构建智能体栏，以及在原位置显示的对话视图。字符串或数据足够时，可优先使用消息渲染器、工具渲染器或接收字符串的插槽控件，这些方式在包括打印模式在内的所有前端均可工作。需要实时交互界面时再使用控件。

`tau.context.ui.components` 是承载扩展控件的 `ComponentBridge`。使用前请先检查 `supports_components`。在打印模式和其他不提供该接口的宿主上，其值为 `False`，此时下列调用都可以安全执行，但不会产生效果：

```python
def setup(tau):
    components = tau.context.ui.components
    if not components.supports_components:
        return  # print mode / older host: stay widget-less but functional

    # A persistent widget above or below the prompt. The factory runs on the UI
    # thread and receives the live theme.
    def build_strip(theme):
        return MyStripWidget(theme)          # a textual.widget.Widget

    components.set_slot_widget("my-widget", build_strip, placement="below_prompt")
    # set_slot_widget("my-widget", None) removes it again.

    # For plain text you can skip the factory (and the Textual import) entirely
    # by passing a list of display lines — the host renders them as Rich markup:
    #   components.set_slot_widget("status", ["[b]ready[/b]", "2 tasks queued"])

    # A pre-dispatch key hook (ports Pi's onTerminalInput): it is consulted
    # before the host's app-level priority bindings AND before the focused
    # widget, so returning True for "escape" preempts the turn-cancel and
    # returning True for "down" preempts completion nav. It fires for EVERY
    # main-screen key regardless of which widget has focus (never while a
    # modal dialog/picker is on top), so it MUST self-gate — e.g. on the
    # prompt text — and return True only for keys it actually consumes.
    def on_key(event, prompt_text):
        if prompt_text == "" and event.key == "down":
            ...            # activate your widget
            return True     # consume the key
        return False        # let it through
    unsubscribe = components.register_key_interceptor(on_key)
```

- `set_slot_widget(key, content, *, placement="above_prompt")` 将扩展控件挂载到提示词输入框旁边的插槽中，位置可以是默认的 `"above_prompt"`（输入框上方），也可以是 `"below_prompt"`（输入框下方）。`content` 可以是可调用的 `factory(theme)`，也可以是由宿主按 Rich 标记渲染的普通文本行列表，纯文本控件因此无需导入 Textual。传入 `content=None` 会移除相应键名的控件。同一位置有多个键时，按调用顺序挂载。
- `open_main_view(factory) -> handle` 将 `factory(handle, theme)` 挂载为占据整个主区域的视图，在对话记录原本的位置显示。两个视图是通过切换显示状态来切换的同级控件，主视图**并非**模态屏幕。因此插槽控件继续可见，焦点也会保留在提示词输入框。需要专用输入框时，可在自定义视图中嵌入。调用 `handle.close()` 即可恢复对话记录，`handle.is_open` 返回视图的打开状态。
- `register_key_interceptor(handler) -> unsubscribe` 注册键盘拦截函数 `handler(event, prompt_text)`。处理函数返回 `True` 表示该按键已处理。在主界面上，每个按键都会先交给拦截函数，再交给宿主的优先绑定和当前获得焦点的控件。如果顶层有模态窗口，则不会调用拦截函数。因此，应由处理函数自行判断需要处理的情形。拦截函数抛出异常时，该按键被视为未处理。
- `theme` 是当前生效的 `TuiTheme`。`get_prompt_text()` 读取提示词编辑器内容（拦截函数的第二个参数已经包含这段文本），`request_render()` 可以重新渲染已挂载的控件。要推送实时更新，请调用控件自身的 Textual `refresh()` 方法。这个接口不会轮询。

宿主会隔离并记录工厂抛出的异常、控件在 `render` 或 `on_mount` 中的崩溃，以及拦截函数抛出的异常，因此单个组件故障不会导致整个终端界面退出。会话重新绑定（`/resume`、`/new`）或运行时拆除时，宿主会强制清理所有已挂载控件。扩展自身也应在 `session_shutdown` 时清理自己的控件。


### 事件 { #events }

可订阅的观察事件与标准的智能体及会话事件流一致。处理函数接收 `(event, context)`，在会话事件循环上执行。扩展可以订阅一种 `type`，也可以通过 `agent_event` 订阅完整事件流。

| 事件 | 主要数据 |
|---|---|
| `agent_start` | — |
| `agent_end` | 会话层的事件含有 `messages`、`will_retry`。 |
| `agent_settled` | 无额外字段。已启动的运行完成清理后，不再有待执行的自动重试、上下文压缩或续跑。运行被中断后，即使发起取消的前端已无法再接收流式事件，这个事件仍会分发给扩展。 |
| `turn_start` | `turn_index` 和以 Unix 毫秒表示的 `timestamp`。 |
| `turn_end` | 对应的 `turn_index`、`message`、`tool_results`。 |
| `message_start` / `message_end` | `message`，助手的用量数据位于 `message.usage`。 |
| `message_update` | `message` 和嵌套的 `assistant_message_event`。 |
| `tool_execution_start` | `tool_call_id`、`tool_name`、`args`。 |
| `tool_execution_update` | 工具调用字段，加上 `partial_result`。 |
| `tool_execution_end` | 工具调用字段，加上 `result`、`is_error`。 |
| `queue_update` | `steering`、`follow_up`。 |
| `compaction_start` | `reason`，取值为 `manual`、`threshold` 或 `overflow`。 |
| `compaction_end` | `reason`、`result`、`aborted`、`will_retry`、`error_message`。 |
| `entry_appended` | 已持久化的会话条目 `entry`。 |
| `session_info_changed` | 会话 `name`。在自动命名或执行 `await session.set_session_name(...)` 后发出。 |
| `thinking_level_changed` | `level`。在显式更改思考模式后发出。 |
| `auto_retry_start` | `attempt`、`max_attempts`、`delay_ms`、`error_message`。 |
| `auto_retry_end` | `success`、`attempt`、`final_error`。 |

`message_update.assistant_message_event` 是与服务商无关的增量事件流。其嵌套的 `type` 字段可以是 `text_start`、`text_delta`、`text_end`、`thinking_start`、`thinking_delta`、`thinking_end`、`toolcall_start`、`toolcall_delta` 或 `toolcall_end`。服务商的终止事件会映射为 `message_end`，不再产生新的 `message_update`。

当扩展接入或替换后的会话启动时，可从 `context.session_name` 和 `context.thinking_level` 读取当前值。相应的变更事件会携带后续更新的快照。重复赋予同一值不会发出事件。切换模型、通过 `/model` 或 `/local` 选择模型、切换收藏模型、重新加载服务商、创建分支或恢复会话时，当前思考级别可能会自动调整为所选模型支持的级别，这个过程没有显式的 `thinking_level_changed` 事件。因此，处理其他事件时应直接读取当前上下文，仅靠变更事件无法维护一份完整的缓存。

与 Pi 一样，会话层为扩展收到的轮次事件补充了元数据。`turn_start` 和与之配对的 `turn_end` 拥有相同的 `turn_index`，从零开始计数。`turn_start` 还包含以 Unix 毫秒表示的 `timestamp`。运行时在 `turn_end` 之后递增轮次序号，并在下一个 `agent_start` 到来时将其重置：

```python
from tau_coding.extensions import TurnEndEvent, TurnStartEvent


def setup(tau):
    @tau.on("turn_start")
    def on_turn_start(event: TurnStartEvent, context):
        context.api.notify(
            f"turn {event.turn_index} started at {event.timestamp}", "info"
        )

    @tau.on("turn_end")
    def on_turn_end(event: TurnEndEvent, context):
        assert event.turn_index >= 0
```

这些附加数据的定义位于 `tau_coding.extensions`。可移植的 `tau_agent.events.TurnStartEvent` 和 `TurnEndEvent` 有意省略会话元数据，使可复用的智能体代码可以独立于会话策略。

生命周期钩子与拦截钩子如下：

| 事件 | 事件数据 | 处理函数可以返回的值 |
|---|---|---|
| `session_start` | `SessionStartEvent(reason)` | — |
| `session_shutdown` | `SessionShutdownEvent(reason)` | — |
| `input` | `InputEvent(text)` | `InputHookResult(action, text, message)` |
| `tool_call` | `ToolCallHookEvent(tool_name, arguments)` | `ToolCallHookResult(block, reason, arguments)` |
| `tool_result` | `ToolResultHookEvent(tool_name, arguments, result)` | `ToolResultHookResult(content, details)` |

- `session_start` 在宿主前端就位后触发，遵循 Pi 的顺序，即先启动界面，再初始化扩展。此时处理函数调用 `tau.notify(...)` 或打开对话框，用户都能看到。
- `input` 在技能或模板展开前处理原始提示词。`action="transform"` 会改写提示词，多次转换会依次衔接。`action="handled"` 表示输入已处理，不启动智能体，只将 `message` 显示为通知。
- `tool_call` 在工具执行前运行。设置 `block=True` 会阻止执行，并向模型报告 `reason`。返回 `arguments` 可改写本次调用的参数。若 `tool_call` 处理函数崩溃，Tau 会阻止工具执行以确保安全。
- `tool_result` 可以改写工具结果的文本 `content` 或 `details`。执行是否出错由宿主的工具生命周期管理，独立于结果数据。

其他处理函数发生故障时，错误会被隔离并记入诊断信息（可在 `/session` 查看），不会导致会话崩溃。


### 消息与持久化 { #messages-and-persistence }

`send_user_message` 向对话中发送用户消息。如果智能体正在运行，消息会作为引导消息或后续消息排队。若会话空闲，终端界面会用该消息开启新一轮。后台任务可以由此向会话报告结果。`append_entry(namespace, data)` 将属于扩展的数据持久化为会话条目，恢复会话时会重放。`set_label(entry_id, label)` 可以为已有会话条目创建、更改或清除书签（传入 `None` 或空值即可清除）。它与 `/tree` 标签编辑器使用相同的校验机制和只追加的存储方式。条目 ID 未知时会抛出异常。


### 自定义消息渲染 { #custom-message-rendering }

要让注入的消息按指定格式显示，可以在 `setup` 中注册渲染器，再用 `send_custom_message` 发送：

```python
from tau_coding.extensions import CustomMessageView, MessageRenderOptions

def render_status(view: CustomMessageView, options: MessageRenderOptions) -> str:
    icon = "[green]✓[/green]" if view.details and view.details.get("ok") else "[red]✗[/red]"
    line = f"{icon} [bold]{view.content}[/bold]"
    if options.expanded and view.details:
        line += f"\n[dim]{view.details}[/dim]"
    return line  # a Rich-markup string, never a widget

def setup(tau):
    tau.register_message_renderer("my-ext:status", render_status)

# once the session is running:
tau.send_custom_message(
    "build finished",
    custom_type="my-ext:status",
    details={"ok": True, "duration_ms": 1200},
)
```

- 渲染器接收 `CustomMessageView(custom_type, content, details)` 和 `MessageRenderOptions(expanded)`，返回 **Rich 标记字符串**（例如 `"[bold]text[/bold]"`）。该接口不支持返回 Textual 控件，因此扩展无需依赖特定终端界面工具包。
- `send_custom_message(content, *, custom_type, details=None, deliver_as="follow_up", trigger_turn=True)` 的行为类似 `send_user_message`，`content` 仍会进入模型上下文，但对话记录会用与类型匹配的渲染器显示它。设置 `trigger_turn=False` 时，即使当前空闲，也只会将消息**缓存在内存中**，等待下一次运行。只有那次运行实际发生时，消息才会显示并持久化。若会话提前退出，消息就会丢失。若希望在不触发轮次的情况下留下持久记录，可同时调用 `append_entry`。
- 每个 `custom_type` 都以最先注册的渲染器为准。如果没有对应的渲染器，或渲染器抛出异常、返回非字符串，界面会回退到原始 `content`，因此渲染器出错不会导致界面崩溃。
- 交互式终端界面和 `-p` 打印的对话记录都支持自定义渲染，执行 `/resume` 后也会保留。Tau 将消息作为独立的 `custom_message` 会话条目持久化，可以直接查看 `custom_type` 和 `details`，无需解析通用消息数据。在终端界面中，自定义消息要等运行过程确认其用户消息事件后才会显示，通常就在投递之后片刻。用户键入的提示词则会立即回显。


## 扩展的演进与维护 { #growing-and-maintaining-an-extension }

扩展可以按规模选择以下三种组织方式。各阶段均可直接采用，都不要求打包：

1. **单个文件**（`greet.py`）：如快速入门所示，无需配置。
2. **含 `extension.py` 的目录**：把辅助逻辑拆到同级模块中，再通过相对导入（`from . import helper`）使用。无需配置。
3. **采用 `src/` 布局的仓库**：在 `pyproject.toml` 的 `[tool.tau]` 中声明入口（见上文）。Tau 只读取 `[tool.tau]` 表。是否另行将仓库做成可安装的 Python 包由你决定。打包可帮助 IDE 解析导入，并让测试直接导入模块。Tau 自身不会安装扩展，也不会借助 `pip` 将其导入。

为保证这三种形式都能正常加载，请遵循两条规则：

- **自己的模块之间请使用相对导入。** 加载器会为扩展分配一个自动生成的包名，并且不会修改 `sys.path`。因此 `import helper` 无法解析，而 `from . import helper` 在各加载模式下都能按包导入。
- **检查可选 Tau API 是否存在。** 如果希望扩展也能在较早版本的 Tau 上加载，使用 `getattr` 或 `try: import` 等方式探测功能，避免在导入阶段就出错。

**测试扩展。** 通过实际运行时加载扩展，就能像真实会话一样，测试扩展的发现、使用自动生成的包名导入模块，以及 `setup` 注册的完整过程。直接导入扩展模块会跳过这些环节：

```python
from tau_coding import TauResourcePaths
from tau_coding.extensions import ExtensionRuntime

def test_loads(tmp_path):
    paths = TauResourcePaths(
        root=tmp_path / "tau", cwd=tmp_path / "project",
        agents_root=tmp_path / "agents",
    )
    runtime = ExtensionRuntime()
    runtime.load(paths, extra_paths=(EXTENSION_DIR,), include_resource_dirs=False)
    assert runtime.extension_names == ("my_ext",)
```

`extra_paths` 接收扩展目录，也可以传入包含清单的仓库根目录。`include_resource_dirs=False` 使测试与本地环境隔离，`~/.tau/extensions` 中的扩展不会混入。如果测试需要临时替换模块中的全局变量，请在 `sys.modules` 中按 `tau_extension_` 前缀找到已经加载的模块并修改它。运行时只引用这个自动命名的模块，不使用按原始包名导入的实例。


## 扩展示例 { #example-extensions }

以下示例位于 [`examples/extensions/`](https://github.com/huggingface/tau/tree/main/examples/extensions)：

- **`ask_user_question.py`**：让智能体通过宿主界面提出一道选择题。
- **`hello_tool.py`**：最简单的自定义工具。
- **`structured_output.py`**：演示如何校验最终提交并设置 `terminate=True`。
- **`permission_gate.py`**：使用 `tool_call` 钩子阻止危险的 bash 命令。
- **`sidebar_status.py`**：在宿主管理布局的侧边栏中添加并更新分区。
- **`prompt_section.py`**：向系统提示词追加带标题的多行内容。

另一个规模更大的实际扩展发布在独立仓库 [rian-dolphin/tau-subagents](https://github.com/rian-dolphin/tau-subagents)。它移植自 [pi-subagents](https://github.com/tintinweb/pi-subagents)，提供 `agent` 工具，可在当前进程中启动自主运行的子智能体。各子智能体拥有自己的工具和系统提示词，支持前台和后台模式。智能体类型在 `.tau/agents/*.md` 中定义。扩展还提供 `get_subagent_result` 和 `steer_subagent` 工具、`/agents` 命令，以及用于显示完成通知的自定义渲染器。它也是前述 `[tool.tau]` 清单格式的参考实例：代码包采用 `src/` 布局，并会探测较新 API 是否可用。

```bash
git clone git@github.com:rian-dolphin/tau-subagents.git
tau -e ./tau-subagents
# then: "Use a subagent to summarize this repository's architecture."
```


## 尚未支持的功能 { #not-yet-supported }

与 Pi 的扩展系统相比，Tau 尚未提供完整的包管理器（安装器没有注册表，也不支持安装依赖、移除包或更新包）。其他尚未支持的功能包括自定义条目渲染器（用于不进入上下文的卡片）、以声明方式注册键盘快捷键、注册 CLI 选项、替换系统提示词和改写上下文。扩展设计的演进记录在架构文档 `dev-notes/architecture/phase-21-extensions.md` 中。
