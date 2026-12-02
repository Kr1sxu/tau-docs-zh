---
title: "项目指令"
original_url: https://twotimespi.dev/guides/project-instructions/
---

# 项目指令（`AGENTS.md`）

通过 `AGENTS.md` 文件，给 Tau 提供长期适用于项目的指令。

**`AGENTS.md`** 用来记录项目特有的背景知识，例如应该遵守哪些约定、运行哪些命令、避开哪些做法。Tau 会自动发现这些文件，用 `<project_context>` 标签包裹其内容，并在每一轮都将其纳入系统提示词。


## 写些什么 { #what-to-put-in-it }

可以写下原本需要在每次会话中反复交代的事项：

- 怎样运行测试、静态检查、构建和代码格式化。
- 项目的代码风格、提交信息格式、分支命名等约定。
- 架构说明，以及容易踩的坑。
- “始终做 X”或“绝不做 Y”之类的规则。

这些文字每一轮都会占用提示词预算，尽量只保留与项目有关的要点。


## Tau 会去哪里查找 { #where-tau-looks }

Tau 依照下面的顺序发现指令文件。用户级文件始终可以加载。是否纳入项目文件，取决于当前工作目录的[项目信任决定](https://twotimespi.dev/guides/project-trust/)。

```text
~/.tau/AGENTS.md
~/.agents/AGENTS.md
<project root>/AGENTS.md
<project root>/.../<cwd>/AGENTS.md   # ancestor dirs between root and cwd
<cwd>/.tau/AGENTS.md
<cwd>/.agents/AGENTS.md
```

**项目根目录**是距离当前目录最近、且含有项目标记的祖先目录。标记可以是 `.git`、`pyproject.toml`、`uv.lock`、`setup.py` 或 `package.json` 等。

借助这些层级，可以把个人全局指令放在 `~/.tau/` 或 `~/.agents/`，将整个项目的约定写在仓库的 `AGENTS.md`，再在靠近具体工作位置的子目录中补充适用范围更小的规则。


## 修改后重新加载 { #reloading-after-edits }

如果在 TUI 打开时修改了 `AGENTS.md`，运行 **`/reload`** 即可刷新后续轮次使用的项目上下文。如果原本没有受保护文件的项目首次新增了这类文件，Tau 会重新确定信任状态，不会直接沿用旧的空快照。

!!! note "说明"
    Tau 自己也在仓库根目录使用了一份 `AGENTS.md`，可以作为实际示例。
