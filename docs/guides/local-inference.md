---
title: "本地推理"
original_url: https://twotimespi.dev/guides/local-inference/
---

# 使用 llama.cpp 进行本地推理

通过 `/local` 配置 Tau 内置的 llama.cpp 后端。

Tau 随附 llama.cpp 集成，作为受信任的隐藏式内置本地后端。统一入口是与服务商无关的 `/local`，没有 `/llama` 或 `/llama-cpp` 命令。内置服务商的 ID 是 `llama.cpp`，与早期用户在目录中自行创建的 `llama-cpp` 服务商不同。


## 启动 llama.cpp { #start-llamacpp }

请按照官方的[服务端快速入门](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md#quick-start)单独安装 llama.cpp。要在 `/local` 中管理模型的下载、加载和卸载，Tau 推荐使用[路由模式](https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md#using-multiple-models)。启动服务时**不要传入模型参数**。下面这组较为保守的单用户配置只让一个模型和一个推理槽位常驻内存。

```bash
llama-server \
  --models-max 1 \
  --parallel 1 \
  --flash-attn auto
```

有些安装版本将相同的入口命名为 `llama serve`。直接运行 `llama-server` 也可以，但默认配置允许最多加载四个模型，并自动选择槽位数。单模型服务同样支持推理，只是没有路由管理接口。

```bash
llama-server -hf <tool-capable-gguf>
```

没有一条命令适合所有设备。如果只有你一人通过 Tau 交互，设备有足够的统一内存或显存，且模型支持 65,536 个 token 的上下文，请在确认内存足够后再采用以下长上下文配置。

```bash
llama-server \
  --models-max 1 \
  --parallel 1 \
  --ctx-size 65536 \
  --flash-attn on \
  --cache-type-k q8_0 \
  --cache-type-v q8_0
```

- `--models-max 1` 限制同时加载的模型数，已经下载到磁盘的模型数量不受限制。
- `--parallel 1` 让一个请求独享上下文和 KV 缓存，无需为并发槽位额外占用内存。
- 与默认的 `f16` 相比，`q8_0` 的 KV 缓存占用更少内存，同时比更低位宽的缓存保留更多精度。
- `--ctx-size 65536` 仍可能超出硬件或模型的限制。加载失败时，优先调低这个值。
- `--flash-attn auto` 适用于不同后端。只有后端明确支持时才强制设为 `on`。

采样和推理选项会改变模型行为，是否合适取决于模型。`--min-p 0` 会禁用 llama.cpp 默认的 min-p 采样器。只有聊天模板支持时，才应使用 `--reasoning-effort medium`（较早版本使用等效的 template-kwargs 设置）和 `--reasoning-preserve`。请先查看模型卡片并运行 `/local` → Doctor（诊断），再决定哪些参数适用。

默认端点为 `http://127.0.0.1:8080`。Tau 不会安装、启动、停止或扫描查找 llama.cpp。使用期间，请保持服务运行。在兼容的路由模式下，Tau 可以依照你的明确选择，请求这个独立运行的服务下载指定的 Hugging Face 模型。模型文件的写入和删除均不由 Tau 执行。


## 配置 `/local` { #configure-local }

启动 Tau，输入以下命令。

```text
/local
```

选择推荐的 `llama.cpp` 后端并确认，即使列表里只有它一个。Tau 会立即探测已保存的端点、`LLAMA_BASE_URL` 或默认地址 `http://127.0.0.1:8080`。如果服务运行在其他地址，使用 **Configure**（配置）填写 URL（可以带或不带 `/v1`），需要时还可填写 API 密钥。Tau 只探测最终生效的这一个端点，不会扫描端口、进程或本地网络。

端点按以下优先顺序确定。

1. 通过 **Configure** 提交的 URL。
2. 已保存的端点。
3. 当前进程的 `LLAMA_BASE_URL`。
4. 提供的默认地址 `http://127.0.0.1:8080`。

打开已确认的后端即会触发探测。探测默认地址后，发现的模型可在当前 Tau 进程中使用。要保存端点以便下次使用，请通过 **Configure** 配置。探测成功后直接采用 `/v1/models` 返回的确切 ID，无需虚构模型 ID。


### 身份验证 { #authentication }

可以用以下方式提供可选的密钥。

- 在 `/local` 的保密输入框中填写密钥，Tau 会将其保存到 `~/.tau/credentials.json`。
- 如果只想通过环境变量配置，设置 `LLAMA_API_KEY`。
- 如果服务不要求身份验证，两处都留空即可。

已保存的密钥优先于 `LLAMA_API_KEY`。没有密钥时，Tau 不发送 `Authorization` 请求头。密钥不会写入 llama.cpp 状态文件、会话、导出文件或诊断信息。参见[项目信任与安全](https://twotimespi.dev/guides/project-trust/#security-boundary)。


## 选择模型 { #choose-a-model }

配置完成后，`/model` 会显示服务返回的模型 ID 和显示名称。运行脚本或开启新的 TUI 会话时，可以在启动命令中明确指定模型。

```bash
tau --provider llama.cpp --model <model-id>
tau --provider llama.cpp --model <model-id> --print "summarize this project"
```

打印模式和 TUI 都会先加载内置服务商，再验证你指定的模型。如果服务暂时不可用，先前保存的安全快照也可让指定了模型的启动流程继续进行。有多个模型可用时，无界面启动要求通过 `--model` 提供确切 ID，Tau 不会擅自改选其他模型。本地推理也不会自动充当所有服务商的后备选项。

能否输入图像取决于服务报告的能力。如果模型的 `/v1/models` 条目在 `architecture.input_modalities` 中列出了 `image`，Tau 就可以将图像传给它，例如读取工具取得的图像。使用视觉投影器（`--mmproj`）启动 llama.cpp 时，它会报告这项能力。即使服务报告支持 `audio` 或 `video`，Tau 也会忽略这两项，因为它不会发送音频或视频。对未在 `/v1/models` 中报告有效输入类型的旧版单模型服务，Tau 会检查 `/props.modalities.vision`。如果两处都没有报告可用能力，Tau 会将模型视为纯文本模型。此时可以在 [`catalog.toml`](providers-and-models.md) 中添加条目，声明它支持图像输入。

集成使用的安全快照保存在 `~/.tau/state/extensions/llama.cpp.json`。其中只包含规范化的端点、所选模型的引用、允许记录的模型元数据和时间戳。该文件含有版本信息，读写受锁保护，采用原子替换，并有私有访问权限。动态服务商定义不会被复制到 `catalog.toml` 或 `providers.json`。


## 在路由模式下管理模型 { #router-model-management }

当前版本的 `llama-server` 在未指定模型时会以路由模式启动。只有当 `/props` 将服务标识为路由器，且其 `build_info` 落在经过测试的 **b9688–b10595** 范围内时，Tau 才启用管理功能。对于未知版本、更早或更新的构建，Tau 只通过 `/v1/models` 发现模型。你仍可运行推理，Tau 不会发送改变路由器状态的请求。单模型服务也依然受到完整支持。

自动探测或 Refresh（刷新）确认路由器兼容后，`/local` 会在单独的模型区域列出服务端返回的状态，包括已加载、休眠、未加载、加载中、下载中、失败以及未知。另一个操作区域提供 Hugging Face 搜索和下载、配置、刷新、Doctor 诊断以及重置。方向键可以在区域内和区域之间移动，Tab 可直接在两个区域之间切换。只有当前聚焦的区域会显示 `focused` 标记、强调色边框和高亮行，方便你确认按 Enter 将执行什么。只有已加载或休眠中的模型才会出现在 `/model` 中。路由模型处于 `unloaded` 状态时会标记为 **available to load**（可加载）。选中它并按 Enter 可查看加载确认提示。在已加载或休眠的模型行按 Enter，还可以选择使用或卸载。每项操作都需要明确选择。

- 确认加载一个未加载的模型后，Tau 会等待，直到刷新的路由器状态显示模型已加载或正在休眠。如果还有其他模型处于活动状态，你可以选择保留或卸载它们。Tau 不会替共享路由器作决定。为避免误操作，确认框默认选中 Cancel（取消），但不会将它标作推荐项。
- **Unload model**（卸载模型）会要求你针对所选模型进行确认。
- **Search Hugging Face models…**（搜索 Hugging Face 模型）接受模型 ID 或搜索词，随后打开可用方向键浏览的仓库和量化版本列表，并显示访问限制和已知文件大小。`Q4_K_M` 的推荐标记仅用于界面显示，不会写入持久保存的模型元数据。
- **Download an exact Hugging Face model…**（按确切 ID 下载 Hugging Face 模型）接受 `owner/repository[:quantization]`。无论通过搜索还是精确 ID 选中模型，在请求服务端下载之前，都会出现单独的确认框，列出所选模型及其已知大小。传输期间，`/local` 会显示通栏的块状进度条、已传输字节数和剩余字节数。关闭 `/local` 只会断开进度显示，llama.cpp 的传输仍会继续。重新打开后，Tau 会刷新服务状态、接入最新的字节进度，并提供 **Cancel active download…**（取消当前下载），供你明确终止下载。下载完成后，旧的传输状态文字和进度条会消失，模型会立即显示为 **available to load**（可加载）。

进度监控有时限，也可以明确取消。llama.cpp 文档将 `/models/unload` 指定为取消加载或下载的接口，因此 Tau 会调用它并刷新状态。如果超时或断开连接，Tau 会尽可能刷新状态，不会重发中断的 POST 请求。请先检查状态，再决定是否手动重试。只有向你展示操作选项并由你作出决定后，Tau 才会恢复、卸载、下载或删除模型。


### Hugging Face 令牌与受限仓库 { #hugging-face-tokens-and-gated-repositories }

Tau 仅在向 Hugging Face 发出**搜索或查询详情**请求时使用 `HF_TOKEN`、`$HF_HOME/token` 或 Hugging Face 的标准令牌文件。Tau 不会保存此令牌、将其复制到集成状态中，也不会转发给 llama.cpp。使用受限仓库前，需要在 `huggingface.co` 上接受其条款。

真正执行下载的是独立运行的 llama.cpp 服务，因此其进程也需要在自己的环境中设置具有相应权限的 `HF_TOKEN`。在 Tau 中搜索成功并不能证明服务端也有权限下载受限模型。


## 将 llama.cpp 模型加入常用列表 { #scoped-llamacpp-models }

可以通过 `/scoped-models` 将已加载或休眠的 llama.cpp 模型加入或移出常用列表，之后就可以像其他常用模型一样，在 `/model` 中选择或通过快捷键循环切换。Tau 只会持久保存 `{provider: "llama.cpp", model: "<exact-id>"}`。动态服务商定义、端点、凭据和元数据均不会写入 `providers.json`。

如果其他客户端卸载了该模型，它在常用列表中的条目仍然可见，但会标记为 **unavailable**（不可用）。这类条目不会触发操作，尝试选择它或循环切换到它都不会凭空创建模型、联系 Hugging Face 或触发路由器加载和下载。可以通过 `/scoped-models` 将它移除，也可以在 `/local` 中明确加载该模型，然后选择 Refresh。


## 查看状态与使用 Doctor 诊断 { #status-and-doctor }

`/local` 提供状态查看和刷新功能。刷新会以原子方式发布一份完整的模型快照。服务暂时中断时，Tau 会保留上一次的安全快照，并将其标记为过期，不会移除当前服务商或阻塞其他服务商。如果服务不再报告当前模型，Tau 会保持现有运行环境可用，并将快照标记为过期。原模型重新出现后，需要你明确作出选择，Tau 不会自动提供替代模型。

Doctor 诊断需要手动启动。它会报告端点是否可达、能否发现模型、流式传输是否正常、服务是否接受工具模式定义，以及是否观察到模型发出工具调用。如果模型可以流式响应，却没有调用探测工具，Doctor 会提示兼容性问题，而不会把它判为连接失败。无法调用工具时，请使用支持工具调用的指令模型，并按服务要求配置聊天模板选项。


## 重置 { #reset }

重置只会移除 Tau 的 llama.cpp 集成设置和安全快照，不会停止外部服务或删除模型文件。重置设置和删除已保存的凭据是两个独立操作。只有单独确认删除凭据并执行成功后，已保存的凭据才会被移除。


## 故障排查 { #troubleshooting }

- **连接被拒绝或超时。** 启动 `llama-server`，核对 URL，再选择 `/local` → Refresh。Tau 不会自行查找其他端口。
- **HTTP 401/403。** 在 `/local` 中填写服务配置的密钥，或设置 `LLAMA_API_KEY`。已保存的密钥优先于环境变量。
- **显示正在加载。** 等待 llama.cpp 完成加载，然后刷新。
- **下载时出现 `model limit reached`。** 共享路由器拒绝了请求。检查 `/local`，确定要释放资源时再卸载其他模型，或者稍后重试。Tau 会刷新状态，并显示路由器返回的原始拒绝消息。
- **`/v1/models` 格式错误或结果为空。** 检查服务响应以及模型加载状态。Tau 不会自行构造 ID 或元数据。
- **打印模式报告模型不可用。** 先配置 `/local`，然后传入 `--provider llama.cpp`，并用 `--model` 指定探测所得的确切 ID。缓存的快照可以在离线时使用，首次显式指定一个模型则需要先完成探测。
- **模型没有调用工具。** 运行 Doctor。即使流式传输正常，模型的 GGUF 聊天模板也可能不支持工具。请使用支持工具的指令模型 GGUF，并检查 llama.cpp 的模板及服务器启动参数。
- **仍能看到旧的 `llama-cpp` 服务商。** 这是单独手动配置的服务商。可以使用 `llama.cpp` 访问内置后端，也可以保留旧服务商以继续使用原有目录配置。


## 从手动配置的本地服务商迁移 { #migration-from-manual-local-providers }

现有的 OpenAI 兼容自定义服务商仍可使用。要将手动配置的 llama.cpp 服务切换到内置集成，请打开 `/local`，选择并确认推荐后端，输入端点和可选密钥，然后使用 `/v1/models` 返回的确切 ID。内置服务商的 ID 是 `llama.cpp`，旧目录中的 `llama-cpp` 条目不会自动迁移、改写或移除。请先验证新会话正常，再移除旧条目。Ollama 和其他本地服务仍应通过自定义服务商接入，Tau 没有随附这些后端。

Tau 不会把旧的占位密钥、占位模型 ID、目录定义、项目设置或环境变量中的端点复制到内置后端状态中。重置只会移除内置集成的设置和安全快照，不会停止服务或删除模型文件。其他 OpenAI 兼容端点可以继续使用 [`/login custom`](providers-and-models.md#adding-a-custom) 或 `tau setup`。

路由管理沿用同一套安全约束。所有改变状态的操作都需要明确选择，模型文件不会被删除，标准的 OpenAI 兼容单模型推理也仍然可用。
