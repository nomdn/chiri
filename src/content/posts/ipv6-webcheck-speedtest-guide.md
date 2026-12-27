---
title: '网站 IPv6 检测与多节点 IPv6 测速教程'
pubDate: '2026-12-27'
---

配好 AAAA 记录后，可以按下面两步检查外网能否通过 IPv6 访问，以及速度是否比 IPv4 慢。

- 对应工具：[网站 IPv6 检测](https://nipw.cn/ipv6webcheck) ｜ [IPv6 网站测速](https://nipw.cn/ipv6speedtest)

---

## 一、检测网站是否真正支持 IPv6

打开 [IPv6 网站检测工具](https://nipw.cn/ipv6webcheck)：

1. 输入域名或完整 URL（如 `nipw.cn`）。
2. 点击 **「开始测试」**。
3. 查看 **IPv4 vs IPv6 双栈对比表** 与底部结论。

![nipw.cn 网站 IPv6 检测与 IPv4/IPv6 双栈对比结果截图](./_assets/nipw-04-ipv6webcheck.png)

**重点看这 4 项指标：**

- **主机记录**：IPv6 列能解析出地址，说明 AAAA 记录已生效（点击 IP 可跳查归属地）。
- **HTTP / HTTPS 状态码**：两侧都返回 `200`（或预期的 `301`/`302`），避免“配了 AAAA 但 Web 服务没监听 `[::]`”。
- **分段耗时**：对比 `DNS 查询耗时`、`TCP 连接耗时`、`HTTP 连接耗时`、`首字节耗时 (TTFB)`，可以看出慢在解析、建连还是后端响应。
- **底部结论与徽标**：通过后可直接复制页面生成的 SVG 认证徽标代码挂到页脚。

### 高级选项

点击输入框下方的 **`▸ 高级选项`**，可按需开启：

- **跳过重定向**：返回原始 `3xx` 响应，排查 `http -> https` 跳转死循环或域名跳错。
- **指定 DNS（`dns` / `dns4` / `dns6`）**：填写 `1.1.1.1:53`、`doh.pub` 等，绕过默认缓存看最新解析。
- **强制解析（`resolve` / `resolve4` / `resolve6`）**：格式如 `example.com:1.2.3.4`，**不改 DNS 即可灰度测试新源站**。

---

## 二、多节点 IPv6 网站测速

单点测通不够，还需确认不同地区、不同运营商（电信 / 移动 / 联通 / 海外）的 IPv6 访问体验。打开 [IPv6 网站测速](https://nipw.cn/ipv6speedtest)：

1. 输入目标域名（如 `nipw.cn`）。
2. 如需测源站或跳过跳转，展开 **`▸ 高级选项`** 配置 `dns6`、`resolve6` 或「跳过重定向」。
3. 点击 **「开始测试」**，等待多节点并发返回。

![nipw.cn 多节点 IPv6 网站测速结果截图](./_assets/nipw-05-ipv6speedtest.png)

**怎么判读异常结果？**

- 某节点提示 `dial tcp6 ... connect: network is unreachable`：通常表示该节点所在链路无 IPv6 出口，或目标机房路由不可达，需结合其他同运营商节点交叉确认。
- 同一域名在不同节点解析出不同 IPv6（上图中广东电信与上海移动）：说明站点启用了 CDN 或 GeoDNS 智能分流。
- 若表格右侧「网页大小」「下载速度」被窄屏遮挡，左右滑动表格即可查看完整列。

---

## 常见问题（FAQ）

**Q：配置了 AAAA 记录，为什么检测还是不支持 IPv6？**
常见原因有 3 个：① Nginx / Caddy 未监听 `[::]:80` / `[::]:443`；② 云服务器安全组或防火墙拦截了 IPv6 入站；③ AAAA 记录刚添加尚未在全球 DNS 生效（可用 [多节点 DNS 查询](https://nipw.cn/dns) 复核）。

**Q：只想测 443 端口通不通，不想拉取整个网页怎么办？**
改用 [IPv6 TCPing 测试](https://nipw.cn/ipv6tcping)，可指定任意端口连续发包看丢包率与 RTT。

---

**相关工具推荐**：[SSL 证书双栈检查](https://nipw.cn/ssl) ｜ [IPv6 TCPing 测试](https://nipw.cn/ipv6tcping) ｜ [IPv6 改造自查指南](https://nipw.cn/ipv6check)
