# quantumultx-rules

Quantumult X 规则仓库，圈 X 通过远程链接订阅。

- `filter/chelaile-ad.list` — 车来了第三方广告 SDK 分流拦截
- `rewrite/chelaile-feed-block.conf` — 车来了推荐信息流拦截
- `rewrite/abchina-mitm-exclude.conf` — 农行排除 MitM
- `rewrite/rednote-feed-time-merged.conf` + `script/rednote-feed-time-merged.js` — 小红书去广告+标题时间合并版
- `rewrite/pddpure-v3.conf` + `script/pddpure-v3.js` + `filter/pddpure.list` — 拼多多净化 PDDPure v3（镜像自 lailetijian-prog/qx-rewrite，源 Hey-sayiwanna）
