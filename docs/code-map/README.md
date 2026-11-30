# 代码全景图

`index.html` 是一张交互式的代码架构图，覆盖整个仓库：web、api、worker、ai、portal、gateway、mcp、lead-pipeline、analytics，以及 PostgreSQL 和 Redis。图里有三部分：

- **模块卡片**：每个模块的关键文件，以及模块之间的调用关系。点一个文件，会显示它的作用和它连到哪些模块。
- **请求流程**：5 条主要链路一步一步走一遍，比如登录、移动交易阶段、Ask Rex。
- **各模块代码解析**：每个模块一张流程图，加一张"目录 / 文件 / 职责"表。

## 打开方式

在本地运行（推荐）：

```bash
node docs/code-map/serve.js
```

然后打开 http://localhost:8765（在 VS Code 里可以用 Simple Browser）。这时点击文件名，VS Code 会直接打开对应文件，并跳到相关的那一行。前提是 `code` 命令在 PATH 里。

直接双击打开 `index.html` 也能看，只是文件链接会改为跳到 GitHub 上 `main` 分支的源码。

## 维护

代码结构变化后（新增模块、文件改名），要同步更新 `index.html` 里的 `modules`、`edges`、`flows`、`FILES` 和 `NODE_PATHS` 这几个数据数组。
