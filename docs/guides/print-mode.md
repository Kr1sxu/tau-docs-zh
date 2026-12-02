---
title: "打印模式与脚本"
original_url: https://twotimespi.dev/guides/print-mode/
---

# 打印模式与脚本

让 Tau 以非交互方式处理一条提示词，适用于脚本、管道和持续集成（CI）。

打印模式处理一条提示词，并将结果写到终端，全程无需打开交互界面。运行脚本、串接管道或临时问一个问题时，都可以使用这种模式。启动交互界面要求标准输入和标准输出都连接到终端。只要其中之一被重定向，Tau 就会提示你选择无界面模式。


## 基本用法 { #basic-use }

```bash
tau -p "summarize the changes in the last commit"
```

用 `-p` 或 `--print` 选项切换到打印模式。提示词本身是普通的位置参数，传法和为 TUI 提供初始提示词时一样。打印模式使用完整的编程会话环境，与 TUI 共享工具、项目上下文和会话存储，因此每轮对话也会保存在 `~/.tau/sessions/` 下。

把选项放在提示词**前面**。Tau 接受含多个单词且未加引号的提示词。自最后一个被识别的选项之后，所有内容都按提示词文本处理，包括看起来像其他选项的词。

```bash
tau -p --mode json "list the public functions in src/app.py"
```


## 输出格式 { #output-formats }

用 `--mode` 选择结果的输出方式。单独使用 `--mode` 即可切换到非交互模式，因此设置了 `--mode` 就可以省略 `-p`。

```bash
tau -p --mode text "list the public functions in src/app.py"        # default, human-readable
tau --mode json "list the public functions in src/app.py"           # JSON, for parsing
tau -p --mode transcript "list the public functions in src/app.py"  # structured transcript
```

- **text** — 带 ANSI 样式的纯文本，适合直接阅读。
- **json** — 机器可读的 JSON，可通过管道传给其他工具。
- **transcript** — 本轮对话的结构化记录。

Tau 会将从管道读入的标准输入合并到提示词里，因此可以直接传入文件内容。

```bash
cat README.md | tau -p "Summarize this text"
```

管道输入也可以充当整条提示词。只要通过管道提供标准输入，`tau -p` 就可以省略位置参数。

```bash
cat README.md | tau -p
```


## 选择服务商、模型和工作目录 { #choosing-provider-model-and-directory }

打印模式支持相同的选择选项。

```bash
tau -m gpt-5.5 -p "explain this module"
tau --provider local -p "explain this module"
tau --cwd ./services/api -p "audit for secrets"
```


## 继续已有对话 { #resume-a-conversation }

传入已有会话的 ID，就能以非交互方式继续一轮对话。

```bash
tau --print --session <session-id> "Follow-up message"
```

Tau 会把这一轮追加到原会话记录中，并把当前分支的有效对话历史发送给模型。默认使用会话保存的工作目录、服务商和模型，也可以通过相应选项显式覆盖。所有输出模式都支持恢复会话，标准输出始终只写入所选格式的内容。传入未知 ID 时，命令报错退出，不会创建会话。`--session` 不能与 `--new-session` 或 `--session-id` 同时使用。

使用 `tau sessions` 查找会话 ID。


## 记录会话 ID { #recording-the-session-id }

在自动化任务中，可以用 `--session-id` 为新的打印模式会话指定确切的 ID。这样就无需扫描 `~/.tau/sessions/`，标准输出也只包含所选格式的内容。

```bash
worker_session_id="$(python -c 'import uuid; print(uuid.uuid4().hex)')"
tau --print --new-session \
  --session-id "$worker_session_id" \
  --cwd /path/to/project \
  "review the current changes"
printf 'Tau session: %s\n' "$worker_session_id"
```

ID 可以包含字母、数字、`.`、`_` 和 `-`，首尾必须是字母或数字，最长 128 字节。`default` 和 `index` 是保留名。每个工作进程都应使用唯一的 ID。Tau 以原子操作预留会话记录。如果已有尚未建立索引的记录占用了该 ID，或者两个工作进程同时启动并争用同一 ID，冲突的一方会报错退出，不会打开或覆盖已有会话。此选项适用于文本、JSON 和 transcript 模式，均不会向标准输出添加元数据。


## 退出状态 { #exit-status }

运行失败时，打印模式返回非零退出码，脚本可以据此处理失败。

```bash
if tau --mode text -p "do the tests pass? answer yes or no" | grep -qi yes; then
  echo "looks good"
fi
```

!!! tip "提示"
    交互操作可直接启动 [TUI](tui.md)，使用流式输出、运行中引导、选择器和会话分支。
