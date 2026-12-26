---
title: 'DG-Probe 流量攻击事件报告'
pubDate: '2026-12-26'
---

## 摘要

- **事件**：针对 getip / edgeone-getip 服务的持续性高频流量攻击，请求 UA 固定为 `Mozilla/5.0 (compatible; DG-Probe/1.0)`
- **时间线**：2026-12-14 起 Makers 用量抬升，12-17 打满 EO Makers 上的二代 edgeone-getip 配额，随后持续多轮——再打满 Cloudflare 上的一代 lemon-getip，12-19 转到由「盒情盒里的蛋饺」提供的 zakoflare 服务器，12-21 该节点也被击穿后切回自建源站；截至 12-26 19:35 源站日志不再记录，但攻击流量本身并未停止
- **影响**：两处平台配额先后耗尽、中转节点失守，多轮切换期间访问明显变慢、不稳定，并出现过服务中断
- **当日规模**：12-26 15:10:53–19:35:06，源站共记录 **324,814** 次 DG-Probe 请求，占同期站点总请求量 **96.9%**；平均约 20.5 次/秒，峰值 1,511 次/分钟、137 次/秒
- **攻击来源**：60 个来源 IP（其中 52 个被写入 aaWAF 封禁表），覆盖 14 个省市；前 10 个 IP 贡献了 41.7% 的可归因请求，单个 IP 最高 16,461 次
- **处置**：17:15 智能 CC 短暂误封 2 个回源节点（157 次请求受影响）；18:33 在 aaWAF 新增自定义规则，按 UA 匹配后静默拒绝（444）；19:35 在 CDN 侧用自定义规则拦截全部 DG-Probe 流量，源站不再收到请求
- **状态**：源站压力已解除；攻击仍在 CDN 层被挡，并没有自行结束

> 说明：早期 go-getip 与中转节点没有保留访问日志，12-17 至 12-21 的时间线来自运维记录、与节点提供方「盒情盒里的蛋饺」的聊天记录和服务器提供方反馈；其中 12-17、12-18 的调用量来自 EdgeOne Makers 用量与 Cloudflare Workers 指标，12-19 至 12-21 没有逐日数据；12-26 的量化数据来自 aaWAF 站点访问日志、规则命中记录、封禁表与堡塔云WAF 控制台。除攻击来源 IP 外，全文不包含自有服务器与回源节点地址。

---

## 完整时间线

### 12-17：首轮，二代 edgeone-getip（EO Makers）配额被打满

12 月 17 日，部署在 EO Makers 上的二代 edgeone-getip 配额被推到上限，服务不可用，只能切换到下一套实现。攻击方式很单一：几乎全部是 `GET /` 的最小请求，不带参数、不试漏洞，只靠请求量和并发消耗平台的调用与 CPU 配额。

Makers 用量记录了这一轮的逐日负载（每天取 00:00–22:19 的同一时段）：12-12、12-13 的 Edge Functions 执行次数只有 2.89 万和 3.40 万；12-14 跳到 20.30 万，12-15 25.65 万，12-16 21.87 万，12-17 达到 33.40 万；12-18 回落到 1.57 万。站点「安全加速请求数」同步从 12-13 的 4.41 万涨到 12-17 的 34.53 万（12-18 为 2.65 万）。到 12-26 22:19，Makers 套餐消耗里 Edge Functions CPU 时间 331.41 万 / 300 万 ms，执行次数 137.09 万 / 300 万。

![腾讯云 EdgeOne Makers 用量（2026-12-17，当天 0 点至 22 点 19 分）：安全加速请求数 34.53 万、Edge Functions 执行次数 33.4 万、CPU 时间 50.42 万 ms](./_assets/dg-probe-makers-1217.jpg)

### 12-18：转向一代 lemon-getip（Cloudflare），配额同样被打完

12 月 18 日，流量转到部署在 Cloudflare 上的一代 lemon-getip。攻击模式和前一天完全一致：固定 UA `DG-Probe/1.0`、单路径、高频 GET。Cloudflare 侧的配额同样被打满，服务再次不可用，次日继续迁移。

Workers 里 lemon-getip 的指标能对应上：12-17 00:00 到 12-19 00:00（GMT+8）两天合计 632.59k 次调用，其中 200 有 632.39k 次、404 只有 195 次，失败率 0.0%，全部落在版本 `aa2f77d0`。12-17 每 30 分钟只有 600–900 次；12-18 00:00 起直接跳到每 30 分钟 1 万–1.5 万次，几乎全部是 12-18 一天打出来的，远超 Workers 免费档每天 10 万次的调用额度。

![Cloudflare Workers lemon-getip 指标（2026-12-17 至 12-18，GMT+8）：调用 632.59k、错误率 0.0%、200 共 632.39k、404 共 195](./_assets/dg-probe-workers-1217-1219.jpg)

当晚开始对接替代节点。12-18 晚间，与「盒情盒里的蛋饺」确认在对方服务器上搭一套出站 IP 获取服务，v4 与 v6 都做。

