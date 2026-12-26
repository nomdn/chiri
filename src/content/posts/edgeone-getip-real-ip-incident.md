---
title: 'EdgeOne 回源真实 IP 透传故障报告'
pubDate: '2026-12-26'
---

## 摘要

- **故障时间**：2026-12-26 15:10 起（当日 18:00 前恢复）
- **影响范围**：走 EdgeOne → aaWAF → getip 链路的域名（`test.wsmdn.top`、`6.wsmdn.top`、`4.wsmdn.top`）
- **现象**：IP 回显服务返回的是 EdgeOne 回源节点 IP，不是访客真实出口 IP；期间还出现过 EdgeOne `550` 状态码
- **根因**：aaWAF 把 `X-Real-IP` 设成 `$remote_addr`（也就是 EdgeOne 回源节点 IP），旧版 getip 又优先读 `X-Real-IP`，没读面板正确注入的 `WAF-X-Real-IP`
- **处置**：给 getip 加了请求头诊断日志，定位后调整取 IP 优先级、重新部署
- **状态**：已恢复，三个域名都返回真实出口 IP

---

## 时间线

| 时间 | 事件 |
| --- | --- |
| 15:10 | 故障开始。经 EdgeOne + aaWAF 访问 `test.wsmdn.top`、`6.wsmdn.top`、`4.wsmdn.top` 的 getip 接口，返回的都是回源节点 IP，和访客真实出口 IP 不符 |
| 15:40 | 排查链路，确认请求路径是「访客 → EdgeOne（`TencentEdgeOne, loops=2`）→ aaWAF（Docker `cloudwaf_nginx`）→ getip（`18080`）」 |
| 16:20 | 检查 aaWAF 站点配置 `/www/cloud_waf/nginx/conf.d/vhost/4_wsmdn_top_0.conf` 和自定义请求头配置，发现 `proxy_set_header WAF-X-Real-IP $http_eo_connecting_ip;` 已按要求配上，但 `$remote_addr` 在 EdgeOne 之后是回源节点 IP |
| 17:10 | 给 getip 加上按请求输出完整请求头的诊断日志（JSON 行写到 stdout，支持 `?debug=1` 在线回显），交叉编译为 `linux/arm64` 后替换服务器上的 `/opt/getip/go-getip` |
| 17:35 | 诊断日志确认根因，调整 `ipHeaders` 取 IP 优先级，重新编译部署 |
| 18:00 前 | 复测三个域名，都返回真实出口 IP，故障恢复 |

---

## 根因分析

诊断版 getip 记下的原始请求头里，同时有两类 IP：

| 请求头 | 实际含义 |
| --- | --- |
| `WAF-X-Real-IP` / `EO-Connecting-IP` / `X-Aawaf-For` / `X-Forwarded-For` 最左段 | 真实访客出口 IP |
| `X-Real-IP` / `X-Aawaf-IP` | EdgeOne 回源节点 IP（错误值） |

两个问题叠在一起：

1. aaWAF 的 vhost 配置把 `X-Real-IP`、`X-Aawaf-IP` 设成了 `$remote_addr`。在 EdgeOne 后面，`$remote_addr` 是回源节点的地址，不是访客 IP；面板自定义头 `WAF-X-Real-IP = $http_eo_connecting_ip` 才是正确来源。
2. 旧版 getip 的取 IP 顺序是 `CF-Connecting-IP → EO-Client-IP → X-Real-IP → X-Forwarded-For → Forwarded`：既没读 `WAF-X-Real-IP`，又把错误的 `X-Real-IP` 排在 `X-Forwarded-For` 前面，结果每次都取到节点 IP。

### 期间出现的 550 状态码

`550` 是 EdgeOne 自定义状态码（520–599 都是它保留的非标准码）：**节点和源站建连成功后发出请求，源站直接回 RST 包**，节点就给客户端返回 520/550。原因在源站侧主动断连，比如 aaWAF/OpenResty 拦截或限流、回源协议和端口不匹配、上游 getip 重启把连接重置了。故障恢复后没再出现；再碰到可以凭响应头里的 `EO-LOG-UUID` 排查。

---

## 处置措施

**`serverless/go-getip/main.go`**：

- 加了请求级诊断日志：每个请求往 stdout 写一行 JSON（可用 `journalctl -u getip -f` 实时看），含 `remote_addr`、`host`、`uri`、最终 `ip`、各候选头的解析结果 `candidates` 和全部 `headers`；支持 `GETIP_LOG=0` 关闭日志、`GETIP_LOG_FILE` 写文件、`?debug=1` 在响应里回显完整诊断信息。
- 调整 `ipHeaders` 优先级：

  `WAF-X-Real-IP` → `EO-Connecting-IP` → `CF-Connecting-IP` → `EO-Client-IP` → `X-Aawaf-For` → `X-Forwarded-For` → `Forwarded` → `X-Real-IP`（降到最后兜底）

- 交叉编译 `GOOS=linux GOARCH=arm64 CGO_ENABLED=0` 后，通过 systemd 服务 `getip.service` 部署到源站服务器的 `/opt/getip/go-getip`，旧二进制备份为 `/opt/getip/go-getip.bak-*`。

---

## 恢复验证

以本机真实出口 IP（IPv4 / IPv6）为基准复测：

| 域名 | 修复前 | 修复后 |
| --- | --- | --- |
| `test.wsmdn.top` | EdgeOne 回源节点 IP | 真实出口 IP ✓ |
| `6.wsmdn.top` | EdgeOne 回源节点 IP | 真实出口 IP ✓ |
| `4.wsmdn.top` | EdgeOne 回源节点 IP | 真实出口 IP ✓ |

---

## 后续改进

- 可在 aaWAF 面板自定义请求头里补一行 `proxy_set_header X-Real-IP $http_eo_connecting_ip;`，让 `X-Real-IP` 本身也正确，供其他读这个头的服务用；getip 现在不依赖它。
- 需要回滚：`systemctl stop getip && cp /opt/getip/go-getip.bak-* /opt/getip/go-getip && systemctl start getip`。
- 实时看请求头排障：`journalctl -u getip -f` 或 `curl 'http://test.wsmdn.top/?debug=1'`。
