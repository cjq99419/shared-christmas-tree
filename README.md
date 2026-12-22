# Shared Christmas Tree · 扫码分享一棵圣诞树

把合照挂上 3D 圣诞树，写下寄语，生成一张带二维码的贺卡。把图片发给朋友，对方用浏览器扫码就能拆礼物，无需注册或安装应用。

**原作 [Aurora Noël](https://github.com/wdaaaa/aurora-noel) · [wdaaaa](https://github.com/wdaaaa) · [MIT](LICENSE)**  
本项目基于 [上游提交 4db1dd0](https://github.com/wdaaaa/aurora-noel/commit/4db1dd0a7652f74c269f4db8ba0ed29f7003b920) 二次开发。感谢原作者提供极光、雪景、Three.js 圣诞树、相册和分享功能的基础实现。

点「制作我的礼物」，填昵称、署名和祝福，选几张照片，每张可写 10 个字。保存贺卡后，对方扫码拆开礼盒，轻点树上的相框就能看见寄语。

## 在电脑上试一遍

准备 Node.js 22.12+（推荐 22.x）和支持 WebGL 的浏览器。下载源码后在项目根目录执行

```sh
npx --yes pnpm@10.34.10 install --frozen-lockfile
npm ci --prefix server
npm run demo
```

打开 http://127.0.0.1:8787/ 。本地模式用 SQLite，无需云账号。数据位于用户主目录下的 `Library/Application Support/AuroraNoelPreview/`。按 Ctrl+C 退出。修改源码后重新运行 demo。仅调试界面可运行 `npm run dev`，单独的 Vite 服务不提供礼物 API。

**手机扫码** · 本机地址生成的二维码只能在本机使用。在可信 Wi-Fi 下，先停止 demo，再运行 `node server/scripts/local.mjs --lan`，用电脑的局域网 IP 访问 8787 端口并重新制卡。仅用测试照片，局域网模式使用明文 HTTP。跨网络送礼请部署 HTTPS 站点。

## 项目结构与改动

- [制作页](src/main.jsx)、[拆礼盒](src/intro.jsx)、[二维码贺卡](src/poster.js) 和 [照片寄语](src/caption.js) 构成新版送礼流程。
- [场景](src/scene.js) 和 [树](src/tree.js) 使用 Three.js。低性能设备可尝试 `/?lite`。
- [Fastify API](server/src/app.js) 提供自托管方案，生产使用 MySQL 8 与私有 S3 兼容存储，本地使用 [SQLite 预览服务](server/scripts/local.mjs)。
- 运行 `npm test --prefix server` 测试 API 和存储逻辑。运行 `npm run build` 生成静态文件。

## 自托管

1. 建立 MySQL 8 数据库，执行 [初始化 SQL](server/sql/001_init.sql)。复制 `server/.env.example` 为 `server/.env`，填入自己的连接串、区域、私有桶和访问密钥。保持配置文件私有。
2. 私有桶允许站点的 HTTPS 来源跨域 GET。为应用授予 gift/ 前缀内需要的读写删除权限。默认礼物有效期 30 天，服务定时清理。另设对象生命周期兜底。
3. 执行 `npm run build`。提供的 Compose 假定已有外部 Docker 网络和 HTTPS 网关。将 GATEWAY_NETWORK 设为该网络名后运行 `docker compose up -d --build`。仅在可信单层反向代理后使用 TRUST_PROXY=1。
4. 网关同域转发，可参考下方 Caddy 配置。禁止在日志中记录礼物查询参数。访问 /healthz 验证数据库，再运行 `node server/scripts/smoke.mjs https://your-domain.example` 检查对象读写，此操作会创建并删除测试礼物。

```caddyfile
your-domain.example {
    header Referrer-Policy no-referrer
    @api path /api/* /healthz
    reverse_proxy @api aurora-gift:8787
    reverse_proxy aurora-web:8080
}
```

**隐私** · 保存贺卡会上传选中的照片和祝福。持有二维码或链接的人能查看礼物，也能通过 API 删除它。请勿公开真实贺卡或上传敏感内容。到期不能撤回已下载的副本。公开运营前请配置限流、存储预算和内容管理措施。

## 许可和素材

代码按 [MIT](LICENSE) 分发，保留原作者 Copyright (c) 2026 wdaaaa。改编部分同样采用 MIT。
字体附带各自的 SIL OFL 1.1 文本，见 [Cormorant Garamond](public/fonts/OFL-Cormorant-Garamond.txt) 和 [Noto Serif SC](public/fonts/OFL-Noto-Serif-SC.txt)。内置《平安夜》音乐盒版本由 [合成脚本](scripts/render-silent-night.py) 生成，重新合成需要 Python、NumPy 和 FFmpeg。