![12-18 晚，与「盒情盒里的蛋饺」确认把 getip 搭到对方 server 上（出站 IP 获取，v4 + v6）](./_assets/dg-probe-chat-1218.jpg)

### 12-19：流量切到 zakoflare（「盒情盒里的蛋饺」的服务器）

12 月 19 日，流量切到由「盒情盒里的蛋饺」提供的 zakoflare 节点。攻击没有因为换节点而停止，依旧是高频 `GET /`，请求 UA 仍然固定为 `DG-Probe/1.0`。节点更换只改变了承接方，攻击本身的形态没有变化。

完整的对接记录（含当时整理的 60 余个来源 IP 清单与部署过程）：

![12-18 晚至 12-19 与「盒情盒里的蛋饺」的对接记录长图（含来源 IP 清单；原图分辨率有限，可点开放大）](./_assets/dg-probe-chat-1218-1219.jpg)

### 12-21：zakoflare 被击穿，服务商那边怀疑是慢速攻击

12 月 21 日，zakoflare 再次被击穿。据服务器提供方反馈，**服务商那边怀疑是慢速攻击**。这类请求单笔很小、连接多、持续时间长，在上游服务商眼里像“慢速攻击”并不奇怪；这一轮节点失守后，流量切回自建服务器，链路变为 EdgeOne → aaWAF → getip。

![12-21 与「盒情盒里的蛋饺」的对话：对方转述「服务商那边怀疑是慢速攻击」，随后停掉了节点](./_assets/dg-probe-chat-1221.jpg)

### 12-21 至 12-26 15:10：自建源站承接，但这段没有访问日志

切回自建服务器后，请求走 EdgeOne → aaWAF → getip。由于早期 go-getip 没有保留访问日志，12-21 到 12-26 15:10 之间没有逐请求记录，无法还原这一阶段被打了多少次、来自哪些 IP、拦截是否生效。这段将近五天的数据缺口，是这次复盘最大的遗憾。

### 12-26 15:10:53–17:15:04：第一波，154,839 次请求全部返回 200

- 从 15:10:53 第一条请求起，DG-Probe 就以很稳定的节奏打 `GET /`：第一个 10 分钟窗口（15:10–15:20，少算 53 秒）记了 11,248 次，之后每个 10 分钟都保持在 11,780–12,866 次。
- 这 2 小时 4 分钟里一共 154,839 次请求，**全部返回 200**，平均 20.8 次/秒（约 1,247 次/分钟），没有触发任何拦截、限速或人机验证。
- 60 个来源 IP 中的前 10 名都在 15:10:53–15:11:04 之间开始发请求——第一批流量就是由多个地址同时打进来的，不是单 IP 起步后扩散。
- 请求全部是 `GET /`（全程只有 1 次 `/favicon.ico`），UA 全部是 `Mozilla/5.0 (compatible; DG-Probe/1.0)`。

