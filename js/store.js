// store.js — 浏览器本地数据层，localStorage 持久化。API 与小程序版一致。
(function (global) {
    'use strict';

    var STORAGE_KEY = 'ai_growth_playbook_v1';

    var FUNNEL_LAYERS = [
        { key: 'exposure', name: '曝光', metric: '曝光 / 播放量', source: '平台后台', hint: '笔记或视频的曝光量' },
        { key: 'engagement', name: '互动', metric: '互动率 =（赞+藏+评+转）÷ 曝光', source: '平台后台', hint: '口径全程保持一致' },
        { key: 'lead', name: '关注 / 留资', metric: '新增关注、私信、留资数', source: '平台后台 / 表格', hint: '计数' },
        { key: 'inquiry', name: '咨询', metric: '有效咨询数（问到价格或具体需求）', source: '私信 / 微信记录', hint: '计数' },
        { key: 'paid', name: '付费', metric: '付费人数、金额', source: '收款记录', hint: '计数' },
        { key: 'repeat', name: '复购 / 转介绍', metric: '复购人数、转介绍人数', source: '收款记录 / 询问来源', hint: '计数' }
    ];

    var COMPLIANCE_ITEMS = [
        { key: 'adLabel', text: '含购买链接的推广内容已显著标明「广告」', note: '《互联网广告管理办法》第九条，2023-05-01 施行' },
        { key: 'truthful', text: '产品功能、效果说法有依据，未编造数据或案例', note: '广告主对真实性负责（同办法第十三条）' },
        { key: 'aiLabel', text: '使用 AI 生成画面 / 声音 / 数字人时已按规标识', note: '《人工智能生成合成内容标识办法》2025-09-01 施行' },
        { key: 'notOnline', text: '未上线产品如实写明「内测 / 等待名单」', note: '方法论硬性规则' },
        { key: 'authorized', text: '用户评价截图已获授权并隐去个人信息', note: '方法论硬性规则' }
    ];

    function defaultState() {
        var funnel = FUNNEL_LAYERS.map(function (l) {
            return { key: l.key, name: l.name, metric: l.metric, source: l.source, hint: l.hint, current: '', target: '首周跑基线' };
        });
        var compliance = {};
        COMPLIANCE_ITEMS.forEach(function (c) { compliance[c.key] = false; });
        return {
            profile: {
                audience: '', method: '', problem: '', product: '', sellingPoint: '',
                persona: '', conversion: '', platforms: [], hoursPerWeek: '', onCamera: '', budget: '',
                pillars: ['', '', '']
            },
            funnel: funnel,
            experiments: [],
            calendar: [],
            scripts: [],
            compliance: compliance,
            reviews: [],
            updatedAt: ''
        };
    }

    function normalize(raw) {
        var d = defaultState();
        if (!raw || typeof raw !== 'object') return d;
        var pf = raw.profile || {};
        return {
            profile: Object.assign({}, d.profile, pf, { pillars: (pf.pillars && pf.pillars.length === 3) ? pf.pillars : d.profile.pillars, platforms: pf.platforms || [] }),
            funnel: Array.isArray(raw.funnel) && raw.funnel.length ? raw.funnel : d.funnel,
            experiments: Array.isArray(raw.experiments) ? raw.experiments : [],
            calendar: Array.isArray(raw.calendar) ? raw.calendar : [],
            scripts: Array.isArray(raw.scripts) ? raw.scripts : [],
            compliance: Object.assign({}, d.compliance, raw.compliance || {}),
            reviews: Array.isArray(raw.reviews) ? raw.reviews : [],
            updatedAt: raw.updatedAt || ''
        };
    }

    function getState() {
        try {
            var raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return defaultState();
            return normalize(JSON.parse(raw));
        } catch (e) {
            return defaultState();
        }
    }

    function saveState(state) {
        try {
            var next = normalize(state);
            next.updatedAt = formatNow();
            localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
            return { data: next, error: null };
        } catch (e) {
            return { data: null, error: 'CLIENT_EXCEPTION' };
        }
    }

    function updateState(mutator) {
        var state = getState();
        var result = mutator(state);
        return saveState(result || state);
    }

    function resetState() {
        try {
            localStorage.removeItem(STORAGE_KEY);
            return { data: defaultState(), error: null };
        } catch (e) {
            return { data: null, error: 'CLIENT_EXCEPTION' };
        }
    }

    function genId() {
        return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    }

    function pad(n) { return n < 10 ? '0' + n : '' + n; }

    function formatNow() {
        var d = new Date();
        return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    }

    function today() {
        var d = new Date();
        return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    }

    function addDays(dateStr, days) {
        var parts = dateStr.split('-');
        var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
        d.setDate(d.getDate() + days);
        return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    }

    global.Store = {
        getState: getState, saveState: saveState, updateState: updateState, resetState: resetState,
        genId: genId, formatNow: formatNow, today: today, addDays: addDays,
        FUNNEL_LAYERS: FUNNEL_LAYERS, COMPLIANCE_ITEMS: COMPLIANCE_ITEMS, defaultState: defaultState
    };
})(window);
