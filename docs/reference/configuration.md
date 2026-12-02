---
title: "配置与文件"
original_url: https://twotimespi.dev/reference/configuration/
---

# 配置与文件

本页列出 Tau 保存状态的位置和各类配置文件的格式。

Tau 将持久状态保存在用户主目录下的 `~/.tau/` 中，并从工作目录读取项目级资源。下文说明这些文件分别放在哪里、应该怎样填写。


## Tau 的用户目录 { #tau-home }

默认情况下，Tau 将用户级配置和状态保存在 `~/.tau/`。可以通过 `TAU_HOME` 为一次调用指定其他目录，也可以在 shell 配置中设置它：

```bash
TAU_HOME="$HOME/.tau-personal" tau
```

如果指定了非空值，那么在可选的 `~` 展开后，它必须是绝对路径。未设置或取值为空时，仍使用默认的 `~/.tau`。Tau 不会自行替换值中的变量，请像示例那样让 shell 展开 `$HOME`。如果路径含有符号链接，Tau 会保留该路径。

文档中以 `~/.tau/...` 表示的所有 Tau 用户级路径都跟随 `TAU_HOME`，包括凭据、会话、服务商偏好、设置、信任决定、扩展、日志、本地后端状态，以及模型和更新缓存。此设置不会迁移 `~/.agents`、项目级 `.tau`/`.agents` 资源、显式指定的扩展路径或通过环境变量提供的凭据。它划分应用配置环境，不提供安全沙箱。嵌入 Tau 的应用如果显式传入 `TauPaths`，则始终使用传入的路径。

如果某个配置环境要保存 OAuth 凭据，请在登录前以私有权限创建相应目录：

```bash
# POSIX shells
install -d -m 700 "$HOME/.tau-personal" "$HOME/.tau-work"
```

在 Windows 上也应先创建目录。如果其他本机用户可以读取你的配置目录，请用系统的访问控制工具调整权限。在 PowerShell 中，可先用 `$env:TAU_HOME = "$HOME\.tau-personal"` 为当前进程选择目录，再启动 `tau`。

```text
<tau-home>/              # ~/.tau unless TAU_HOME is set
├── catalog.toml        # optional provider/model catalog overlay
├── providers.json      # provider/model preferences
├── models-store.json   # refreshed models.dev catalog cache
├── codex-models-store.json # account-scoped Codex model snapshot
├── credentials.json    # saved API keys / OAuth tokens (0600, atomic writes)
├── state/extensions/    # built-in integration state, including llama.cpp
├── settings.json       # general settings (trust default, shell prefix)
├── trust.json          # versioned project-input trust decisions
├── tui.json            # TUI theme, keybindings, and layout
├── sessions/           # saved sessions, per project
├── skills/             # user-level skills
├── prompts/            # user-level prompt templates
├── themes/             # user-level TUI themes
├── SYSTEM.md           # optional replacement system-prompt base
├── APPEND_SYSTEM.md    # optional appended system-prompt instructions
├── AGENTS.md           # global project instructions
└── logs/               # diagnostics
```

Tau 也会读取用户级 `.agents` 资源，包括 `~/.agents/skills/`、`~/.agents/prompts/` 和 `~/.agents/AGENTS.md`。