<svg viewBox="0 0 520 300" role="img" aria-label="请求量前 10 的攻击来源 IP 横向柱状图" style="width:100%;height:auto;display:block;overflow:visible">
<line x1="255.8" y1="14" x2="255.8" y2="266" stroke="rgba(148,163,184,0.28)" stroke-width="1" stroke-dasharray="3 4"/>
<text x="255.8" y="282" text-anchor="middle" style="font-size:10px;fill:currentColor;opacity:0.5">5,000</text>
<line x1="333.5" y1="14" x2="333.5" y2="266" stroke="rgba(148,163,184,0.28)" stroke-width="1" stroke-dasharray="3 4"/>
<text x="333.5" y="282" text-anchor="middle" style="font-size:10px;fill:currentColor;opacity:0.5">10,000</text>
<line x1="411.3" y1="14" x2="411.3" y2="266" stroke="rgba(148,163,184,0.28)" stroke-width="1" stroke-dasharray="3 4"/>
<text x="411.3" y="282" text-anchor="middle" style="font-size:10px;fill:currentColor;opacity:0.5">15,000</text>
<text x="178" y="282" text-anchor="middle" style="font-size:10px;fill:currentColor;opacity:0.5">0</text>
<text x="6" y="27" style="font-size:11.5px;fill:currentColor;font-family:var(--mono)">36.138.127.161</text>
<text x="126" y="27" style="font-size:10.5px;fill:currentColor;opacity:0.55">深圳·广东</text>
<rect x="178" y="17" width="256.0" height="14" rx="3" fill="#3b82f6"/>
<text x="439.0" y="28" style="font-size:10.5px;fill:currentColor;opacity:0.75">16,461</text>
<text x="6" y="53" style="font-size:11.5px;fill:currentColor;font-family:var(--mono)">36.139.205.200</text>
<text x="126" y="53" style="font-size:10.5px;fill:currentColor;opacity:0.55">成都·四川</text>
<rect x="178" y="43" width="255.3" height="14" rx="3" fill="#3b82f6"/>
<text x="438.3" y="54" style="font-size:10.5px;fill:currentColor;opacity:0.75">16,417</text>
<text x="6" y="79" style="font-size:11.5px;fill:currentColor;font-family:var(--mono)">36.134.73.253</text>
<text x="126" y="79" style="font-size:10.5px;fill:currentColor;opacity:0.55">兰州·甘肃</text>
<rect x="178" y="69" width="218.7" height="14" rx="3" fill="#3b82f6"/>
<text x="401.7" y="80" style="font-size:10.5px;fill:currentColor;opacity:0.75">14,065</text>
<text x="6" y="105" style="font-size:11.5px;fill:currentColor;font-family:var(--mono)">36.137.48.30</text>
<text x="126" y="105" style="font-size:10.5px;fill:currentColor;opacity:0.55">长春·吉林</text>
<rect x="178" y="95" width="218.6" height="14" rx="3" fill="#3b82f6"/>
<text x="401.6" y="106" style="font-size:10.5px;fill:currentColor;opacity:0.75">14,056</text>
<text x="6" y="131" style="font-size:11.5px;fill:currentColor;font-family:var(--mono)">36.213.162.44</text>
<text x="126" y="131" style="font-size:10.5px;fill:currentColor;opacity:0.55">苏州·江苏</text>
<rect x="178" y="121" width="205.6" height="14" rx="3" fill="#3b82f6"/>
<text x="388.6" y="132" style="font-size:10.5px;fill:currentColor;opacity:0.75">13,220</text>
<text x="6" y="157" style="font-size:11.5px;fill:currentColor;font-family:var(--mono)">36.140.126.159</text>
<text x="126" y="157" style="font-size:10.5px;fill:currentColor;opacity:0.55">杭州·浙江</text>
<rect x="178" y="147" width="200.6" height="14" rx="3" fill="#3b82f6"/>
<text x="383.6" y="158" style="font-size:10.5px;fill:currentColor;opacity:0.75">12,896</text>
<text x="6" y="183" style="font-size:11.5px;fill:currentColor;font-family:var(--mono)">36.140.243.181</text>
<text x="126" y="183" style="font-size:10.5px;fill:currentColor;opacity:0.55">北京·北京</text>
<rect x="178" y="173" width="199.9" height="14" rx="3" fill="#3b82f6"/>
<text x="382.9" y="184" style="font-size:10.5px;fill:currentColor;opacity:0.75">12,851</text>
<text x="6" y="209" style="font-size:11.5px;fill:currentColor;font-family:var(--mono)">36.137.50.89</text>
<text x="126" y="209" style="font-size:10.5px;fill:currentColor;opacity:0.55">兰州·甘肃</text>
<rect x="178" y="199" width="194.9" height="14" rx="3" fill="#3b82f6"/>
<text x="377.9" y="210" style="font-size:10.5px;fill:currentColor;opacity:0.75">12,535</text>
<text x="6" y="235" style="font-size:11.5px;fill:currentColor;font-family:var(--mono)">36.213.210.56</text>
<text x="126" y="235" style="font-size:10.5px;fill:currentColor;opacity:0.55">苏州·江苏</text>
<rect x="178" y="225" width="174.9" height="14" rx="3" fill="#3b82f6"/>
<text x="357.9" y="236" style="font-size:10.5px;fill:currentColor;opacity:0.75">11,245</text>
<text x="6" y="261" style="font-size:11.5px;fill:currentColor;font-family:var(--mono)">36.140.166.61</text>
<text x="126" y="261" style="font-size:10.5px;fill:currentColor;opacity:0.55">北京·北京</text>
<rect x="178" y="251" width="173.7" height="14" rx="3" fill="#3b82f6"/>
<text x="356.7" y="262" style="font-size:10.5px;fill:currentColor;opacity:0.75">11,172</text>
</svg>

图 2：可归因到具体 IP 的 323,222 次请求中，前 10 个来源 IP 合计 134,918 次（41.7%）；城市/省份取自 aaWAF 封禁表。

### 12-26 17:15:05–17:17:34：智能 CC 短暂误封 2 个回源节点

- 17:15:05，aaWAF 的智能 CC 防护因「60 秒内累计超过 120 次请求」命中，把 2 个回源节点当成攻击来源 IP 写入封禁（单次 300 秒）。
- 17:15:05–17:17:34 共 157 次 DG-Probe 请求返回 444；17:17 之后又恢复成 200，之后不再出现 CC 封禁记录。
- 原因很直接：站点在 CDN 后面，源站看到的来源地址是回源节点；按 IP 做 CC 限速或封禁，先封到的恰恰是回源节点自己。

### 12-26 17:17–18:33:52：攻击速率不变，等待人工处置

