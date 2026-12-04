# 面试题解页面

`Rex-面试题解.md` 是按仓库真实代码写的面试题解（23 题 + 请求流程表 + 3 分钟英文介绍 + 已实现 / 未实现清单）。
这里把它渲染成阅读友好的网页，文中的 `文件:行号` 都能点击跳到代码。

## 用法

```bash
node docs/interview/serve.js        # 然后打开 http://localhost:8766
```

- 在本地服务器上打开时，点代码链接会让 VS Code 打开对应文件并跳到那一行（需要 `code` 命令在 PATH 上）。
- 直接打开 `index.html`，或不在 localhost 时，链接跳到 GitHub 上的对应行。
- 左侧目录可搜索；"只看英文稿"适合练口语，"只看缺口"适合面试前复查哪些不能说过头。

## 修改内容后

```bash
node docs/interview/build.js        # 读 md，生成 index.html，然后刷新页面
```

| 文件 | 作用 |
|---|---|
| `Rex-面试题解.md` | 内容源，只改这个 |
| `build.js` | md → `index.html`；用 `git ls-files` 把短文件名解析成完整路径 |
| `page.html` | 页面模板：样式、目录、模式切换、链接行为 |
| `serve.js` | 本地服务器；`/open` 只会打开仓库内真实存在的文件 |
| `index.html` | 生成结果，提交它是为了不用构建也能直接看 |
