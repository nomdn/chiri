---
title: '本机 IP 查询、8 源归属地对比与 ASN 查询教程'
pubDate: '2026-12-27'
---

这里介绍如何查询本机 IPv4/IPv6 优先级、用 8 个数据源对比 IP 归属地，以及查询 IP 的 ASN 信息。

- 对应工具：[nipw.cn](https://nipw.cn) ｜ [IP 归属地查询](https://nipw.cn/location) ｜ [ASN 查询](https://nipw.cn/asn)

---

## 一、一键检测本机 IPv4/IPv6 与优先级

打开 [柠檬味ipw.cn 首页](https://nipw.cn/)，无需登录或点击，页面自动完成三项检测：

1. **当前出口 IPv4 地址**：点击右侧「查询归属地」直达定位页。
2. **当前出口 IPv6 地址**：若未显示，说明当前网络未开启 IPv6。
3. **双栈优先级结论**：直接提示「您的网络IPv6优先」或 IPv4 优先。

![柠檬味ipw.cn 首页本机 IPv4/IPv6 查询与优先级检测实拍](./_assets/nipw-01-home.png)

**命令行快速查询（适合 Linux / 软路由 / 服务器）：**

```bash
curl https://4.wsmdn.top     # 查本机出口 IPv4
curl https://6.wsmdn.top     # 查本机出口 IPv6
curl https://test.wsmdn.top  # 测双栈访问优先级
```

---

## 二、8 大数据源对比 IP 归属地

单一 IP 库经常出现省份、城市或运营商误判。打开 [IPv6/IPv4 地址归属地查询](https://nipw.cn/location)：

1. 输入任意 IPv4 或 IPv6 地址（如阿里公共 DNS `223.5.5.5`）。
2. 点击 **「查询」**。
3. 对照结果表与下方地图（Leaflet + 高德底图）核实真实归属。

![223.5.5.5 在 8 大 IP 归属地数据源下的对比查询结果截图](./_assets/nipw-02-location.png)

**怎么读结果表？**

- 左侧为 **8 个数据源**：`LemonDB`、`bilibili Live接口`、`IP2Region`、`IP2Location`、`GeoCN(仅中国大陆)`、`Maxmind GEOLite2 City`、`纯真社区库`、`DB-IP City`。
- 若多个国内库（如 `LemonDB`、`IP2Region`、`纯真社区库`、`GeoCN`）结论一致，可信度最高。
- `IP2Location` / `Maxmind` / `DB-IP` 更适合对照**海外 IP** 归属。

---

## 三、查询 IP 的 ASN 自治系统号

排查机房归属、BGP 线路或发送 Abuse 投诉时，需要看 **ASN（自治系统号）**。打开 [ASN 自治系统查询](https://nipw.cn/asn)：

1. 输入目标 IP 地址（如 `223.5.5.5` 或 `1.1.1.1`）。
2. 点击 **「查询」**。
3. 查看 4 套 ASN 库对比及 WHOIS 注册信息。

![223.5.5.5 的 ASN 自治系统查询与多源对比截图](./_assets/nipw-03-asn.png)

**核心字段说明：**

- `LemonDB ASN` / `Maxmind ASN` / `DB-IP ASN` / `IP2Location ASN`：4 套库交叉校验（上图中 `DB-IP` 标为 `AS37963`，其余三库均标为 `AS45102`）。
- `AS 名称` / `组织名称` / `国家`：快速识别云厂商或运营商。
- `Abuse 邮箱`：遇到恶意扫描或垃圾流量时可直接联系对应网络管理员。

---

## 常见问题（FAQ）

**Q：为什么不同数据库查出来的城市不一样？**
IP 库更新周期与采集口径不同，例如 Anycast（任播）IP 在不同库里会落到公司总部或节点所在城市，建议结合 `ASN` 与延迟测试（[TCPing 工具](https://nipw.cn/tcping)）交叉判断。

**Q：查询自己的 IP 需要注册吗？**
不需要，首页、归属地与 ASN 页面均免费开放，支持直接通过 URL 参数访问（如 `/location?ip=223.5.5.5`）。

---

**相关工具推荐**：[网站 IPv6 检测](https://nipw.cn/ipv6webcheck) ｜ [多节点 DNS 解析](https://nipw.cn/dns) ｜ [Whois 域名查询](https://nipw.cn/whois)