- 这一段（17:15:05–18:33:52）共 97,021 次请求：96,861 次 200、157 次 444、3 次 502；平均 20.5 次/秒（1,231 次/分钟）。
- 3 次 502 出现在 17:57:31 和 17:58:56（两次），属于少量回源异常。
- 从源站日志看，除了 17:15 那两分半的 444，其余时间都在正常返回 200，攻击没有任何减弱。

### 12-26 18:33:52–19:35:06：UA 规则生效，状态码从 200 变成 444/403，速率却没变

- 18:33:52 在 aaWAF 新增自定义规则，UA 匹配 `DG-Probe` 的请求直接拒绝。18:33:53 起出现 403 与 444；403 集中到 18:56:05 结束（共 1,667 次），之后全部为 444。
- 从规则生效到 19:35:06 日志结束，这一段共 72,954 次请求：444 71,284 次（97.7%）、403 1,667 次、200 仅 3 次。封禁表同时在 18:34:02–18:55:50 写入 133 条 `inc` 记录，风险类型为「自定义拦截: [DG-Probe]」，单次封禁 600 秒。
- 但速率几乎没降：这一段平均 19.9 次/秒（1,191 次/分钟），每 10 分钟仍在 11,418–12,670 次之间；与规则生效前的 20.8 次/秒只差约 4%。峰值反而出现在这一段：19:01 达到 1,511 次/分钟，18:34:07 达到 137 次/秒。
- 这组数据印证了前面的判断：在源站 WAF 上拦，只是让应用层不再处理请求；请求和连接仍然到源站，速率没有实质变化。

堡塔云WAF 控制台侧的统计与源站逐请求日志口径不同，但指向同一批流量：拦截记录里的「恶意请求」共 1,541 条，其中 1,534 条（99.55%）攻击类型都是「自定义拦截:[DG-Probe]」，URI 均为 `/`；规则命中记录 3,004 条，命中的主要是「自定义拦截---匹配到规则名称[DG-Probe]」。控制台当日总请求约 33 万次，绝大多数也是这批 DG-Probe 请求。源站日志里的 7 万余次 444 是逐请求计数，控制台的 1,541 是拦截记录条数，两者不是同一个口径。

![堡塔云WAF 防护大屏（12-26 21 点 51 分截图）：今日请求数 333,687、恶意请求数 1,541；自定义拦截 1,534 次占 99.55%，来源集中在中国（57 个 IP）](./_assets/dg-probe-waf-dashboard.jpg)

![堡塔云WAF 拦截记录（1,541 条）：可见记录的攻击类型均为自定义拦截 DG-Probe，URI 均为 `/`，域名 4.wsmdn.top](./_assets/dg-probe-waf-blocks.jpg)

![堡塔云WAF 规则命中记录（3,004 条）：大量命中「自定义拦截---匹配到规则名称[DG-Probe]」，时间集中在 19 点 34 分至 19 点 35 分](./_assets/dg-probe-waf-hits.jpg)

### 12-26 19:35:06 之后：源站日志归零

- 19:35:06 是源站日志里最后一条 DG-Probe 请求，最后一个 10 分钟窗口（19:30–19:35）只有 5,765 次。
- 之后在 CDN 侧用自定义规则拦截全部 DG-Probe 流量，源站带宽和连接压力解除。攻击流量本身没有停，只是源站不再收到。

