# Tau电子文档

[在线阅读](https://kr1sxu.github.io/tau-docs-zh/) · [Tau 英文文档](https://twotimespi.dev/) · [Tau 项目](https://github.com/huggingface/tau)

本书按 Tau 文档的原有顺序收录 22 篇中文译文，包括使用入门（3 篇）、使用指南（10 篇）、参考手册（5 篇）及 Tau 工作原理（4 篇）。可按章阅读、在全书中搜索中文或代码标识符，并切换日间和夜间配色。每篇均可打开相应的英文原文。

## 本地阅读与维护

文章保存在 `docs/`，导航由 `mkdocs.yml` 管理。使用 Python 3.12 与 uv，从仓库根目录运行：

```sh
uv run --with-requirements requirements.txt mkdocs serve
```

在浏览器中打开终端显示的地址。检查并构建静态网站：

```sh
uv run --with-requirements requirements.txt mkdocs build --strict
```

推送到 `main` 后，GitHub Actions 会构建并将网站发布到 GitHub Pages。英文文档和首页图解源于 [Tau](https://twotimespi.dev/)，采用 [MIT 许可证](LICENSE)。图内手写字使用 [Caveat（SIL Open Font License）](docs/assets/fonts/Caveat-LICENSE.txt)。
