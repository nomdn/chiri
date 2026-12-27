---
title: 'Lemon IPW：开源去中心化网络探测与 IP 查询平台'
pubDate: '2026-12-27'
---

![Lemon IPW 项目封面](./_assets/lemon-ipw-og.png)

**Lemon IPW（柠檬味 ipw.cn）** 是一个开源的分布式网络探测与 IP 查询平台（GPL-3.0），定位为 `ipw.cn` 替代品。与中心化测速站不同，它鼓励社区贡献闲置 Linux 机器（VPS、软路由、小主机）组成去中心化拨测网络，单节点故障不影响整体可用性。

- **在线预览**：[nipw.cn](https://nipw.cn) ｜ **拨测控制台**：[boce.wsmdn.top](https://boce.wsmdn.top)
- **开源仓库**：[github.com/nomdn/ipw-cn](https://github.com/nomdn/ipw-cn) ｜ **当前版本**：`v4.9.0`（2026-12-12）

---

## 核心能力

![Lemon IPW 核心能力总览](./_assets/lemon-ipw-capabilities.jpg)

| 能力 | 接口 / 页面 | 亮点 |
| --- | --- | --- |
| **IP 与 ASN 查询** | `/v1/location`、`/v1/asn/:ip` | 聚合 **12 个数据源**（8 套归属地 + 4 套 ASN 库），支持 ETag 条件更新 |
| **DNS / DNSSEC** | `/v1/dns/:type/*`、`/v1/dnssec/:domain` | A/AAAA/MX/TXT/SRV/CAA 等多节点并发；完整 DNSKEY / RRSIG / DS 验签 |
| **SSL 检查** | `/v1/ssl/*` | 证书有效期、颁发机构，支持 `noredirect=1` 查看原始 3xx |
| **TCPing & 测速** | `/v1/tcping/:ip`、`/v1/speed/:version/*` | 原生 IPv4 / IPv6 双栈探测 |
| **Whois & 网站检测** | `/v1/whois/:domain`、`/v1/detail/*`、`/screenshot` | Whois 自动清洗为可注册域名并共用缓存；前端集成网站截图 |
| **远程运维与拨测** | 控制台 `/admin/*` + `/ws` | 批量下发拨测、节点配置托管、一键 OTA 热升级与版本上报 |

> 12 个 IP/ASN 数据源键包含：`lemondb`、`ip2region`、`qqwry`、`ip2location`、`maxmind_city`、`geocn`、`dbip_city`、`bilibili`，以及 `lemondb_asn`、`ip2location_asn`、`maxmind_asn`、`dbip_asn`。

---

## 系统架构

前后端分离，**前端、中间件、探测节点**可独立部署、自由组合：

![Lemon IPW 分布式架构图](./_assets/lemon-ipw-architecture.jpg)

| 目录 | 定位 | 核心技术栈 |
| --- | --- | --- |
| `src/` | 后端探测节点（单/双栈、SSRF 防护、OTA、上报） | Go、Fiber v3、miekg/dns、maxminddb、websocket |
| `middleware-go/` | 轻量中间件（转发、Key 注入、限流、WS 服务端） | Go、Fiber v3（API `:8091` / WS `:8092`） |
| `middleware-plus/` | **全家桶控制台**（仪表盘、节点拖拽排序、配置托管、批量拨测） | Go、Fiber v3、SQLite(WAL)/MySQL/PG + Vue 3 / Reka UI |
| `frontend-ssr/` | 面向用户的 SSR 工具站，运行时从 `/nodes` 拉取节点池 | Nuxt 4、Vue 3、Element Plus、Tailwind CSS、Leaflet |
| `serverless/` | 精简边缘节点与取 IP 入口 | EdgeOne Go 边缘函数、Cloudflare Workers |

---

## 批量拨测与 v4.9.0 亮点

`middleware-plus` 通过独立 WebSocket 通道（`/ws`）汇聚分布在不同网络环境下的节点：

1. **WS 反向接入节点**：节点用 `ws-keys` 主动连入控制台，绕开 NAT 直接接收拨测任务与 OTA 指令。
2. **HTTP 节点探活转发**：带 HTTP 地址的节点先做 HEAD 探活（非 5xx 才下发），再转发 `/v1/*`。
3. **差异化结果策略**：测速/DNS/SSL 等各节点并发并排对比；Whois/归属地/ASN 等查询型任务按顺序故障转移，首个成功即止。

**近期版本（v4.9.0）亮点**：

- 控制台节点列表支持**拖拽排序**，实时决定默认节点与失败切换顺序。
- 前端改为**运行时拉取 `GET /nodes`**，节点增删无需重新构建部署前端。
- HTTP 拨测新增**跳过重定向（`noredirect=1`）**，方便排查 3xx 跳转链。
- 支持节点侧 `report-enabled` **热开关**与控制台自身**在线 OTA 更新**。

---

## 快速上手

**一键部署后端节点**（支持 root 系统级 / 非 root 用户级 systemd）：

```bash
curl -fsSL https://raw.githubusercontent.com/nomdn/ipw-cn/main/install.sh -o install.sh && sudo bash install.sh
```

**贡献闲置机器为公共拨测节点**：

```bash
curl -fsSL https://raw.githubusercontent.com/nomdn/ipw-cn/main/contribute.sh -o contribute.sh && sudo bash contribute.sh
```

**Docker 一条命令启动控制台（middleware-plus）**：

```bash
docker run -d --name middleware-plus \
  -p 8080:8080 \
  -v middleware-plus-data:/app/data \
  ghcr.io/nomdn/ipw-cn/lemon-ipw-middleware-plus:latest
```

> 容器内置 Nginx，仅暴露 `8080` 端口；首次访问浏览器进入初始化向导即可完成配置。

---

## 功能使用教程系列

- [本机 IP 查询、8 源归属地对比与 ASN 查询教程](/ip-location-asn-guide/)
- [网站 IPv6 检测与多节点 IPv6 测速教程](/ipv6-webcheck-speedtest-guide/)
- [多节点 DNS 解析与 DNSSEC 信任链验证教程](/dns-dnssec-guide/)
- [SSL 证书在线检测与双栈 HTTPS 排错教程](/ssl-check-guide/)
- [TCPing 端口连通性测试与 Whois 域名查询教程](/tcping-whois-guide/)