<svg viewBox="0 0 520 288" role="img" aria-label="12-26 每 10 分钟 DG-Probe 请求量与响应状态堆叠柱状图" style="width:100%;height:auto;display:block;overflow:visible">
<line x1="46" y1="196.6" x2="508" y2="196.6" stroke="rgba(148,163,184,0.35)" stroke-width="1" stroke-dasharray="3 4"/>
<text x="40" y="200.1" text-anchor="end" style="font-size:10.5px;fill:currentColor;opacity:0.6">4,000</text>
<line x1="46" y1="149.1" x2="508" y2="149.1" stroke="rgba(148,163,184,0.35)" stroke-width="1" stroke-dasharray="3 4"/>
<text x="40" y="152.6" text-anchor="end" style="font-size:10.5px;fill:currentColor;opacity:0.6">8,000</text>
<line x1="46" y1="101.7" x2="508" y2="101.7" stroke="rgba(148,163,184,0.35)" stroke-width="1" stroke-dasharray="3 4"/>
<text x="40" y="105.2" text-anchor="end" style="font-size:10.5px;fill:currentColor;opacity:0.6">12,000</text>
<text x="40" y="247.5" text-anchor="end" style="font-size:10.5px;fill:currentColor;opacity:0.6">0</text>
<line x1="46" y1="244" x2="508" y2="244" stroke="rgba(148,163,184,0.6)" stroke-width="1"/>
<rect x="48.0" y="110.6" width="13.1" height="133.4" fill="#3b82f6"/>
<rect x="65.1" y="96.9" width="13.1" height="147.1" fill="#3b82f6"/>
<rect x="82.2" y="97.1" width="13.1" height="146.9" fill="#3b82f6"/>
<rect x="99.3" y="96.9" width="13.1" height="147.1" fill="#3b82f6"/>
<rect x="116.4" y="96.9" width="13.1" height="147.1" fill="#3b82f6"/>
<rect x="133.6" y="104.3" width="13.1" height="139.7" fill="#3b82f6"/>
<rect x="150.7" y="99.7" width="13.1" height="144.3" fill="#3b82f6"/>
<rect x="167.8" y="94.9" width="13.1" height="149.1" fill="#3b82f6"/>
<rect x="184.9" y="93.2" width="13.1" height="150.8" fill="#3b82f6"/>
<rect x="202.0" y="93.5" width="13.1" height="150.5" fill="#3b82f6"/>
<rect x="219.1" y="92.9" width="13.1" height="151.1" fill="#3b82f6"/>
<rect x="236.2" y="92.6" width="13.1" height="151.4" fill="#3b82f6"/>
<rect x="253.3" y="93.3" width="13.1" height="150.7" fill="#3b82f6"/>
<rect x="253.3" y="91.4" width="13.1" height="1.9" fill="#ef4444"/>
<rect x="270.4" y="94.6" width="13.1" height="149.4" fill="#3b82f6"/>
<rect x="287.6" y="94.8" width="13.1" height="149.2" fill="#3b82f6"/>
<rect x="304.7" y="93.3" width="13.1" height="150.7" fill="#3b82f6"/>
<rect x="321.8" y="93.2" width="13.1" height="150.8" fill="#3b82f6"/>
<rect x="338.9" y="97.3" width="13.1" height="146.7" fill="#3b82f6"/>
<rect x="356.0" y="103.9" width="13.1" height="140.1" fill="#3b82f6"/>
<rect x="373.1" y="108.6" width="13.1" height="135.4" fill="#3b82f6"/>
<rect x="390.2" y="191.2" width="13.1" height="52.8" fill="#3b82f6"/>
<rect x="390.2" y="112.2" width="13.1" height="78.9" fill="#ef4444"/>
<rect x="390.2" y="104.8" width="13.1" height="7.5" fill="#f59e0b"/>
<rect x="407.3" y="110.4" width="13.1" height="133.6" fill="#ef4444"/>
<rect x="407.3" y="103.3" width="13.1" height="7.1" fill="#f59e0b"/>
<rect x="424.4" y="108.3" width="13.1" height="135.7" fill="#ef4444"/>
<rect x="424.4" y="103.1" width="13.1" height="5.2" fill="#f59e0b"/>
<rect x="441.6" y="93.8" width="13.1" height="150.2" fill="#ef4444"/>
<rect x="458.7" y="103.9" width="13.1" height="140.1" fill="#ef4444"/>
<rect x="475.8" y="105.7" width="13.1" height="138.3" fill="#ef4444"/>
<rect x="492.9" y="175.6" width="13.1" height="68.4" fill="#ef4444"/>
<text x="88.8" y="261" text-anchor="middle" style="font-size:10.5px;fill:currentColor;opacity:0.55">15:30</text>
<text x="140.1" y="261" text-anchor="middle" style="font-size:10.5px;fill:currentColor;opacity:0.55">16:00</text>
<text x="191.4" y="261" text-anchor="middle" style="font-size:10.5px;fill:currentColor;opacity:0.55">16:30</text>
<text x="242.8" y="261" text-anchor="middle" style="font-size:10.5px;fill:currentColor;opacity:0.55">17:00</text>
<text x="294.1" y="261" text-anchor="middle" style="font-size:10.5px;fill:currentColor;opacity:0.55">17:30</text>
<text x="345.4" y="261" text-anchor="middle" style="font-size:10.5px;fill:currentColor;opacity:0.55">18:00</text>
<text x="396.8" y="261" text-anchor="middle" style="font-size:10.5px;fill:currentColor;opacity:0.55">18:30</text>
<text x="448.1" y="261" text-anchor="middle" style="font-size:10.5px;fill:currentColor;opacity:0.55">19:00</text>
<text x="499.4" y="261" text-anchor="middle" style="font-size:10.5px;fill:currentColor;opacity:0.55">19:30</text>
<line x1="259.9" y1="76" x2="259.9" y2="244" stroke="rgba(100,116,139,0.55)" stroke-width="1" stroke-dasharray="4 3"/>
<text x="259.9" y="69" text-anchor="middle" style="font-size:11px;fill:currentColor;opacity:0.82">17:15 CC 误封</text>
<line x1="393.4" y1="76" x2="393.4" y2="244" stroke="rgba(100,116,139,0.55)" stroke-width="1" stroke-dasharray="4 3"/>
<text x="393.4" y="69" text-anchor="middle" style="font-size:11px;fill:currentColor;opacity:0.82">18:33 UA 规则</text>
<line x1="499.4" y1="76" x2="499.4" y2="244" stroke="rgba(100,116,139,0.55)" stroke-width="1" stroke-dasharray="4 3"/>
<text x="501.4" y="69" text-anchor="end" style="font-size:11px;fill:currentColor;opacity:0.82">19:35 CDN</text>
<rect x="46" y="12" width="9" height="9" rx="2" fill="#3b82f6"/>
<text x="60" y="20.5" style="font-size:11px;fill:currentColor;opacity:0.78">200 正常放行</text>
<rect x="164" y="12" width="9" height="9" rx="2" fill="#ef4444"/>
<text x="178" y="20.5" style="font-size:11px;fill:currentColor;opacity:0.78">444 WAF 断开</text>
<rect x="282" y="12" width="9" height="9" rx="2" fill="#f59e0b"/>
<text x="296" y="20.5" style="font-size:11px;fill:currentColor;opacity:0.78">403 集中拒绝</text>
</svg>