`settings.json` 可以设置 `"defaultProjectTrust": "ask" | "always" | "never"`。这是用户的全局设置，项目不能自行选择信任策略。默认值为 `ask`。交互模式下，`ask` 会打开信任确认对话框。无界面模式下，`ask` 则按拒绝处理。Tau 以原子方式管理 `trust.json`，请勿添加相对路径或未知字段。详见[项目信任](https://twotimespi.dev/guides/project-trust/)。

启动时的更新检查会把最近一次 PyPI 结果缓存到 `~/.tau/cache/update-check.json`，最多每天刷新一次。如果检查失败，例如网络离线，会在一小时后重试。设置 `TAU_NO_UPDATE_CHECK=1` 可以关闭检查。设置了 `CI` 时，Tau 也会跳过检查。

`models-store.json` 用于缓存比内置快照更新、且经过 ETag 重新验证的 models.dev 目录。`/model` 会在后台刷新，最多每四小时一次。`tau update --models` 可强制重新验证。设置 `TAU_OFFLINE=1` 可关闭模型目录的网络访问。加载缓存后，仍会应用用户在 `catalog.toml` 中的覆盖配置。

`codex-models-store.json` 只保存解析后的模型元数据和当前 Codex 账户 ID。Tau 在启动时加载，并在打开 `/model` 或 `/scoped-models` 时刷新。其他账户的快照会被忽略。该文件不包含 OAuth 令牌。


## 系统提示词文件 { #system-prompt-files }

Tau 可以使用自己的 Markdown 配置文件，替换或扩充自动生成的系统提示词。

```text
~/.tau/SYSTEM.md                 # user replacement
~/.tau/APPEND_SYSTEM.md          # user append
<project>/.tau/SYSTEM.md         # project replacement
<project>/.tau/APPEND_SYSTEM.md  # project append
```

基础提示词只采用优先级最高的一项，依次是显式命令行输入、项目级 `SYSTEM.md`、用户级 `SYSTEM.md`。追加内容则逐项叠加，先加入用户级 `APPEND_SYSTEM.md`，再加入项目级 `APPEND_SYSTEM.md`，最后按命令行顺序加入每一项 `--append-system-prompt`。基础提示词被替换后，仍会附上所有追加文本、项目指令、符合条件的技能、当前日期和工作目录。空文件也是有效输入。

添加、修改或移除文件后，运行 `/reload`。Tau 会为下一次模型请求重新构建提示词，且不会把它写入会话历史。`/session` 的资源诊断会列出采用了哪些追加文件，以及哪些替换文件被采用、被更高优先级文件遮盖或被命令行覆盖。若选中的文件无法检查或无法按 UTF-8 解码，启动或重新加载会停止，不会悄悄改用另一份文件。

系统提示词文件是 Tau 专用配置，Tau 不从 `.agents` 查找它们。目标工作目录获得信任后才加载项目级文件。即使拒绝项目输入，用户级文件和显式命令行值仍然可用。信任机制只决定是否加载输入，并不隔离其影响。受信任的提示词文件可以替换或扩充模型最高优先级的指令，请先检查其内容。


## 网络代理 { #network-proxies }

Tau 通过 `httpx` 发送服务商请求、刷新 OAuth 令牌和执行启动更新检查，因此会遵循 `HTTP_PROXY`、`HTTPS_PROXY`、`ALL_PROXY` 和 `NO_PROXY` 等标准代理环境变量。

基础安装已支持 SOCKS 代理。可以明确指定协议时，请采用以下形式：

```bash
export ALL_PROXY=socks5://127.0.0.1:1080
# or, when proxy-side DNS resolution is required:
export ALL_PROXY=socks5h://127.0.0.1:1080
```

有些系统和工具会在环境变量中使用通用的 `socks://`。Tau 也接受这种写法。由于 `httpx` 无法直接识别通用协议，Tau 会在创建自己的 HTTP 客户端之前把 `socks://...` 规范化为 `socks5://...`。

对于使用企业代理、VPN、本地隧道，或有隐私保护和网络路由设置的用户，这一步很重要。缺少 SOCKS 支持或地址规范化时，Tau 可能尚未向模型发出 API 请求就报错，例如 `Unknown scheme for proxy URL URL('socks://...')`。


## 服务商 { #providers }

Tau 分别存储服务商元数据和运行时偏好。

- `src/tau_coding/data/catalog.toml` 随 Tau 分发，包含内置的服务商和模型目录。
- 可以通过 `~/.tau/catalog.toml` 添加个人服务商或覆盖内置配置。
- `~/.tau/providers.json` 保存运行时偏好，包括默认服务商、默认模型、快捷切换模型范围、请求头、超时和重试设置。交互式 `/model` 选择先进入预览状态，在发送下一条消息、正式采用该选择时，Tau 会自动更新默认模型。

内置 llama.cpp 后端只在 `~/.tau/state/extensions/llama.cpp.json` 中保存规范化的端点和服务端报告的安全模型快照。可选凭据留在 `credentials.json` 或 `LLAMA_API_KEY` 中。动态生成的 llama.cpp 服务商定义不会写入 `catalog.toml` 或 `providers.json`。`providers.json` 中用于快捷切换的 llama.cpp 条目仅保存稳定的 `llama.cpp` 服务商 ID 和精确的模型 ID。过时条目不会使模型变为可用，也不会触发路由器操作。搜索 Hugging Face GGUF 时，Tau 会读取 `HF_TOKEN` 或标准 Hugging Face 令牌文件，不保存该令牌，也不将它转发给 llama.cpp 服务器。独立运行的服务器要下载受限模型，需自行配置 `HF_TOKEN`。见[本地推理指南](../guides/local-inference.md)。

Tau 只从用户级 `~/.tau/catalog.toml` 读取目录覆盖配置，没有项目级 `.tau/catalog.toml`。因此，单纯克隆仓库不会在你不知情时把服务商的 `base_url` 或凭据指向意料之外的服务。


### 服务商目录的覆盖配置 { #provider-catalog-overlays }

可以在 `~/.tau/catalog.toml` 中添加可重复使用的自定义服务商定义。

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

目录条目的 `kind` 可取 `openai-compatible`、`anthropic` 或 `openai-codex`。对于大多数自定义服务，可以从 `openai-compatible` 开始。

用户条目与内置服务商的 `name` 相同时，只需填写要覆盖的部分。标量字段直接替换内置值。合并 `models` 时用户模型排在前面，`context_windows` 也会合并。服务商级 `compat` 按键合并。模型元数据按模型合并，其中 `headers`、`compat` 和 `thinking_level_map` 这三个映射按键合并，其他元数据字段（包括整个 `cost_tiers` 数组）直接替换内置值。模型级 `compat` 优先于服务商级设置，因此即使覆盖了服务商配置，内置的模型级值仍然生效。要修改它，请在模型级覆盖。

`removed_models` 用于累加某个服务商明确移除的模型。Tau 在其他合并全部完成后应用它，清除模型列表、元数据、上下文窗口、思考配置和默认设置中对该模型的引用。因此，即使旧的用户覆盖配置仍含有某个模型，随 Tau 分发的移除记录也能防止它重新出现在曾经误列该模型的服务商下。此操作不影响其他服务商名下相同的模型 ID。


### OpenAI 提示词缓存兼容性选项 { #openai-prompt-cache-compat-keys }

Tau 默认只为 `api.openai.com` 和专用 Codex OAuth 服务商启用 OpenAI 缓存亲和性，以便同一会话继续使用已有缓存。兼容 OpenAI 的网关可按服务商或模型显式启用。

| 配置键 | 效果 |
| --- | --- |
| `supportsPromptCacheKey` | 在请求体中发送从会话派生的稳定 `prompt_cache_key` 字段。 |
| `sendSessionAffinityHeaders` | 按 `sessionAffinityFormat` 指定的格式发送会话亲和性请求头。 |
| `sessionAffinityFormat` | `openai` 发送 `session_id`，`openrouter` 发送 `x-session-id`。 |

默认情况下，未知网关沿用原有请求格式。只应启用目标服务文档明确支持的字段。Codex 使用自己专用的 `session-id` 请求头映射，不读取这些 OpenAI 兼容性设置。


### Anthropic 提示词缓存兼容性选项 { #anthropic-prompt-cache-compat-keys }

使用 `anthropic-messages` API 的服务商接受三个 `compat` 布尔值，用于控制提示词缓存。三项默认启用，但有一个例外：如果基础 URL 的主机不是 `api.anthropic.com`，Tau 默认判定其不支持 `cache_control`，因为有些服务商只是通过网关提供 Anthropic 协议。

| 配置键 | 设为 `false` 时的效果 |
| --- | --- |
| `supportsCacheControl` | 移除所有缓存断点，请求内容与未开启缓存时逐字节相同。 |
| `supportsLongCacheRetention` | 将一小时的缓存有效期（TTL）缩短为默认的五分钟。 |
| `supportsCacheControlOnTools` | 只移除工具 schema 上的缓存断点。 |

可以按服务商或模型设置这些值。例如，要让 Claude 订阅停止请求一小时缓存，可以这样配置：

```toml
schema_version = 1
[[providers]]
name = "anthropic"
compat = { supportsLongCacheRetention = false }
```

如果指定了 `thinking_levels`，思考相关字段（`thinking_levels`、`thinking_models`、`thinking_default` 和 `thinking_parameter`）会作为一组一起替换。

`catalog.toml` 不存储自定义 HTTP 请求头、超时或重试等运行时请求选项。这些设置应放在 `~/.tau/providers.json` 内对应的服务商条目中。

目录文件无效时，Tau 会直接报错。以下情况会被拒绝：未知键、必填字符串为空、模型名为空、不支持的服务商类型、默认模型未列入 `models`、`thinking_models` 或 `context_windows` 引用了未知模型，以及上下文窗口值不是正整数。

模型元数据可以保留向后兼容的单档费率 `cost`，也可以通过有序的 `cost_tiers` 提供随输入长度变化的分档费率。

```toml
[providers.model_metadata."long-context-model"]
cost = { input = 0.3, output = 1.2, cacheRead = 0.06, cacheWrite = 0 }
cost_tiers = [
  { max_input_tokens = 512000, input = 0.3, output = 1.2, cacheRead = 0.06, cacheWrite = 0 },
  { input = 0.6, output = 2.4, cacheRead = 0.12, cacheWrite = 0 },
]
```

每档包含其上限值，各档上限必须严格递增。最后一档必须省去 `max_input_tokens`，使所有有效输入长度都有对应费率。支持分档的调用方应选择第一个能涵盖当前输入 token 数的档位，旧版调用方仍将 `cost` 当作基础费率。

所有费率都按每百万 token 计。`cacheWrite` 为五分钟缓存的写入费率。条目还可用 `cacheWrite1h` 指定 Anthropic 一小时 TTL 缓存的写入费率，Anthropic 对该档收费更高。未设置 `cacheWrite1h` 时，一小时缓存写入沿用 `cacheWrite` 费率。


### 服务商偏好 { #provider-preferences }

服务商偏好保存在 `~/.tau/providers.json` 中。

```json
{
  "schema_version": 2,
  "default_provider": "local-gateway",
  "provider_preferences": {
    "local-gateway": {
      "default_model": "qwen-coder",
      "headers": { "X-Provider-Header": "value" },
      "thinking_defaults": { "qwen-coder": "low" },
      "timeout_seconds": 120,
      "max_retries": 2,
      "max_retry_delay_seconds": 0.5
    }
  },
  "scoped_models": [
    { "provider": "local-gateway", "model": "qwen-coder" }
  ]
}
```

- `provider_preferences` 的键必须对应于生效目录中的服务商。生效目录由 `src/tau_coding/data/catalog.toml` 与 `~/.tau/catalog.toml` 合并而成。
- `headers` 可选，键和值均为字符串。例如，若 Hugging Face 按组织计费，可在 `huggingface` 的偏好中设置 `"headers": { "X-HF-Bill-To": "my-org" }`。`thinking_defaults` 按模型记住新会话首选的思考级别。用户显式预览思考设置后，发送一条消息才会让 Tau 提交选择并更新偏好。未发送的选择、为兼容模型而自动调整的级别，以及 `--thinking` 临时覆盖值都不会更新它。恢复会话时仍使用会话自己的历史。内置 `huggingface` 偏好还接受 `"inference_providers": { "zai-org/GLM-5.2": "deepinfra" }`。键必须是已配置的模型，值必须是 Hugging Face 公布的、明确指向某家推理服务商的后缀，不能填 `fastest`、`cheapest` 或 `preferred` 这类路由策略。Tau 将选定后缀作为固定路由写入新会话的元数据，恢复时继续沿用。只有实际发送的模型名带后缀，平时使用的模型标识和目录元数据都不带后缀。若无偏好，Tau 从自动模式启动，每次请求都发送不带后缀的模型 ID。Tau 会记下每次响应的 `x-inference-provider` 以供诊断。`/session` 将最近一次的值标为“上次观测到的服务商”，不把它当作固定路由。恢复自动模式的会话时，会忽略旧版黏性路由机制保存的路由。显式配置的固定路由保持有效。可用外部扩展 [`tau-huggingface`](https://github.com/alejandro-ao/tau-huggingface) 修改当前会话的路由。克隆扩展，执行 `tau -e ./tau-huggingface` 启动，再使用 `/hf route`。`timeout_seconds` 默认为 `60`，必须大于 0。`max_retries` 默认为 `2`，`max_retry_delay_seconds` 默认为 `1`，两者均须大于等于 0。重试适用于暂时性 HTTP 状态（`408`、`409`、`425`、`429`、`5xx`）、传输错误，以及 HTTP 响应虽为 200、却在 SSE 流内出现的暂时性错误。Anthropic 遇到 `api_error`、`overloaded_error` 和 `rate_limit_error` 时会重试，OpenAI Codex 遇到 `server_is_overloaded` 等暂时性事件时会重试。一旦已收到部分内容，后续的流内错误就会终止请求，以免重复输出或重复调用工具。如果旧会话已有 Hugging Face 路由，却早于路由模式元数据的引入，Tau 会把它视为固定路由，以免升级覆盖用户可能做过的显式选择。
- API 密钥和 OAuth 凭据**另存于** `~/.tau/credentials.json`。该文件是私有的，内容未加密。OAuth 对象可包含 GitHub Enterprise 域名等服务商元数据，并会自动刷新。Tau 先查找已存凭据，再查找 `api_key_env` 指定的环境变量。
- 选定的模型必须在该服务商的 `models` 列表中。自定义模型或本地模型应先加入 `models`，然后才能设为默认值、由 CLI/TUI 选取，或加入快捷切换范围。
- `scoped_models` 是通过 **Ctrl+P** 向前、**Shift+Ctrl+P** 向后循环切换的常用模型列表。
- `providers.json` 使用 `schema_version: 2`，只保存偏好。模型列表、上下文窗口、传输方式、元数据和思考支持等能力信息始终取自当前生效的目录。
- 旧版 `providers.json` 如果包含完整的 `providers` 条目，会在首次加载时自动迁移。Tau 将原文件保留为 `providers.json.bak`，把自定义服务商定义移到 `~/.tau/catalog.toml`，再根据当前目录重建内置服务商，同时保留可安全沿用的偏好。这样，升级前保存的模型或思考元数据就不会遮盖新版本添加的能力。
- 为兼容不同版本，Tau 会忽略未知的偏好字段，但会拒绝不支持的 `schema_version`，以免按错误格式重写文件。
- 自定义模型在 `catalog.toml` 中通过 `thinking_levels`、`thinking_default`、`thinking_models` 和 `thinking_parameter` 声明思考支持。`thinking_parameter` 可取 `"reasoning_effort"`、`"reasoning.effort"` 或 `"anthropic.thinking"`。

在 `/login`、`/model` 或快捷切换模型发生变更后，Tau 在写入前会重新读取文件，只更新这次请求的内容，以原子方式写入，并保留一份 `.bak` 备份。

使用方法见[服务商与模型](../guides/providers-and-models.md)。


## Shell 设置 { #shell-settings }

Tau 在**非交互式** shell 中执行命令，无论是你在终端输入的 `! gst`、`!! ll`，还是智能体的 `bash` 工具。非交互式 shell 不会从 `~/.zshrc` 或 `~/.bashrc` 加载你的别名。为避免读取其中的令牌或触发副作用，Tau 也不会自行读取这些文件。

要启用自己的别名，可以在 `~/.tau/settings.json` 中设置 `shellCommandPrefix`，显式加载一个专供 Tau 使用的小型别名文件。

```bash
# ~/.tau/shell-aliases.bash
alias gst='git status'
alias ga='git add'
alias gc='git commit'
```

```json
{
  "shellCommandPrefix": "shopt -s expand_aliases\nsource ~/.tau/shell-aliases.bash"
}
```

随后新建会话，试试 `! gst`。使用时有以下几点需要留意：

- 命令按 bash 风格非交互执行，请使用兼容 POSIX/bash 的别名。仅 zsh 支持的语法、函数或交互式启动逻辑可能无法使用。
- 修改 `settings.json` 只影响**新会话**。正在运行的会话继续使用启动时的命令前缀。
- 也支持蛇形命名的键 `shell_command_prefix`。
- 为兼容较新的 Tau 版本，未知字段会被忽略，已识别的字段仍会严格校验。


## TUI 设置 { #tui-settings }

内置前端从可选文件 `~/.tau/tui.json` 读取设置。

```json
{
  "theme": "high-contrast",
  "sidebar_position": "right",
  "turn_notification": "desktop",
  "keybindings": {
    "cancel": "escape",
    "command_palette": "ctrl+k",
    "session_picker": "ctrl+r",
    "queue_follow_up": "alt+enter",
    "insert_newline": "shift+enter",
    "accept_completion": "tab",
    "completion_next": "down",
    "completion_previous": "up",
    "thinking_cycle": "shift+tab",
    "model_cycle": "ctrl+p",
    "model_cycle_reverse": "ctrl+shift+p",
    "toggle_thinking": "ctrl+t",
    "toggle_tool_results": "ctrl+o",
    "copy_message": "ctrl+c",
    "quit": "ctrl+d"
  }
}
```

内置主题为 `tau-dark`（默认）、`tau-light` 和 `high-contrast`。自定义主题是保存在 `~/.tau/themes/` 或项目 `.tau/themes/` 下的 JSON 文件，详见[主题](../guides/themes.md)。用 `/theme` 选择主题。Textual 自带的主题选择器也使用同一组 Tau 主题，并写入同一个 `theme` 设置。如果找不到已配置的主题，Tau 会在启动时提示，临时使用 `tau-dark` 并保留原设置。按键使用 Textual 语法，省略的键沿用默认值。Tau 忽略未知设置和快捷键名称，使旧版本仍能用新版本生成的 `tui.json` 启动。已识别的设置仍严格校验，无效值、空键和重复分配都会被拒绝。

- `sidebar_position` 接受 `"right"`（默认）、`"left"` 或 `"off"`，控制会话元数据侧栏的位置。`"off"` 会完全隐藏侧栏，提示词下方的精简会话信息行仍然可用。TUI 运行期间，`/sidebar` 可以临时切换侧栏显示状态，不写回设置。若配置为 `"off"`，临时显示时会出现在默认的右侧，重启后重新遵循保存的设置。
- `turn_notification` 接受 `"desktop"`（默认）、`"bell"` 或 `"off"`。当 Tau 所在的终端失去焦点且智能体完全空闲时，`"desktop"` 会为 Ghostty、iTerm2 和 MinTTY 选择 OSC 9，为 Kitty 选择 OSC 99 协议。遇到未知终端时则不发送控制序列，以免不兼容。`"bell"` 显式发送标准终端响铃（BEL），终端可据此标记标签页或提醒用户。是否发声取决于终端设置。桌面通知也可以使用操作系统配置的提示音。Tau 拥有焦点时不发送通知。

完整列表见[键盘快捷键](keybindings.md)。


## 会话 { #sessions }

```text
~/.tau/sessions/<cleaned-path>-<short-hash>/
```

每个工作目录有自己的子目录。对话记录以只追加的 JSONL 保存消息和状态变化。在文件顺序中，最后一个不属于旧版 `leaf` 记录的条目，就是当前会话树的末端。旧的 `leaf` 记录仍可读取，但不参与定位。单个条目的书签由只追加的 `label` 变更记录表示，包含 `target_id` 和可选的 `label`。每个目标以最近一次变更为准。`null` 或空值表示移除书签。会话显示名称仍存为 `session_info.title`。元数据按项目建立索引。详见[会话管理](../guides/sessions.md)。


## 技能、提示词与项目上下文 { #skills-prompts }

资源按顺序发现，后发现的可以覆盖先前的配置。先处理用户级 `~/.tau` 和 `~/.agents`，再处理项目级 `.tau` 和 `.agents`。查找 `AGENTS.md` 时，从项目根目录逐层向下查到当前目录。详见[技能与提示词模板](../guides/skills-and-prompts.md)和[项目指令](../guides/project-instructions.md)。


## 上下文 { #context }

`/session` 显示粗略的上下文用量及其明细。用量接近“模型上下文窗口减去预留空间”时，会自动压缩。可通过 `--auto-compact-threshold` 为单次运行覆盖阈值。详见[上下文管理](../guides/context.md)。
