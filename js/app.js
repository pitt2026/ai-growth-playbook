// app.js — 单页应用路由与页面渲染
(function () {
    'use strict';

    var Store = window.Store;
    var G = window.Generator;

    var main = document.getElementById('main');
    var topbarTitle = document.getElementById('topbarTitle');
    var navBack = document.getElementById('navBack');
    var tabbar = document.getElementById('tabbar');
    var toastEl = document.getElementById('toast');

    // 表单草稿（跨页面临时状态）
    var draft = {};

    function esc(s) {
        if (s === undefined || s === null) return '';
        return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function toast(msg) {
        toastEl.textContent = msg;
        toastEl.classList.add('toast--show');
        clearTimeout(toast._t);
        toast._t = setTimeout(function () { toastEl.classList.remove('toast--show'); }, 1800);
    }

    function copyText(text, okMsg) {
        var done = function () { toast(okMsg || '已复制'); };
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text, done); });
        } else {
            fallbackCopy(text, done);
        }
    }

    function fallbackCopy(text, done) {
        var ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); done(); } catch (e) { toast('复制失败，请长按选择'); }
        document.body.removeChild(ta);
    }

    function confirmBox(title, content, onOk) {
        if (window.confirm(title + '\n' + content)) onOk();
    }

    // 路由表：path -> { title, render, tab, back }
    var routes = {};
    function route(path, def) { routes[path] = def; }

    function navigate(hash) {
        if (location.hash === hash) render();
        else location.hash = hash;
    }

    function currentPath() {
        var h = location.hash.replace(/^#/, '') || '/home';
        return h.split('?')[0];
    }

    function params() {
        var h = location.hash.replace(/^#/, '');
        var q = h.indexOf('?');
        var out = {};
        if (q < 0) return out;
        h.slice(q + 1).split('&').forEach(function (kv) {
            var p = kv.split('=');
            if (p[0]) out[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || '');
        });
        return out;
    }

    function render() {
        var path = currentPath();
        var def = routes[path] || routes['/home'];
        // 顶栏
        topbarTitle.textContent = typeof def.title === 'function' ? def.title(params()) : def.title;
        navBack.hidden = !def.back;
        // tabbar 高亮
        Array.prototype.forEach.call(tabbar.querySelectorAll('.tabbar__item'), function (el) {
            el.classList.toggle('active', el.getAttribute('data-tab') === def.tab);
        });
        tabbar.style.display = def.tab ? '' : 'none';
        document.body.style.paddingBottom = def.tab ? '' : '0';
        // 内容
        main.innerHTML = '<div class="page">' + def.render(params()) + '</div>';
        window.scrollTo(0, 0);
        if (def.after) def.after(params());
    }

    navBack.addEventListener('click', function () { history.back(); });
    window.addEventListener('hashchange', render);

    // ============ 工作台 ============
    route('/home', {
        title: 'AI 获客增长手册', tab: 'home',
        render: function () {
            var s = Store.getState();
            var p = s.profile || {};
            var hasPosition = !!(p.audience && p.method && p.problem);
            var positioning = G.oneLinePositioning(p);
            var filled = 0, total = 0;
            ['audience', 'method', 'problem', 'product', 'sellingPoint', 'conversion'].forEach(function (k) { total++; if (p[k]) filled++; });
            (p.pillars || []).forEach(function (x) { total++; if (x) filled++; });
            s.funnel.forEach(function (r) { total++; if (r.current) filled++; });
            var completion = total ? Math.round(filled / total * 100) : 0;

            var modules = [
                { id: 'positioning', icon: '◎', tint: '#EEF2FF', title: '定位确认', desc: '一句话定位/用户/内容支柱', badge: s.profile && hasPosition ? '' : '!' },
                { id: 'funnel', icon: '▽', tint: '#E8F8F1', title: '漏斗与指标', desc: '六层指标/真实数据基线', badge: s.funnel.some(function (r) { return r.current; }) ? '' : '!' },
                { id: 'experiment', icon: '⚡', tint: '#FFF4E0', title: '增长实验', desc: 'ICE 排序/每周 2–3 个', badge: s.experiments.length ? '' + s.experiments.length : '' },
                { id: 'content', icon: '▤', tint: '#F0EBFF', title: '内容日历', desc: '2–4 周排期/口播脚本', badge: s.calendar.length ? '' + s.calendar.length : '' },
                { id: 'compliance', icon: '✓', tint: '#E6F7F0', title: '合规检查', desc: '广告/AI 标识如实宣传', badge: '' },
                { id: 'review', icon: '↻', tint: '#FDECEC', title: '周复盘', desc: '真实数据/实验结论', badge: s.reviews.length ? '' + s.reviews.length : '' }
            ];
            var weak = G.weakestLayer(s);
            var tip = weak.name === '待基线'
                ? weak.reason + ' 本周先按内容日历发几条，记录曝光、互动、私信等真实数据，下周起再按自己的数据设目标。'
                : '当前最弱层：' + weak.name + '。下周实验优先解决它，一次只改一个变量。';

            var moduleHtml = modules.map(function (m) {
                return '<div class="module" data-go="' + m.id + '">' +
                    '<div class="module__top"><div class="module__icon" style="background:' + m.tint + '">' + m.icon + '</div>' +
                    (m.badge ? '<span class="module__badge">' + m.badge + '</span>' : '') + '</div>' +
                    '<span class="module__title">' + m.title + '</span>' +
                    '<span class="module__desc">' + m.desc + '</span></div>';
            }).join('');

            return '' +
                '<div class="hero"><span class="hero__eyebrow">AI GROWTH PLAYBOOK</span>' +
                '<h2 class="hero__title">AI 获客增长手册</h2>' +
                '<p class="hero__subtitle">一人公司冷启动 · 从定位到复盘的完整获客流程</p></div>' +

                '<div class="card" data-go="positioning">' +
                '<div class="ov-head"><div class="ov-head__icon">◎</div>' +
                '<div class="ov-head__body"><span class="ov-head__label">当前定位</span>' +
                '<span class="ov-head__value">' + (hasPosition ? esc(positioning) : '未设置，点此填写') + '</span></div>' +
                '<span class="ov-head__arrow">›</span></div>' +
                '<div class="ov-progress"><div class="ov-progress__bar"><div class="ov-progress__fill" style="width:' + completion + '%"></div></div>' +
                '<span class="ov-progress__text">资料完成度 ' + completion + '%</span></div></div>' +

                '<div class="section-title section-title--row"><span>增长六步</span><span class="section-caption">按顺序推进，每周复盘</span></div>' +
                '<div class="module-grid">' + moduleHtml + '</div>' +

                '<div class="card tip-card" style="margin-top:14px">' +
                '<div class="tip-card__head"><span class="tip-card__icon">✦</span><span class="tip-card__title">本周行动提示</span></div>' +
                '<span class="tip-card__text">' + esc(tip) + '</span></div>' +

                '<div class="section-title section-title--row"><span>数据速览</span><span class="section-caption">全部来自你的真实记录</span></div>' +
                '<div class="stat-grid">' +
                '<div class="stat"><span class="stat__num">' + s.experiments.length + '</span><span class="stat__label">增长实验</span></div>' +
                '<div class="stat"><span class="stat__num">' + s.calendar.length + '</span><span class="stat__label">内容排期</span></div>' +
                '<div class="stat"><span class="stat__num">' + s.scripts.length + '</span><span class="stat__label">口播脚本</span></div>' +
                '<div class="stat"><span class="stat__num">' + s.reviews.length + '</span><span class="stat__label">周复盘</span></div>' +
                '</div>' +
                '<div class="foot-link" data-go="guide">方法论说明与原则 ›</div>' +
                '<div class="foot-note">只用你自己的数据 · 不编造行业基准 · 合规标识推广内容</div>';
        },
        after: function () {
            bindGo();
        }
    });

    function bindGo() {
        Array.prototype.forEach.call(main.querySelectorAll('[data-go]'), function (el) {
            el.addEventListener('click', function (e) {
                if (e.target.closest('button, input, textarea, .chip, .op')) return;
                navigate('#/' + el.getAttribute('data-go'));
            });
        });
    }

    // ============ 定位确认 ============
    route('/positioning', {
        title: '定位确认', back: true,
        render: function () {
            var p = Store.getState().profile || {};
            var conversions = ['私信', '加微信', '落地页', '店铺', '小程序'];
            var platforms = ['小红书', '抖音', '视频号'];
            var sel = p.conversion || '';
            var selP = p.platforms || [];
            var camera = p.onCamera || '';
            function chip(val, active, attr, valAttr) {
                return '<span class="chip ' + (active ? 'chip--active' : '') + '" ' + attr + '="' + esc(valAttr || val) + '">' + esc(val) + '</span>';
            }
            return '' +
                '<div class="stepper"><div class="stepper__dot stepper__dot--done">1</div><div class="stepper__line stepper__line--done"></div>' +
                '<div class="stepper__dot">2</div><div class="stepper__line"></div><div class="stepper__dot">3</div></div>' +
                '<div class="card"><span class="section-title">一句话定位</span><span class="muted">我帮 [谁] 用 [什么方法] 解决 [什么问题]</span>' +
                field('audience', '目标用户（谁）', p.audience, '例：想转型 AI 的职场人') +
                field('method', '方法 / 卖点（用什么）', p.method, '例：AI 工具实战训练营') +
                field('problem', '解决的问题（解决什么）', p.problem, '例：不会用 AI 提升工作效率') +
                field('sellingPoint', '核心卖点（验证中胜出的那个）', p.sellingPoint, '例：学完即可上手，附真实案例', '有验证结论就填胜出的那个，没有可留空') +
                '<div class="field" id="oneLineBox" style="display:none"><div class="preview-box"><span class="preview-box__label">生成的定位</span>' +
                '<span class="preview-box__text" id="oneLineText"></span></div></div></div>' +

                '<div class="card"><span class="section-title">目标用户与转化</span>' +
                '<div class="field"><span class="field__label">目标用户画像</span><textarea class="field__textarea" data-field="persona" placeholder="身份、场景、正在用的替代方案…">' + esc(p.persona) + '</textarea></div>' +
                '<div class="field"><span class="field__label">转化路径</span><div class="chips" id="conversionChips">' +
                conversions.map(function (v) { return chip(v, sel === v, 'data-conversion', v); }).join('') + '</div></div>' +
                '<div class="field"><span class="field__label">想做的平台（可多选）</span><div class="chips" id="platformChips">' +
                platforms.map(function (v) { return chip(v, selP.indexOf(v) >= 0, 'data-platform', v); }).join('') + '</div></div>' +
                '<div class="field-row">' +
                '<div class="field"><span class="field__label">每周投入（小时）</span><input class="field__input" type="number" data-field="hoursPerWeek" value="' + esc(p.hoursPerWeek) + '" placeholder="例：6"></div>' +
                '<div class="field"><span class="field__label">能否出镜</span><div class="chips" id="cameraChips">' +
                ['能', '不能'].map(function (v) { return chip(v, camera === v, 'data-camera', v); }).join('') + '</div></div></div>' +
                '<div class="field"><span class="field__label">投流预算（无则写“不投流”）</span><input class="field__input" data-field="budget" value="' + esc(p.budget) + '" placeholder="例：不投流"></div></div>' +

                '<div class="card"><span class="section-title">三个内容支柱</span><span class="muted">解决问题类 / 证明类 / 人设类，都要能导向核心卖点</span>' +
                pillarField(0, '① 解决问题类', (p.pillars || [])[0], '例：AI 提效教程 / 清单 / 避坑') +
                pillarField(1, '② 证明类', (p.pillars || [])[1], '例：真实过程记录 / 案例（无则写过程记录）') +
                pillarField(2, '③ 人设类', (p.pillars || [])[2], '例：一人公司日常 / 创业观点') +
                '<div class="gen-hint" style="margin-top:4px"><span class="gen-hint__text">证明类只用真实素材；没有案例就先做“过程记录”，不编。</span></div></div>' +

                '<button class="btn btn--primary btn--block" id="savePositioning">保存定位</button>' +
                '<div class="foot-note">仅保存在本机，不会上传</div>';
        },
        after: function () {
            var s = Store.getState().profile || {};
            var draftP = {
                audience: s.audience || '', method: s.method || '', problem: s.problem || '',
                sellingPoint: s.sellingPoint || '', persona: s.persona || '', conversion: s.conversion || '',
                platforms: (s.platforms || []).slice(), hoursPerWeek: s.hoursPerWeek || '',
                onCamera: s.onCamera || '', budget: s.budget || '', pillars: (s.pillars || ['', '', '']).slice(),
                product: s.product || ''
            };
            function updatePreview() {
                var box = document.getElementById('oneLineBox');
                if (!box) return;
                var has = draftP.audience || draftP.method || draftP.problem;
                box.style.display = has ? '' : 'none';
                document.getElementById('oneLineText').textContent = has ? G.oneLinePositioning(draftP) : '';
            }
            Array.prototype.forEach.call(main.querySelectorAll('[data-field]'), function (el) {
                el.addEventListener('input', function () { draftP[el.getAttribute('data-field')] = el.value; updatePreview(); });
            });
            Array.prototype.forEach.call(main.querySelectorAll('[data-pillar]'), function (el) {
                el.addEventListener('input', function () { draftP.pillars[Number(el.getAttribute('data-pillar'))] = el.value; });
            });
            function bindChips(containerId, attr, key, multi) {
                var c = document.getElementById(containerId);
                if (!c) return;
                Array.prototype.forEach.call(c.querySelectorAll('[data-' + attr + ']'), function (el) {
                    el.addEventListener('click', function () {
                        var v = el.getAttribute('data-' + attr);
                        if (multi) {
                            var i = draftP[key].indexOf(v);
                            if (i >= 0) draftP[key].splice(i, 1); else draftP[key].push(v);
                        } else {
                            draftP[key] = (draftP[key] === v ? '' : v);
                        }
                        // 刷新 chip 样式
                        Array.prototype.forEach.call(c.querySelectorAll('[data-' + attr + ']'), function (x) {
                            var xv = x.getAttribute('data-' + attr);
                            var active = multi ? draftP[key].indexOf(xv) >= 0 : draftP[key] === xv;
                            x.classList.toggle('chip--active', active);
                        });
                    });
                });
            }
            bindChips('conversionChips', 'conversion', 'conversion', false);
            bindChips('platformChips', 'platform', 'platforms', true);
            bindChips('cameraChips', 'camera', 'onCamera', false);
            updatePreview();
            document.getElementById('savePositioning').addEventListener('click', function () {
                if (!draftP.audience && !draftP.method && !draftP.problem) { toast('至少填写定位三要素'); return; }
                var res = Store.updateState(function (st) { st.profile = Object.assign({}, st.profile, draftP); return st; });
                toast(res.error ? '保存失败' : '已保存');
                if (!res.error) setTimeout(function () { history.back(); }, 600);
            });
        }
    });

    function field(key, label, value, placeholder, hint) {
        return '<div class="field"><span class="field__label">' + esc(label) + '</span>' +
            '<input class="field__input" data-field="' + key + '" value="' + esc(value) + '" placeholder="' + esc(placeholder || '') + '">' +
            (hint ? '<span class="field__hint">' + esc(hint) + '</span>' : '') + '</div>';
    }

    function pillarField(idx, label, value, placeholder) {
        return '<div class="field"><span class="field__label">' + esc(label) + '</span>' +
            '<input class="field__input" data-pillar="' + idx + '" value="' + esc(value) + '" placeholder="' + esc(placeholder) + '"></div>';
    }

    // 其余页面在 app-pages.js 中继续定义
    window.__APP_CORE__ = { route: route, render: render, navigate: navigate, esc: esc, toast: toast, copyText: copyText, confirmBox: confirmBox, field: field, pillField: pillarField, bindGo: bindGo, params: params, draft: draft };
})();