图 1：12-26 15:10–19:40 每 10 分钟 DG-Probe 请求量（堆叠柱），蓝 200、红 444、琥珀 403。虚线分别标出 17:15 智能 CC 误封回源节点（仅 157 次）、18:33:52 UA 规则生效、19:35 CDN 侧拦截。最直观的一点是：规则生效前后柱高几乎相同，只是从整根蓝色变成了整根红色。

---

## 攻击者画像（12-26）

- **60 个来源 IP**：源站日志共归因到 323,222 次请求（99.5%）；余下 1,592 条（0.49%）的日志段缺少来源 IP 字段，未能归因到具体 IP。
- **封禁情况**：60 个 IP 里有 52 个被自定义规则写入 aaWAF 封禁表（`block_type=inc`，单次 600 秒，18:34:02–18:55:50 共 133 条记录）；另外 8 个请求量较小（4 个 380–732 次，4 个仅 1–6 次），没有进入封禁表。封禁表里另有 2 条 `cc` 记录，是 17:15 误封的 2 个回源节点。
- **地域分布**：52 个被拦截 IP 覆盖 14 个省市——江苏 13、北京 9、四川 8、广东 6、陕西 3、湖南 3、甘肃 2、云南 2，吉林、山西、浙江、江西、天津、黑龙江各 1。按城市看，苏州 13、北京 9、成都 8、深圳 5、西安 3、长沙 3、兰州 2、昆明 2。
- **网段特征**：56 个 IP 属于中国移动 36.x 段；另有 112.33.24.106（广州，2,586 次），以及 3 个只有个位数请求的 IPv6/代理地址（6 次、2 次、2 次）。
- **活跃时间**：前 10 名 IP 都在 15:10:53–15:11:04 之间首次出现，直到 19:34:59–19:35:06 才停止，从头到尾打了 4 个半小时；前 10 名合计 134,918 次（41.7%），前 20 名合计 224,773 次（69.5%）。
- **单 IP 规模**：请求最多的是 36.138.127.161（深圳，16,461 次）和 36.139.205.200（成都，16,417 次），各自约占可归因请求的 5.1%。
- **行为一致**：全部只打 `GET /`、同一个 UA，单 IP 从头打到尾；被封禁的 IP 几乎都出现过 403（多数在 20–30 次），与 18:33–18:56 403 集中出现的时间吻合。

