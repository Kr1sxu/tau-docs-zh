---
title: "服务商与模型"
original_url: https://twotimespi.dev/guides/providers-and-models/
---

# 服务商与模型

通过 OAuth 订阅或 API 密钥接入服务商，也可以连接本地模型，随时切换所用模型。

**服务商**提供托管 AI 模型的服务，**模型**则是实际与你对话的那个模型。Tau 内置了多个服务商，也允许你添加自己的 OpenAI 兼容端点，包括本地模型。


## 用 `/login` 快速配置 { #the-fastest-setup-login }

启动 Tau，使用 `/login` 连接服务商。服务商选择器带有搜索框，在较长的 API 密钥服务商列表中尤其方便。

```bash
tau
```

```text
/login              # choose a login method
/login openai       # save an OpenAI API key
/login openai-codex # authenticate a Codex/ChatGPT subscription via OAuth
/login anthropic-subscription # authenticate Claude Pro/Max via OAuth
/login anthropic-api # save an Anthropic API key
/login github-copilot # authenticate GitHub Copilot with a device code
/login opencode-go  # save an OpenCode Go API key
/login nvidia       # save an NVIDIA NIM API key
/login custom       # add an OpenAI-compatible custom provider
```

内置服务商包括 **OpenAI**、**Anthropic**、**OpenAI Codex**（订阅）、**GitHub Copilot**、**OpenCode Go**、**OpenCode Zen**、**Moonshot AI（Kimi）**、**Kimi Code**（订阅）、**OpenRouter**、**Hugging Face** 和 **NVIDIA NIM**。


### 通过 OAuth 使用订阅 { #oauth-subscriptions }

使用以下服务商时，在 `/login` 中选择 **Subscription / OAuth**（订阅 / OAuth）。

| Tau 服务商 | 登录流程 | 前提条件 |
| --- | --- | --- |
| `openai-codex` | 浏览器回调，也可手动粘贴授权码 | 拥有受支持的 ChatGPT/Codex 订阅 |
| `anthropic` | 带 PKCE 的浏览器回调，也可手动粘贴授权码 | 拥有 Claude Pro/Max 订阅，并可使用 Anthropic 的额外用量 |
| `github-copilot` | GitHub 设备码 | 有效的 Copilot 订阅，且组织策略允许使用所选模型 |

GitHub Copilot 会询问 GitHub Enterprise Server 的 URL 或域名。使用 `github.com` 时留空即可。设备码登录也适用于 SSH 或无界面会话。在任意设备上打开提示的验证网址，再输入屏幕显示的代码即可。

Anthropic 为两种认证方式分别提供直接登录命令。`/login anthropic-subscription` 启动 OAuth 登录，`/login anthropic-api` 则保存 API 密钥。在顶层 `/login` 选择器中，**Subscription / OAuth** 和 **API key**（API 密钥）两个分类下都列有 Anthropic。OAuth 订阅请求使用 Anthropic 要求的 Claude Code 身份，可能按照额外用量计费，而非消耗 Claude 套餐的常规额度。使用前请查阅 Anthropic 当前的账户条款。

OAuth 令牌会自动刷新。`/logout` 会移除 Tau 保存的本地凭据。如需撤销远端授权，请进入服务商的账户设置操作。


#### OpenAI 提示词缓存 { #openai-prompt-caching }

对于直连 OpenAI API 和通过 Codex OAuth 登录的会话，Tau 会在每次模型请求中发送一个由会话生成的稳定提示词缓存键，工具调用后的续接请求也会携带它。OpenAI 可以利用该键，将仅在末尾追加内容的连续请求送到同一条缓存路径，从而更充分地复用系统提示词、工具模式定义及对话前缀。恢复 Tau 会话时会沿用原来的键，启动新会话或创建会话分支时会生成新键。

请求仍然是无状态的。Tau 会禁用服务商侧的对话存储，并在每次请求中重新发送完整会话记录。该键有助于将请求送至同一缓存，但如果前缀发生变化或服务商缓存过期，就无法保证命中。只有在目录的兼容性设置中明确启用相应功能，OpenAI 兼容网关才会接收到这些字段。可以在 TUI 侧栏中查看最近一次请求的缓存命中率，判断该请求是否实际命中缓存。


