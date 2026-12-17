// generator.js — 模板规则生成引擎（浏览器版）
(function (global) {
    'use strict';
    const store = global.Store;

const PLATFORM_FORM = {
  '小红书': ['图文', '短视频'],
  '抖音': ['短视频', '直播'],
  '视频号': ['短视频', '直播']
};

// 常见实验方向（来自 experiment-pool.md，仅方向，不代表效果）
const EXPERIMENT_IDEAS = {
  '曝光': [
    { title: '标题写具体场景', hypothesis: '如果标题直接写出目标用户的具体场景，曝光会提高', method: '同一内容做两版标题，各发 1 条', metric: '曝光' },
    { title: '测试封面风格', hypothesis: '如果封面用真人出镜/大字标题，曝光会提高', method: '同一选题换封面，各发 1 条', metric: '曝光' },
    { title: '测试开头钩子', hypothesis: '如果开头 3 秒直接点出痛点，完播和曝光会提高', method: '同一脚本换开头，各发 1 条', metric: '曝光' }
  ],
  '互动': [
    { title: '结尾加提问', hypothesis: '如果结尾抛一个具体问题，互动会提高', method: '同类内容结尾加提问 vs 不加', metric: '互动率' },
    { title: '清单/模板类内容', hypothesis: '如果改成清单或模板形式，收藏会提高', method: '把一个选题做成清单图文', metric: '互动率' },
    { title: '评论区主动回复', hypothesis: '如果每条评论都回复，二次互动会提高', method: '发布后 1 小时内回复全部评论', metric: '互动率' }
  ],
  '关注 / 留资': [
    { title: '加了资料包引导', hypothesis: '如果提供免费资料包，留资数会提高', method: '内容结尾引导私信关键词领资料', metric: '私信/留资数' },
    { title: '免费诊断钩子', hypothesis: '如果提供免费诊断，私信数会提高', method: '内容中说明可私信领取诊断', metric: '私信数' },
    { title: '等待名单', hypothesis: '如果用等待名单收集意向，留资会更集中', method: '引导加入等待名单并登记', metric: '留资数' }
  ],
  '咨询': [
    { title: '明确价格区间', hypothesis: '如果内容里说明价格区间，有效咨询会更精准', method: '在一条内容里写明价格区间', metric: '有效咨询数' },
    { title: '常见问题解答', hypothesis: '如果用一条内容回答高频问题，咨询会提高', method: '整理 3 个高频问题做一期', metric: '有效咨询数' }
  ],
  '付费': [
    { title: '限时试用', hypothesis: '如果提供限时试用，付费人数会提高', method: '设置限时使用名额并说明', metric: '付费人数' },
    { title: '案例/过程展示', hypothesis: '如果展示真实过程记录，付费转化会提高', method: '发一条真实过程记录', metric: '付费人数' },
    { title: '一对一演示', hypothesis: '如果提供人工一对一演示，成交会提高', method: '私信引导预约演示', metric: '付费人数' }
  ],
  '复购 / 转介绍': [
    { title: '转介绍激励', hypothesis: '如果给转介绍激励，转介绍人数会提高', method: '说明推荐有礼并登记来源', metric: '转介绍人数' },
    { title: '复购提醒', hypothesis: '如果做使用回访，复购会提高', method: '对已付费用户做一次回访', metric: '复购人数' }
  ]
};

// 五段口播脚本结构（来自 video-script.md）
const SCRIPT_SECTIONS = [
  { key: 'hook', name: '开头钩子', tip: '直接说出目标用户的具体场景或问题；不用夸大或恐吓式表达。' },
  { key: 'pain', name: '痛点场景', tip: '一个具体场景，来自访谈或真实经历。' },
  { key: 'solution', name: '方案演示', tip: '录屏或实操；未上线产品如实说明是「内测 / 等待名单」。' },
  { key: 'proof', name: '证据', tip: '真实案例、过程数据、截图（需授权）；没有就写「待补充」，不编。' },
  { key: 'cta', name: '行动引导', tip: '只放一个：关注 / 领取资料 / 私信关键词 / 加入等待名单。' }
];

function textOr(v, fallback) {
  return (v && String(v).trim()) ? String(v).trim() : fallback;
}

function oneLinePositioning(p) {
  const who = textOr(p.audience, '___（目标用户）');
  const how = textOr(p.method, '___（你的方法/卖点）');
  const what = textOr(p.problem, '___（解决什么）');
  return '我帮 ' + who + '，用 ' + how + '，解决 ' + what + '。';
}

function genPillars(profile) {
  const problem = textOr(profile.problem, '目标用户的问题');
  const product = textOr(profile.product, '你的产品/服务');
  return [
    { name: '解决问题类', desc: '教程 / 清单 / 避坑，围绕「' + problem + '」', example: '3 步搞定' + problem + '；新手避坑清单' },
    { name: '证明类', desc: '案例 / 过程记录 / 前后对比，只用真实素材', example: '做一条「' + product + '」的真实过程记录；没有案例就先做过程记录，不编数据' },
    { name: '人设类', desc: '创业过程 / 一人公司日常 / 观点', example: '做' + product + '的第 N 天：一个真实的决策与取舍' }
  ];
}

function genFunnelTargets(funnel) {
  return funnel.map(function (row) {
    return Object.assign({}, row, {
      target: row.current && String(row.current).trim() ? '第二周比基线提高（比例自定，建议值）' : '首周跑基线'
    });
  });
}

function genExperimentFromIdea(idea, layer, index) {
  return {
    id: 'E' + (index + 1),
    layer: layer,
    name: idea.title,
    hypothesis: idea.hypothesis,
    method: idea.method,
    metric: idea.metric,
    criteria: '和自己的基线比，达到 ___ 算有效（建议值，可自行调整）',
    cycle: '1–2 周（建议值，可自行调整）',
    ice: { impact: 3, confidence: 3, ease: 3 },
    note: '建议分，待用户确认',
    conclusion: ''
  };
}

function suggestExperiments(weakestLayer, count) {
  const n = count || 3;
  const layer = EXPERIMENT_IDEAS[weakestLayer] ? weakestLayer : '曝光';
  const ideas = EXPERIMENT_IDEAS[layer].slice(0, n);
  return ideas.map(function (idea, i) { return genExperimentFromIdea(idea, layer, i); });
}

function iceTotal(exp) {
  const ice = exp.ice || {};
  return Number(ice.impact || 0) + Number(ice.confidence || 0) + Number(ice.ease || 0);
}

function sortExperiments(list) {
  return list.slice().sort(function (a, b) { return iceTotal(b) - iceTotal(a); });
}

// 内容日历：按每周可投入时间倒推频率（建议值），三支柱轮换，一条一个行动引导。
function genCalendar(profile, weeks, pillarNames) {
  const w = weeks || 2;
  const hours = Number(profile.hoursPerWeek) || 0;
  let perWeek = 3;
  if (hours > 0 && hours <= 3) perWeek = 2;
  else if (hours > 3 && hours <= 6) perWeek = 3;
  else if (hours > 6 && hours <= 10) perWeek = 4;
  else if (hours > 10) perWeek = 5;

  const platforms = (profile.platforms && profile.platforms.length) ? profile.platforms : ['小红书'];
  const pillars = (pillarNames && pillarNames.length) ? pillarNames : ['解决问题类', '证明类', '人设类'];
  const cta = textOr(profile.conversion, '关注 / 私信关键词');
  const onCamera = profile.onCamera === '能';
  const problem = textOr(profile.problem, '目标用户的问题');
  const product = textOr(profile.product, '你的产品/服务');

  const topicBank = [
    '3 步解决' + problem,
    '新手做' + product + '最容易踩的坑',
    '我做' + product + '的真实过程记录',
    '一份可直接用的' + problem + '清单',
    '为什么我不建议一上来就做' + problem,
    '一人公司做' + product + '的一天',
    '从 0 开始' + problem + '的完整思路'
  ];

  const rows = [];
  let d = store.today();
  let topicIndex = 0;
  for (let week = 1; week <= w; week++) {
    for (let i = 0; i < perWeek; i++) {
      const pillar = pillars[(i + week - 1) % pillars.length];
      const platform = platforms[(i + week - 1) % platforms.length];
      const forms = PLATFORM_FORM[platform] || ['图文'];
      let form = forms[(i + week) % forms.length];
      if (!onCamera && form === '直播') form = '图文';
      let topic = topicBank[topicIndex % topicBank.length];
      topicIndex++;
      rows.push({
        id: store.genId(),
        date: d,
        week: week,
        platform: platform,
        form: form,
        pillar: pillar,
        topic: topic,
        metric: pillar === '证明类' ? '互动率' : (pillar === '解决问题类' ? '收藏/曝光' : '互动率'),
        cta: cta,
        promoted: false,
        status: '待发布',
        note: '选题为模板建议，可按实际改写；证据类内容只用真实素材'
      });
      d = store.addDays(d, Math.max(1, Math.floor(7 / perWeek)));
    }
  }
  return rows;
}

// 生成单条口播脚本五段（证据缺失写「待补充」）
function genScript(topic, platform, profile) {
  const t = textOr(topic, '___（选题）');
  const who = textOr(profile.audience, '目标用户');
  const problem = textOr(profile.problem, '这个问题');
  const product = textOr(profile.product, '这个产品/服务');
  const conversion = textOr(profile.conversion, '关注我');
  const isVideo = platform === '抖音' || platform === '视频号' || platform === '短视频';
  return {
    id: store.genId(),
    title: t,
    platform: platform || '小红书',
    form: isVideo ? '短视频' : '图文',
    createdAt: store.formatNow(),
    sections: [
      { key: 'hook', name: '开头钩子', text: '如果你是' + who +'，还在为「' + problem + '」发愁，这条值得看完。', tip: SCRIPT_SECTIONS[0].tip },
      { key: 'pain', name: '痛点场景', text: '很多时候不是你不努力，而是没找对方法——这点我也踩过坑。', tip: SCRIPT_SECTIONS[1].tip + '（请替换为你的真实经历）' },
      { key: 'solution', name: '方案演示', text: '我的做法是：' + product + '。这里用录屏/实操演示具体步骤。' + (profile.onCamera !== '能' ? '（不出镜：用录屏或图文）' : ''), tip: SCRIPT_SECTIONS[2].tip },
      { key: 'proof', name: '证据', text: '待补充', tip: SCRIPT_SECTIONS[3].tip },
      { key: 'cta', name: '行动引导', text: '想了解细节，' + conversion + '。', tip: SCRIPT_SECTIONS[4].tip }
    ]
  };
}

function complianceStatus(state) {
  const c = state.compliance || {};
  const items = store.COMPLIANCE_ITEMS.map(function (item) {
    return Object.assign({}, item, { checked: !!c[item.key] });
  });
  const done = items.filter(function (i) { return i.checked; }).length;
  return { items: items, done: done, total: items.length, passed: done === items.length };
}

// 找最弱的一层：没有可比数据时写「待基线」
function weakestLayer(state) {
  const f = state.funnel || [];
  const valid = f.filter(function (r) { return r.current && String(r.current).trim(); });
  if (valid.length < 2) return { name: '待基线', reason: '没有历史数据或关键层级尚未记录，首周先跑基线。' };
  return { name: '待补充', reason: '已有部分数据，请在周复盘里对比各环节，人工判断最弱的一层。' };
}

function genGrowthPlan(state) {
  const p = state.profile || {};
  const pillars = genPillars(p);
  const weak = weakestLayer(state);
  const exps = sortExperiments(state.experiments || []);
  const cal = (state.calendar || []).slice().sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  const comp = complianceStatus(state);
  const lines = [];
  lines.push('增长计划（基于真实数据，未提供的写「待补充」）');
  lines.push('产品：' + textOr(p.product, '待补充') + '　平台：' + ((p.platforms && p.platforms.length) ? p.platforms.join('、') : '待补充') + '　每周投入：' + textOr(p.hoursPerWeek, '待补充') + ' 小时　投流预算：' + textOr(p.budget, '不投流'));
  lines.push('');
  lines.push('### 1. 定位');
  lines.push('一句话定位：' + oneLinePositioning(p));
  lines.push('目标用户：' + textOr(p.audience, '待补充') + '　核心卖点：' + textOr(p.sellingPoint, '待补充'));
  lines.push('内容支柱：' + pillars.map(function (x) { return x.name; }).join(' / '));
  lines.push('转化路径：' + textOr(p.conversion, '待补充'));
  lines.push('');
  lines.push('### 2. 漏斗与指标');
  (state.funnel || []).forEach(function (r) {
    lines.push('- ' + r.name + '｜指标：' + r.metric + '｜来源：' + r.source + '｜当前：' + textOr(r.current, '未记录') + '｜本周目标：' + r.target);
  });
  lines.push('最弱的一层：' + weak.name + '（' + weak.reason + '）');
  lines.push('');
  lines.push('### 3. 实验池（按 ICE 排序，每周建议不超过 2–3 个）');
  if (!exps.length) lines.push('- 待补充（去「增长实验」添加实验卡）');
  exps.forEach(function (e) {
    lines.push('- [' + e.id + '] ' + e.name + '｜针对：' + e.layer + '｜假设：' + e.hypothesis + '｜主指标：' + e.metric + '｜ICE：' + iceTotal(e) + '｜结论：' + textOr(e.conclusion, '待复盘'));
  });
  lines.push('');
  lines.push('### 4. 内容日历（前 2 周）');
  if (!cal.length) lines.push('- 待补充（去「内容日历」生成排期）');
  cal.slice(0, 14).forEach(function (r) {
    lines.push('- ' + r.date + '｜' + r.platform + '｜' + r.form + '｜' + r.pillar + '｜' + r.topic + '｜引导：' + r.cta + (r.promoted ? '｜需标「广告」' : ''));
  });
  lines.push('');
  lines.push('### 5. 合规检查');
  lines.push('- ' + (comp.passed ? '已全部确认' : '已完成 ' + comp.done + '/' + comp.total + ' 项') + '：推广内容按规定标识；平台规则以各平台官方规则为准；不构成法律意见。');
  lines.push('');
  lines.push('### 6. 待补充');
  lines.push('- ' + (textOr(p.sellingPoint, '') ? '（核心卖点建议用验证中胜出的那一个）' : '核心卖点'));
  lines.push('- 真实案例/数据（有就填，没有就先做过程记录）');
  return lines.join('\n');
}

function genWeeklyReview(state, weekNo) {
  const lines = [];
  lines.push('增长周复盘（第 ' + (weekNo || 1) + ' 周，' + store.today() + '）');
  lines.push('口径：没有记录的写「未记录」，不估算。');
  lines.push('');
  lines.push('| 层级 | 指标 | 本周数据 | 上周数据 | 变化 | 数据来源 |');
  (state.funnel || []).forEach(function (r) {
    lines.push('| ' + r.name + ' | ' + r.metric + ' | ' + textOr(r.current, '未记录') + ' | 未记录 | — | ' + r.source + ' |');
  });
  lines.push('');
  lines.push('实验结论：');
  const exps = state.experiments || [];
  if (!exps.length) lines.push('- 待补充');
  exps.forEach(function (e) {
    lines.push('- ' + e.id + ' ' + e.name + '：主指标结果 待记录｜是否达标 待判断｜结论 ' + textOr(e.conclusion, '待复盘'));
  });
  lines.push('');
  lines.push('下周：最弱的一层 ' + weakestLayer(state).name + '；要跑的实验不超过 2–3 个（建议值）。');
  return lines.join('\n');
}

global.Generator = {
    EXPERIMENT_IDEAS, SCRIPT_SECTIONS, PLATFORM_FORM,
    oneLinePositioning, genPillars, genFunnelTargets, genExperimentFromIdea,
    suggestExperiments, iceTotal, sortExperiments, genCalendar, genScript,
    complianceStatus, weakestLayer, genGrowthPlan, genWeeklyReview
};
})(window);