<details style="margin:1.25em 0 2em">
<summary style="font-size:13px;cursor:pointer;color:var(--text-secondary)">展开完整 60 个来源 IP 与请求数</summary>
<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(218px,1fr));gap:2px 12px;margin-top:0.9em">
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.138.127.161</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 深圳/广东 · 16,461 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.139.205.200</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 成都/四川 · 16,417 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.134.73.253</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 兰州/甘肃 · 14,065 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.137.48.30</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 长春/吉林 · 14,056 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.213.162.44</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 苏州/江苏 · 13,220 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.140.126.159</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 杭州/浙江 · 12,896 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.140.243.181</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 北京/北京 · 12,851 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.137.50.89</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 兰州/甘肃 · 12,535 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.213.210.56</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 苏州/江苏 · 11,245 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.140.166.61</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 北京/北京 · 11,172 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.138.248.173</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 苏州/江苏 · 11,123 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.140.218.131</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 北京/北京 · 10,257 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.133.98.254</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 西安/陕西 · 10,161 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.139.214.221</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 成都/四川 · 10,054 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.139.212.205</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 成都/四川 · 9,979 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.140.196.231</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 北京/北京 · 8,603 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.133.103.162</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 西安/陕西 · 8,175 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.213.195.73</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 苏州/江苏 · 7,748 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.148.4.40</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 长沙/湖南 · 7,133 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.140.231.63</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 北京/北京 · 6,622 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.137.20.130</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 昆明/云南 · 6,424 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.137.20.228</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 昆明/云南 · 6,060 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.133.16.135</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 长沙/湖南 · 5,965 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.164.3.138</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 北京/北京 · 5,891 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.140.231.236</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 北京/北京 · 5,297 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.134.80.209</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 南昌/江西 · 5,156 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.139.205.212</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 成都/四川 · 5,054 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.213.110.125</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 苏州/江苏 · 4,652 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.134.76.179</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 太原/山西 · 4,425 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.139.214.209</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 成都/四川 · 4,373 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.133.103.99</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 西安/陕西 · 3,773 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.213.150.37</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 苏州/江苏 · 3,418 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.213.164.189</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 苏州/江苏 · 2,845 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.139.26.203</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 深圳/广东 · 2,836 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.213.204.219</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 苏州/江苏 · 2,606 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">112.33.24.106</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 广州/广东 · 2,586 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.139.26.16</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 深圳/广东 · 2,384 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.138.248.179</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 苏州/江苏 · 2,182 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.137.144.220</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 长沙/湖南 · 2,019 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.213.129.245</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 苏州/江苏 · 1,913 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.140.221.254</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 北京/北京 · 1,861 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.134.64.213</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 天津/天津 · 1,748 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.139.205.201</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 成都/四川 · 1,590 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.139.205.222</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 成都/四川 · 1,590 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.140.196.150</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 北京/北京 · 1,443 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.212.93.230</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 苏州/江苏 · 1,415 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.138.125.250</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 深圳/广东 · 1,283 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.138.125.175</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 深圳/广东 · 1,219 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.212.195.239</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 苏州/江苏 · 1,197 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.138.129.154</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 哈尔滨/黑龙江 · 1,191 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.138.238.164</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 苏州/江苏 · 1,135 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.213.164.210</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 归属未知 · 732 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.140.231.20</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 归属未知 · 708 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.133.201.15</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 成都/四川 · 604 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.134.67.54</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 归属未知 · 483 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.134.75.211</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 归属未知 · 380 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">2409:8a20:c67d:4620:b80e:6afd:f60b:ee22</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 归属未知 · 6 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">2a09:bac1:1980:20::57f:78</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 归属未知 · 2 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">104.28.208.134</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 归属未知 · 2 次</span></span>
<span style="font-size:12px;line-height:1.75;font-family:var(--mono);white-space:nowrap"><span style="font-size:12px;color:var(--text-primary)">36.149.127.88</span><span style="font-size:11.5px;color:var(--text-secondary)"> · 归属未知 · 1 次</span></span>
</div>
</details>

---

## 攻击数据分析（12-26 15:10–19:35）

### 规模与请求特征

- 持续时间：4 小时 24 分 13 秒
- 总请求数：324,814 次；其中 323,222 次可归因到 60 个来源 IP
- 同期其他请求：10,422 次（DG-Probe 占 **96.9%**）
- 平均速率：约 20.5 次/秒（约 1,229 次/分钟）
- 分阶段平均速率：15:10–17:15 为 20.8 次/秒；17:15–18:33 为 20.5 次/秒；18:33–19:35 为 19.9 次/秒，三段几乎持平
- 峰值：1,511 次/分钟（19:01）；最高单秒 137 次（18:34:07）
- 请求方法与路径：全部为 `GET /`，仅 1 次 `/favicon.ico`
- User-Agent：全部为 `Mozilla/5.0 (compatible; DG-Probe/1.0)`
- 来源分布：60 个 IP，覆盖 14 个省市，52 个被写入封禁表

### 每小时请求量

- 15 时（自 15:10 起）：60,864 次
- 16 时：74,686 次
- 17 时：76,250 次
- 18 时：71,101 次
- 19 时（至 19:35）：41,913 次

请求量非常平稳，没有参数、漏洞 payload 或路径变化，属于典型的**量级消耗型 L7 攻击**：用大量来源分散的普通请求，持续占用连接处理能力与请求配额。

### 响应结果

- 200：251,703 次（77.5%）——15:10:53–18:33:52 基本全部返回 200，18:33:53 规则生效后只剩 3 次
- 444：71,441 次（22.0%）——其中 157 次在 17:15:05–17:17:34（智能 CC 误封回源节点），71,284 次在 18:33:53–19:35:06（UA 规则静默断开）
- 403：1,667 次（0.5%）——集中在 18:33:53–18:56:05，与 444 同时出现，之后不再出现
- 502：3 次（<0.1%）——17:57:31、17:58:56（2 次），少量回源异常

18:33:52 自定义规则生效后到日志结束，仍有 72,954 次 DG-Probe 请求到达源站 WAF：其中 71,284 次返回 444（97.7%），1,667 次返回 403，仅 3 次返回 200。

需要特别注意：**在源站 WAF 拦截并没有降低请求速率**，18:40–19:20 仍稳定在每 10 分钟 1.1–1.3 万次，只是响应从 200 变成了 444；直到 19:35 在 CDN 层拦截后，源站才真正看不到这些流量。

### 对正常访问的影响

- 攻击期间 DG-Probe 占了站点总请求量的 96.9%，正常监控、DDNS 探测等请求合计不足 3.2%。
- 源站访问明显变慢、不稳定；期间 aaWAF 日志模块还出现过 `log_by_lua` 报错（上游响应时间字段为空导致取数失败）。
- 早期平台阶段更直接：EO Makers 与 Cloudflare 上的 lemon-getip 两处配额先后被耗尽，zakoflare 接手两天后也被击穿，最终才切回自建源站；多轮切换期间造成了严重服务中断。

