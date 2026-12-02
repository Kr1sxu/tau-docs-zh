---
title: "技能与提示词模板"
original_url: https://twotimespi.dev/guides/skills-and-prompts/
---

# 技能与提示词模板

用技能教会 Tau 可复用的做事方法，用提示词模板省去反复输入指令的工夫。

Tau 会从磁盘加载两类可以重复使用的 Markdown 文件。**技能**告诉它怎样完成某项任务，**提示词模板**则保存一段可以按名称调用的提示词。两者都可以放在用户目录中，供所有项目使用，也可以放在某个项目里。


## 文件放在哪里 { #where-the-files-go }

Tau 按以下顺序加载技能，越靠后优先级越高。如果技能重名，后加载的技能会覆盖先加载的技能。

```text
~/.tau/skills/
~/.agents/skills/
<cwd>/.tau/skills/
<cwd>/.agents/skills/
```

提示词模板从以下位置加载。

```text
~/.tau/prompts/
~/.agents/prompts/
<cwd>/.tau/prompts/
<cwd>/.agents/prompts/
```

如果在 TUI 打开期间新增或修改了文件，请运行 **`/reload`** 重新查找资源。遇到重复或被覆盖的资源时，Tau 会给出诊断信息，程序仍可继续运行。TUI 启动时，如果不同位置的技能或提示词模板重名，Tau 还会在会话记录中显示红色提醒，并列出两个文件的路径，方便你重命名或删除意外重复的文件。Tau 仍会使用优先级较高的资源。


## 技能 { #skills }

一个技能就是一个包含 `SKILL.md` 文件的目录，其结构遵循 [Agent Skills 规范](https://agentskills.io/specification#directory-structure)。目录名就是技能名。你可以在文件开头的元数据（frontmatter）中填写技能描述。

```text
~/.tau/skills/security-review/SKILL.md
```

```md
---
description: Review a diff for security issues.
---

Steps to review the current diff for security problems...
```

参考资料、代码片段等配套文件可以与 `SKILL.md` 放在同一目录内。

!!! tip "提示"
    直接放在技能根目录下的单个 `.md` 文件（例如 `~/.tau/skills/review.md`）**不会**作为技能加载。Tau 会提示你为它创建单独的目录，并将文件移入其中。

    ```bash
    cd ~/.tau/skills
    mkdir review && mv review.md review/SKILL.md
    ```

    这一规则遵循 Agent Skills 规范，对 `.tau/` 和 `.agents/` 下的技能同样适用。

Tau 自带的扩展和服务商工作流程随软件以文档形式分发。智能体始终可以查阅这些文档。它们不会出现在你的技能列表中，不会与自定义技能重名，也不会被 `--no-skills` 禁用。

Tau 会在系统提示词中列出已加载的用户技能和项目技能，让模型知道有哪些技能可用，并能在需要时通过 `read` 工具读取完整文件。运行 **`/skills`** 可以搜索技能名称和描述。选中一个技能会将调用指令插入提示词，方便你继续补充要求。在选择器中，按 **F1** 可以展开文件头部的完整描述，按 **Ctrl+Enter** 可以在会话记录中查看完整的 `SKILL.md`，其内容不会加入模型上下文。也可以直接调用技能。

```text
/skill:security-review check the changes on this branch
```

如果指令较长，可以另起几行写下要求。

```text
/skill:security-review

Check the changes on this branch.
Pay special attention to authentication boundaries.
```

`/skill:<name>` 通过*展开提示词*来调用技能。Tau 会将技能内容和你写在同一行或后续多行的要求展开成提示词，然后照常执行这一轮对话。


### 对模型隐藏技能 { #hiding-a-skill-from-the-model }

在文件头部的元数据中设置 `disable-model-invocation: true`，就可以将技能排除在系统提示词之外。模型看不到该技能，也不会主动调用它。你仍可以使用 `/skill:<name>` 明确调用，或通过 `/skills` 选择器和自动补全找到它。

```md
---
description: Generate the weekly status report.
disable-model-invocation: true
---

Steps to build the report...
```

适合用这种方式管理只应由用户触发的工作流程，以免技能列表过于杂乱，或者模型在不合适的时候调用它们。


## 提示词模板 { #prompt-templates }

提示词模板是一段以文件名调用的预设提示词。例如，输入 `/wt` 就会调用 `~/.agents/prompts/wt.md`。在 TUI 中运行 `/prompts` 可以搜索所有已加载的模板。按 **Enter** 会将调用指令插入输入框，留待你提交。按 **Ctrl+E** 可以直接编辑模板的 Markdown 源文件。按 **Ctrl+S** 保存后，Tau 会自动重新加载资源。内置命令保留了 `prompts.md` 和 `tools.md` 这两个文件名。Tau 会忽略同名模板并报告资源诊断信息。模板支持与 Pi 相同的参数变量。

- `$1`、`$2` 等表示相应位置的参数。
- `$@` 或 `$ARGUMENTS` 表示用空格连接的所有参数。
- `${1:-default}` 和 `${@:-default}` 可以指定默认值。
- `${@:N}` 或 `${@:N:L}` 可以截取一段参数。

```md
---
description: Implement a feature in an isolated git worktree.
---

Implement this feature safely in a new worktree:
Feature: $1
Additional instructions: ${@:2}
```

使用 `/wt add caching` 调用此模板。引号括起来的内容会保留为一个位置参数，例如 `/wt add "shared caching"`。旧版的 `{{ arguments }}` 和 `{{ args }}` 占位符仍然可用。

如果模板中没有参数占位符，Tau 会在模板末尾空一行，再追加你输入的参数。

内置的 `/prompts` 和 `/skills` 选择器分别保留了 `prompts.md` 和 `skills.md` 这两个文件名。Tau 会忽略同名模板并报告资源诊断信息。重命名文件后即可将其作为自定义提示词加载。


## 该用技能还是提示词模板？ { #skill-vs-prompt-template }

- 反复输入*同一组指令*时，可以用**提示词模板**设置快捷命令，还可以添加变量，在调用时填入具体值。
- 希望给模型提供*可供查阅的操作知识*，让它在任务需要时读取，可以使用**技能**。你也可以用 `/skill:<name>` 调用。

!!! tip "提示"
    跨项目使用的个人辅助工具可以放在 `~/.agents/` 中。项目专用的工具可以放在仓库的 `.tau/` 或 `.agents/` 中，与协作者共享。