#### Anthropic 提示词缓存 { #anthropic-prompt-caching }

Tau 会在发给 Anthropic 的请求中标记缓存断点，使后续轮次可以复用系统提示词、工具模式定义和对话历史，省去重复处理。Tau 请求的缓存保留时间取决于你的认证方式。

- **通过 OAuth 使用 Claude Pro/Max** 时，Tau 会请求保留一小时的缓存。订阅认证不按 token 计费，而默认的五分钟缓存可能在一次构建、一次测试运行甚至读完一份代码差异之前就过期，导致会话中途失去缓存。
- **使用 Anthropic API 密钥**时，Tau 采用默认的五分钟缓存。一小时缓存写入的每 token 成本更高，是否使用应由你主动决定。

对于通过网关提供 Anthropic 协议的其他服务商，包括 `minimax`、`minimax-cn`、`fireworks` 和 `vercel-ai-gateway`，Tau 不发送缓存断点，因为部分网关无法接受断点。通过侧栏中的缓存命中率可以观察实际使用情况，具体读法见[交互式会话](tui.md)。

Anthropic 返回的 `input_tokens` 表示最后一个缓存断点之后新增且未缓存的输入。Tau 将这个数值保留为新增输入，并分别记录从缓存读取和写入缓存的 token 数。总输入量为三者之和。这样，用量和费用的显示口径就与 Anthropic 的响应字段定义一致。


#### Codex 订阅的上下文限制 { #codex-subscription-context-limits }

OpenAI 公共 API 和 ChatGPT/Codex 订阅是两个独立的服务入口。即便模型 ID 一样，通过 Codex OAuth 访问时，可用上下文窗口也可能小于通过 API 密钥访问时的窗口，并会随分批开放情况而变化。例如，GPT-5.6 Sol 公共 API 标示的窗口为 105 万个 token，而 Codex 经身份验证后返回的模型目录曾列出明显更低的上限。

启动会话时，Tau 会从 `~/.tau/codex-models-store.json` 加载当前账户上次成功获取的快照，无需打开选择器便可立即使用先前会话中发现的模型。打开 `/model` 或 `/scoped-models` 时，Tau 会在后台刷新需要身份验证的模型目录。OpenAI 会按官方客户端版本筛选返回结果，因此 Tau 会从 npm 注册表查询 `@openai/codex` 的当前稳定版本，并将这个不含敏感信息的版本号缓存在 `~/.tau/codex-version-store.json` 中，有效期为四小时。查询失败时使用已过期的缓存版本号或 Tau 随附的后备值。刷新成功后，Tau 会替换 Codex 模型选择器的候选列表，因此新开放以及新近已达到客户端版本要求的模型无需等待 Tau 发布新版即可显示。Tau 不会从独立的公共 API 目录补入当前账户不可用的模型。服务报告了上下文窗口、上下文压缩阈值、输入模态或推理强度时，Tau 也会采用这些值。

如果模型发现服务不可用或返回无效数据，Tau 会保留最近一次与当前账户匹配的快照。如果没有可用快照，就使用随源码提供的 Codex 模型列表，不会借用公共 API 的模型清单或限制。`/session` 会说明当前上下文值来自服务商实时目录还是 Tau 配置的后备值。模型缓存按已保存的 Codex 账户 ID 隔离，仅包含解析后的账户和模型元数据，不包含 OAuth 令牌，也绝不会写入 `catalog.toml`、`providers.json` 或 models.dev 缓存。

