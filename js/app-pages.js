// app-pages.js — 漏斗 / 实验 / 内容 / 合规 / 复盘 / 计划 / 方法论
(function () {
    'use strict';

    var C = window.__APP_CORE__;
    var route = C.route, esc = C.esc, toast = C.toast, copyText = C.copyText,
        confirmBox = C.confirmBox, field = C.field, navigate = C.navigate, params = C.params;
    var Store = window.Store, G = window.Generator;

    // ============ 漏斗与指标 ============
    var draftFunnel = [];
    route('/funnel', {
        title: '漏斗与指标', back: true,
        render: function () {
            var s = Store.getState();
            draftFunnel = s.funnel.map(function (r) { return Object.assign({}, r); });
            var needsBaseline = s.funnel.every(function (r) { return !r.current; });
            var weak = G.weakestLayer(s);
            var rows = s.funnel.map(function (r, i) {
                return '<div class="card funnel-item"><div class="funnel-item__head">' +
                    '<div class="funnel-item__idx">' + (i + 1) + '</div>' +
                    '<div class="funnel-item__title-wrap"><span class="funnel-item__title">' + esc(r.name) + '</span>' +
                    '<span class="funnel-item__metric">' + esc(r.metric) + '</span></div></div>' +
                    '<div class="field-row">' +
                    '<div class="field"><span class="field__label">本周真实数据</span>' +
                    '<input class="field__input" data-funnel-current="' + r.key + '" value="' + esc(r.current) + '" placeholder="未记录则留空"></div>' +
                    '<div class="field"><span class="field__label">本周目标</span>' +
                    '<input class="field__input" data-funnel-target="' + r.key + '" value="' + esc(r.target) + '" placeholder="首周跑基线"></div></div>' +
                    '<div class="funnel-item__source">数据来源：' + esc(r.source) + ' · ' + esc(r.hint) + '</div></div>';
            }).join('');
            return '' +
                '<div class="card"><span class="section-title">增长漏斗</span>' +
                '<span class="muted" style="display:block;margin-top:6px">曝光 → 互动 → 关注/留资 → 咨询 → 付费 → 复购</span>' +
                (needsBaseline ? '<div class="baseline-banner"><span class="baseline-banner__icon">◷</span>' +
                    '<span class="baseline-banner__text">首周先跑基线：各层填真实数据，第二周起再按自己的数据设目标。不引用行业平均。</span></div>' : '') + '</div>' +
                rows +
                '<div class="card"><span class="section-title">最弱的一层</span>' +
                '<div class="weak-card__result"><span class="tag ' + (weak.name === '待基线' ? 'tag--warning' : '') + '">' + esc(weak.name) + '</span>' +
                '<span class="weak-card__reason">' + esc(weak.reason) + '</span></div>' +
                '<span class="muted">有可比数据后再找最弱层，下周实验优先解决它。</span></div>' +
                '<button class="btn btn--primary btn--block" id="saveFunnel">保存数据</button>' +
                '<div class="foot-note">全部数据仅存本机 · 口径全程保持一致</div>';
        },
        after: function () {
            Array.prototype.forEach.call(main.querySelectorAll('[data-funnel-current]'), function (el) {
                el.addEventListener('input', function () {
                    var key = el.getAttribute('data-funnel-current');
                    var row = draftFunnel.find(function (r) { return r.key === key; });
                    if (row) row.current = el.value;
                });
            });
            Array.prototype.forEach.call(main.querySelectorAll('[data-funnel-target]'), function (el) {
                el.addEventListener('input', function () {
                    var key = el.getAttribute('data-funnel-target');
                    var row = draftFunnel.find(function (r) { return r.key === key; });
                    if (row) row.target = el.value;
                });
            });
            document.getElementById('saveFunnel').addEventListener('click', function () {
                var res = Store.updateState(function (s) { s.funnel = draftFunnel.map(function (r) { return Object.assign({}, r); }); return s; });
                toast(res.error ? '保存失败' : '已保存');
                if (!res.error) { draftFunnel = Store.getState().funnel.map(function (r) { return Object.assign({}, r); }); C.render(); }
            });
        }
    });

    // ============ 增长实验池 ============
    var sortDesc = true, showSuggest = true;
    route('/experiment', {
        title: '增长实验池', back: true,
        render: function () {
            var s = Store.getState();
            var weak = G.weakestLayer(s);
            var weakName = weak.name === '待基线' ? '曝光' : weak.name;
            var suggestions = showSuggest ? G.suggestExperiments(weakName, 3) : [];
            var exp = G.sortExperiments(s.experiments);
            if (!sortDesc) exp = exp.slice().reverse();
            var sugHtml = suggestions.length ? '<div class="suggest-card"><div class="suggest-card__head">' +
                '<span class="suggest-card__title">针对「' + esc(weakName) + '」的建议实验</span>' +
                '<span class="suggest-card__close" id="clearSuggest">收起</span></div>' +
                suggestions.map(function (item, i) {
                    return '<div class="suggest-item"><div class="suggest-item__body">' +
                        '<span class="suggest-item__title">' + esc(item.name) + '</span>' +
                        '<span class="suggest-item__desc">' + esc(item.hypothesis) + '</span></div>' +
                        '<button class="btn btn--ghost btn--sm" data-add="' + i + '">+ 加入</button></div>';
                }).join('') + '<span class="suggest-card__note">ICE 为建议分，加入后可自行调整。方向不代表效果。</span></div>' : '';
            var listHtml = exp.length ? exp.map(function (e) {
                var total = G.iceTotal(e);
                var conclusionTag = e.conclusion
                    ? '<span class="tag ' + (e.conclusion === '继续' ? 'tag--success' : e.conclusion === '停止' ? 'tag--danger' : 'tag--warning') + '">' + esc(e.conclusion) + '</span>'
                    : '<span class="tag">进行中</span>';
                return '<div class="card exp-card"><div class="exp-card__head">' +
                    '<span class="exp-card__id">' + esc(e.id) + '</span><span class="exp-card__name">' + esc(e.name) + '</span>' +
                    '<div class="exp-card__ice"><span class="exp-card__ice-num">' + total + '</span><span class="exp-card__ice-label">ICE</span></div></div>' +
                    '<div class="exp-card__meta"><span class="tag tag--gray">针对：' + esc(e.layer) + '</span>' + conclusionTag +
                    (e.note ? '<span class="tag tag--gray">' + esc(e.note) + '</span>' : '') + '</div>' +
                    '<div class="exp-card__line"><span class="exp-card__k">假设</span><span class="exp-card__v">' + esc(e.hypothesis) + '</span></div>' +
                    '<div class="exp-card__line"><span class="exp-card__k">做法</span><span class="exp-card__v">' + esc(e.method) + '</span></div>' +
                    '<div class="exp-card__line"><span class="exp-card__k">主指标</span><span class="exp-card__v">' + esc(e.metric) + '</span></div>' +
                    '<div class="exp-card__line"><span class="exp-card__k">判断</span><span class="exp-card__v">' + esc(e.criteria) + '</span></div>' +
                    '<div class="exp-card__ice-detail">影响 ' + e.ice.impact + ' · 信心 ' + e.ice.confidence + ' · 容易度 ' + e.ice.ease + '（各 1–5）</div>' +
                    '<div class="exp-card__actions"><button class="btn btn--ghost btn--sm" data-edit="' + esc(e.id) + '">编辑 / 复盘</button>' +
                    '<button class="btn btn--danger btn--sm" data-del="' + esc(e.id) + '">删除</button></div></div>';
            }).join('') : emptyBox('⚡', '还没有实验', '从上方建议加入，或点右下角自己新建');
            return '<div class="card"><div class="intro-card__row"><span class="section-title">增长实验池</span>' +
                '<span class="tag tag--gray">每周建议 ≤ 2–3 个</span></div>' +
                '<span class="muted" style="display:block;margin-top:8px">按 ICE 总分排序 · 同分优先解决最弱层 · 一次只改一个变量</span></div>' +
                sugHtml +
                '<div class="section-title section-title--row"><span>我的实验（' + exp.length + '）</span>' +
                '<span class="section-caption linklike" id="toggleSort">' + (sortDesc ? 'ICE 高→低 ↓' : 'ICE 低→高 ↑') + '</span></div>' +
                listHtml + '<div class="fab" id="newExp">+</div>';
        },
        after: function () {
            var s = Store.getState();
            var weak = G.weakestLayer(s);
            var weakName = weak.name === '待基线' ? '曝光' : weak.name;
            var suggestions = showSuggest ? G.suggestExperiments(weakName, 3) : [];
            if (document.getElementById('clearSuggest')) document.getElementById('clearSuggest').addEventListener('click', function () { showSuggest = false; C.render(); });
            Array.prototype.forEach.call(main.querySelectorAll('[data-add]'), function (el) {
                el.addEventListener('click', function () {
                    var idea = suggestions[Number(el.getAttribute('data-add'))];
                    var exp = G.genExperimentFromIdea(idea, weakName, Store.getState().experiments.length);
                    var res = Store.updateState(function (st) { st.experiments.push(exp); return st; });
                    toast(res.error ? '添加失败' : '已加入实验池');
                    if (!res.error) C.render();
                });
            });
            document.getElementById('toggleSort').addEventListener('click', function () { sortDesc = !sortDesc; C.render(); });
            Array.prototype.forEach.call(main.querySelectorAll('[data-edit]'), function (el) {
                el.addEventListener('click', function () { navigate('#/experiment-edit?id=' + encodeURIComponent(el.getAttribute('data-edit'))); });
            });
            Array.prototype.forEach.call(main.querySelectorAll('[data-del]'), function (el) {
                el.addEventListener('click', function () {
                    var id = el.getAttribute('data-del');
                    confirmBox('删除实验', '确定删除这个实验？删除后不可恢复。', function () {
                        var res = Store.updateState(function (st) { st.experiments = st.experiments.filter(function (x) { return x.id !== id; }); return st; });
                        toast(res.error ? '删除失败' : '已删除'); if (!res.error) C.render();
                    });
                });
            });
            document.getElementById('newExp').addEventListener('click', function () { navigate('#/experiment-edit'); });
        }
    });

    // ============ 实验编辑 ============
    var expDraft = null;
    route('/experiment-edit', {
        title: function () { return expDraft && expDraft._edit ? '编辑实验' : '新建实验'; }, back: true,
        render: function () {
            var p = params();
            var s = Store.getState();
            var found = p.id ? s.experiments.find(function (x) { return x.id === p.id; }) : null;
            expDraft = found ? Object.assign({}, found, { ice: Object.assign({}, found.ice), _edit: true }) : {
                id: '', name: '', layer: '曝光', hypothesis: '', method: '', metric: '',
                criteria: '和自己的基线比，达到 ___ 算有效（建议值，可自行调整）',
                cycle: '1–2 周（建议值，可自行调整）', ice: { impact: 3, confidence: 3, ease: 3 }, note: '', conclusion: '', _edit: false
            };
            var layers = ['曝光', '互动', '关注 / 留资', '咨询', '付费', '复购 / 转介绍'];
            var conclusions = ['继续', '调整', '停止'];
            function scoreRow(key, label) {
                return '<div class="score-row"><span class="score-row__label">' + label + '</span><div class="score-boxes">' +
                    [1, 2, 3, 4, 5].map(function (n) {
                        return '<span class="score-box ' + (expDraft.ice[key] === n ? 'score-box--active' : '') + '" data-score="' + key + '" data-val="' + n + '">' + n + '</span>';
                    }).join('') + '</div></div>';
            }
            return '<div class="card"><span class="section-title">' + (expDraft._edit ? '编辑实验' : '新建实验') + '</span>' +
                '<div class="field"><span class="field__label">实验名称</span><input class="field__input" data-e="name" value="' + esc(expDraft.name) + '" placeholder="例：标题写具体场景"></div>' +
                '<div class="field"><span class="field__label">针对漏斗哪一层</span><div class="chips" id="layerChips">' +
                layers.map(function (v) { return '<span class="chip ' + (expDraft.layer === v ? 'chip--active' : '') + '" data-layer="' + esc(v) + '">' + esc(v) + '</span>'; }).join('') + '</div></div>' +
                '<div class="field"><span class="field__label">假设（如果…那么…因为…）</span><textarea class="field__textarea" data-e="hypothesis" placeholder="如果标题写出具体场景，那么曝光会提高，因为…">' + esc(expDraft.hypothesis) + '</textarea></div>' +
                '<div class="field"><span class="field__label">做法</span><textarea class="field__textarea" data-e="method" placeholder="具体做什么、哪个平台、做几条">' + esc(expDraft.method) + '</textarea></div>' +
                '<div class="field"><span class="field__label">主指标（只看一个）</span><input class="field__input" data-e="metric" value="' + esc(expDraft.metric) + '" placeholder="例：曝光 / 互动率 / 私信数"></div>' +
                '<div class="field"><span class="field__label">判断标准</span><input class="field__input" data-e="criteria" value="' + esc(expDraft.criteria) + '"><span class="field__hint">建议值，可自行调整</span></div>' +
                '<div class="field"><span class="field__label">周期</span><input class="field__input" data-e="cycle" value="' + esc(expDraft.cycle) + '"></div></div>' +
                '<div class="card"><span class="section-title">ICE 评分（各 1–5 分，自评）</span>' +
                scoreRow('impact', '影响 Impact') + scoreRow('confidence', '信心 Confidence') + scoreRow('ease', '容易度 Ease') +
                '<div class="ice-total" id="iceTotal">ICE 总分：' + G.iceTotal(expDraft) + '</div></div>' +
                (expDraft._edit ? '<div class="card"><span class="section-title">复盘结论</span><div class="chips" id="conclusionChips">' +
                    conclusions.map(function (v) { return '<span class="chip ' + (expDraft.conclusion === v ? 'chip--active' : '') + '" data-conclusion="' + v + '">' + v + '</span>'; }).join('') +
                    '</div><span class="field__hint">样本很小时（如单条内容），结论只能是「继续观察」或「调整」，不要宣布成功</span></div>' : '') +
                '<button class="btn btn--primary btn--block" id="saveExp">保存</button>';
        },
        after: function () {
            Array.prototype.forEach.call(main.querySelectorAll('[data-e]'), function (el) {
                el.addEventListener('input', function () { expDraft[el.getAttribute('data-e')] = el.value; });
            });
            bindChipGroup('layerChips', 'data-layer', function (v) { expDraft.layer = v; });
            bindChipGroup('conclusionChips', 'data-conclusion', function (v) { expDraft.conclusion = v; });
            Array.prototype.forEach.call(main.querySelectorAll('[data-score]'), function (el) {
                el.addEventListener('click', function () {
                    var key = el.getAttribute('data-score'), val = Number(el.getAttribute('data-val'));
                    expDraft.ice[key] = val;
                    var group = main.querySelectorAll('[data-score="' + key + '"]');
                    Array.prototype.forEach.call(group, function (x) { x.classList.toggle('chip--active', false); x.classList.toggle('score-box--active', Number(x.getAttribute('data-val')) === val); });
                    document.getElementById('iceTotal').textContent = 'ICE 总分：' + G.iceTotal(expDraft);
                });
            });
            document.getElementById('saveExp').addEventListener('click', function () {
                if (!expDraft.name.trim()) { toast('请填写实验名称'); return; }
                var data = Object.assign({}, expDraft); delete data._edit; data.note = '';
                var isEdit = expDraft._edit;
                var res = Store.updateState(function (s) {
                    if (isEdit) s.experiments = s.experiments.map(function (x) { return x.id === data.id ? data : x; });
                    else { data.id = Store.genId(); s.experiments.push(data); }
                    return s;
                });
                toast(res.error ? '保存失败' : '已保存');
                if (!res.error) setTimeout(function () { history.back(); }, 600);
            });
        }
    });

    function bindChipGroup(containerId, attr, onChange) {
        var c = document.getElementById(containerId);
        if (!c) return;
        Array.prototype.forEach.call(c.querySelectorAll('[' + attr + ']'), function (el) {
            el.addEventListener('click', function () {
                onChange(el.getAttribute(attr));
                Array.prototype.forEach.call(c.querySelectorAll('[' + attr + ']'), function (x) { x.classList.remove('chip--active'); });
                el.classList.add('chip--active');
            });
        });
    }

    // ============ 内容日历 ============
    var calWeeks = 2;
    route('/content', {
        title: '内容日历', tab: 'content',
        render: function () {
            var s = Store.getState();
            var noProfile = !(s.profile && s.profile.platforms && s.profile.platforms.length);
            var list = s.calendar.map(function (r) {
                var parts = r.date.split('-');
                return '<div class="card cal-item"><div class="cal-item__head">' +
                    '<div class="cal-item__date"><span class="cal-item__day">' + parts[2] + '</span><span class="cal-item__month">' + parts[1] + '月</span></div>' +
                    '<div class="cal-item__body"><span class="cal-item__topic">' + esc(r.topic) + '</span>' +
                    '<div class="cal-item__tags"><span class="tag tag--gray">第' + r.week + '周</span><span class="tag">' + esc(r.platform) + '</span>' +
                    '<span class="tag tag--gray">' + esc(r.form) + '</span>' + (r.promoted ? '<span class="tag tag--success">需标广告</span>' : '') + '</div></div>' +
                    '<div class="cal-item__check ' + (r.status === '已发布' ? 'cal-item__check--done' : '') + '" data-cal-status="' + esc(r.id) + '">' + (r.status === '已发布' ? '✓' : '') + '</div></div>' +
                    '<div class="cal-item__foot"><span class="cal-item__meta">支柱：' + esc(r.pillar) + ' · 主指标：' + esc(r.metric) + '</span>' +
                    '<div class="cal-item__ops"><span class="op" data-cal-script="' + esc(r.id) + '">写脚本</span>' +
                    '<span class="op" data-cal-del="' + esc(r.id) + '">删除</span></div></div></div>';
            }).join('');
            return '<div class="card"><span class="section-title">内容日历</span>' +
                '<span class="muted" style="display:block">按内容支柱轮换 · 频率按每周投入倒推（建议值，可调整）</span>' +
                '<div class="gen-bar"><div class="gen-bar__weeks"><span class="gen-bar__label">生成周数</span><div class="chips" id="weekChips">' +
                [2, 3, 4].map(function (n) { return '<span class="chip ' + (calWeeks === n ? 'chip--active' : '') + '" data-week="' + n + '">' + n + ' 周</span>'; }).join('') +
                '</div></div><button class="btn btn--primary btn--sm" id="genCalendar">生成排期</button></div>' +
                (noProfile ? '<span class="field__hint">提示：先在「工作台 → 定位确认」填好平台/每周投入，排期会更贴合。</span>' : '') + '</div>' +
                '<div class="section-title section-title--row"><span>排期（' + s.calendar.length + '）</span>' +
                (s.calendar.length ? '<span class="section-caption linklike" id="copyCal">复制全部</span>' : '') + '</div>' +
                (s.calendar.length ? list : emptyBox('▤', '还没有排期', '点上方「生成排期」按方法论自动排 2–4 周')) +
                '<div class="fab" id="fabGen">↻</div>';
        },
        after: function () {
            bindChipGroup('weekChips', 'data-week', function (v) { calWeeks = Number(v); });
            function doGen() {
                var s = Store.getState();
                confirmBox('生成内容排期', '将生成 ' + calWeeks + ' 周排期并覆盖当前 ' + s.calendar.length + ' 条，继续？', function () {
                    var pillarNames = G.genPillars(s.profile).map(function (x) { return x.name.replace(/^[①②③]\s*/, ''); });
                    var rows = G.genCalendar(s.profile, calWeeks, pillarNames);
                    var res = Store.updateState(function (st) { st.calendar = rows; return st; });
                    toast(res.error ? '生成失败' : '已生成 ' + rows.length + ' 条');
                    if (!res.error) C.render();
                });
            }
            document.getElementById('genCalendar').addEventListener('click', doGen);
            document.getElementById('fabGen').addEventListener('click', doGen);
            Array.prototype.forEach.call(main.querySelectorAll('[data-cal-status]'), function (el) {
                el.addEventListener('click', function () {
                    var id = el.getAttribute('data-cal-status');
                    Store.updateState(function (s) {
                        s.calendar = s.calendar.map(function (x) { return x.id === id ? Object.assign({}, x, { status: x.status === '已发布' ? '待发布' : '已发布' }) : x; });
                        return s;
                    });
                    C.render();
                });
            });
            Array.prototype.forEach.call(main.querySelectorAll('[data-cal-script]'), function (el) {
                el.addEventListener('click', function () { navigate('#/script?calId=' + encodeURIComponent(el.getAttribute('data-cal-script'))); });
            });
            Array.prototype.forEach.call(main.querySelectorAll('[data-cal-del]'), function (el) {
                el.addEventListener('click', function () {
                    var id = el.getAttribute('data-cal-del');
                    confirmBox('删除排期', '确定删除这条排期？', function () {
                        Store.updateState(function (s) { s.calendar = s.calendar.filter(function (x) { return x.id !== id; }); return s; });
                        C.render();
                    });
                });
            });
            if (document.getElementById('copyCal')) document.getElementById('copyCal').addEventListener('click', function () {
                var lines = Store.getState().calendar.map(function (r, i) {
                    return (i + 1) + '. ' + r.date + ' [' + r.platform + '/' + r.form + '] ' + r.topic + '（' + r.pillar + '，主指标：' + r.metric + '，引导：' + r.cta + (r.promoted ? '，需标广告' : '') + '）';
                });
                copyText(lines.join('\n'), '已复制');
            });
        }
    });

    // ============ 口播脚本 ============
    var scriptDraft = null;
    route('/script', {
        title: '口播脚本', back: true,
        render: function () {
            var p = params();
            var s = Store.getState();
            var topic = '', platform = '小红书';
            if (p.calId) {
                var cal = s.calendar.find(function (x) { return x.id === p.calId; });
                if (cal) { topic = cal.topic; platform = cal.platform; }
            } else if (s.profile.platforms && s.profile.platforms.length) {
                platform = s.profile.platforms[0];
            }
            scriptDraft = G.genScript(topic || '___（选题）', platform, s.profile);
            if (!topic) scriptDraft = null;
            if (!scriptDraft) {
                return '<div class="card"><span class="section-title">口播脚本生成器</span>' +
                    '<span class="muted" style="display:block">结构：开头钩子 → 痛点场景 → 方案演示 → 证据 → 行动引导</span>' +
                    '<div class="field" style="margin-top:14px"><span class="field__label">选题 / 标题</span>' +
                    '<input class="field__input" id="scriptTopic" placeholder="例：3 步解决不会用 AI 提效"></div>' +
                    '<div class="field"><span class="field__label">平台</span><div class="chips" id="scriptPlatformChips">' +
                    ['小红书', '抖音', '视频号'].map(function (v) { return '<span class="chip ' + (platform === v ? 'chip--active' : '') + '" data-sp="' + v + '">' + v + '</span>'; }).join('') + '</div></div>' +
                    '<button class="btn btn--primary btn--block" id="genScript">生成脚本</button></div>' +
                    emptyBox('✎', '填写选题后点「生成脚本」', '生成后可逐段编辑，证据段请替换为真实素材');
            }
            return renderScript();
        },
        after: function () {
            var p = params();
            if (!p.calId && !scriptDraft) {
                var plat = '小红书';
                bindChipGroup('scriptPlatformChips', 'data-sp', function (v) { plat = v; });
                document.getElementById('genScript').addEventListener('click', function () {
                    var topic = document.getElementById('scriptTopic').value.trim();
                    if (!topic) { toast('请填写选题'); return; }
                    scriptDraft = G.genScript(topic, plat, Store.getState().profile);
                    C.render();
                });
            } else {
                bindScript();
            }
        }
    });

    function renderScript() {
        var secs = scriptDraft.sections.map(function (sec, i) {
            return '<div class="card script-card"><div class="script-card__head">' +
                '<div class="script-card__step">' + (i + 1) + '</div><span class="script-card__name">' + esc(sec.name) + '</span></div>' +
                '<textarea class="script-card__text" data-sec="' + i + '">' + esc(sec.text) + '</textarea>' +
                '<div class="script-card__tip"><span class="script-card__tip-icon">i</span><span class="script-card__tip-text">' + esc(sec.tip) + '</span></div></div>';
        }).join('');
        return '<div class="section-title section-title--row"><span>脚本</span><span class="section-caption linklike" id="copyScript">复制全文</span></div>' + secs +
            '<div class="card"><div class="evidence-note"><span class="evidence-note__icon">!</span>' +
            '<span class="evidence-note__text">「证据」段落必须填真实案例/数据/截图（需授权、隐去个人信息）。没有就保留「待补充」，不要编造。使用 AI 画面/声音/数字人需按规标识。</span></div></div>' +
            '<button class="btn btn--ghost btn--block" id="saveScript">保存到脚本库</button>';
    }

    function bindScript() {
        Array.prototype.forEach.call(main.querySelectorAll('[data-sec]'), function (el) {
            el.addEventListener('input', function () { scriptDraft.sections[Number(el.getAttribute('data-sec'))].text = el.value; });
        });
        document.getElementById('copyScript').addEventListener('click', function () {
            var text = scriptDraft.sections.map(function (s, i) { return (i + 1) + '. ' + s.name + '\n' + s.text; }).join('\n\n');
            copyText(text, '已复制');
        });
        document.getElementById('saveScript').addEventListener('click', function () {
            var res = Store.updateState(function (s) { s.scripts.push(Object.assign({}, scriptDraft)); return s; });
            toast(res.error ? '保存失败' : '已保存到脚本库');
        });
    }

    // ============ 合规检查 ============
    route('/compliance', {
        title: '合规检查', back: true,
        render: function () {
            var st = G.complianceStatus(Store.getState());
            var items = st.items.map(function (item) {
                return '<div class="card check-item ' + (item.checked ? 'check-item--checked' : '') + '" data-check="' + item.key + '">' +
                    '<div class="check-item__box">' + (item.checked ? '✓' : '') + '</div>' +
                    '<div class="check-item__body"><span class="check-item__text">' + esc(item.text) + '</span>' +
                    '<span class="check-item__note">' + esc(item.note) + '</span></div></div>';
            }).join('');
            var pct = Math.round(st.done / st.total * 100);
            return '<div class="card"><span class="section-title">合规检查</span>' +
                '<span class="muted" style="display:block">逐项确认后再发布 · 只列已核实官方原文的条款，不构成法律意见</span>' +
                '<div class="progress-row"><div class="progress-row__bar"><div class="progress-row__fill" style="width:' + pct + '%"></div></div>' +
                '<span class="progress-row__text">' + st.done + '/' + st.total + '</span></div>' +
                '<div class="pass-banner ' + (st.passed ? 'pass-banner--ok' : '') + '"><span class="pass-banner__icon">' + (st.passed ? '✓' : '◷') + '</span>' +
                '<span class="pass-banner__text">' + (st.passed ? '全部已确认，可以发布' : '还有 ' + (st.total - st.done) + ' 项待确认') + '</span></div></div>' +
                '<div class="section-title section-title--row"><span>检查清单</span><span class="section-caption">点击勾选</span></div>' + items +
                '<div class="card"><span class="section-title">官方原文</span>' +
                '<div class="link-row" data-url="https://www.gov.cn/zhengce/202305/content_6858084.htm"><div>' +
                '<span class="link-row__title">《互联网广告管理办法》</span><span class="link-row__desc">国家市场监督管理总局令第72号 · 2023-05-01 施行</span></div><span class="link-row__arrow">↗</span></div>' +
                '<div class="link-row" data-url="https://www.cac.gov.cn/2025-03/14/c_1743654684782215.htm"><div>' +
                '<span class="link-row__title">《人工智能生成合成内容标识办法》</span><span class="link-row__desc">2025-09-01 施行</span></div><span class="link-row__arrow">↗</span></div>' +
                '<span class="field__hint">平台规则以各平台官方规则为准；本小程序不复述未核实的平台规则。</span></div>' +
                '<div class="foot-note">信息核实日期：2026-10-22 · 来源 opc-growth-playbook</div>';
        },
        after: function () {
            Array.prototype.forEach.call(main.querySelectorAll('[data-check]'), function (el) {
                el.addEventListener('click', function () {
                    var key = el.getAttribute('data-check');
                    Store.updateState(function (s) { s.compliance[key] = !s.compliance[key]; return s; });
                    C.render();
                });
            });
            Array.prototype.forEach.call(main.querySelectorAll('[data-url]'), function (el) {
                el.addEventListener('click', function () { copyText(el.getAttribute('data-url'), '链接已复制，可在浏览器打开'); });
            });
        }
    });

    // ============ 周复盘 ============
    route('/review', {
        title: '周复盘', tab: 'review',
        render: function () {
            var s = Store.getState();
            var list = s.reviews.slice().reverse().map(function (r) {
                var preview = (r.layers || []).slice(0, 4).map(function (l) {
                    return '<div class="review-item__stat"><span class="review-item__stat-num">' + esc(l.current || '—') + '</span>' +
                        '<span class="review-item__stat-name">' + esc(l.name) + '</span></div>';
                }).join('');
                return '<div class="card review-item"><div class="review-item__head">' +
                    '<span class="review-item__week">第 ' + esc(r.week) + ' 周</span>' +
                    '<span class="review-item__date">' + esc(r.date) + '</span>' +
                    '<span class="review-item__del" data-review-del="' + esc(r.id) + '">删除</span></div>' +
                    (r.weakest ? '<div class="review-item__weak"><span class="tag tag--warning">最弱层：' + esc(r.weakest) + '</span></div>' : '') +
                    '<div class="review-item__stats">' + preview + '</div>' +
                    '<button class="btn btn--ghost btn--sm btn--block" data-review-edit="' + esc(r.id) + '">查看 / 编辑</button></div>';
            }).join('');
            return '<div class="card"><div class="intro-card__row"><span class="section-title">每周复盘</span><span class="tag tag--gray">按真实数据</span></div>' +
                '<span class="muted" style="display:block;margin-top:8px">记录各层数据 · 实验结论（继续/调整/停止）· 下周计划。没记录的写「未记录」，不估算。</span></div>' +
                '<div class="section-title section-title--row"><span>复盘记录（' + s.reviews.length + '）</span></div>' +
                (s.reviews.length ? list : emptyBox('↻', '还没有复盘记录', '点右下角 + 新建本周复盘')) +
                '<div class="fab" id="newReview">+</div>';
        },
        after: function () {
            document.getElementById('newReview').addEventListener('click', function () { navigate('#/review-edit'); });
            Array.prototype.forEach.call(main.querySelectorAll('[data-review-edit]'), function (el) {
                el.addEventListener('click', function () { navigate('#/review-edit?id=' + encodeURIComponent(el.getAttribute('data-review-edit'))); });
            });
            Array.prototype.forEach.call(main.querySelectorAll('[data-review-del]'), function (el) {
                el.addEventListener('click', function () {
                    var id = el.getAttribute('data-review-del');
                    confirmBox('删除复盘', '确定删除这条复盘？', function () {
                        Store.updateState(function (s) { s.reviews = s.reviews.filter(function (x) { return x.id !== id; }); return s; });
                        C.render();
                    });
                });
            });
        }
    });

    // ============ 复盘编辑 ============
    var reviewDraft = null;
    route('/review-edit', {
        title: function () { return reviewDraft && reviewDraft._edit ? '编辑复盘' : '新建周复盘'; }, back: true,
        render: function () {
            var p = params();
            var s = Store.getState();
            var found = p.id ? s.reviews.find(function (x) { return x.id === p.id; }) : null;
            if (found) {
                reviewDraft = Object.assign({}, found, { layers: found.layers.map(function (l) { return Object.assign({}, l); }), expResults: Object.assign({}, found.expResults || {}), _edit: true });
            } else {
                reviewDraft = {
                    id: '', week: String(s.reviews.length + 1), date: Store.today(),
                    layers: s.funnel.map(function (r) { return { key: r.key, name: r.name, metric: r.metric, current: '' }; }),
                    weakest: '', nextPlan: '', expResults: {}, _edit: false
                };
            }
            var weakOpts = ['待基线', '曝光', '互动', '关注 / 留资', '咨询', '付费', '复购 / 转介绍'];
            var layerRows = reviewDraft.layers.map(function (l, i) {
                return '<div class="layer-row"><div class="layer-row__name"><span class="layer-row__title">' + esc(l.name) + '</span>' +
                    '<span class="layer-row__metric">' + esc(l.metric) + '</span></div>' +
                    '<input class="layer-row__input" data-layer="' + i + '" value="' + esc(l.current) + '" placeholder="本周"></div>';
            }).join('');
            var expHtml = s.experiments.map(function (e) {
                return '<div class="exp-review"><div class="exp-review__head"><span class="exp-review__id">' + esc(e.id) + '</span>' +
                    '<span class="exp-review__name">' + esc(e.name) + '</span></div><div class="chips" data-exp-id="' + esc(e.id) + '">' +
                    ['继续', '调整', '停止'].map(function (c) {
                        return '<span class="chip ' + (reviewDraft.expResults[e.id] === c ? 'chip--active' : '') + '" data-exp-val="' + c + '">' + c + '</span>';
                    }).join('') + '</div></div>';
            }).join('');
            return '<div class="card"><span class="section-title">' + (reviewDraft._edit ? '编辑复盘' : '新建周复盘') + '</span>' +
                '<div class="field-row"><div class="field"><span class="field__label">第几周</span>' +
                '<input class="field__input" data-r="week" value="' + esc(reviewDraft.week) + '" type="number"></div>' +
                '<div class="field"><span class="field__label">日期</span><input class="field__input" data-r="date" value="' + esc(reviewDraft.date) + '"></div></div></div>' +
                '<div class="card"><span class="section-title">各层真实数据</span><span class="muted">对比上周，没有记录的留空（不估算）</span>' + layerRows + '</div>' +
                '<div class="card"><span class="section-title">最弱的一层</span><div class="chips" id="weakChips">' +
                weakOpts.map(function (v) { return '<span class="chip ' + (reviewDraft.weakest === v ? 'chip--active' : '') + '" data-weak="' + esc(v) + '">' + esc(v) + '</span>'; }).join('') +
                '</div><span class="field__hint">有可比数据后判断；首周可留空</span></div>' +
                '<div class="card"><span class="section-title">本周实验结论</span>' +
                (s.experiments.length ? expHtml : '<span class="muted">暂无进行中的实验，可先在「增长实验」添加</span>') + '</div>' +
                '<div class="card"><span class="section-title">下周计划</span>' +
                '<textarea class="field__textarea" data-r="nextPlan" placeholder="要跑的实验（≤2–3 个）、内容计划调整…">' + esc(reviewDraft.nextPlan) + '</textarea></div>' +
                '<button class="btn btn--primary btn--block" id="saveReview">保存复盘</button>' +
                (reviewDraft._edit ? '<button class="btn btn--outline btn--block btn--mt" id="copyReview">复制周复盘文本</button>' : '');
        },
        after: function () {
            Array.prototype.forEach.call(main.querySelectorAll('[data-r]'), function (el) {
                el.addEventListener('input', function () { reviewDraft[el.getAttribute('data-r')] = el.value; });
            });
            Array.prototype.forEach.call(main.querySelectorAll('[data-layer]'), function (el) {
                el.addEventListener('input', function () { reviewDraft.layers[Number(el.getAttribute('data-layer'))].current = el.value; });
            });
            bindChipGroup('weakChips', 'data-weak', function (v) { reviewDraft.weakest = v; });
            Array.prototype.forEach.call(main.querySelectorAll('[data-exp-id]'), function (group) {
                var id = group.getAttribute('data-exp-id');
                Array.prototype.forEach.call(group.querySelectorAll('[data-exp-val]'), function (el) {
                    el.addEventListener('click', function () {
                        reviewDraft.expResults[id] = el.getAttribute('data-exp-val');
                        Array.prototype.forEach.call(group.querySelectorAll('[data-exp-val]'), function (x) { x.classList.remove('chip--active'); });
                        el.classList.add('chip--active');
                    });
                });
            });
            document.getElementById('saveReview').addEventListener('click', function () {
                var data = Object.assign({}, reviewDraft); delete data._edit;
                var isEdit = reviewDraft._edit;
                var res = Store.updateState(function (s) {
                    s.experiments = (s.experiments || []).map(function (x) {
                        return data.expResults[x.id] ? Object.assign({}, x, { conclusion: data.expResults[x.id] }) : x;
                    });
                    if (isEdit) s.reviews = s.reviews.map(function (x) { return x.id === data.id ? data : x; });
                    else { data.id = Store.genId(); s.reviews.push(data); }
                    return s;
                });
                toast(res.error ? '保存失败' : '已保存');
                if (!res.error) { reviewDraft._edit = true; }
            });
            if (reviewDraft._edit && document.getElementById('copyReview')) {
                document.getElementById('copyReview').addEventListener('click', function () {
                    copyText(G.genWeeklyReview(Store.getState(), reviewDraft.week), '已复制');
                });
            }
        }
    });

    // ============ 增长计划 ============
    route('/plan', {
        title: '增长计划', tab: 'plan',
        render: function () {
            var s = Store.getState();
            var p = s.profile || {};
            var comp = G.complianceStatus(s);
            var checks = [
                { label: '定位', ok: !!(p.audience && p.method && p.problem) },
                { label: '漏斗数据', ok: s.funnel.some(function (r) { return r.current; }) },
                { label: '实验', ok: s.experiments.length > 0 },
                { label: '内容', ok: s.calendar.length > 0 },
                { label: '合规', ok: comp.passed }
            ];
            var checksHtml = checks.map(function (c) {
                return '<div class="plan-status__item"><span class="plan-status__num">' + (c.ok ? '✓' : '○') + '</span>' +
                    '<span class="plan-status__label">' + c.label + '</span></div>';
            }).join('');
            return '<div class="hero hero--compact"><span class="hero__eyebrow">GROWTH PLAN</span>' +
                '<h2 class="hero__title">增长计划</h2><p class="hero__subtitle">汇总定位 · 漏斗 · 实验 · 日历 · 合规，一键生成</p></div>' +
                '<div class="card plan-status"><div class="plan-status__row">' + checksHtml + '</div>' +
                '<span class="plan-status__hint">未填的模块在计划中显示为「待补充」，可随时回来补全</span></div>' +
                '<div class="plan-actions"><button class="btn btn--primary" id="copyPlan">复制计划全文</button>' +
                '<button class="btn btn--ghost" id="sharePlan">分享</button></div>' +
                '<div class="section-title section-title--row"><span>计划预览</span><span class="section-caption linklike" id="refreshPlan">刷新</span></div>' +
                '<div class="card"><span class="result-text">' + esc(G.genGrowthPlan(s)) + '</span></div>' +
                '<div class="card disclaimer"><span class="disclaimer__text">本计划只用你自己的真实数据，不编造行业基准。阈值与频率为建议值，可自行调整。推广内容按规定标识，平台规则以官方为准，不构成法律意见。</span></div>';
        },
        after: function () {
            document.getElementById('copyPlan').addEventListener('click', function () { copyText(G.genGrowthPlan(Store.getState()), '计划已复制'); });
            document.getElementById('sharePlan').addEventListener('click', function () { copyText(G.genGrowthPlan(Store.getState()), '已复制，可粘贴分享'); });
            document.getElementById('refreshPlan').addEventListener('click', function () { C.render(); });
        }
    });

    // ============ 方法论说明 ============
    route('/guide', {
        title: '方法论说明', back: true,
        render: function () {
            var steps = [
                ['1', '定位确认', '一句话定位、目标用户、3 个内容支柱、人设、转化路径。'],
                ['2', '漏斗与指标', '曝光→互动→关注/留资→咨询→付费→复购，首周跑基线。'],
                ['3', '增长实验池', '假设→做法→指标→判断标准→周期，用 ICE 排序，每周 2–3 个。'],
                ['4', '内容日历与脚本', '2–4 周排期；口播结构：钩子→痛点→方案→证据→行动引导。'],
                ['5', '合规检查', '广告标识、AI 生成内容标识、如实宣传。'],
                ['6', '周复盘', '记录真实数据、实验结论、下周计划，找出最弱的一层。']
            ];
            var principles = [
                '不编造粉丝数、播放量、互动率、转化率，不引用行业基准',
                '没有历史数据就写「首周跑基线」，第二周起和自己比',
                '阈值和频率为建议值，可自行调整',
                '不刷量、不搬运、不做虚假测评',
                '推广内容按规定标识',
                '样本很小时，实验结论只能是「继续观察」或「调整」'
            ];
            return '<div class="card"><span class="section-title">什么是「一人公司增长获客」</span>' +
                '<span class="guide-text">面向小红书、抖音、视频号的冷启动流程：先确认定位，搭增长漏斗并定义指标，用 ICE 给增长实验排序，排出 2–4 周内容日历和口播脚本，做合规检查，最后按真实数据每周复盘。</span></div>' +
                '<div class="card"><span class="section-title">六步工作流</span>' +
                steps.map(function (s) {
                    return '<div class="guide-step"><div class="guide-step__n">' + s[0] + '</div><div class="guide-step__body">' +
                        '<span class="guide-step__title">' + s[1] + '</span><span class="guide-step__desc">' + s[2] + '</span></div></div>';
                }).join('') + '</div>' +
                '<div class="card"><span class="section-title">核心原则</span>' +
                principles.map(function (t) { return '<div class="principle"><span class="principle__dot">✓</span><span class="principle__text">' + t + '</span></div>'; }).join('') + '</div>' +
                '<div class="card disclaimer"><span class="muted">本小程序基于开源 Skill「opc-growth-playbook」（作者：华夏路菜菜子）的方法论工具化实现。个人学习与非商业使用。推广内容按规定标识，平台规则以各平台官方规则为准，不构成法律意见。</span></div>';
        }
    });

    function emptyBox(icon, text, hint) {
        return '<div class="empty"><span class="empty__icon">' + icon + '</span>' +
            '<span class="empty__text">' + esc(text) + '</span><span class="empty__hint">' + esc(hint) + '</span></div>';
    }

    // 所有路由注册完毕，首次渲染
    C.render();
})();
