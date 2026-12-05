(function () {
  "use strict";

  const form = document.getElementById("projectForm");
  const Nat = window.NATIONAL_RESOURCE_V5;
  const escape = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (x, d = 2) => x === null || x === undefined || !Number.isFinite(Number(x)) ? "—" : Number(x).toLocaleString("zh-CN", { maximumFractionDigits: d });
  const fmtMoney = (x) => !Number.isFinite(Number(x)) ? "—" : Math.abs(x) >= 1e8 ? `¥${fmt(x / 1e8, 2)}亿` : Math.abs(x) >= 1e4 ? `¥${fmt(x / 1e4, 1)}万` : `¥${fmt(x, 0)}`;
  const fmtPct = (x) => !Number.isFinite(Number(x)) ? "—" : `${fmt(x * 100, 2)}%`;

  // 1. Mode Management: Normal Business Mode (default) vs Professional Audit Mode (V5.0 §5.8)
  const MODE_KEY = "energy-bd-v5-ui-mode";
  let uiMode = localStorage.getItem(MODE_KEY) || "normal";

  function applyUiMode(mode) {
    uiMode = mode === "pro" ? "pro" : "normal";
    localStorage.setItem(MODE_KEY, uiMode);
    document.body.dataset.uiMode = uiMode;
    document.querySelectorAll("[data-mode-btn]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.modeBtn === uiMode);
    });
    window.V5_UI_MODE = uiMode;
  }

  // 2. CATL Interview Live Demo Scenarios (ALL execute real live parsing & math — zero hardcoded outputs!)
  const DEMO_SCENARIOS = {
    pv_ci: {
      label: "工商业光伏演示（广东2MWp）",
      desc: "制造企业屋顶光伏 · 实时测算",
      text: `项目名称：广东中山精密制造2MWp屋顶光伏项目
地区：广东中山
项目类型：工商业屋顶分布式光伏
行业：精密制造
企业年用电量：680万kWh
可安装屋顶面积：15000㎡
光伏装机容量：2MWp
年等效利用小时：1080小时/年
光伏CAPEX：2.85元/W
自发自用比例：85%
企业购电价：0.86元/kWh
余电上网电价：0.453元/kWh
光伏年运维：0.05元/W·年
光伏年衰减：0.5%
光伏运营年限：25年
折现率：6%
企业所得税率：25%
贷款比例：70%
贷款利率：4.2%
贷款期限：10年
还款方式：等额本息`
    },
    bess_ci: {
      label: "工商业储能演示（湖北1MW/2MWh）",
      desc: "两充两放固定方案 · 峰谷套利",
      text: `项目名称：湖北武汉工业园1MW/2MWh用户侧储能项目
地区：湖北武汉
项目类型：工商业用户侧储能
行业：汽车零部件制造
企业年用电量：1200万kWh
储能规模：1MW/2MWh
放电深度：90%
充电效率：93%
放电效率：93%
年等效循环次数：600次/年
循环策略：两充两放
充电路径：谷50%,平50%
放电路径：峰50%,尖50%
谷电价：0.3564元/kWh
平电价：0.6711元/kWh
峰电价：0.9675元/kWh
尖峰电价：1.1551元/kWh
储能投资强度：1.25元/Wh
储能年运维：0.025元/Wh·年
首年衰减：3%
后续年衰减：2%
储能运营年限：10年
折现率：6%
贷款比例：70%
贷款利率：4.2%
贷款期限：8年
还款方式：等额本金`
    },
    pv_bess: {
      label: "光储联合演示（江苏3MWp+1.5MW/3MWh）",
      desc: "制造园区光储协同 · 完整财务测算",
      text: `项目名称：江苏苏州新能源装备园区光储联合项目
地区：江苏苏州
项目类型：光储联合
行业：装备制造
企业年用电量：1850万kWh
可安装屋顶面积：24000㎡
光伏装机容量：3MWp
年等效利用小时：1050小时/年
光伏投资强度：2.80元/W
自发自用比例：82%
企业购电价：0.88元/kWh
余电上网电价：0.391元/kWh
光伏年运维：0.05元/W·年
光伏年衰减：0.5%
光伏运营年限：25年
储能规模：1.5MW/3MWh
放电深度：90%
往返效率：86.5%
年等效循环次数：600次/年
充电路径：谷50%,平50%
放电路径：峰50%,尖50%
谷电价：0.32元/kWh
平电价：0.68元/kWh
峰电价：1.08元/kWh
尖峰电价：1.26元/kWh
储能投资强度：1.20元/Wh
储能年运维：0.024元/Wh·年
储能年衰减：2%
储能运营年限：12年
折现率：6%
企业所得税率：25%
贷款比例：70%
贷款利率：4.1%
贷款期限：10年
还款方式：等额本金`
    },
    raw_wechat: {
      label: "4. 客户微信原始资料智能识别",
      desc: "非标准口语文本 → 自动提取参数",
      text: `刚拜访了浙江宁波一家注塑厂，厂长说他们厂区在宁波北仑，年用电量大概950万度，厂房屋顶可利用面积约18000平方米，平时大工业购电价大约0.91元/度，余电上网0.415元/度，峰电价1.12元/度，谷电价0.31元/度，打算配个1MW/2MWh磷酸铁锂储能试试水，光伏按2.9元/W估，储能1.2元/Wh，自用率预计80%，想先看下大概要投多少钱、几年回本。`
    },
    level1_missing: {
      label: "5. 缺失数据智能补充与一级初筛",
      desc: "仅有省份与年用电量 → 自动一级初筛 + 一键升级",
      text: `项目名称：浙江杭州电子产业园早期线索初筛
地区：浙江杭州
行业：电子制造
企业年用电量：820万kWh`
    },
    live_tweak: {
      label: "6. 参数修改实时重算演示",
      desc: "光伏实时调参 → 1秒内联动刷新IRR/NPV",
      reuse: "pv_ci"
    },
    exec_report: {
      label: "7. 一页式商业报告快速展示",
      desc: "光储联合 → 直达11问商务决策报告",
      reuse: "pv_bess"
    }
  };

  // 3. Inject Clean V5 Top Shell: Mode Toggle + 3-Step Workflow + Quick Demo Bar
  function mountTopShell() {
    const appbar = document.querySelector(".appbar");
    if (appbar && !document.getElementById("v5ModeSwitch")) {
      const modeBox = document.createElement("div");
      modeBox.id = "v5ModeSwitch";
      modeBox.className = "v5-mode-switch";
      modeBox.setAttribute("role", "group");
      modeBox.setAttribute("aria-label", "界面模式切换");
      modeBox.innerHTML = `<button type="button" data-mode-btn="normal" class="active">普通商务模式</button><button type="button" data-mode-btn="pro">专业审计模式</button>`;
      appbar.querySelector(".header-actions")?.prepend(modeBox);
      modeBox.querySelectorAll("[data-mode-btn]").forEach((btn) => {
        btn.addEventListener("click", () => applyUiMode(btn.dataset.modeBtn));
      });
    }

    const head = document.querySelector(".workspace-head");
    if (head && !document.getElementById("v5WorkflowBar")) {
      const bar = document.createElement("section");
      bar.id = "v5WorkflowBar";
      bar.className = "v5-workflow-bar";
      bar.innerHTML = `
        <div class="v5-steps" aria-label="三步测算流程">
          <button type="button" class="v5-step active" data-step-go="input-paste"><span>1</span><div><strong>录入资料</strong><small>粘贴客户资料或导入表格</small></div></button>
          <button type="button" class="v5-step" data-step-go="input-confirm"><span>2</span><div><strong>确认参数</strong><small>核对数据与全国资源参考</small></div></button>
          <button type="button" class="v5-step" data-step-go="results"><span>3</span><div><strong>查看结果与报告</strong><small>收益、寻优、对比与一页报告</small></div></button>
        </div>
        <div class="v5-demo-strip">
          <span class="v5-demo-label">7大实时演示场景（真实模型运行）：</span>
          <button type="button" class="v5-pill" data-v5-demo="pv_ci">1.工商业光伏</button>
          <button type="button" class="v5-pill" data-v5-demo="bess_ci">2.工商业储能</button>
          <button type="button" class="v5-pill" data-v5-demo="pv_bess">3.光储联合</button>
          <button type="button" class="v5-pill" data-v5-demo="raw_wechat">4.微信资料识别</button>
          <button type="button" class="v5-pill" data-v5-demo="level1_missing">5.缺参一级初筛</button>
          <button type="button" class="v5-pill" data-v5-demo="live_tweak">6.实时微调重算</button>
          <button type="button" class="v5-pill" data-v5-demo="exec_report">7.一页商业报告</button>
          <button type="button" class="v5-pill pro-only" id="v5DemoYichangBtn">湖北宜昌演示</button>
          <button type="button" class="v5-pill pro-only" id="v5DemoHubeiBtn">湖北储能回测</button>
        </div>`;
      head.insertAdjacentElement("afterend", bar);

      bar.querySelectorAll("[data-step-go]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const t = btn.dataset.stepGo;
          if (t === "input-paste") {
            window.EnergyBDApp?.activate("input");
            const panel = document.getElementById("smartIntakePanel");
            if (panel) panel.hidden = false;
            document.getElementById("intakeText")?.focus();
          } else if (t === "input-confirm") {
            window.EnergyBDApp?.activate("input");
            document.getElementById("v5ResourceRefPanel")?.scrollIntoView({ behavior: "smooth", block: "center" });
          } else {
            window.EnergyBDApp?.activate("results");
          }
        });
      });

      bar.querySelectorAll("[data-v5-demo]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const key = btn.dataset.v5Demo;
          const demo = DEMO_SCENARIOS[key];
          if (!demo || !window.EnergyBDApp) return;
          const sourceText = demo.reuse ? DEMO_SCENARIOS[demo.reuse].text : demo.text;
          window.EnergyBDApp.activate("input");
          window.EnergyBDApp.parseAndRenderIntake(sourceText);
          if (key === "raw_wechat") {
            window.EnergyBDApp.showToast("已解析客户微信原文：请查看识别结果并点击“确认并填入项目”");
            return;
          }
          window.EnergyBDApp.confirmIntakeNow();
          if (key === "exec_report") {
            window.EnergyBDApp.activate("report");
            syncStepHighlight("report");
            window.EnergyBDApp.showToast(`已生成一页式商业决策报告：${demo.label}`);
          } else if (key === "live_tweak") {
            window.EnergyBDApp.activate("results");
            syncStepHighlight("results");
            const tweakBar = document.getElementById("v5QuickTweakBar");
            if (tweakBar) {
              tweakBar.classList.add("v5-tweak-highlight");
              tweakBar.scrollIntoView({ behavior: "smooth", block: "center" });
              tweakBar.querySelector("input")?.focus();
              setTimeout(() => tweakBar.classList.remove("v5-tweak-highlight"), 2500);
            }
            window.EnergyBDApp.showToast("请直接修改高亮区任意参数（如购电价或投资强度），体验1秒内实时重算");
          } else if (key === "level1_missing") {
            window.EnergyBDApp.activate("results");
            syncStepHighlight("results");
            window.EnergyBDApp.showToast("已进入一级快速商业初筛：可点击卡片内按钮一键确认参考参数并升级二级测算");
          } else {
            window.EnergyBDApp.activate("results");
            syncStepHighlight("results");
            window.EnergyBDApp.showToast(`已通过真实解析与模型运行：${demo.label}`);
          }
        });
      });
      document.getElementById("v5DemoYichangBtn")?.addEventListener("click", () => document.getElementById("sampleBtn")?.click());
      document.getElementById("v5DemoHubeiBtn")?.addEventListener("click", () => document.getElementById("hubeiV11Btn")?.click());
    }

    // Mobile Bottom Navigation Bar (V5.0 §5.10)
    if (!document.getElementById("v5MobileNav")) {
      const mnav = document.createElement("nav");
      mnav.id = "v5MobileNav";
      mnav.className = "v5-mobile-nav";
      mnav.setAttribute("aria-label", "手机端快捷导航");
      mnav.innerHTML = `
        <button type="button" data-mnav="input" class="active">录入</button>
        <button type="button" data-mnav="results">结果</button>
        <button type="button" data-mnav="report">报告</button>
        <button type="button" data-mnav="benchmark">案例</button>
        <button type="button" id="v5MobileModeBtn">专业</button>`;
      document.body.appendChild(mnav);
      mnav.querySelectorAll("[data-mnav]").forEach((b) => {
        b.addEventListener("click", () => {
          window.EnergyBDApp?.activate(b.dataset.mnav);
          syncStepHighlight(b.dataset.mnav);
        });
      });
      document.getElementById("v5MobileModeBtn")?.addEventListener("click", () => {
        applyUiMode(uiMode === "pro" ? "normal" : "pro");
        document.getElementById("v5MobileModeBtn").textContent = uiMode === "pro" ? "商务" : "专业";
        window.EnergyBDApp?.showToast(uiMode === "pro" ? "已切换至专业审计模式" : "已切换至普通商务模式");
      });
    }

    // Tag pro-only legacy sections so Normal Business Mode stays ultra-clean!
    const v052Details = [...document.querySelectorAll("#projectForm > details")].find((d) => /V0\.5\.2扩展字段/.test(d.querySelector("summary")?.textContent || ""));
    if (v052Details) v052Details.classList.add("pro-only");
    document.getElementById("financeV3Panel")?.classList.add("pro-only");
    document.querySelector('.tab[data-view="audit"]')?.classList.add("pro-only");
    document.querySelector('.tab[data-view="validation"]')?.classList.add("pro-only");
  }

  function syncStepHighlight(viewName) {
    document.querySelectorAll(".v5-step").forEach((s) => s.classList.remove("active"));
    if (viewName === "input") document.querySelector('[data-step-go="input-paste"]')?.classList.add("active");
    else if (viewName === "results" || viewName === "report") document.querySelector('[data-step-go="results"]')?.classList.add("active");
    document.querySelectorAll("#v5MobileNav [data-mnav]").forEach((b) => b.classList.toggle("active", b.dataset.mnav === viewName));
  }

  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => syncStepHighlight(tab.dataset.view));
  });

  // 4. National Solar Resource DB + PV Case Library V2 Live Lookup Card (V5.0 §12)
  function renderResourceReference(s) {
    if (!Nat || !form) return;
    let panel = document.getElementById("v5ResourceRefPanel");
    if (!panel) {
      panel = document.createElement("section");
      panel.id = "v5ResourceRefPanel";
      panel.className = "v5-resource-panel";
      document.getElementById("dataCompletenessPanel")?.insertAdjacentElement("afterend", panel);
    }
    const prov = form.elements.region?.value || s?.effective_model_input?.region || "";
    const cityRaw = (form.elements.city?.value || s?.canonical?.normalized?.city || "").replace(/(?:市|区|县)$/,"");
    const pData = Nat.provinces?.[prov];
    if (!prov || !pData) {
      panel.innerHTML = `<div class="v5-res-empty"><strong>全国太阳能资源底库（6,288点）与 313 个真实案例库已就绪</strong><p>选择项目所在省份或粘贴客户地址后，将自动匹配中科院 CAS / NASA 太阳辐照参考与同省合格案例等效利用小时。</p></div>`;
      window.V5_RESOURCE_LOOKUP = null;
      return;
    }

    const cityHit = cityRaw && pData.cities?.[cityRaw] ? { name: cityRaw, ...pData.cities[cityRaw] } : null;
    const cas = pData.cas_ghi;
    const nasa = pData.nasa_ghi;
    const v2 = pData.pv_v2;
    const hoursP50 = v2?.hours?.p50;
    const hasHoursAlready = Number(form.elements.pvEquivalentHours?.value) > 0;

    window.V5_RESOURCE_LOOKUP = {
      province: prov,
      region: pData.region,
      city: cityHit,
      cas_ghi: cas,
      nasa_ghi: nasa,
      pv_v2_hours: v2?.hours || null,
      pv_v2_qualified_n: v2?.qualified_n || 0,
      source_databases: Nat.source_databases
    };

    const sampleLinks = (v2?.sample_cases || []).slice(0, 3).map((c) => {
      const hStr = c.equivalent_hours ? `${c.equivalent_hours}h` : "—";
      const label = `${c.case_id} ${c.name}（${hStr}）`;
      return c.source_url && /^https?:\/\//.test(c.source_url)
        ? `<a href="${escape(c.source_url)}" target="_blank" rel="noopener noreferrer">${escape(label)} ↗</a>`
        : `<span>${escape(label)}</span>`;
    }).join("");

    const adoptedRef = window.EnergyBDApp?.getAdoptedProvinceRef?.();
    const curHoursVal = Number(form.elements.pvEquivalentHours?.value);
    const isUsingAdoptedRef = adoptedRef && Number.isFinite(curHoursVal) && Math.abs(curHoursVal - Number(adoptedRef.hours)) < 1e-6;
    const isCrossProvMismatch = isUsingAdoptedRef && adoptedRef.province !== prov;

    const actionHtml = isCrossProvMismatch
      ? `<div class="v5-cross-prov-warn">⚠️ 跨省参考告警：当前利用小时（${fmt(adoptedRef.hours, 1)} h/年）源自【${escape(adoptedRef.province)}】${escape(adoptedRef.sourceLabel)}，已切换至【${escape(prov)}】，请核对或更换为本省参考！</div>${hoursP50 ? `<button type="button" class="primary v5-apply-hours" id="v5AdoptProvHoursBtn">切换采用${escape(prov)}同省案例P50参考小时（${fmt(hoursP50, 1)} h/年）</button>` : ""}`
      : hoursP50 && !hasHoursAlready
        ? `<button type="button" class="primary v5-apply-hours" id="v5AdoptProvHoursBtn">采用${escape(prov)}同省案例P50参考小时（${fmt(hoursP50, 1)} h/年）</button>`
        : isUsingAdoptedRef
          ? `<span class="v5-adopted-note">✓ 已确认采用【${escape(adoptedRef.province)}】${escape(adoptedRef.sourceLabel)}参考小时（${fmt(adoptedRef.hours, 1)} h/年，标明数据库参考来源）</span>`
          : hasHoursAlready
            ? `<span class="v5-adopted-note">✓ 已填入年等效利用小时（${fmt(form.elements.pvEquivalentHours.value, 1)} h/年），系统不会覆盖您的输入</span>`
            : "";

    panel.innerHTML = `
      <div class="v5-res-head">
        <div>
          <span class="v5-tag ref">数据库参考值 · 非客户实测</span>
          <h4>${escape(prov)}${cityHit ? ` · ${escape(cityHit.name)}` : ""}（${escape(pData.region)}）全国资源与案例自动匹配</h4>
        </div>
        <small>源自 SQLite 全国资源库(6,288点: CAS 5,328 + NASA 960) & PV案例库V2(313合格例)</small>
      </div>
      <div class="v5-res-grid">
        <div class="v5-res-card">
          <small>中科院 CAS 水平面辐照 GHI（1981–2010）</small>
          <strong>${cityHit?.cas_p50 ? `${fmt(cityHit.cas_p50, 1)} kWh/m²·年` : cas ? `${fmt(cas.p50, 1)} kWh/m²·年` : "暂无"}</strong>
          <span>${cityHit?.cas_p50 ? `市级中位数(N=${cityHit.cas_n}) · ` : ""}${cas ? `全省 P25–P75：${fmt(cas.p25,0)}–${fmt(cas.p75,0)} (N=${cas.n}点)` : ""}</span>
        </div>
        <div class="v5-res-card">
          <small>NASA POWER 水平面辐照 GHI（2001–2024）</small>
          <strong>${cityHit?.nasa_p50 ? `${fmt(cityHit.nasa_p50, 1)} kWh/m²·年` : nasa ? `${fmt(nasa.p50, 1)} kWh/m²·年` : "暂无"}</strong>
          <span>${nasa ? `全省 P25–P75：${fmt(nasa.p25,0)}–${fmt(nasa.p75,0)} (N=${nasa.n}点，与CAS分源独立)` : "该省暂无NASA格点"}</span>
        </div>
        <div class="v5-res-card highlight">
          <small>同省真实光伏案例参考利用小时（PV案例库V2）</small>
          <strong>${hoursP50 ? `${fmt(hoursP50, 1)} 小时/年` : "样本不足"}</strong>
          <span>${v2?.hours ? `合格样本 N=${v2.hours.n} · P25–P75：${fmt(v2.hours.p25,0)}–${fmt(v2.hours.p75,0)} h` : "暂无同省小时样本"}</span>
        </div>
      </div>
      <div class="v5-res-actions">
        ${actionHtml}
        <small class="v5-res-note">注：水平面辐照度(GHI)不等同于光伏发电利用小时；同省参考值须经确认才进入测算。</small>
      </div>
      ${sampleLinks ? `<details class="v5-res-sources"><summary>查看${escape(prov)}代表案例与原始来源（共${v2.qualified_n}例）</summary><div class="v5-source-list">${sampleLinks}</div></details>` : ""}`;

    document.getElementById("v5AdoptProvHoursBtn")?.addEventListener("click", () => {
      if (window.EnergyBDApp?.adoptProvinceRefHours) {
        window.EnergyBDApp.adoptProvinceRefHours(prov, hoursP50, "PV案例库V2 P50");
      } else {
        form.elements.pvEquivalentHours.value = String(hoursP50);
        form.elements.pvEquivalentHours.dispatchEvent(new Event("input", { bubbles: true }));
      }
      window.EnergyBDApp?.showToast(`已确认采用${prov}同省PV案例库V2中位数 ${hoursP50} 小时/年（已标明数据库参考来源）`);
    });
  }

  // 5. Level 1 Quick Commercial Screening Engine (V5.0 §8.1 — works with minimal info like Province+Load or Roof+Tariff!)
  function computeLevel1Screening(s) {
    if (!s || !Nat) return null;
    const i = s.effective_model_input || {};
    const prov = i.region;
    if (!prov || !Nat.provinces?.[prov]) return null;
    const pData = Nat.provinces[prov];
    const loadKWh = Number(i.annualLoadKWh) || 0;
    const roofM2 = Number(i.roofAreaM2) || 0;
    const capMWp = Number(i.pvCapacityOverrideMWp) || 0;
    const bessMW = Number(i.bessPowerMW) || 0;
    const bessMWh = Number(i.bessEnergyMWh) || 0;
    if (!(loadKWh > 0 || roofM2 > 0 || capMWp > 0 || (bessMW > 0 && bessMWh > 0))) return null;

    // Reference hours from province PV V2 DB (with national fallback if N<3)
    const v2h = pData.pv_v2?.hours;
    const refHoursLow = v2h?.p25 || 950;
    const refHoursMid = v2h?.p50 || 1050;
    const refHoursHigh = v2h?.p75 || 1150;
    const hoursUsed = Number(i.pvEquivalentHours) > 0 ? Number(i.pvEquivalentHours) : refHoursMid;
    const hoursSource = Number(i.pvEquivalentHours) > 0 ? "项目直接输入/已确认" : `${prov}同省PV案例库V2参考(N=${v2h?.n || 0})`;

    // Estimate potential PV MWp range if not explicitly given
    let estCapLow = capMWp, estCapMid = capMWp, estCapHigh = capMWp, capBasis = "客户明确装机容量";
    if (!(capMWp > 0)) {
      if (roofM2 > 0) {
        estCapLow = roofM2 / 8.5 / 1000;
        estCapMid = roofM2 / 7.0 / 1000;
        estCapHigh = roofM2 / 5.8 / 1000;
        capBasis = `由可利用屋顶面积 ${fmt(roofM2, 0)}㎡ 按 5.8–8.5㎡/kWp 行业区间推算`;
      } else if (loadKWh > 0) {
        // Commercial rooftop PV typically covers 25%–55% of annual industrial daytime load
        estCapLow = (loadKWh * 0.25) / (hoursUsed * 1000);
        estCapMid = (loadKWh * 0.40) / (hoursUsed * 1000);
        estCapHigh = (loadKWh * 0.55) / (hoursUsed * 1000);
        capBasis = `按企业年用电量 ${fmt(loadKWh / 10000, 1)}万kWh 的 25%–55% 典型白班消纳覆盖率初估`;
      }
    }

    const capexWLow = Number(i.pvCapexYuanPerW) > 0 ? Number(i.pvCapexYuanPerW) : 2.6;
    const capexWMid = Number(i.pvCapexYuanPerW) > 0 ? Number(i.pvCapexYuanPerW) : 2.85;
    const capexWHigh = Number(i.pvCapexYuanPerW) > 0 ? Number(i.pvCapexYuanPerW) : 3.2;

    const retail = Number(i.retailTariff) > 0 ? Number(i.retailTariff) : 0.78;
    const exportT = Number(i.exportTariff) > 0 ? Number(i.exportTariff) : 0.38;
    const selfUse = i.pvSelfUseRatio !== "" && Number.isFinite(Number(i.pvSelfUseRatio)) ? Number(i.pvSelfUseRatio) : 0.80;
    const blendedTariff = selfUse * retail + (1 - selfUse) * exportT;

    const invLow = estCapLow * 1e6 * capexWLow;
    const invMid = estCapMid * 1e6 * capexWMid;
    const invHigh = estCapHigh * 1e6 * capexWHigh;

    const genLow = estCapLow * 1000 * refHoursLow;
    const genMid = estCapMid * 1000 * hoursUsed;
    const genHigh = estCapHigh * 1000 * refHoursHigh;

    const opexRate = i.pvOpexYuanPerWYear !== "" && i.pvOpexYuanPerWYear !== null && i.pvOpexYuanPerWYear !== undefined && Number.isFinite(Number(i.pvOpexYuanPerWYear)) ? Number(i.pvOpexYuanPerWYear) : 0.05;
    const opexMid = estCapMid * 1e6 * opexRate;
    const revLow = genLow * blendedTariff;
    const revMid = genMid * blendedTariff;
    const revHigh = genHigh * blendedTariff;
    const netMid = Math.max(1, revMid - opexMid);
    const paybackMid = invMid > 0 ? invMid / netMid : null;
    const paybackLow = invLow > 0 && revHigh > estCapLow * 1e6 * opexRate ? invLow / (revHigh - estCapLow * 1e6 * opexRate) : null;
    const paybackHigh = invHigh > 0 && revLow > estCapHigh * 1e6 * opexRate ? invHigh / (revLow - estCapHigh * 1e6 * opexRate) : null;

    // Missing items for next client follow-up
    const missing = [];
    if (!(roofM2 > 0) && !(capMWp > 0)) missing.push("厂区可利用屋顶净面积与承重/彩钢瓦年限");
    if (!(Number(i.pvEquivalentHours) > 0)) missing.push("项目现场遮挡与光伏倾角条件（核定等效利用小时）");
    if (!(Number(i.retailTariff) > 0)) missing.push("近12个月企业电费账单（核定分时购电价与需量费）");
    if (i.pvSelfUseRatio === "") missing.push("企业白班/周末负荷规律（核定自发自用比例）");
    if (!(Number(i.pvCapexYuanPerW) > 0)) missing.push("并网电压等级与EPC初询造价");
    if (bessMW > 0 && s.v11_strict_result && !s.v11_strict_result.readiness?.finance) missing.push("储能分时充放电路径、年循环次数及运维口径");

    const worthy = paybackMid !== null && paybackMid <= 7.5
      ? "建议优先跟进（初步经济性具备吸引力）"
      : paybackMid !== null && paybackMid <= 10.5
        ? "建议有条件跟进（需核实电价与EPC降本空间）"
        : "建议先核实电价与负荷条件后再决策";

    return {
      province: prov,
      estCapLow, estCapMid, estCapHigh, capBasis,
      hoursUsed, hoursSource,
      invLow, invMid, invHigh,
      genLow, genMid, genHigh,
      revLow, revMid, revHigh,
      paybackLow, paybackMid, paybackHigh,
      retail, exportT, selfUse, capexWMid,
      worthy, missing
    };
  }

  // 6. Real-Time Parameter Tweak Bar on Results Page (V5.0 §5.7)
  function renderQuickTweakBar(s) {
    const root = document.getElementById("resultsRoot");
    if (!root || !s) return;
    document.getElementById("v5QuickTweakBar")?.remove();
    const i = s.effective_model_input || {};
    const hasPv = Number(i.roofAreaM2) > 0 || Number(i.pvCapacityOverrideMWp) > 0;
    const hasBess = Number(i.bessPowerMW) > 0 || Number(i.bessEnergyMWh) > 0;
    if (!hasPv && !hasBess) return;

    const fields = [];
    if (hasPv) {
      fields.push({ name: "pvCapacityOverrideMWp", label: "光伏容量(MWp)", val: form.elements.pvCapacityOverrideMWp.value });
      fields.push({ name: "pvEquivalentHours", label: "等效小时(h/年)", val: form.elements.pvEquivalentHours.value });
      fields.push({ name: "pvCapexYuanPerW", label: "光伏投资(元/W)", val: form.elements.pvCapexYuanPerW.value });
      fields.push({ name: "retailTariff", label: "购电电价(元/kWh)", val: form.elements.retailTariff.value });
      fields.push({ name: "pvSelfUseRatio", label: "自用比例(%)", val: form.elements.pvSelfUseRatio.value });
    }
    if (hasBess) {
      fields.push({ name: "bessEnergyMWh", label: "储能容量(MWh)", val: form.elements.bessEnergyMWh.value });
      fields.push({ name: "bessCapexYuanPerWh", label: "储能投资(元/Wh)", val: form.elements.bessCapexYuanPerWh.value });
      fields.push({ name: "peakTariff", label: "峰电价(元/kWh)", val: form.elements.peakTariff.value });
      fields.push({ name: "valleyTariff", label: "谷电价(元/kWh)", val: form.elements.valleyTariff.value });
    }
    fields.push({ name: "debtShare", label: "贷款比例(%)", val: form.elements.debtShare.value });
    fields.push({ name: "debtInterestRate", label: "贷款利率(%)", val: form.elements.debtInterestRate.value });

    const bar = document.createElement("section");
    bar.id = "v5QuickTweakBar";
    bar.className = "panel v5-tweak-bar";
    bar.innerHTML = `<div class="v5-tweak-head"><div><span class="v5-tag live">实时联动</span><h3>关键参数微调（修改即刻重算，无需重新录入）</h3></div><small>修改下方任意数值，收益与财务指标 1 秒内实时刷新</small></div><div class="v5-tweak-grid">${fields.map((f) => `<label>${escape(f.label)}<input type="number" step="any" data-tweak-field="${escape(f.name)}" value="${escape(f.val)}" placeholder="待填"></label>`).join("")}</div>`;
    root.querySelector(".result-hero")?.insertAdjacentElement("afterend", bar);

    bar.querySelectorAll("[data-tweak-field]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const target = form.elements[inp.dataset.tweakField];
        if (!target) return;
        target.value = inp.value;
        target.dispatchEvent(new Event("input", { bubbles: true }));
      });
    });
  }

  // 7. Render Level 1 Screening Banner + 11-Question Executive Business Decision Card (V5.0 §8.1 & §17)
  function renderBusinessDecisionAndLevel1(s, finBundle) {
    if (!s) return;
    const fin = finBundle?.result || window.V3_FINANCE_SNAPSHOT?.result;
    const i = s.effective_model_input || {};
    const pv = s.pv_result || {};
    const bessStrict = s.v11_strict_result || {};
    const hasPv = Number(pv.capacityMWp) > 0;
    const hasBess = Number(i.bessPowerMW) > 0 && Number(i.bessEnergyMWh) > 0;
    const blockingErrors = s.validation?.blockingErrors || [];
    const financingErrors = s.validation?.financingErrors || [];
    const hasHardBlock = blockingErrors.length > 0;
    const l1 = hasHardBlock ? null : computeLevel1Screening(s);
    const tier = s.confidence?.level?.tier ?? 0;

    // A. Level 1 Quick Screening Card (shown on Results when strict/standard finance isn't yet ready and no hard block!)
    document.getElementById("v5Level1Card")?.remove();
    if (l1 && !fin?.available && tier <= 1 && !hasHardBlock) {
      const card = document.createElement("section");
      card.id = "v5Level1Card";
      card.className = "panel v5-level1-card";
      card.innerHTML = `
        <div class="v5-l1-head">
          <div><span class="v5-tag scenario">一级 · 快速商业初筛（情景估算范围，非客户实测）</span><h2>${escape(l1.province)}项目初步商业机会评估</h2></div>
          <strong class="v5-verdict">${escape(l1.worthy)}</strong>
        </div>
        <div class="v5-l1-grid">
          <div><small>潜在光伏装机规模</small><strong>${fmt(l1.estCapLow, 2)} – ${fmt(l1.estCapHigh, 2)} MWp</strong><span>${escape(l1.capBasis)}</span></div>
          <div><small>参考总投资范围（CAPEX）</small><strong>${fmtMoney(l1.invLow)} – ${fmtMoney(l1.invHigh)}</strong><span>按 2.60–3.20 元/W 行业参考区间</span></div>
          <div><small>年发电量与节电收益参考</small><strong>${fmtMoney(l1.revLow)} – ${fmtMoney(l1.revHigh)}/年</strong><span>利用小时参考 ${fmt(l1.hoursUsed, 0)}h（${escape(l1.hoursSource)}）</span></div>
          <div><small>税前静态回收期参考区间</small><strong>${l1.paybackLow && l1.paybackHigh ? `${fmt(l1.paybackLow, 1)} – ${fmt(l1.paybackHigh, 1)} 年` : "待补电价"}</strong><span>基于自用${fmt(l1.selfUse * 100, 0)}% · 购电${fmt(l1.retail, 2)}元/度</span></div>
        </div>
        <div class="v5-l1-actions">
          <button type="button" class="primary" id="v5UpgradeToLevel2Btn">集中确认以上参考参数 → 升级二级标准测算</button>
          <small>点击后将明确填入缺失的参考值并保留您的全部原始输入，可随时修改覆盖。</small>
        </div>
        <div class="v5-l1-next"><strong>下次与客户沟通需优先确认：</strong>${escape(l1.missing.join("；") || "可进入详细踏勘与报价阶段")}</div>`;
      document.getElementById("resultsRoot")?.querySelector(".result-hero")?.insertAdjacentElement("afterend", card);

      document.getElementById("v5UpgradeToLevel2Btn")?.addEventListener("click", () => {
        const patch = {};
        if (!(Number(form.elements.pvCapacityOverrideMWp.value) > 0) && !(Number(form.elements.roofAreaM2.value) > 0)) patch.pvCapacityOverrideMWp = Number(l1.estCapMid.toFixed(3));
        if (!(Number(form.elements.pvEquivalentHours.value) > 0)) patch.pvEquivalentHours = Number(l1.hoursUsed.toFixed(1));
        if (!(Number(form.elements.pvCapexYuanPerW.value) > 0)) patch.pvCapexYuanPerW = l1.capexWMid;
        if (form.elements.pvSelfUseRatio.value === "") patch.pvSelfUseRatio = Math.round(l1.selfUse * 100);
        if (!(Number(form.elements.retailTariff.value) > 0)) patch.retailTariff = l1.retail;
        if (!(Number(form.elements.exportTariff.value) > 0)) patch.exportTariff = l1.exportT;
        if (form.elements.pvOpexYuanPerWYear.value === "") patch.pvOpexYuanPerWYear = 0.05;
        if (form.elements.pvDegradation.value === "") patch.pvDegradation = 0.5;
        if (form.elements.pvLifeYears.value === "") patch.pvLifeYears = 25;
        if (form.elements.discountRate.value === "") patch.discountRate = 6;
        if (form.elements.incomeTaxRate.value === "") patch.incomeTaxRate = 25;
        window.EnergyBDApp?.setRawForm(patch, { replace: false });
        window.EnergyBDApp?.showToast("已集中确认参考参数并升级至二级标准测算（您的原始输入均已保留）");
      });
    }

    // B. 11-Question Executive Business Decision Report Card (V5.0 §17) on #reportRoot
    const reportRoot = document.getElementById("reportRoot");
    if (reportRoot) {
      document.getElementById("v5ExecReportCard")?.remove();
      const totalInv = hasHardBlock ? null : (fin?.available ? finBundle.input.capexYuan : hasPv && hasBess ? s.combo_result?.investmentYuan : hasPv ? pv.investmentYuan : bessStrict?.readiness?.finance ? s.v11_strict_input?.capex_total_yuan : l1?.invMid);
      const y1Rev = hasHardBlock ? null : (fin?.rows?.[0]?.revenueExVATYuan ?? (hasPv ? pv.year1GrossValue : bessStrict?.metrics?.year1_gross_arbitrage_yuan ?? l1?.revMid));
      const y1Net = hasHardBlock ? null : (fin?.rows?.[0]?.projectPreTaxYuan ?? (hasPv ? pv.year1PreTaxOperatingCash : bessStrict?.energy_schedule?.[0]?.project_pre_tax_cashflow_yuan));
      const irrPre = hasHardBlock ? null : (fin?.preTax?.irr ?? (bessStrict?.readiness?.finance ? bessStrict.metrics.project_pre_tax_irr : null));
      const irrAfter = hasHardBlock ? null : (fin?.afterTax?.irr ?? (hasPv && !hasBess ? pv.irr : hasPv && hasBess ? s.combo_result?.irr : null));
      const eqIrr = (hasHardBlock || financingErrors.length) ? null : (fin?.equityAfterTax?.irr ?? fin?.equityPreTax?.irr ?? bessStrict?.metrics?.equity_pre_tax_irr);
      const payback = hasHardBlock ? null : (fin?.preTax?.staticPayback ?? (bessStrict?.readiness?.finance ? bessStrict.metrics.project_static_payback_years : hasPv ? pv.staticPayback : l1?.paybackMid));
      const dynPayback = hasHardBlock ? null : (fin?.preTax?.dynamicPayback ?? null);
      const npvPre = hasHardBlock ? null : (fin?.preTax?.npv ?? null);

      const irrForVerdict = irrPre ?? irrAfter;
      const verdict = hasHardBlock
        ? `参数越界或冲突 · 已硬阻断测算（${blockingErrors[0]}）`
        : irrForVerdict !== null && irrForVerdict >= 0.10
          ? "值得重点跟进（财务回报优良）"
          : irrForVerdict !== null && irrForVerdict >= 0.065
            ? "值得继续跟进（经济性达标，关注电价与造价核实）"
            : irrForVerdict !== null
              ? "谨慎跟进（当前测算收益率偏低，需优化造价或电价条件）"
              : l1 ? l1.worthy : "资料不足，建议先完成基础客户信息采集";

      const pvScaleText = hasPv ? `${fmt(pv.capacityMWp, 3)} MWp（${pv.generationKWh ? `首年发电 ${fmt(pv.generationKWh / 10000, 1)} 万kWh` : "待核定等效利用小时"}）` : l1 ? `一级初估 ${fmt(l1.estCapLow, 2)}–${fmt(l1.estCapHigh, 2)} MWp（情景范围）` : "本项目未配置光伏";
      const bessScaleText = hasBess ? `${fmt(i.bessPowerMW, 2)} MW / ${fmt(i.bessEnergyMWh, 2)} MWh（固定方案复算，非15分钟最优容量）` : "当前未配置储能（如峰谷价差 ≥ 0.65元/度 可评估增配）";
      const comboText = hasPv && hasBess ? "光储独立现金流合并已校核企业年用电量上限；实际协同增效（光伏余电充储、需量管理）需获取15分钟负荷曲线后进一步量化。" : "单一技术路线项目；若客户具备明显峰谷价差或屋顶条件，可进一步对比光储联合方案。";
      const sensitivityKey = hasBess && !hasPv ? "峰谷价差（电价政策）与初始投资（CAPEX）对收益影响最大，其次为年循环次数。" : "购电电价、年等效利用小时与初始投资（CAPEX）对项目IRR（内部收益率）影响最为显著。";
      const risks = [
        ...blockingErrors,
        ...financingErrors,
        !hasPv && !hasBess ? "客户基础规模参数缺失" : null,
        hasBess && i.loadCurveAvailable !== "Yes" ? "缺少连续12个月15分钟负荷曲线，未验证尖峰/低谷时段实际可充放电窗口" : null,
        !fin?.readiness?.afterTax ? "当前尚未输入完整增值税/所得税及折旧明细，税后收益率仍需财务复核" : null,
        "屋顶结构承载、并网接入点容量、消防合规及地方分时电价政策调整风险"
      ].filter(Boolean).join("；");
      const nextStep = hasHardBlock
        ? `优先修正越界/冲突参数：${blockingErrors.join("；")}`
        : (l1?.missing?.length ? l1.missing : ["向业主收集近12个月分时电费账单与15分钟负荷曲线", "安排现场踏勘核实屋顶/配电房条件", "组织至少两家EPC/设备商同口径报价"]).join("；");
      const projTitle = i.projectName || "未命名项目";
      const projMeta = `${i.region || "地区待定"}${i.industry ? ` · ${i.industry}` : ""} · 生成日期 ${new Date().toLocaleDateString("zh-CN")}`;

      const execCard = document.createElement("section");
      execCard.id = "v5ExecReportCard";
      execCard.className = "panel v5-exec-report";
      execCard.innerHTML = `
        <header class="v5-exec-head">
          <div>
            <span class="v5-tag ${hasHardBlock ? "blocked" : fin?.available ? "live" : "scenario"}">${hasHardBlock ? "参数越界 · 已阻断" : fin?.available ? "独立财务复算口径" : "一级情景初筛口径"}</span>
            <h2>${escape(projTitle)}｜一页式商业决策摘要</h2>
            <small>${escape(projMeta)}</small>
          </div>
          <div class="v5-exec-verdict">${escape(verdict)}</div>
        </header>
        <div class="v5-exec-kpis">
          <div><small>项目总投资（CAPEX）</small><strong>${hasHardBlock ? "已阻断" : fmtMoney(totalInv)}</strong></div>
          <div><small>首年节电/售电收入</small><strong>${hasHardBlock ? "已阻断" : fmtMoney(y1Rev)}</strong></div>
          <div><small>首年税前净收益</small><strong>${hasHardBlock ? "已阻断" : fmtMoney(y1Net)}</strong>${npvPre !== null ? `<span>NPV ${fmtMoney(npvPre)}</span>` : ""}</div>
          <div><small>项目IRR（内部收益率）</small><strong>${hasHardBlock ? "已阻断" : irrPre !== null ? `${fmtPct(irrPre)}（税前）` : irrAfter !== null ? `${fmtPct(irrAfter)}（简化税后）` : "待补参"}</strong>${eqIrr ? `<span>资本金IRR ${fmtPct(eqIrr)}</span>` : financingErrors.length ? `<span>融资冲突·资本金已阻断</span>` : ""}</div>
          <div><small>投资回收期</small><strong>${hasHardBlock ? "已阻断" : payback !== null ? `静态 ${fmt(payback, 2)} 年` : "待补参"}</strong>${dynPayback !== null ? `<span>动态 ${fmt(dynPayback, 2)} 年（首次穿越）</span>` : ""}</div>
        </div>
        <dl class="v5-exec-qa">
          <div><dt>1. 是否值得继续跟进？</dt><dd>${escape(verdict)}</dd></div>
          <div><dt>2. 光伏建设规模建议</dt><dd>${escape(pvScaleText)}</dd></div>
          <div><dt>3. 储能配置规模建议</dt><dd>${escape(bessScaleText)}</dd></div>
          <div><dt>4. 光储联合优势与边界</dt><dd>${escape(comboText)}</dd></div>
          <div><dt>5. 关键敏感性因素</dt><dd>${escape(sensitivityKey)}</dd></div>
          <div><dt>6. 主要商业风险与口径告警</dt><dd>${escape(risks)}</dd></div>
          <div><dt>7. 下次与客户沟通确认清单</dt><dd>${escape(nextStep)}</dd></div>
        </dl>
        <footer class="v5-exec-print-foot">Energy BD Copilot V5.0 · 现金流时点按初始投资 t=0、运营现金流按各年末计；动态/静态回收期均采用年度线性插值与首次穿越（First Crossing）口径。本摘要用于新能源商务早期初筛，不替代正式可研、税务及投资终审。</footer>`;
      reportRoot.prepend(execCard);
    }
  }

  function refreshAll(s, finBundle) {
    renderResourceReference(s);
    renderQuickTweakBar(s);
    renderBusinessDecisionAndLevel1(s, finBundle);
  }

  mountTopShell();
  applyUiMode(uiMode);

  window.addEventListener("energybd:calculated", (ev) => refreshAll(ev.detail, window.V3_FINANCE_SNAPSHOT));
  window.addEventListener("energybd:financeUpdated", (ev) => renderBusinessDecisionAndLevel1(window.CATL_E2E_SNAPSHOT, ev.detail));
  if (window.CATL_E2E_SNAPSHOT) refreshAll(window.CATL_E2E_SNAPSHOT, window.V3_FINANCE_SNAPSHOT);
})();