通过 `/model` 或 Ctrl+P/Shift+Ctrl+P 选中一个仅在实时目录中可见的 Codex 模型，随后发送消息，就会将它的服务商和模型 ID 作为默认值保存到 `providers.json`。这里仅保存选择偏好，账户专属的模型清单和元数据另行管理。启动、恢复会话或还原此默认选择时，Tau 会通过匹配当前账户的缓存或经验证的实时发现结果进行校验。离线时可用静态模型启动，如果相应账户的缓存中已有某个仅在实时目录中可见的模型，也可以用它启动。如果已保存的模型不可用，Tau 会报错，不会悄悄改用其他模型。如果后续刷新未列出当前模型，Tau 会保留其运行时元数据，但不会重新将其加入选择器。恢复会话时，Tau 会还原会话记录中保存的模型选择。如果旧会话恢复的是已失效的选择，请先恢复该会话，再到 `/model` 中明确选一次所需模型，记录这一更正。

实时上限会因账户或分批开放进度而异，也可能独立于 Tau 版本发生变化。发现模型失败不会中断运行，Tau 会在 `/session` 中报告问题，并继续使用后备值。直连 OpenAI API 的会话仍使用 API 模型页面公布的上下文限制。对于具备视觉能力的 Codex 模型，图像输入元数据与这些运行时上下文限制分开保存，因此 Tau 读取的图像文件仍可传入模型。指向 GPT-5.6 Sol 的 `gpt-5.6` 别名仅限直连 OpenAI API 使用，Codex 订阅用户应明确选择 `gpt-5.6-sol`。Tau 会在 Codex 服务商名下为这个 API 专用别名设置删除标记，防止旧的用户目录覆盖项或已保存的偏好在升级后将它恢复。


### OpenCode Go 与 Zen { #opencode-go-and-zen }

OpenCode Go 和 OpenCode Zen 是**使用 API 密钥的服务商**，不使用 OAuth。登录 OpenCode 控制台，订阅 Go 或为 Zen 账户充值，复制 API 密钥，然后运行以下命令。

```text
/login opencode-go  # subscription limits; https://opencode.ai/zen/go/v1
/login opencode     # Zen pay-as-you-go; https://opencode.ai/zen/v1
```

