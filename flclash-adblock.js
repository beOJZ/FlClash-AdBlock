// FlClash-AdBlock v1.0.0 | https://github.com/beOJZ/FlClash-AdBlock
// Subscription extension. No requests are made by this script.
function main(config) {
  "use strict";

  // 仅修改已有规则的完整配置。节点列表、空配置和异常输入原样返回。
  if (!config || !Array.isArray(config.rules) || !config.rules.length) return config;
  const current = config["rule-providers"];
  if (current != null && (typeof current !== "object" || Array.isArray(current))) return config;

  const sources = [
    ["AWAvenue", "https://raw.githubusercontent.com/TG-Twilight/AWAvenue-Ads-Rule/main/Filters/AWAvenue-Ads-Rule-Clash-No.Unwelcome.yaml"],
    ["anti-AD", "https://raw.githubusercontent.com/privacy-protection-tools/anti-AD/master/anti-ad-clash.yaml"]
  ];

  // 仅从本脚本的拦截范围排除，仍由原配置决定出口。默认精确匹配。
  // 本地修改可在这里追加主机名；例如 "+.example.org" 也会包含子域名。
  const preserve = [
    "raw.githubusercontent.com",
    "ab.chatgpt.com",
    "dns.alidns.com", "doh.pub", "dns.google", "cloudflare-dns.com",
    "mtalk.google.com", "+.push.apple.com", "jpush.cn", "jpush.io",
    "auth.wosms.cn", "config.cmpassport.com", "enrichgw.10010.com",
    "hmrz.wo.cn", "id.mail.wo.cn", "id6.me", "log.cmpassport.com",
    "log1.cmpassport.com", "mdn.open.wo.cn", "mob.com", "nishub1.10010.com",
    "opencloud.wostore.cn", "ye.dun.163yun.com"
  ];

  const providers = { ...current };
  // 同名但内容不同的资源属于用户：另取名字，不覆盖。重复执行复用相同定义。
  function register(label, spec) {
    const base = "FCAB-" + label;
    let name = base;
    for (let suffix = 2; Object.prototype.hasOwnProperty.call(providers, name); suffix++) {
      const old = providers[name];
      if (old && Object.keys(old).length === Object.keys(spec).length &&
          Object.keys(spec).every(key => JSON.stringify(old[key]) === JSON.stringify(spec[key]))) {
        return name;
      }
      name = base + "-" + suffix;
    }
    providers[name] = spec;
    return name;
  }

  // 不指定 path：让内核管理下载缓存，避免覆盖其他配置的文件。
  const skip = preserve.length ? register("Preserve", {
    type: "inline", behavior: "domain", payload: preserve
  }) : null;
  const added = sources.map(([label, url]) => {
    const name = register(label, {
      type: "http", behavior: "domain", format: "yaml", url, interval: 86400
    });
    return skip
      ? "AND,((RULE-SET," + name + "),(NOT,((RULE-SET," + skip + ")))),REJECT"
      : "RULE-SET," + name + ",REJECT";
  }).filter(rule => !config.rules.includes(rule));

  // 原有局域网直连仍优先。仅两条广告规则先于其余分流，不改变原规则相对顺序。
  const rules = config.rules.slice();
  let index = 0;
  while (index < rules.length &&
         /^\s*GEOIP\s*,\s*LAN\s*,\s*DIRECT\s*(?:,\s*no-resolve\s*)?$/i.test(rules[index])) {
    index++;
  }
  rules.splice(index, 0, ...added);
  return { ...config, "rule-providers": providers, rules };
}
