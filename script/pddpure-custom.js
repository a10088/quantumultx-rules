// PDDPure custom rewrite (2027-01-01)
// Written from scratch for a10088/quantumultx-rules, replacing the mirrored
// upstream script (backed up under backup/). Design: minimal intervention.
// Only filter bottom tabs / icons / banners; never delete dy_module and
// never force-sync buffer_bottom_tabs, so the app does not reject the
// homepage config and fall back to the uncleaned layout on refresh.
// Panel args come from the Visual panel via $argument.
(function () {
  "use strict";
  var DBG = [];
  function dbgSave() {
    try { $prefs.setValueForKey(DBG.join(";;"), "PDDPure_debug"); } catch (e) {}
  }

  // ---- panel args ----
  var arg = {};
  try {
    String(typeof $argument === "string" ? $argument : "").split("&").forEach(function (p) {
      var i = p.indexOf("=");
      if (i > 0) arg[decodeURIComponent(p.slice(0, i))] = decodeURIComponent(p.slice(i + 1));
    });
  } catch (e) {}
  function bool(k, d) { return arg[k] === "true" ? true : arg[k] === "false" ? false : d; }
  var opt = {
    showIcons: bool("show_icons", false),
    showSubsidy: bool("show_subsidy", false),
    topOpts: arg.top_opts != null ? String(arg.top_opts) : "2",
    showAi: bool("show_ai", true),
    keepChat: bool("keep_chat", true),
    keepCat: bool("keep_cat_tab", false),
    keepVideo: bool("keep_video", false),
    keepPromo: bool("keep_promo", true),
    hideBanners: bool("hide_banners", true),
    cleanPersonal: bool("clean_personal", true),
    cleanFeedAd: bool("clean_feed_ad", true)
  };

  var url = "";
  try { url = ($request && $request.url) || ""; } catch (e) {}

  // ---- request stage: local empty replies for popup/red-dot endpoints ----
  if (typeof $response === "undefined" || !$response) {
    if (/\/pddpure\//.test(url)) {
      $done({ response: { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" },
        body: "<meta charset=utf-8><body style='font-family:sans-serif;padding:24px'>设置在圈 X 编辑页的 Visual 面板里调整。</body>" } });
    } else {
      $done({ response: { status: 200, headers: { "Content-Type": "application/json" }, body: "{}" } });
    }
    return;
  }

  // ---- bigint-safe JSON ----
  var BI_RE = /("(?:\\.|[^"\\])*")|(-?\d{16,})(?=[,\]}])/g;
  function parseSafe(s) {
    return JSON.parse(s.replace(BI_RE, function (m, str, num) {
      return num ? '"__BI_' + num + '__"' : m;
    }));
  }
  function stringifySafe(o) {
    return JSON.stringify(o).replace(/"__BI_(-?\d+)__"/g, "$1");
  }

  var PROMO_RE = /元旦|大促|大额券|双11|双十一|双12|双十二|618|年货节|春节|中秋|国庆|情人节|开学季|清仓|promotionTab/;
  function tabKeep(t) {
    if (!t || typeof t !== "object") return false;
    if (opt.keepVideo) return true;
    var text = String(t.title || "") + " " + String(t.link || "");
    return !/多多视频|live_tab|video/.test(text);
  }
  function cleanTab(t) {
    ["gif", "badge", "red_spot", "corner_flag", "skin", "selected_icon_gif"].forEach(function (k) {
      if (k in t) delete t[k];
    });
    return t;
  }
  function filterTabs(list) {
    return list.filter(tabKeep).map(cleanTab);
  }

  function cleanHomepage(res) {
    ["bottom_tabs", "buffer_bottom_tabs"].forEach(function (k) {
      if (Array.isArray(res[k])) {
        var before = res[k].map(function (t) { return t && t.title; }).join(",");
        if (!opt.keepVideo && k === "bottom_tabs") {
          // replace the video tab with the category tab, keeping 5 tabs:
          // the app seems to reject a 4-tab bar on refresh and fall back
          var cat = null;
          if (Array.isArray(res.buffer_bottom_tabs)) {
            res.buffer_bottom_tabs.forEach(function (t) {
              if (t && String(t.link || "").split("?")[0] === "classification.html") cat = t;
            });
          }
          res[k] = res[k].map(function (t) {
            var text = String((t && t.title) || "") + " " + String((t && t.link) || "");
            if (/多多视频|live_tab|video/.test(text)) {
              return cat ? JSON.parse(JSON.stringify(cat))
                         : { title: "分类", link: "classification.html" };
            }
            return cleanTab(t);
          });
        } else {
          res[k] = filterTabs(res[k]);
        }
        DBG.push(k + " " + before + " -> " + res[k].map(function (t) { return t.title; }).join(","));
      }
    });
    // skins / promo dressing
    if (opt.hideBanners) {
      ["bottom_skin", "selected_bottom_skin", "top_skin", "icon_set_skin", "home_screen_skin"].forEach(function (k) {
        if (k in res) delete res[k];
      });
      if ("is_default_skin" in res) res.is_default_skin = true;
    }
    // top category bar
    if (Array.isArray(res.all_top_opts) && opt.topOpts !== "0") {
      if (opt.topOpts === "1") {
        res.all_top_opts = res.all_top_opts.filter(function (o) {
          return o && /推荐|recommend/i.test(String(o.opt_name || o.title || o.name || ""));
        });
        if ("preload_top_tab_id_list" in res) res.preload_top_tab_id_list = [];
        if ("top_opt_preload_num" in res) res.top_opt_preload_num = 0;
      } else {
        res.all_top_opts.forEach(function (o) {
          if (o && typeof o === "object") { delete o.icon; delete o.gif; delete o.badge; }
        });
      }
    }
    // icon grid under search bar
    if (!opt.showIcons) {
      ["icon_set", "slide_icon_set", "icon_fold_zone"].forEach(function (k) {
        if (Array.isArray(res[k])) res[k] = [];
        else if (res[k] && typeof res[k] === "object" && Array.isArray(res[k].icons)) res[k].icons = [];
      });
      if (Array.isArray(res.module_order)) {
        res.module_order = res.module_order.filter(function (m) {
          var name = typeof m === "string" ? m : (m && m.module_name) || "";
          return ["icon_set", "slide_icon_set", "icon_fold_zone"].indexOf(name) === -1;
        });
      }
    }
    if (opt.hideBanners && "carousel_banner_visible" in res) res.carousel_banner_visible = false;
    if (!opt.showSubsidy && Array.isArray(res.module_order)) {
      res.module_order = res.module_order.filter(function (m) {
        var name = typeof m === "string" ? m : (m && m.module_name) || "";
        return name.indexOf("billion_subsidy") === -1;
      });
    }
    // dy_module: trim only the banner/subsidy templates, keep the rest intact
    if (res.dy_module && typeof res.dy_module === "object") {
      if (opt.hideBanners) delete res.dy_module.irregular_banner_dy;
      if (!opt.showSubsidy) delete res.dy_module.billion_subsidy_entrance_dy;
      DBG.push("dyKeys=" + Object.keys(res.dy_module).join(","));
    }
  }

  function isAdItem(it) {
    if (!it || typeof it !== "object") return false;
    if (it.is_ad === true || it.isAd === true) return true;
    if (it.ad_info && typeof it.ad_info === "object") return true;
    if (it.ad_id != null && it.goods_id == null && it.goods_name == null) return true;
    var t = String(it.type || it.item_type || "");
    return t === "ad" || t === "advertisement";
  }
  function cleanFeed(node, depth) {
    if (!node || typeof node !== "object" || depth > 6) return;
    Object.keys(node).forEach(function (k) {
      var v = node[k];
      if (Array.isArray(v)) {
        var kept = v.filter(function (it) { return !isAdItem(it); });
        if (kept.length !== v.length) DBG.push("feed " + k + " " + v.length + "->" + kept.length);
        node[k] = kept;
        kept.forEach(function (it) { cleanFeed(it, depth + 1); });
      } else if (v && typeof v === "object") {
        cleanFeed(v, depth + 1);
      }
    });
  }

  var JUNK_RE = /借钱|贷款|信用卡|保险|理财|游戏|直播|短剧|小说|签到|抽奖|红包雨|天天领现金|多多果园|多多牧场|多多爱消除|现金签到/;
  function cleanPersonal(res) {
    var targets = [res];
    if (res.icon_set && typeof res.icon_set === "object") targets.push(res.icon_set);
    targets.forEach(function (t) {
      ["top_personal_icons", "third_personal_icons", "personal_icons", "icons"].forEach(function (k) {
        if (Array.isArray(t[k])) {
          t[k] = t[k].filter(function (ic) {
            if (!ic || typeof ic !== "object") return false;
            var text = String(ic.title || ic.name || ic.app_name || "");
            if (!opt.keepVideo && /视频|live/.test(text)) return false;
            return !JUNK_RE.test(text);
          });
        }
      });
    });
  }

  try {
    var body = $response.body || "";
    if (!body || body.charAt(0) !== "{") { $done({}); return; }
    var obj = parseSafe(body);
    var res = obj && obj.result;
    if (!res || typeof res !== "object") { $done({}); return; }
    DBG.push("kv=" + (opt.keepVideo ? 1 : 0) + " kp=" + (opt.keepPromo ? 1 : 0));
    if (/homepage\/hub/.test(url)) {
      cleanHomepage(res);
    } else if (/cells\/hub/.test(url)) {
      if (opt.cleanFeedAd) cleanFeed(res, 0);
    } else if (/personal\/hub/.test(url)) {
      if (opt.cleanPersonal) cleanPersonal(res);
    } else {
      $done({});
      return;
    }
    dbgSave();
    $done({ body: stringifySafe(obj) });
  } catch (e) {
    DBG.push("error=" + String(e && e.message || e));
    dbgSave();
    $done({});
  }
})();