---

## 攻击特点与失守原因

1. **目标集中、成本极低**：只打 `GET /`，不带参数、不试漏洞，每次响应体很小，但量级足够大；每个请求都会完整走到 WAF、getip 与日志链路。
2. **多 IP 分散**：60 个来源 IP、14 个省市，52 个被写入封禁表，单 IP 限速很难提前挡住；而在 CDN 后面，来源 IP 又会被回源节点覆盖，按 IP 做 CC 或封禁很容易误伤回源节点——17:15:05 的智能 CC 就把 2 个回源节点封了 300 秒，留下 157 次 444。
3. **只靠换平台解决不了问题**：从 EO Makers 到 Cloudflare 上的 lemon-getip，再到「盒情盒里的蛋饺」的 zakoflare、最后到自建源站，每轮切换都只是多撑了一段时间；只要没有在流量入口按特征拦掉，配额或带宽迟早还会被打满。
4. **源站拦截不等于减压**：18:33 的 aaWAF 规则虽然让请求拿到 444，但流量仍然到源站、仍然占用连接和 WAF 处理能力，速率基本没降；真正把压力卸掉的是 19:35 的 CDN 自定义规则。
5. **上游对流量性质的判断不可控**：zakoflare 那轮，服务商那边怀疑是慢速攻击。这类“多连接、小请求、高频次”的流量在不同平台的风控里可能被归成不同东西；依赖第三方节点或平台时，对方的配额、风控和处置策略都是外部变量。
6. **早期节点没留日志**：12-21 之前的 go-getip 与中转节点没有访问日志，无法量化前几轮攻击的规模，也缺少切换前后的对比数据。

---

## 处置措施

- **18:33:52**：aaWAF 新增自定义规则，匹配 UA 中的 `DG-Probe`，执行拒绝（无响应 444）；18:34:02 起封禁表同步把命中的来源 IP 记为「自定义拦截: [DG-Probe]」（单次 600 秒）。作用体现在应用层不再处理请求，但流量仍会到达源站 WAF。
- **19:35 后**：CDN 自定义规则拦截全部 DG-Probe 流量，源站日志里不再出现 DG-Probe 请求；攻击流量没有停，只是在边缘被挡住。
- **日志减负**：关闭了 getip 的逐请求诊断日志（`GETIP_LOG=0`），避免高压期间继续写 journal，同时减少敏感请求头落盘。

---

## 后续改进

- **拦截点前移**：UA 特征、路径异常、高频等规则优先配在 CDN/边缘，源站 WAF 只做兜底，避免“源站返回 444 了但压力没减”。
- **不要只依赖单 IP 限速**：CDN 后所有请求看起来都来自回源节点，按来源 IP 限流会误伤；要按 UA、路径、全局速率组合判断，必要时加人机验证。
- **应对 UA 轮换**：这次攻击固定用 `DG-Probe/1.0`，容易被精确命中；如果对方换 UA，需要靠“单路径高 QPS + 低路径多样性 + 多 IP 分散”这类行为特征兜底。
- **补上历史可观测性**：所有中转节点、Serverless 节点也保留访问日志并汇总统计，至少记录时间、来源 IP、UA、路径、状态码；设置请求量突增和平台配额告警，避免再靠回忆复盘。
- **配额与兜底预案**：关注 Serverless 平台与第三方节点的调用、流量配额水位和告警，提前准备限流开关与切换方案；切换平台解决不了根因，规则要在入口先配好。
- **对上游判定有预期**：低带宽高频次流量可能被服务商当成慢速攻击，选第三方节点时提前了解对方的异常流量判定和处置方式，保留与服务商沟通的渠道。

---

## 数据来源

- aaWAF 站点访问日志（含 `X-Forwarded-For`、UA、响应状态；其中 1,592 条缺少来源 IP 字段）
- aaWAF 自定义规则配置与规则命中记录
- aaWAF 封禁表（`blocking_ip`；52 个攻击 IP 的 `inc` 记录与 2 条回源节点的 `cc` 误封记录）
- 腾讯云 EdgeOne Makers 用量（12-12 至 12-18 每日安全加速请求数、Edge Functions 执行次数；30 天套餐消耗）
- Cloudflare Workers `lemon-getip` 指标（12-17 00:00 至 12-19 00:00，GMT+8）
- 12-17 至 12-21 部分无本机日志，来自运维时间线记录、与节点提供方「盒情盒里的蛋饺」的聊天记录和服务器提供方反馈
- 堡塔云WAF 控制台截图（12-26 21 点 51 分至 21 点 54 分：防护大屏、拦截记录、规则命中记录）

除攻击来源 IP 外，全文不包含自有服务器与回源节点地址。