两者也都可以读取 `OPENCODE_API_KEY`。Tau 分别以 `opencode-go` 和 `opencode` 命名它们保存的凭据，因此可以按需为两者配置不同密钥。可用模型和套餐限制会变化，当前清单请查阅 [OpenCode Go](https://opencode.ai/docs/go) 和 [OpenCode Zen](https://opencode.ai/docs/zen) 文档。


### Z.AI { #zai }

使用 `/login zai` 登录，或设置 `ZAI_API_KEY`。Tau 会发送 Z.AI 专用的思考配置对象，而非 OpenAI 的 `reasoning_effort` 字段。启用思考时发送 `{"thinking": {"type": "enabled"}}`，设为 `off` 时则发送 `{"thinking": {"type": "disabled"}}`。这样，即使 GLM 模型的端点不接受原始强度字段，也能按配置启用思考。

Z.AI 文档只为 GLM-5.2 及后续版本列出了 `reasoning_effort`，不同模型接受的值也有差别。因此，仅当所选模型的兼容性元数据明确表明支持时，Tau 才附加该字段。不支持的服务商和模型会继续省略它。确切的请求格式以 [Z.AI 深度思考参考文档](https://docs.z.ai/guides/capabilities/thinking)和[对话补全接口定义](https://docs.z.ai/api-reference/llm/chat-completion)为准。


### Hugging Face 推理服务商 { #hugging-face-inference-providers }

使用 `/login huggingface` 登录，或设置 `HF_TOKEN`。Tau 在构建时根据 [models.dev](https://models.dev) 生成 Hugging Face 模型列表，并通过 `https://router.huggingface.co/v1` 转发请求。列表收录了 DeepSeek、Gemma、GLM、GPT OSS、Kimi、Llama、MiniMax、MiMo、Qwen、Step 等系列中支持工具调用的模型。使用 `/model` 可以搜索生成的列表。模型是否可用以及实际承接推理的服务商会随时间和账户而变化。

与 Pi 一样，Tau 发布时随附的快照包含模型名称、限制、费用、模态、推理支持情况和已经核实的推理强度取值。思考级别包括 `off`、`minimal`、`low`、`medium`、`high`、`xhigh` 和 `max`，其中 `max` 与 `xhigh` 是两个不同级别。目录中的推理选项为空或仅提供开关时，不会覆盖服务商自身或手动配置的行为。对于 Hugging Face 上的 `zai-org/GLM-5.2`，Tau 目前应用一项已经验证的特定修正，只提供 `off`、`high` 和 `max`，因此不会发送模型不支持的 `medium`。随附的快照使 Tau 启动时无需联网。打开 `/model` 会在后台刷新目录，并将其缓存至 `~/.tau/models-store.json`。运行 `tau update --models` 可强制重新验证。这样，无需升级 Tau 就能获取新增模型和能力变更。设置 `TAU_OFFLINE=1` 后，Tau 只使用缓存或随附数据，不会联网访问目录。

如果会话没有明确配置偏好，Tau 会在每次请求中发送不带后缀的模型 ID，由 Hugging Face 每次选择实际服务商。Tau 会在每条助手消息中记录 Hugging Face 返回的 `x-inference-provider` 响应头，供诊断和缓存分析使用。`/session` 也会显示最近一次观察到的服务商，但 Tau 不会将它作为后续请求的后缀。如果旧版 Tau 曾保存固定使用上次路由的结果，恢复自动路由会话时会忽略该结果。如需固定服务商，请在 `~/.tau/providers.json` 中为相应模型添加 `inference_providers` 偏好。

```json
{
  "schema_version": 2,
  "default_provider": "huggingface",
  "provider_preferences": {
    "huggingface": {
      "default_model": "zai-org/GLM-5.2",
      "inference_providers": { "zai-org/GLM-5.2": "deepinfra" }
    }
  },
  "scoped_models": []
}
```

请使用 Hugging Face 为该模型公布的确切服务商后缀。Tau 实际发送的是 `zai-org/GLM-5.2:deepinfra`，显示和保存的逻辑模型 ID 仍是 `zai-org/GLM-5.2`。恢复会话后会沿用固定路由，修改偏好不会改写既有会话。`/session` 会显示当前固定使用的服务商。路由选择命令由外部扩展 [`alejandro-ao/tau-huggingface`](https://github.com/alejandro-ao/tau-huggingface) 提供，需要 Tau 0.3.10 或更高版本。请克隆并明确加载该扩展。

```bash
git clone https://github.com/alejandro-ao/tau-huggingface.git
tau -e ./tau-huggingface
```

然后使用 `/hf route` 从模型当前可用的路由中选择，使用 `/hf route <provider>` 指定固定路由，或者使用 `/hf route automatic` 清除固定路由，让每次请求重新自动选择。切换模型时，Tau 会采用该模型配置的固定路由，如无配置则重新自动选择。在有诊断元数据时，`/session` 会以 `automatic (last observed <provider>)` 表示自动选择，明确指定路由时会显示 `<provider> (fixed)`。

遇到临时故障时，Tau 沿用服务商级别的常规重试规则，即重发同一个实际模型 ID。一旦模型开始输出，流式传输中途出错就不会再试。自动路由请求在重试时仍使用不带后缀的 ID。通过 `/hf route <provider>` 或 `inference_providers` 偏好选定的路由则保持固定，Tau 不会覆盖用户明确作出的选择。固定路由有助于持续命中同一服务商的前缀缓存，但仍可能发生缓存淘汰、TTL 到期或负载均衡将请求分派到其他工作进程的情况。自动路由可能切换服务商，因而需要在缓存未命中时重新预填充前缀。参见[配置](../reference/configuration.md#provider-preferences)。


### Moonshot AI API 与 Kimi Code 的区别 { #moonshot-ai-api-vs-kimi-code }

这两个 Kimi 服务商都使用 Bearer API 密钥验证请求，均不使用 OAuth。两者的密钥来自不同控制台，对应不同端点，也按不同套餐计费，因此分别配置。

| Tau 服务商 | 访问方式与计费 | 模型 | 端点 | 环境变量 |
| --- | --- | --- | --- | --- |
| `moonshotai` | 从 [Kimi 开放平台](https://platform.kimi.ai/console/api-keys)获取按量付费密钥 | `kimi-k2.7-code` | `https://api.moonshot.ai/v1` | `MOONSHOT_API_KEY` |
| `kimi-code` | 从 [Kimi Code 控制台](https://www.kimi.com/code/console)获取订阅密钥 | `k3` 或随版本滚动更新的别名 `kimi-for-coding` | `https://api.kimi.com/coding/v1` | `KIMI_CODE_API_KEY` |

Kimi K3 的模型 ID 为 `k3`，接受文本和图像输入，符合条件的套餐最多支持 1,048,576 个 token 的上下文窗口。通过 `reasoning_effort` 字段，可以选择三个推理强度级别，即 `low`、`high` 和默认的 `max`。Tau 将它们分别作为 `low`、`high`、`max` 三个思考级别。如果没有为该模型记住其他选择，新的 K3 会话会从 `max` 开始。切换到 K3 时，请启动新会话，避免对上一模型的上下文缓存重新进行预填充。套餐适用情况和上下文限制请查阅 [Kimi 模型文档](https://www.kimi.com/code/docs/en/kimi-code/models)。

两个服务的密钥不可互换。Tau 分别以 `moonshotai` 和 `kimi-code` 命名并保存它们的凭据，因此可以用 `/login moonshotai` 和 `/login kimi-code` 同时配置两者。通过 shell 提供凭据时，两者也有不同的环境变量名，彼此隔离。

通过 `/login` 保存的凭据位于 `~/.tau/credentials.json`，使用私有的 `0600` 权限，并通过原子替换更新文件。此文件未加密，请保护好 Tau 的主目录，不要分享其中的内容。自定义服务商配置流程会询问服务商名称、显示名称、基础 URL、保存 API 密钥的环境变量名、默认模型以及 API 密钥。服务商定义会写入 `~/.tau/catalog.toml`，运行时偏好会写入 `~/.tau/providers.json`。

用以下命令查看已有配置及各服务商将采用的认证方式。

```bash
tau providers
```


## 管理已保存的凭据 { #managing-saved-credentials }

在 Tau 中可以使用以下斜杠命令。

```text
/login [provider]   # add or refresh a saved credential
/logout [provider]  # remove a saved credential
```

已保存的凭据优先于环境变量。`/logout` 只修改已保存的凭据，不会改动环境变量或 `providers.json`。


### 配置多个账户 { #multiple-account-profiles }

Tau 在用户数据主目录中为每个服务商保存一份凭据。要为同一服务商使用多个账户，请为每个账户设置独立的 `TAU_HOME`，从而隔离凭据、会话、服务商偏好、设置、扩展和缓存。

```bash
# POSIX shells
install -d -m 700 "$HOME/.tau-work" "$HOME/.tau-personal"
alias tau-work='TAU_HOME="$HOME/.tau-work" command tau'
alias tau-personal='TAU_HOME="$HOME/.tau-personal" command tau'
```

在 PowerShell 中，可以用函数将环境变量的变更限定在一次调用内。

```powershell
function tau-personal {
  $previous = $env:TAU_HOME
  try { $env:TAU_HOME = "$HOME\.tau-personal"; tau @args }
  finally { $env:TAU_HOME = $previous }
}
```

依次运行每个别名或函数，各为相应的账户配置完成一次认证。

```text
/login anthropic-subscription
```

`TAU_HOME` 可以包含 `~`，但展开之后必须是绝对路径。用户级的 `~/.agents` 资源、项目内的 `.tau`/`.agents` 资源，以及通过环境变量直接提供的凭据，仍由各账户配置共享。完整的隔离范围见[配置](../reference/configuration.md#tau-home)。

!!! note "OAuth 登录故障排查"

    如果回调端口不可用，或者浏览器位于另一台机器上，可以改为粘贴重定向 URL 或授权码。此时登录界面会将授权 URL 复制到剪贴板，并将其显示为可点击链接，请直接粘贴或点击链接。手动选取换行后的文本再拼接，容易在换行处丢失字符，导致服务商拒绝请求。Copilot 使用设备码，请打开较短的验证网址，并输入下方显示的代码。授权被拒或代码过期时，需要重新执行 `/login`。如果 Copilot 提示某个模型不受支持，请在 Copilot Chat 的模型选择器中启用它，或联系组织管理员。可用服务商和模型取决于套餐与组织策略。


## 选择和切换模型 { #choosing-and-switching-models }

- **`/model`** 打开模型选择器，其中列出了已配置服务商的模型。选中一个模型时也可能切换当前服务商。
- **`tau -m <model>`** 或 **`tau --provider <name> -m <model>`** 可以在启动时选择模型。
- **Ctrl+P** 和 **Shift+Ctrl+P** 分别按正序和逆序循环切换*常用模型*（即你选定的收藏模型），无需打开选择器。可以通过 `/scoped-models` 建立这份列表，也可以在 `/model` 选择器中的模型上按 `Space`。在 `/scoped-models` 对话框内按 `Tab` 可切换到仅显示常用模型的视图，再按 `Enter` 即可将选中模型从列表中移除。

两个选择器都会直接从当前快照打开，无需等待服务商设置重新加载。如果后台刷新的列表漏掉了当前模型，现有运行环境仍可继续使用，但你无法在列表中重新选择该模型。即使当前模型的条目已经过期而目录又为空，选择器也可以打开。

通过 `/model`（或 Ctrl+P/Shift+Ctrl+P）作出的选择立即对本次会话生效，并会先在状态栏中预览。等你发送下一条消息，Tau 才正式保存这项选择，同时将其写入 `~/.tau/providers.json`，成为该服务商的**默认模型**。如果在发送消息前明确修改思考级别，Tau 也会为所选服务商与模型的组合记住这个级别。全新的会话因此可以恢复这两项选择。如果在发送前退出，已保存的默认值不会改变。模型预览导致的思考级别自动调整也不会被保存。以 `tau -m <model>` 或 `--thinking <level>` 启动时，所指定的值仅在本次运行中覆盖相应默认值，不会修改已保存的偏好。如需手动编辑默认值，参见[配置](../reference/configuration.md)。

在创建或刷新运行时服务商之前，Tau 会根据当前服务商已配置的模型列表验证所选模型，避免将模型错误地配给其他服务商，例如将仅限 OpenAI 公共 API 使用的模型发给独立的 `openai-codex` 订阅服务商。

如果切换前后的服务商 API 不同，Tau 会按照目标服务商的要求转换现有工具调用历史。各服务商特有的工具调用 ID 会按确定性规则转换为可跨服务商使用的格式，每次调用及其结果都使用同一转换后的 ID。为 Anthropic 转换历史记录时，Tau 还会省略其他 API 生成、无法跨服务商解读的推理签名。因此，即使已经运行过工具，也能继续当前会话，无需改写已保存的 JSONL 历史记录，也可避免因历史格式差异触发服务商校验错误。


### Claude Opus 5 { #claude-opus-5 }

Tau 通过直连的 `anthropic` 服务商支持 Anthropic 的 `claude-opus-5`。该模型拥有 100 万个 token 的上下文窗口，接受文本和图像输入，最多可生成 12.8 万个 token。每百万输入 token 收费 5 美元，每百万输出 token 收费 25 美元。Anthropic 默认启用自适应思考。Tau 将 models.dev 核实的 `low`、`medium`、`high`、`xhigh` 和 `max` 五种推理强度作为独立模式提供。

使用 `/login anthropic-api` 或 `/login anthropic-subscription` 登录，然后在 `/model` 中选择 **Claude Opus 5**。当前模型行为与可用情况见 Anthropic 的 [Claude Opus 5 指南](https://platform.claude.com/docs/en/about-claude/models/whats-new-opus-5)。


## 通过扩展注册动态服务商 { #dynamic-extension-providers }

Tau 的扩展 API 提供仅在当前进程中有效的 `DynamicProvider` 接口约定。项目持续保留第二个模拟后端，并使用仅用于测试的 Ollama 适配器，验证这一约定。与通过 `/login custom` 或 `tau setup` 创建的服务商不同，这些定义是由来源扩展及其加载代次管理的覆盖项，不会被复制到 `catalog.toml`、`providers.json`、会话或其他通用磁盘存储中。宿主使用扩展入口文件的规范路径生成稳定标识，以此确定归属，扩展的显示名称不参与判断。Tau 会在导入扩展代码前固定每个已发现扩展的标识，因此，即使符号链接改指其他目标，注册与清理权限的归属也不会改变。同名但位于不同文件中的扩展无法移除彼此的服务商。动态服务商支持休眠模型集合、深层不可变的兼容性元数据、模型快照的原子刷新、按调用方设定刷新截止时间，以及可安全重试的请求合并。身份验证可以是必需、可选或无需验证，不用虚构密钥，也不会暴露凭据来源。创建运行环境时，自定义凭据解析逻辑抛出的异常会映射为相应类别的宿主错误。如果需要密钥，Tau 仍会提示用户如何配置。

第一阶段确立了接口约定和注册机制。现在，`/local` 宿主为已注册的动态本地后端提供通用的 TUI 操作流程。动态服务商仍不会成为持久化目录条目，也不会自动用作启动失败时的后备服务商。请先配置后端，再明确选择该服务商和模型。受信任的内置 llama.cpp 服务商仅在常用模型列表中享有一项例外：Tau 可以只保存其稳定的服务商 ID 和确切的模型 ID。已卸载或过期的模型引用仍会显示为不可用，也不会触发加载或下载。用户及项目扩展提供的动态服务商无法启用这种持久化引用。参见[本地后端指南](local-inference.md)和[扩展](extensions.md#dynamic-providers)。


## 添加自定义或本地服务商 { #adding-a-custom }

任何与 OpenAI 兼容的端点都可接入，包括 llama.cpp 或 Ollama 等本地服务。最简单的交互式配置方式如下。

```text
/login custom
```

Tau 会提示你填写服务商信息，保存 API 密钥，将服务商元数据写入 `~/.tau/catalog.toml`，随即便可使用该服务商。


### 内置 llama.cpp 后端 { #built-in-llamacpp-backend }

通过与服务商无关的 `/local` 命令，可以配置 Tau 原生支持的 llama.cpp 集成。要管理下载、加载和卸载，请单独启动 llama.cpp，省略模型参数，使其进入路由模式。

```bash
llama-server --models-max 1 --parallel 1 --flash-attn auto
```

在添加针对特定硬件或模型的参数前，请先阅读[官方路由指南](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md#using-multiple-models)及下文链接的 Tau 完整指南。

然后打开 Tau，运行以下命令。

```text
/local
```

选择并确认推荐的 `llama.cpp` 后端。Tau 会自动检查已保存的端点、环境变量中的端点或默认端点。如果服务位于其他地址，请使用 **Configure**（配置）填写，还可以提供可选的 API 密钥。Tau 通过 OpenAI 兼容接口或受支持的路由器接口发现已加载模型的确切 ID，无需占位密钥或虚构的模型 ID。对于兼容的 b9688–b10595 路由器，可使用方向键浏览各模型的状态，并在明确确认后加载或卸载模型、搜索 Hugging Face GGUF 或发起服务端下载。为避免误操作，加载和下载确认框会预先选中 Cancel（取消），但不会额外标注这项默认选择。关闭 `/local` 后，服务端已开始的下载会继续进行，重新打开面板后可以明确取消。未提供密钥时不会发送 `Authorization` 请求头。已保存的密钥优先于 `LLAMA_API_KEY`。

在 TUI 或打印模式中，可以明确指定通过探测发现的 ID。

```bash
tau --provider llama.cpp --model <model-id>
tau --provider llama.cpp --model <model-id> --print "summarize this project"
```

端点配置和安全的模型快照保存在 `~/.tau/state/extensions/llama.cpp.json` 中，密钥则单独保存在凭据存储中。服务暂时不可用时，也能利用缓存的快照指定模型启动。`/local` 不会扫描端口或进程、停止外部服务或删除模型文件。有关端点优先级、Doctor 诊断、重置和故障排查，参见[完整的 llama.cpp 指南](local-inference.md)。

过去手动配置的 `llama-cpp` 服务商仍独立存在，不会自动迁移。请通过 `/local` 配置内置的 `llama.cpp` 集成。对于 Ollama 和其他 OpenAI 兼容服务，请使用下文的自定义服务商配置流程。Tau 没有随附 Ollama 后端。

通过脚本或一次性配置其他 OpenAI 兼容服务时，同样可以使用 `tau setup`。例如，Ollama 的 OpenAI 兼容端点通常位于 `http://localhost:11434/v1`。

```bash
tau --provider local \
  --base-url http://localhost:11434/v1 \
  --api-key-env LOCAL_API_KEY \
  --model qwen \
  setup
```

这会将服务商定义写入 `~/.tau/catalog.toml`，将运行时偏好写入 `~/.tau/providers.json`，并默认将其设为默认服务商。

若要复用服务商定义，可以在 `~/.tau/catalog.toml` 中添加用户级目录覆盖项。

```toml
schema_version = 1

[[providers]]
name = "local-gateway"
display_name = "Local Gateway"
kind = "openai-compatible"
base_url = "http://localhost:11434/v1"
api_key_env = "LOCAL_GATEWAY_API_KEY"
credential_name = "local-gateway"
models = ["qwen-coder"]
default_model = "qwen-coder"
docs_url = "https://example.test/local-gateway"

[providers.context_windows]
qwen-coder = 64000
```

Tau 先加载随附的 `src/tau_coding/data/catalog.toml`，然后叠加 `~/.tau/catalog.toml`。如果用户条目的 `name` 与内置服务商相同，就可以扩充或覆盖该服务商。标量字段替换内置值，`models` 合并后将用户的模型排在前面，`context_windows` 也会合并。

Tau 特意**不提供项目级** `.tau/catalog.toml`，只加载用户级的 `~/.tau/catalog.toml`。这样，克隆仓库就不会在你不知情时将服务商的 `base_url` 或凭据重定向到意外的服务。

使用下列命令运行自定义服务商。

```bash
tau --provider local-gateway
tau --provider local-gateway "summarize this project"    # TUI with an initial prompt
tau --provider local-gateway -p "summarize this project" # one-shot print mode
```

目录 TOML 文件用于保存服务商和模型的元数据，**不接受**自定义 HTTP 请求头、超时或重试设置等运行时请求选项。请将这些选项写入 `~/.tau/providers.json`。已保存的 `providers.json` 条目支持 `headers`、`timeout_seconds`、`max_retries` 和 `max_retry_delay_seconds`。完整的 JSON 和目录 TOML 结构，以及自定义模型的 `thinking_levels` 设置，见[配置](../reference/configuration.md#providers)。

!!! tip "通过 Hugging Face 组织账户结算"

    要发送 Hugging Face 计费请求头，请将服务商定义保留在目录中，并将请求头添加到 `~/.tau/providers.json` 中对应服务商的偏好设置里。

    ```json
    {
      "default_provider": "huggingface",
      "provider_preferences": {
        "huggingface": {
          "default_model": "openai/gpt-oss-120b",
          "headers": { "X-HF-Bill-To": "my-org" },
          "thinking_defaults": { "openai/gpt-oss-120b": "low" },
          "timeout_seconds": 60,
          "max_retries": 2,
          "max_retry_delay_seconds": 1
        }
      },
      "scoped_models": []
    }
    ```


## Tau 如何查找凭据 { #how-credentials-are-resolved }

对于指定服务商，Tau 首先查找 `~/.tau/credentials.json` 中已保存的凭据，其次查看该服务商的 `api_key_env` 指定的环境变量。OAuth 凭据会在请求前即时刷新，新凭据会以原子方式保存。对于内置服务商，请使用 `/login`。对于与 OpenAI 兼容的自定义服务商，请使用 `/login custom`。
