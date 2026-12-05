(function () {
  "use strict";

  const F = window.EnergyFinanceV3;
  const BESSV11 = window.BESSModelV11;
  const form = document.getElementById("projectForm");
  const escape = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (x, d = 2) => x === null || x === undefined || !Number.isFinite(Number(x)) ? "—" : Number(x).toLocaleString("zh-CN", { maximumFractionDigits: d });
  const fmtMoney = (x) => x === null || x === undefined || !Number.isFinite(Number(x)) ? "—" : Math.abs(x) >= 1e8 ? `¥${fmt(x / 1e8, 2)}亿` : Math.abs(x) >= 1e4 ? `¥${fmt(x / 1e4, 1)}万` : `¥${fmt(x, 0)}`;
  const fmtPct = (x) => x === null || x === undefined || !Number.isFinite(Number(x)) ? "—" : `${fmt(x * 100, 2)}%`;

  // Finance V3 alignment: Mode B rows reuse exactly the same cash-flow basis as the independent
  // Finance V3 recomputation of the same domain (generation, CAPEX incl. user override,
  // equipment replacement, terminal cash recovery, other annual OPEX, discount rate).
  // Non-current options scale CAPEX / replacement / terminal by capacity ratio; other annual
  // OPEX is treated as a fixed project-level cost (not scaled).
  const otherOpexYuanFromForm = () => {
    const v = F ? F.num(form?.elements?.otherAnnualOpexWanYuan?.value) : null;
    return v !== null && v > 0 ? v * 10000 : 0;
  };

  function v3Alignment(domain) {
    const v3 = window.V3_FINANCE_SNAPSHOT;
    if (!v3 || v3.domain !== domain || !v3.input || !Array.isArray(v3.input.annual)) return null;
    const annual = v3.input.annual;
    const replacement = annual.map((r) => Number(r?.replacementYuan) || 0);
    const terminal = annual.map((r) => Number(r?.terminalYuan) || 0);
    const repIdx = replacement.findIndex((x) => x > 0);
    return {
      years: Number(v3.input.years) || 0,
      capexYuan: F.num(v3.input.capexYuan),
      replacement,
      terminal,
      otherOpexYuan: otherOpexYuanFromForm(),
      replacementYear: repIdx >= 0 ? repIdx + 1 : null,
      replacementTotal: replacement.reduce((a, b) => a + b, 0),
      terminalTotal: terminal.reduce((a, b) => a + b, 0),
      preTax: v3.result?.available && v3.result?.preTax?.irr !== null && v3.result?.preTax?.irr !== undefined ? v3.result.preTax : null
    };
  }

  function alignmentCheck(rows, align) {
    const cur = rows.find((r) => r.isCurrent);
    if (!align || !align.preTax || !cur || cur.irrPre === null) return null;
    const p = align.preTax;
    const npvOk = (p.npv === null && cur.npvPre === null) || (p.npv !== null && cur.npvPre !== null && Math.abs(p.npv - cur.npvPre) <= 0.01);
    return Math.abs(p.irr - cur.irrPre) <= 1e-9 && npvOk;
  }

  function specialNote(align, scaleWord) {
    if (!align) return "";
    const parts = [];
    if (align.replacementTotal > 0) parts.push(`第${align.replacementYear}年设备更新投资 ${fmt(align.replacementTotal / 1e4, 2)} 万元`);
    if (align.terminalTotal > 0) parts.push(`第${align.years}年期末现金回收 ${fmt(align.terminalTotal / 1e4, 2)} 万元`);
    if (align.otherOpexYuan > 0) parts.push(`其他年度运营费用 ${fmt(align.otherOpexYuan / 1e4, 2)} 万元/年（固定，不随规模缩放）`);
    return parts.length
      ? `现金流口径与独立财务复算一致：已计入${parts.join("、")}；非当前方案的投资、设备更新与期末回收按${scaleWord}等比例缩放。`
      : "现金流口径与独立财务复算一致（未录入设备更新投资/期末现金回收）。";
  }

  function buildPvCandidates(s) {
    if (!F || !s) return null;
    const i = s.effective_model_input || {};
    const pv = s.pv_result || {};
    const baseCap = Number(pv.capacityMWp);
    const hours = Number(i.pvEquivalentHours);
    const baseGen = Number(pv.generationKWh);
    const capexW = Number(i.pvCapexYuanPerW);
    const years = Number(i.pvLifeYears);
    const deg = F.num(i.pvDegradation);
    const opexW = F.num(i.pvOpexYuanPerWYear);
    const baseSelf = F.num(i.pvSelfUseRatio);
    const retail = F.num(i.retailTariff);
    const expT = F.num(i.exportTariff);
    if (!(baseCap > 0 && (baseGen > 0 || hours > 0) && capexW > 0 && years > 0 && deg !== null && opexW !== null && baseSelf !== null)) return null;
    if ((baseSelf > 0 && retail === null) || (baseSelf < 1 && expT === null)) return null;
    const align = v3Alignment("PV");
    const combinedScope = window.V3_FINANCE_SNAPSHOT?.domain === "COMBINED";

    const loadKWh = F.num(i.annualLoadKWh);
    const roofM2 = F.num(i.roofAreaM2);
    const roofMaxMWp = roofM2 > 0 ? Math.round((roofM2 / 6.5 / 1000) * 1000) / 1000 : null;
    const rawScales = [
      { label: "保守60%", cap: baseCap * 0.6 },
      { label: "稳健80%", cap: baseCap * 0.8 },
      { label: "当前方案", cap: baseCap, isCurrent: true },
      { label: "扩建120%", cap: baseCap * 1.2 },
      { label: "扩建150%", cap: baseCap * 1.5 }
    ];
    if (roofMaxMWp && roofMaxMWp > 0 && Math.abs(roofMaxMWp - baseCap) / baseCap > 0.08) {
      rawScales.push({ label: "屋顶高密上限", cap: roofMaxMWp });
    }

    // Deduplicate capacities within 1%
    const dedup = [];
    rawScales
      .filter((c) => c.cap > 0.01)
      .sort((a, b) => a.cap - b.cap)
      .forEach((c) => {
        if (!dedup.some((d) => Math.abs(d.cap - c.cap) / Math.max(c.cap, 0.01) < 0.02)) {
          dedup.push({ ...c, cap: Math.round(c.cap * 1000) / 1000 });
        } else if (c.isCurrent) {
          const hit = dedup.find((d) => Math.abs(d.cap - c.cap) / Math.max(c.cap, 0.01) < 0.02);
          if (hit) { hit.isCurrent = true; hit.label = "当前方案"; }
        }
      });

    const discountRate = F.num(i.discountRate);
    const useAlign = !!(align && align.replacement.length === years);
    const rows = dedup.map((item) => {
      const ratio = item.isCurrent ? 1 : item.cap / baseCap;
      // Same Y1 generation basis as Finance V3 (pv_result.generationKWh), scaled by capacity
      const y1Gen = baseGen > 0 ? baseGen * ratio : baseCap * ratio * 1000 * hours;
      // Enforce physical energy conservation: self-consumed energy cannot exceed enterprise annual load!
      const effSelf = loadKWh > 0 ? Math.min(baseSelf, loadKWh / y1Gen) : baseSelf;
      // Same CAPEX basis as Finance V3 (honours total-investment override), scaled by capacity
      const capexYuan = useAlign && align.capexYuan > 0 ? align.capexYuan * ratio : baseCap * ratio * 1e6 * capexW;
      const annual = [];
      for (let y = 0; y < years; y++) {
        const g = y1Gen * (1 - deg) ** y;
        const selfY = loadKWh > 0 ? Math.min(effSelf, loadKWh / Math.max(g, 1)) : effSelf;
        const rev = g * (selfY * (retail || 0) + (1 - selfY) * (expT || 0));
        annual.push({
          revenueExVATYuan: rev,
          opexExVATYuan: baseCap * ratio * 1e6 * opexW + (useAlign ? align.otherOpexYuan : 0),
          replacementYuan: useAlign ? align.replacement[y] * ratio : 0,
          terminalYuan: useAlign ? align.terminal[y] * ratio : 0
        });
      }
      const fin = F.calculate({
        years,
        capexYuan,
        annual,
        source: "V5 Mode B 受控多方案容量对比（税前口径，与独立财务复算同口径）",
        cashflowBasis: "OPERATING_YEAR_END",
        vatBasis: "NO_VAT_CONFIRMED",
        discountRate,
        equityDiscountRate: discountRate
      });
      return {
        ...item,
        y1GenKWh: y1Gen,
        effSelfUse: effSelf,
        capexYuan,
        replacementYuan: annual.reduce((a, r) => a + r.replacementYuan, 0),
        terminalYuan: annual.reduce((a, r) => a + r.terminalYuan, 0),
        irrPre: fin.preTax?.irr ?? null,
        npvPre: fin.preTax?.npv ?? null,
        payback: fin.preTax?.staticPayback ?? null
      };
    });

    const bestNpv = rows.reduce((m, r) => r.npvPre !== null && (m === null || r.npvPre > m) ? r.npvPre : m, null);
    const bestIrr = rows.reduce((m, r) => r.irrPre !== null && (m === null || r.irrPre > m) ? r.irrPre : m, null);
    return {
      rows, bestNpv, bestIrr, hasLoadCap: loadKWh > 0,
      alignedWithV3: useAlign ? alignmentCheck(rows, align) : null,
      basisNote: useAlign ? specialNote(align, "装机容量")
        : combinedScope ? "当前为光储合计测算：本表为光伏单独口径，项目级设备更新投资、期末现金回收与其他年度运营费用未分摊至光伏单独方案；合计指标以独立财务复算为准。" : ""
    };
  }

  function buildBessCandidates(s) {
    if (!BESSV11 || !s?.v11_strict_result?.readiness?.finance || !s.v11_strict_input) return null;
    const baseIn = s.v11_strict_input;
    const powerMW = Number(baseIn.power_MW);
    const baseMWh = Number(baseIn.energy_nominal_MWh);
    const baseCapex = Number(baseIn.capex_total_yuan);
    if (!(powerMW > 0 && baseMWh > 0 && baseCapex > 0)) return null;
    const unitCapexWh = baseCapex / (baseMWh * 1e6);
    const baseHours = Math.round((baseMWh / powerMW) * 100) / 100;

    const durations = [1, 2, 3, 4];
    if (!durations.some((h) => Math.abs(h - baseHours) < 0.05)) durations.push(baseHours);
    durations.sort((a, b) => a - b);

    const align = v3Alignment("BESS");
    const discountRate = F ? F.num(s.effective_model_input?.discountRate) : null;
    const combinedScope = window.V3_FINANCE_SNAPSHOT?.domain === "COMBINED";

    const rows = durations.map((h) => {
      const isCurrent = Math.abs(h - baseHours) < 0.05;
      const mwh = isCurrent ? baseMWh : Math.round(powerMW * h * 1000) / 1000;
      const ratio = isCurrent ? 1 : mwh / baseMWh;
      const capexYuan = isCurrent ? baseCapex : mwh * 1e6 * unitCapexWh;
      const scaledOpex = baseIn.opex && baseIn.opex.basis === "fixed_yuan_year"
        ? { ...baseIn.opex, value: Number(baseIn.opex.value) * ratio }
        : baseIn.opex;
      const res = BESSV11.calculateFixedScheme({
        ...baseIn,
        energy_nominal_MWh: mwh,
        capex_total_yuan: capexYuan,
        opex: scaledOpex
      });
      // Same annual basis as Finance V3 BESS domain: discharge revenue; opex + charging cost
      const schedule = res.readiness?.finance === true && Array.isArray(res.energy_schedule) ? res.energy_schedule : null;
      const years = schedule ? schedule.length : 0;
      const useAlign = !!(align && schedule && align.replacement.length === years);
      const finCapex = useAlign && align.capexYuan > 0 ? align.capexYuan * ratio : capexYuan;
      let fin = null;
      let repSum = 0;
      let termSum = 0;
      if (F && schedule && years > 0) {
        const annual = schedule.map((r, idx) => {
          const rep = useAlign ? align.replacement[idx] * ratio : 0;
          const term = useAlign ? align.terminal[idx] * ratio : 0;
          repSum += rep;
          termSum += term;
          return {
            revenueExVATYuan: r.paths.reduce((a, p) => a + p.discharge_revenue_yuan, 0),
            opexExVATYuan: r.opex_yuan + r.paths.reduce((a, p) => a + p.charge_cost_yuan, 0) + (useAlign ? align.otherOpexYuan : 0),
            replacementYuan: rep,
            terminalYuan: term
          };
        });
        fin = F.calculate({
          years,
          capexYuan: finCapex,
          annual,
          source: "V5 Mode B 储能时长受控多方案对比（税前口径，与独立财务复算同口径）",
          cashflowBasis: "OPERATING_YEAR_END",
          vatBasis: "NO_VAT_CONFIRMED",
          discountRate,
          equityDiscountRate: discountRate
        });
      }
      return {
        durationHours: h,
        powerMW,
        energyMWh: mwh,
        isCurrent,
        capexYuan: finCapex,
        replacementYuan: repSum,
        terminalYuan: termSum,
        y1ArbYuan: res.metrics?.year1_gross_arbitrage_yuan ?? null,
        irrPre: fin ? (fin.preTax?.irr ?? null) : (res.metrics?.project_pre_tax_irr ?? null),
        npvPre: fin ? (fin.preTax?.npv ?? null) : (res.metrics?.project_npv_yuan ?? null),
        payback: fin ? (fin.preTax?.staticPayback ?? null) : (res.metrics?.project_static_payback_years ?? null)
      };
    });

    const bestNpv = rows.reduce((m, r) => r.npvPre !== null && (m === null || r.npvPre > m) ? r.npvPre : m, null);
    const bestIrr = rows.reduce((m, r) => r.irrPre !== null && (m === null || r.irrPre > m) ? r.irrPre : m, null);
    return {
      rows, bestNpv, bestIrr, unitCapexWh,
      alignedWithV3: align ? alignmentCheck(rows, align) : null,
      basisNote: align ? specialNote(align, "储能容量")
        : combinedScope ? "当前为光储合计测算：本表为储能单独口径，项目级设备更新投资、期末现金回收与其他年度运营费用未分摊至储能单独方案；合计指标以独立财务复算为准。" : ""
    };
  }

  function basisHtml(scan) {
    if (!scan) return "";
    const parts = [];
    if (scan.basisNote) parts.push(`<p class="v5-modeb-basis"><small>${escape(scan.basisNote)}</small></p>`);
    if (scan.alignedWithV3 === false) {
      parts.push('<p class="v5-modeb-basis v3-warning"><small>提示：当前方案行与「独立财务复算」口径存在差异（例如独立复算采用逐年财务表/年度资料或含税口径），请以独立财务复算结果为准；本表仅用于方案间横向比较。</small></p>');
    }
    return parts.join("");
  }

  function renderModeB(s) {
    const root = document.getElementById("resultsRoot");
    if (!root || !s) return;
    document.getElementById("v5ModeBPanel")?.remove();

    const pvScan = buildPvCandidates(s);
    const bessScan = buildBessCandidates(s);
    if (!pvScan && !bessScan) {
      window.V5_MODE_B_SNAPSHOT = null;
      return;
    }

    window.V5_MODE_B_SNAPSHOT = { pv: pvScan, bess: bessScan };

    const pvHtml = pvScan ? `
      <div class="v5-opt-block">
        <div class="v5-opt-subhead">
          <h4>光伏装机容量受控多方案对比（Mode B 初筛边界版）</h4>
          <small>${pvScan.hasLoadCap ? "已自动按企业年用电量约束自发自用上限，超出负荷部分自动转为余电上网计价" : "未填写企业年用电量，当前按固定自用比例横向对比；补填年用电量可启用消纳上限约束"}</small>
        </div>
        ${basisHtml(pvScan)}
        <div class="v3-scroll">
          <table>
            <thead>
              <tr><th>方案</th><th>装机容量</th><th>首年发电量</th><th>有效自用率</th><th>总投资(CAPEX)</th><th>税前IRR</th><th>税前NPV</th><th>静态回收期</th><th>操作</th></tr>
            </thead>
            <tbody>
              ${pvScan.rows.map((r) => {
                const tags = [];
                if (r.isCurrent) tags.push('<span class="v5-tag live">当前</span>');
                if (pvScan.bestNpv !== null && r.npvPre === pvScan.bestNpv) tags.push('<span class="v5-best-badge">NPV最优</span>');
                if (pvScan.bestIrr !== null && r.irrPre === pvScan.bestIrr) tags.push('<span class="v5-best-badge">IRR最高</span>');
                return `<tr class="${r.isCurrent ? "v5-current-row" : ""}">
                  <td>${escape(r.label)} ${tags.join(" ")}</td>
                  <td><strong>${fmt(r.cap, 3)} MWp</strong></td>
                  <td>${fmt(r.y1GenKWh / 10000, 1)} 万kWh</td>
                  <td>${fmtPct(r.effSelfUse)}</td>
                  <td>${fmtMoney(r.capexYuan)}</td>
                  <td><strong>${fmtPct(r.irrPre)}</strong></td>
                  <td>${fmtMoney(r.npvPre)}</td>
                  <td>${r.payback !== null ? `${fmt(r.payback, 2)} 年` : "—"}</td>
                  <td>${r.isCurrent ? "<small>使用中</small>" : `<button type="button" class="ghost v5-apply-opt" data-apply-pv-cap="${r.cap}">采用此容量</button>`}</td>
                </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>` : "";

    const bessHtml = bessScan ? `
      <div class="v5-opt-block">
        <div class="v5-opt-subhead">
          <h4>储能配置时长受控多方案对比（功率 ${fmt(bessScan.rows[0].powerMW, 2)} MW · 1h–4h 横向对比）</h4>
          <small>按当前单位投资 ${fmt(bessScan.unitCapexWh, 2)} 元/Wh 与既有分时电价路径、年循环次数计算</small>
        </div>
        <div class="v5-modeb-boundary">
          <strong>【受控多方案对比 · 缺15分钟负荷曲线，非精确时序最优解】</strong>
          以下结果基于固定循环次数与电价路径对 1h–4h 时长进行受控横向对比，未校验变压器容量上限及企业分时负荷缺口；正式储能定容必须以连续12个月15分钟负荷曲线为准。
        </div>
        ${basisHtml(bessScan)}
        <div class="v3-scroll">
          <table>
            <thead>
              <tr><th>储能时长</th><th>配置规模</th><th>总投资(CAPEX)</th><th>首年套利收入</th><th>税前IRR</th><th>税前NPV</th><th>静态回收期</th><th>操作</th></tr>
            </thead>
            <tbody>
              ${bessScan.rows.map((r) => {
                const tags = [];
                if (r.isCurrent) tags.push('<span class="v5-tag live">当前</span>');
                if (bessScan.bestNpv !== null && r.npvPre === bessScan.bestNpv) tags.push('<span class="v5-best-badge">NPV最优</span>');
                return `<tr class="${r.isCurrent ? "v5-current-row" : ""}">
                  <td>${fmt(r.durationHours, 1)} 小时 ${tags.join(" ")}</td>
                  <td><strong>${fmt(r.powerMW, 2)} MW / ${fmt(r.energyMWh, 2)} MWh</strong></td>
                  <td>${fmtMoney(r.capexYuan)}</td>
                  <td>${fmtMoney(r.y1ArbYuan)}</td>
                  <td><strong>${fmtPct(r.irrPre)}</strong></td>
                  <td>${fmtMoney(r.npvPre)}</td>
                  <td>${r.payback !== null ? `${fmt(r.payback, 2)} 年` : "—"}</td>
                  <td>${r.isCurrent ? "<small>使用中</small>" : `<button type="button" class="ghost v5-apply-opt" data-apply-bess-mwh="${r.energyMWh}">采用此配置</button>`}</td>
                </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>` : "";

    const panel = document.createElement("section");
    panel.id = "v5ModeBPanel";
    panel.className = "panel v5-modeb-panel";
    panel.innerHTML = `
      <div class="v5-compare-head">
        <div>
          <span class="v5-tag scenario">Mode B 受控多方案寻优 · 严守模型边界</span>
          <h3>受控容量与配置多方案对比（点击即可一键应用到当前测算）</h3>
        </div>
        <button type="button" class="ghost" id="v5ModeBSaveSchemeBtn">将当前方案存至「历史对比」</button>
      </div>
      ${pvHtml}
      ${bessHtml}`;

    const anchor = document.getElementById("financeV3Result") || root.lastElementChild;
    if (anchor) anchor.insertAdjacentElement("afterend", panel);
    else root.appendChild(panel);

    panel.querySelectorAll("[data-apply-pv-cap]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!form?.elements?.pvCapacityOverrideMWp) return;
        form.elements.pvCapacityOverrideMWp.value = btn.dataset.applyPvCap;
        form.elements.pvCapacityOverrideMWp.dispatchEvent(new Event("input", { bubbles: true }));
        window.EnergyBDApp?.showToast(`已切换光伏装机容量至 ${btn.dataset.applyPvCap} MWp 并完成实时重算`);
      });
    });

    panel.querySelectorAll("[data-apply-bess-mwh]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!form?.elements?.bessEnergyMWh) return;
        const targetMWh = btn.dataset.applyBessMwh;
        if (!targetMWh) return;
        form.elements.bessEnergyMWh.value = targetMWh;
        form.elements.bessEnergyMWh.dispatchEvent(new Event("input", { bubbles: true }));
        window.EnergyBDApp?.showToast(`已切换储能额定容量至 ${targetMWh} MWh 并完成实时重算`);
      });
    });

    document.getElementById("v5ModeBSaveSchemeBtn")?.addEventListener("click", () => {
      window.V5WorkspaceFeatures?.saveCurrentToHistory();
    });
  }

  window.addEventListener("energybd:financeUpdated", () => renderModeB(window.CATL_E2E_SNAPSHOT));
  if (window.CATL_E2E_SNAPSHOT) renderModeB(window.CATL_E2E_SNAPSHOT);
})();
