# 作者档案公开分享（2026-12-14）

## 实现

- 在 `features/profile/profile-view.js` 中加入版本化 JSON 分享载荷、gzip 压缩与 Base64URL 编码，生成 `#/profile/share~...` 链接；现有复制按钮改为复制该分享链接。
- 载荷只包括档案文字字段和 HTTP(S) 公开链接，省略头像图片；超过 6000 字符时回退到摘要字段，再超出则提示无法分享。分享视图按 URL 数据只读渲染，不读取或写入本地档案，不显示仪表板、破片预测和头像互动。无效载荷显示错误提示，不回落到站点作者档案。
- 沿用既有 profile 视图单文件组织、主题加载顺序和 CSS token；未改颜色 token、storage key、路由器或心愿计划未提交改动。文案使用 `pickLang(en, ja)` 参数顺序，没有国服/国际服排期内容。

## 文件

- `features/profile/profile-view.js`
- `FIXLOG-PROFILE-SHARE-2026-12-14.md`

## 验证

- `node --check features/profile/profile-view.js`
- 真实浏览器（Chromium + 本地静态服务）14 项检查通过：复制生成分享链接（token 1636 字符、gzip 模式、未触发摘要回退）、新上下文打开只读展示且名字一致、只读提示在、无仪表板按钮与破片徽章、头像省略只显示首字、本地 localStorage 不变、无效链接报错不回落作者档案、注入载荷（`onerror`/`<script>` 名字）只按文本渲染不执行、`javascript:` 链接被过滤而 https 保留、超 6000 字符 token 被拒、无页面报错。
- `git diff --check`

## 兼容与限制

- 压缩使用浏览器 `CompressionStream`/`DecompressionStream`；没有 gzip 支持的环境使用未压缩 JSON。链接载荷有 6000 字符上限，摘要也超限时会提示。
- 分享数据写在 URL 中，链接接收者可见；本功能只分享档案公开字段，不包含本地工具数据或内嵌头像。
