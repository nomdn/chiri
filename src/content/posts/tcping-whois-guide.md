---
title: 'TCPing 端口连通性测试与 Whois 域名查询教程'
pubDate: '2026-12-27'
---

服务器禁了 ICMP Ping 时，可以从多地用 TCPing 测端口连通性和延迟；查域名到期时间、状态锁和注册商，可以用 Whois。

- 对应工具：[IPv4 TCPing](https://nipw.cn/tcping) ｜ [IPv6 TCPing](https://nipw.cn/ipv6tcping) ｜ [Whois 域名查询](https://nipw.cn/whois)

---

## 一、IPv4 多节点 TCPing 测端口延迟

与传统 Ping（ICMP）不同，**TCPing 直接对目标端口做 TCP 握手**，既能测真实业务端口（如 `80`、`443`、`22`、`53`），也绕开了禁 Ping 防火墙。打开 [IPv4 TCPing 测试](https://nipw.cn/tcping)：

1. 输入域名或 IPv4 地址（如 `223.5.5.5`）。
2. 输入端口号（如 `53`；留空默认 `80`）。
3. 点击 **「开始测试」**。

![223.5.5.5 端口 53 的多节点 IPv4 TCPing 测试结果截图](./_assets/nipw-09-tcping.png)

**结果解读：**

- `发送包 / 接收包` 与 `丢包率(%)`：每节点默认发 4 包，`0.0` 为全通；若全部 `100%` 丢包，优先检查防火墙/安全组是否放行对应端口。
- `最长 / 最短 / 平均时间(ms)`：均值与最大值差距越大，说明该地区到服务器线路抖动越明显。
- 展开 `▸ 高级选项` 可自定义 `dns4` 与 `resolve4`（强制解析）。

---

## 二、IPv6 多节点 TCPing 测试

排查 IPv6 服务器是否跨网绕路或被墙时，使用 [IPv6 TCPing 测试](https://nipw.cn/ipv6tcping)：

1. 输入带 AAAA 记录的域名或 IPv6 地址（如 `nipw.cn`）。
2. 填入目标端口（如 `443`）。
3. 点击 **「开始测试」**，对比各地 IPv6 节点的解析地址、丢包率与 RTT。

![nipw.cn 端口 443 的多节点 IPv6 TCPing 测试结果截图](./_assets/nipw-10-ipv6tcping.png)

> 如上图实测：美国节点到 `nipw.cn:443` 均值 `63.52 ms`、0% 丢包，部分国内移动节点同样 0% 丢包但延迟约 `3.3 s`，可据此排查国际出口拥塞或回源绕路。

---

## 三、Whois 域名注册信息查询

想查域名什么时候注册、什么时候到期、是否开启转移保护锁？打开 [Whois 域名查询](https://nipw.cn/whois)：

1. 输入域名（如 `example.com`；直接输入带 `www.` 的子域或完整网址也支持）。
2. 点击 **「查询」**。
3. 查看结构化信息表。

![example.com 的 Whois 域名查询结果截图](./_assets/nipw-11-whois.png)

**重点看这 4 行：**

- **域名状态**：常见安全锁标签包括 `clientDeleteProhibited`（禁止删除）、`clientTransferProhibited`（禁止转移）、`clientUpdateProhibited`（禁止更新），转出域名时需先在原注册商解锁。
- **注册商 / Whois 服务器**：确认域名的托管归属。
- **注册时间 / 到期时间 / 最后修改**：提前关注续费时间，避免过期进入赎回期。
- **DNS 服务器**：核对注册局侧登记的权威 NS（如上图中 Cloudflare 的两台 NS）。

---

## 常见问题（FAQ）

**Q：TCPing 通但网页打不开怎么办？**
TCPing 只验证到传输层（TCP 三次握手）。能通说明端口和链路正常，下一步可用 [SSL 证书检测](https://nipw.cn/ssl) 或 [网站 IPv6 检测](https://nipw.cn/ipv6webcheck) 检查 HTTP/HTTPS 状态码与证书。

**Q：Whois 里的注册人、邮箱为什么是空的？**
受 GDPR 与各注册商隐私保护策略影响，大多数域名默认隐藏了个人联系人信息，但注册商、域名状态、到期时间与 NS 服务器仍可正常查询。

---

**相关工具推荐**：[多节点 DNS 查询](https://nipw.cn/dns) ｜ [IP 归属地查询](https://nipw.cn/location) ｜ [ASN 自治系统查询](https://nipw.cn/asn)
