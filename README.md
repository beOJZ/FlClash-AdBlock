# FlClash-AdBlock

独立于订阅的 FlClash 去广告扩展脚本（兼容 Concord / Mihomo 内核），融合 **秋风广告规则（No.Unwelcome 广告 + 隐私）** 与 **anti-AD**，无需开启 HTTPS 解密（MITM），不改动原有节点、策略组与 DNS 配置。

## 特性

- **独立于订阅**：一次导入，可自由绑定到任意 Clash / FlClash 订阅，订阅更新后自动生效，随时可解绑回滚。
- **双源强拦截**：
  - `FCAB-AWAvenue`：[AWAvenue-Ads-Rule](https://github.com/TG-Twilight/AWAvenue-Ads-Rule) `No.Unwelcome`（广告 + 隐私统计）
  - `FCAB-anti-AD`：[anti-AD](https://github.com/privacy-protection-tools/anti-AD) Clash 域名规则集
- **防误杀保护（`FCAB-Preserve`）**：内联豁免列表，自动放行常见加密 DNS、推送服务、运营商一键登录域名及 `ab.chatgpt.com`（豁免仅表示不被本脚本 `REJECT`，流量仍按原订阅分流）。
- **无侵入合并**：
  - 仅在 `GEOIP,LAN,DIRECT` 之后插入 2 条 `AND,((RULE-SET,...),(NOT,((RULE-SET,FCAB-Preserve)))),REJECT` 规则。
  - 保留原有 `proxies`、`proxy-groups`、`dns`、`mode` 及其他规则顺序。
  - 幂等执行；若原配置存在同名 `rule-providers`，自动避让不覆盖。
  - 不硬编码本地 `path`，由内核自行隔离缓存。

## FlClash 使用方法（Windows / Android / macOS / Linux）

### 1. 导入脚本（推荐远程 URL）

复制以下直链地址：

```text
https://raw.githubusercontent.com/beOJZ/FlClash-AdBlock/main/flclash-adblock.js
```

在 FlClash 中打开 **工具 → 脚本 → 右上角「+」→ 通过 URL 导入**，粘贴上方地址并保存。

### 2. 绑定到订阅

进入 **配置** 页面 → 打开目标订阅的 **扩展 → 扩展脚本** → 选择 `flclash-adblock` → 保存并应用即可。

- 切换或新增任意订阅，只需在对应订阅的「扩展脚本」里选中本脚本，无需修改订阅源。
- 如需停用，将「扩展脚本」改回 **无** 即可完全恢复原配置。

## iOS Loon 配套用法

iOS 端 Loon 无需替换整份订阅配置，也无需开启 MITM 解密，直接在现用配置的 **规则 → 远程规则** 中分别添加官方规则并将策略设为 `REJECT` 即可：

- 秋风广告规则（No.Unwelcome）：`https://raw.githubusercontent.com/TG-Twilight/AWAvenue-Ads-Rule/main/Filters/AWAvenue-Ads-Rule-Loon-No.Unwelcome.module`（或在分流规则中按需引用域名列表）
- anti-AD：`https://raw.githubusercontent.com/privacy-protection-tools/anti-AD/master/anti-ad-surge.txt`（策略选 `REJECT`）

## 自定义豁免域名

如需本地放行额外域名，可在 FlClash 脚本编辑器中打开脚本，往 `preserve` 数组追加域名（精确匹配如 `"example.com"`，含子域名如 `"+.example.com"`）。

## 本地测试

```bash
node --test test/extension.test.cjs
```

如需连同 Concord 原生内核校验一起运行：

```powershell
$env:FLCLASH_CORE = "D:\FlClash\FlClashCore.exe"
node --test test/extension.test.cjs
```

## 致谢

- [TG-Twilight/AWAvenue-Ads-Rule](https://github.com/TG-Twilight/AWAvenue-Ads-Rule)
- [privacy-protection-tools/anti-AD](https://github.com/privacy-protection-tools/anti-AD)
- [concord-net/FlClash](https://github.com/concord-net/FlClash)
