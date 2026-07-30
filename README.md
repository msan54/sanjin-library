# 叁斤图书馆

这是一个只读的完整精读阅读器。书目配置位于 `books.json`，构建器会把每篇 Markdown 的完整内容嵌入 `index.html`。

## 核心约束

- 不摘要、不删节、不截断任何收录精读的正文与原始文档元信息；
- 每篇正文带字符数与 SHA-256，用于构建后核验；
- 分类和搜索只改变入口，不改变正文；
- 源 Markdown 始终是唯一可编辑来源，网页只是可部署的阅读副本。

## 更新书目

1. 在 `books.json` 增加一条书目信息，`source` 必须是相对于「叁斤的大脑」根目录的 Markdown 路径。
2. 在本目录运行：`node build-library.js`。
3. 使用下列命令校验：`node verify-library.js`。

## 私有部署构建

在完整性校验通过后运行 `node prepare-private-deployment.js`，它只封装当前已验证的 `index.html` 为部署 Worker。私有访问控制由托管平台管理，不写入本地文件。

## 本地打开

双击 `index.html` 即可阅读。需要用手机或其他设备查看时，应部署已构建的 `index.html`，但部署必须使用真实访问控制；不能把「知道链接」误当作私有保护。
