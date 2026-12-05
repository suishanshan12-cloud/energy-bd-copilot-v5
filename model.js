(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.EnergyModel = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const MODEL_VERSION = "0.5.0-rc2";
  const FROZEN_ON = "2026-09-22";
  const PARAMETERS = Object.freeze({
    pv: Object.freeze({
      湖北: Object.freeze({
        density: Object.freeze({ n: 4, p25: 5.8937556778, p50: 7.1673552459, p75: 8.2982687633 }),
        hours: Object.freeze({ n: 1, p25: 978.0588494567, p50: 1042.8120354895, p75: 1126.2014761001, fallback: "Global" })
      }),
      广东: Object.freeze({
        density: Object.freeze({ n: 4, p25: 4.4587346890, p50: 5.5398398451, p75: 6.5797831656 }),
        hours: Object.freeze({ n: 3, p25: 1042.8120354895, p50: 1086.6415531730, p75: 1165.7613990271 })
      }),
      其他: Object.freeze({
        density: Object.freeze({ n: 8, p25: 4.4951563629, p50: 6.4722393884, p75: 6.9828943216, fallback: "Global" }),
        hours: Object.freeze({ n: 4, p25: 978.0588494567, p50: 1042.8120354895, p75: 1126.2014761001, fallback: "Global" })
      }),
      capex: Object.freeze({ n: 2, p25: 2.76105, p50: 2.8145, p75: 2.86795, evidence: "Comparable DC-only calibration cases" })
    }),
    bess: Object.freeze({
      duration: Object.freeze({
        "≤0.25MW": Object.freeze({ n: 8, p25: 2.0476190476, p50: 2.0476190476, p75: 2.0975 }),
        "0.25-1MW": Object.freeze({ n: 9, p25: 2.0476190476, p50: 2.056, p75: 2.09 }),
        ">1MW": Object.freeze({ n: 20, p25: 2.0476190476, p50: 2.0476190476, p75: 2.0885, fallback: "Global" })
      }),
      capex: Object.freeze({ n: 1, p25: 0.9297, p50: 0.9297, p75: 0.9297, evidence: "One A-grade calibration portfolio; low confidence" })
    })
  });

  const STATUS_RANK = { PASS: 0, REVIEW: 1, BLOCKED: 2 };
  const number = (value) => {
    if (value === "" || value === null || value === undefined) return null;
    const result = Number(value);
    return Number.isFinite(result) ? result : null;
  };
  const inRange = (value, min, max) => value !== null && value >= min && value <= max;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const worstStatus = (...values) => values.flat().reduce((worst, value) => {
    const status = typeof value === "string" ? value : value?.status;
    return STATUS_RANK[status] > STATUS_RANK[worst] ? status : worst;
  }, "PASS");
  const auditItem = (id, label, status, detail) => ({ id, label, status, detail });

  function npv(rate, cashflows) {
    return cashflows.reduce((sum, value, year) => sum + value / Math.pow(1 + rate, year), 0);
  }

  function irr(cashflows) {
    const hasNegative = cashflows.some((v) => v < 0);
    const hasPositive = cashflows.some((v) => v > 0);
    if (!hasNegative || !hasPositive) return null;
    let low = -0.9999;
    let high = 10;
    let lowValue = npv(low, cashflows);
    let highValue = npv(high, cashflows);
    if (!Number.isFinite(lowValue) || !Number.isFinite(highValue) || lowValue * highValue > 0) return null;
    for (let i = 0; i < 240; i += 1) {
      const mid = (low + high) / 2;
      const value = npv(mid, cashflows);
      if (Math.abs(value) < 0.01) return mid;
      if (lowValue * value <= 0) {
        high = mid;
        highValue = value;
      } else {
        low = mid;
        lowValue = value;
      }
    }
    return (low + high) / 2;
  }

  function payback(cashflows, discountRate) {
    let cumulative = 0;
    for (let year = 0; year < cashflows.length; year += 1) {
      const value = discountRate === undefined ? cashflows[year] : cashflows[year] / Math.pow(1 + discountRate, year);
      const previous = cumulative;
      cumulative += value;
      if (year > 0 && cumulative >= 0) {
        const fraction = value === 0 ? 0 : clamp((-previous) / value, 0, 1);
        return year - 1 + fraction;
      }
    }
    return null;
  }

  function regionKey(region) {
    return region === "湖北" || region === "广东" ? region : "其他";
  }

  function bessBand(powerMW) {
    if (powerMW <= 0.25) return "≤0.25MW";
    if (powerMW <= 1) return "0.25-1MW";
    return ">1MW";
  }

  function completeness(input, fields) {
    const missing = fields.filter(({ key }) => number(input[key]) === null).map(({ label }) => label);
    return { required: fields.length, completed: fields.length - missing.length, percent: Math.round((fields.length - missing.length) / fields.length * 100), missing };
  }

  function calculatePV(input = {}) {
    const region = regionKey(input.region);
    const params = PARAMETERS.pv[region];
    const roofArea = number(input.roofAreaM2);
    const overrideMWp = number(input.pvCapacityOverrideMWp);
    const capexOverride = number(input.pvCapexYuanPerW);
    const annualLoadKWh = number(input.annualLoadKWh);
    const loadCurveAvailable = input.loadCurveAvailable === true || input.loadCurveAvailable === "Yes";
    const physicalReady = (roofArea !== null && roofArea > 0) || (overrideMWp !== null && overrideMWp > 0);
    const areaCapacity = roofArea !== null && roofArea > 0 ? roofArea / params.density.p50 / 1000 : null;
    const capacityMWp = overrideMWp !== null ? overrideMWp : areaCapacity;
    const capacityLowMWp = roofArea !== null && roofArea > 0 ? roofArea / params.density.p75 / 1000 : capacityMWp;
    const capacityHighMWp = roofArea !== null && roofArea > 0 ? roofArea / params.density.p25 / 1000 : capacityMWp;
    const generationKWh = capacityMWp !== null ? capacityMWp * 1000 * params.hours.p50 : null;
    const generationLowKWh = capacityLowMWp !== null ? capacityLowMWp * 1000 * params.hours.p25 : null;
    const generationHighKWh = capacityHighMWp !== null ? capacityHighMWp * 1000 * params.hours.p75 : null;
    const capexYuanPerW = capexOverride !== null ? capexOverride : PARAMETERS.pv.capex.p50;
    const investmentYuan = capacityMWp !== null ? capacityMWp * 1e6 * capexYuanPerW : null;
    const required = [
      { key: "pvSelfUseRatio", label: "光伏自用比例" }, { key: "retailTariff", label: "购电电价" },
      { key: "exportTariff", label: "上网电价" }, { key: "pvOpexYuanPerWYear", label: "光伏年运维" },
      { key: "pvDegradation", label: "光伏年衰减" }, { key: "discountRate", label: "折现率" },
      { key: "incomeTaxRate", label: "所得税率" }, { key: "pvLifeYears", label: "光伏运营年限" }
    ];
    const complete = completeness(input, required);
    const selfUseRatio = number(input.pvSelfUseRatio);
    const retailTariff = number(input.retailTariff);
    const exportTariff = number(input.exportTariff);
    const opexPerW = number(input.pvOpexYuanPerWYear);
    const degradation = number(input.pvDegradation);
    const discountRate = number(input.discountRate);
    const taxRate = number(input.incomeTaxRate);
    const lifeYears = number(input.pvLifeYears);
    const economicsReady = physicalReady && complete.missing.length === 0 && inRange(selfUseRatio, 0, 1) && inRange(retailTariff, 0, 10) && inRange(exportTariff, 0, 10) && inRange(opexPerW, 0, 5) && inRange(degradation, 0, 0.3) && inRange(discountRate, 0, 1) && inRange(taxRate, 0, 1) && lifeYears > 0 && lifeYears <= 30;
    const cashflows = [];
    const yearly = [];
    let year1GrossValue = null;
    let year1NetCash = null;
    let selfUseKWh = null;
    let exportKWh = null;
    if (economicsReady) {
      cashflows.push(-investmentYuan);
      for (let year = 1; year <= Math.floor(lifeYears); year += 1) {
        const yearGeneration = generationKWh * Math.pow(1 - degradation, year - 1);
        const yearSelfUse = yearGeneration * selfUseRatio;
        const yearExport = yearGeneration - yearSelfUse;
        const grossValue = yearSelfUse * retailTariff + yearExport * exportTariff;
        const opex = capacityMWp * 1e6 * opexPerW;
        const netCash = (grossValue - opex) * (1 - taxRate);
        cashflows.push(netCash);
        yearly.push({ year, generationKWh: yearGeneration, grossValueYuan: grossValue, opexYuan: opex, taxYuan: (grossValue - opex) * taxRate, cashflowYuan: netCash });
        if (year === 1) {
          year1GrossValue = grossValue;
          year1NetCash = netCash;
          selfUseKWh = yearSelfUse;
          exportKWh = yearExport;
        }
      }
    }
    const projectIRR = economicsReady ? irr(cashflows) : null;
    const projectNPV = economicsReady ? npv(discountRate, cashflows) : null;
    const staticPayback = economicsReady ? payback(cashflows) : null;
    const dynamicPayback = economicsReady ? payback(cashflows, discountRate) : null;
    const impliedDensity = roofArea && capacityMWp ? roofArea / (capacityMWp * 1000) : null;
    const audit = [
      auditItem("pv_physical", "容量基础", physicalReady ? "PASS" : "BLOCKED", physicalReady ? "可安装面积或容量已提供" : "需提供可安装面积或容量"),
      auditItem("pv_area_unit", "屋顶面积与单位", roofArea === null || (roofArea > 0 && roofArea <= 5e6) ? (roofArea > 1e6 ? "REVIEW" : "PASS") : "BLOCKED", roofArea > 1e6 ? "面积超过100万㎡，请复核单位和聚合口径" : "应使用可安装面积，单位为㎡"),
      auditItem("pv_density", "面积容量密度", impliedDensity === null ? "PASS" : impliedDensity < 2 || impliedDensity > 20 ? "BLOCKED" : (impliedDensity >= params.density.p25 && impliedDensity <= params.density.p75) ? "PASS" : "REVIEW", impliedDensity === null ? "使用冻结参数估算容量" : `隐含密度 ${impliedDensity.toFixed(2)}㎡/kWp；冻结区间 ${params.density.p25.toFixed(2)}–${params.density.p75.toFixed(2)}，低于2或高于20按单位/口径错误阻断`),
      auditItem("pv_econ", "经济性输入", complete.missing.length ? "BLOCKED" : "PASS", complete.missing.length ? `缺失：${complete.missing.join("、")}` : "经济性字段完整"),
      auditItem("pv_self_use", "自用比例", selfUseRatio === null ? "BLOCKED" : inRange(selfUseRatio, 0, 1) ? "PASS" : "BLOCKED", "范围必须为0%–100%"),
      auditItem("pv_profile", "自用时序证据", loadCurveAvailable ? "PASS" : "REVIEW", loadCurveAvailable ? "已声明具备负荷曲线；仍需确认曲线时间粒度与光伏出力口径一致" : "仅按年度自用比例测算，未用15分钟负荷/出力曲线验证时序匹配"),
      auditItem("pv_operating", "电价与运营边界", !complete.missing.length && inRange(retailTariff, 0, 10) && inRange(exportTariff, 0, 10) && inRange(opexPerW, 0, 5) && inRange(degradation, 0, .3) && inRange(discountRate, 0, 1) && inRange(taxRate, 0, 1) && lifeYears > 0 && lifeYears <= 30 ? "PASS" : "BLOCKED", "电价0–10元/kWh、运维0–5元/W年、衰减不超过30%、寿命不超过30年"),
      auditItem("pv_load", "企业用电约束", !economicsReady || annualLoadKWh === null ? "REVIEW" : selfUseKWh <= annualLoadKWh ? "PASS" : "BLOCKED", annualLoadKWh === null ? "未提供企业年用电量，无法反算自用上限" : selfUseKWh !== null && selfUseKWh > annualLoadKWh ? "自用电量超过企业年用电量" : "自用电量未超过年用电量"),
      auditItem("pv_revenue", "收益反算", !economicsReady ? "BLOCKED" : Math.abs(year1GrossValue - (selfUseKWh * retailTariff + exportKWh * exportTariff)) < 0.01 ? "PASS" : "BLOCKED", "首年价值必须等于自用节电价值与余电上网价值之和"),
      auditItem("pv_cashflow", "现金流一致性", !economicsReady ? "BLOCKED" : cashflows[0] < 0 && Math.max(...cashflows.slice(1)) > 0 ? "PASS" : "BLOCKED", "第0年必须为投资流出，运营期应存在正现金流"),
      auditItem("pv_extreme", "极端结果", !economicsReady ? "BLOCKED" : (year1NetCash <= 0 || projectIRR === null || projectIRR > 1 || staticPayback === null || staticPayback > lifeYears) ? "BLOCKED" : "PASS", !economicsReady ? "输入完整后执行" : "阻断IRR>100%、负现金流或寿命期内无法回收"),
      auditItem("pv_confidence", "模型置信度", params.hours.fallback || PARAMETERS.pv.capex.n < 3 ? "REVIEW" : "PASS", `容量n=${params.density.n}；小时数n=${params.hours.n}${params.hours.fallback ? "（回退Global）" : ""}；投资n=${PARAMETERS.pv.capex.n}`)
    ];
    return {
      model: "PV_Model_V1", version: MODEL_VERSION, region, params, physicalReady, economicsReady,
      completeness: { ...complete, physical: physicalReady ? 100 : 0 },
      capacityMWp, capacityLowMWp, capacityHighMWp, generationKWh, generationLowKWh, generationHighKWh,
      capexYuanPerW, investmentYuan, year1GrossValue, year1NetCash, selfUseKWh, exportKWh,
      cashflows, yearly, irr: projectIRR, npv: projectNPV, staticPayback, dynamicPayback,
      audit, status: worstStatus(audit),
      uncertainty: ["容量区间由区域m²/kWp的P25–P75推导", "发电区间同时包含容量密度与等效小时差异", "投资强度仅2个可比校准样本，必须向EPC询价复核"]
    };
  }

  function calculateBESS(input = {}) {
    const powerMW = number(input.bessPowerMW);
    const energyMWh = number(input.bessEnergyMWh);
    const annualLoadKWh = number(input.annualLoadKWh);
    const band = powerMW !== null && powerMW > 0 ? bessBand(powerMW) : ">1MW";
    const durationParams = PARAMETERS.bess.duration[band];
    const durationHours = powerMW > 0 && energyMWh !== null ? energyMWh / powerMW : null;
    const capexOverride = number(input.bessCapexYuanPerWh);
    const capexYuanPerWh = capexOverride !== null ? capexOverride : PARAMETERS.bess.capex.p50;
    const investmentYuan = energyMWh !== null ? energyMWh * 1e6 * capexYuanPerWh : null;
    const required = [
      { key: "valleyTariff", label: "谷电价" }, { key: "flatTariff", label: "平电价" },
      { key: "peakTariff", label: "峰电价" }, { key: "sharpTariff", label: "尖峰电价" },
      { key: "cycle1Days", label: "一充一放天数" }, { key: "cycle2Days", label: "第二循环天数" },
      { key: "bessDod", label: "DOD" }, { key: "bessRoundTripEfficiency", label: "往返效率" },
      { key: "bessDegradation", label: "储能年衰减" }, { key: "bessOpexRatio", label: "储能年运维率" },
      { key: "discountRate", label: "折现率" }, { key: "incomeTaxRate", label: "所得税率" },
      { key: "bessLifeYears", label: "储能运营年限" }
    ];
    const complete = completeness(input, required);
    const valley = number(input.valleyTariff);
    const flat = number(input.flatTariff);
    const peak = number(input.peakTariff);
    const sharp = number(input.sharpTariff);
    const days1 = number(input.cycle1Days);
    const days2 = number(input.cycle2Days);
    const dod = number(input.bessDod);
    const efficiency = number(input.bessRoundTripEfficiency);
    const degradation = number(input.bessDegradation);
    const opexRatio = number(input.bessOpexRatio);
    const otherRevenue = number(input.bessOtherRevenueYuan) ?? 0;
    const discountRate = number(input.discountRate);
    const taxRate = number(input.incomeTaxRate);
    const lifeYears = number(input.bessLifeYears);
    const debtShare = number(input.debtShare) ?? 0;
    const debtRate = number(input.debtInterestRate) ?? 0;
    const debtTenor = number(input.debtTenorYears) ?? 0;
    const physicalReady = powerMW !== null && powerMW > 0 && energyMWh !== null && energyMWh > 0;
    const economicsReady = physicalReady && complete.missing.length === 0 && inRange(valley, 0, 10) && inRange(flat, 0, 10) && inRange(peak, 0, 10) && inRange(sharp, 0, 10) && days1 >= 0 && days2 >= 0 && days1 + days2 <= 730 && inRange(dod, 0, 1) && inRange(efficiency, 0.01, 1) && inRange(degradation, 0, 0.3) && inRange(opexRatio, 0, 1) && inRange(discountRate, 0, 1) && inRange(taxRate, 0, 1) && lifeYears > 0 && lifeYears <= 30;
    const usableDCEnergyMWh = economicsReady ? energyMWh * dod : null;
    const chargeACMWh = economicsReady ? usableDCEnergyMWh / Math.sqrt(efficiency) : null;
    const dischargeACMWh = economicsReady ? usableDCEnergyMWh * Math.sqrt(efficiency) : null;
    const cycle1Margin = economicsReady ? dischargeACMWh * 1000 * peak - chargeACMWh * 1000 * valley : null;
    const cycle2Margin = economicsReady ? dischargeACMWh * 1000 * sharp - chargeACMWh * 1000 * flat : null;
    const year1GrossArbitrage = economicsReady ? cycle1Margin * days1 + cycle2Margin * days2 : null;
    const year1Opex = economicsReady ? investmentYuan * opexRatio : null;
    const annualDischargeMWh = economicsReady ? dischargeACMWh * (days1 + days2) : null;
    const cashflows = [];
    const equityCashflows = [];
    const yearly = [];
    if (economicsReady) {
      cashflows.push(-investmentYuan);
      equityCashflows.push(-investmentYuan * (1 - debtShare));
      for (let year = 1; year <= Math.floor(lifeYears); year += 1) {
        const factor = Math.pow(1 - degradation, year - 1);
        const grossArbitrage = year1GrossArbitrage * factor;
        const yearOtherRevenue = otherRevenue * factor;
        const opex = investmentYuan * opexRatio;
        const tax = Math.max(0, grossArbitrage + yearOtherRevenue - opex) * taxRate;
        const unlevered = grossArbitrage + yearOtherRevenue - opex - tax;
        const debtOpening = year <= debtTenor && debtTenor > 0 ? Math.max(0, investmentYuan * debtShare - investmentYuan * debtShare / debtTenor * (year - 1)) : 0;
        const interest = debtOpening * debtRate;
        const principal = year <= debtTenor && debtTenor > 0 ? investmentYuan * debtShare / debtTenor : 0;
        const equity = unlevered - interest - principal;
        cashflows.push(unlevered);
        equityCashflows.push(equity);
        yearly.push({ year, degradationFactor: factor, grossArbitrageYuan: grossArbitrage, otherRevenueYuan: yearOtherRevenue, opexYuan: opex, taxYuan: tax, interestYuan: interest, principalYuan: principal, cashflowYuan: unlevered, equityCashflowYuan: equity });
      }
    }
    const financingValid = inRange(debtShare, 0, 1) && inRange(debtRate, 0, 1) && debtTenor >= 0 && debtTenor <= 30 && (debtShare === 0 || (debtTenor > 0 && debtTenor <= lifeYears));
    const unleveredIRR = economicsReady ? irr(cashflows) : null;
    const equityIRR = economicsReady && financingValid ? irr(equityCashflows) : null;
    const projectNPV = economicsReady ? npv(discountRate, cashflows) : null;
    const staticPayback = economicsReady ? payback(cashflows) : null;
    const dynamicPayback = economicsReady ? payback(cashflows, discountRate) : null;
    const cycleDays = days1 !== null && days2 !== null ? days1 + days2 : null;
    const loadCurveAvailable = input.loadCurveAvailable === true || input.loadCurveAvailable === "Yes";
    const audit = [
      auditItem("bess_physical", "额定功率与容量", physicalReady ? "PASS" : "BLOCKED", physicalReady ? `${powerMW}MW / ${energyMWh}MWh` : "功率与容量必须大于0"),
      auditItem("bess_unit", "容量与单位", !physicalReady ? "BLOCKED" : powerMW > 1000 || energyMWh > 5000 ? "BLOCKED" : powerMW > 100 || energyMWh > 1000 ? "REVIEW" : "PASS", powerMW > 1000 || energyMWh > 5000 ? "超出工商业初筛边界，请复核MW/kW、MWh/kWh单位" : "输入单位为MW、MWh"),
      auditItem("bess_duration", "额定时长", durationHours === null || durationHours < .25 || durationHours > 12 ? "BLOCKED" : durationHours >= durationParams.p25 && durationHours <= durationParams.p75 ? "PASS" : "REVIEW", durationHours === null ? "无法计算" : `${durationHours.toFixed(2)}h；${band}冻结区间 ${durationParams.p25.toFixed(2)}–${durationParams.p75.toFixed(2)}h；低于0.25h或高于12h按单位/口径错误阻断`),
      auditItem("bess_curve", "15分钟负荷曲线", loadCurveAvailable ? "PASS" : "REVIEW", loadCurveAvailable ? "已确认有曲线；仍需逐时优化" : "无负荷曲线，不得声称最优MW/MWh"),
      auditItem("bess_econ", "经济性输入", complete.missing.length ? "BLOCKED" : "PASS", complete.missing.length ? `缺失：${complete.missing.join("、")}` : "经济性字段完整"),
      auditItem("bess_operating", "DOD与效率边界", dod === null || efficiency === null ? "BLOCKED" : inRange(dod, 0, 1) && inRange(efficiency, 0.01, 1) ? "PASS" : "BLOCKED", "DOD须为0%–100%，往返效率须大于0%且不超过100%"),
      auditItem("bess_energy", "能量约束", !economicsReady ? "BLOCKED" : usableDCEnergyMWh <= energyMWh && dischargeACMWh <= energyMWh ? "PASS" : "BLOCKED", "可用直流能量与交流放电量不得超过额定容量"),
      auditItem("bess_cycle", "年循环约束", cycleDays === null ? "BLOCKED" : days1 >= 0 && days2 >= 0 && cycleDays <= 730 ? "PASS" : "BLOCKED", cycleDays === null ? "需输入运行天数" : `两个循环的天数均须非负，合计${cycleDays}次/年，上限730次`),
      auditItem("bess_tariff", "分时价差与单位", valley === null || flat === null || peak === null || sharp === null ? "BLOCKED" : [valley, flat, peak, sharp].every((v) => inRange(v, 0, 10)) && peak > valley && sharp > flat ? "PASS" : "BLOCKED", "四段电价须为0–10元/kWh；峰价高于谷价，尖峰价高于平价"),
      auditItem("bess_revenue", "收益反算", !economicsReady ? "BLOCKED" : Math.abs(year1GrossArbitrage - (cycle1Margin * days1 + cycle2Margin * days2)) < 0.01 ? "PASS" : "BLOCKED", "首年套利必须等于两组循环日收益乘以运行天数"),
      auditItem("bess_load", "企业用电约束", !economicsReady || annualLoadKWh === null ? "REVIEW" : annualDischargeMWh * 1000 <= annualLoadKWh ? "PASS" : "BLOCKED", annualLoadKWh === null ? "未提供企业年用电量，无法校核放电消纳" : annualDischargeMWh * 1000 > annualLoadKWh ? "年放电量超过企业年用电量" : "年放电量未超过年用电量"),
      auditItem("bess_debt", "融资输入", financingValid ? "PASS" : "BLOCKED", debtShare > 0 && (debtTenor <= 0 || debtTenor > lifeYears) ? "有贷款时期限必须大于0且不超过项目寿命，股权IRR已停止计算" : "采用简化等额本金结构"),
      auditItem("bess_cashflow", "现金流一致性", !economicsReady ? "BLOCKED" : cashflows[0] < 0 && Math.max(...cashflows.slice(1)) > 0 ? "PASS" : "BLOCKED", "第0年必须为投资流出，运营期应存在正现金流"),
      auditItem("bess_extreme", "极端结果", !economicsReady ? "BLOCKED" : year1GrossArbitrage < 0 || unleveredIRR === null || unleveredIRR > 1 || staticPayback === null || staticPayback > lifeYears ? "BLOCKED" : "PASS", !economicsReady ? "输入完整后执行" : "阻断负套利、IRR>100%或寿命期内无法回收"),
      auditItem("bess_confidence", "模型置信度", "REVIEW", `时长${band} n=${durationParams.n}；投资n=${PARAMETERS.bess.capex.n}，CAPEX低置信`)
    ];
    return {
      model: "BESS_Model_V1", version: MODEL_VERSION, band, durationParams, physicalReady, economicsReady,
      completeness: { ...complete, physical: physicalReady ? 100 : 0 }, durationHours, capexYuanPerWh, investmentYuan,
      usableDCEnergyMWh, chargeACMWh, dischargeACMWh, cycle1Margin, cycle2Margin, year1GrossArbitrage, year1Opex, annualDischargeMWh,
      cashflows, equityCashflows, yearly, irr: unleveredIRR, equityIRR, npv: projectNPV, staticPayback, dynamicPayback,
      audit, status: worstStatus(audit), loadCurveAvailable,
      sizingConclusion: loadCurveAvailable ? "已提供负荷曲线；仍需15分钟级调度优化后才能确定最优容量" : "仅作初筛，不确定最优容量",
      uncertainty: ["约2小时仅描述Benchmark样本，不代表最优配置", "CAPEX仅1个A级校准样本，必须以供应商报价覆盖", "收益未经过真实运行现金流验证"]
    };
  }

  function calculateCombined(input = {}) {
    const pv = calculatePV(input);
    const bess = calculateBESS(input);
    const economicsReady = pv.economicsReady && bess.economicsReady;
    const cashflows = economicsReady ? Array.from({ length: Math.max(pv.cashflows.length, bess.cashflows.length) }, (_, index) => (pv.cashflows[index] || 0) + (bess.cashflows[index] || 0)) : [];
    const discountRate = number(input.discountRate);
    const annualLoadKWh = number(input.annualLoadKWh);
    const combinedUseKWh = economicsReady ? pv.selfUseKWh + bess.annualDischargeMWh * 1000 : null;
    const combinedAudit = [
      auditItem("combo_models", "子模型完整性", economicsReady ? "PASS" : "BLOCKED", economicsReady ? "光伏与储能现金流均已生成" : "需先完成光伏和储能输入"),
      auditItem("combo_cashflow", "组合一致性", !economicsReady ? "BLOCKED" : cashflows.every((value, index) => Math.abs(value - ((pv.cashflows[index] || 0) + (bess.cashflows[index] || 0))) < 0.01) ? "PASS" : "BLOCKED", "组合现金流必须逐年等于光伏与储能现金流之和"),
      auditItem("combo_load", "组合消纳约束", !economicsReady || annualLoadKWh === null ? "REVIEW" : combinedUseKWh <= annualLoadKWh ? "PASS" : "BLOCKED", annualLoadKWh === null ? "缺少年用电量，无法校核组合消纳" : combinedUseKWh > annualLoadKWh ? "光伏自用与储能放电之和超过企业年用电量，存在重复计算" : "组合消纳未超过年用电量"),
      auditItem("combo_dispatch", "光储协同调度", "REVIEW", "当前为现金流叠加，不含15分钟级光储联合优化")
    ];
    const status = worstStatus(pv.status, bess.status, combinedAudit);
    return {
      model: "PV+BESS V1", version: MODEL_VERSION, pv, bess, economicsReady,
      investmentYuan: pv.investmentYuan !== null && bess.investmentYuan !== null ? pv.investmentYuan + bess.investmentYuan : null,
      year1NetCash: economicsReady ? (pv.cashflows[1] || 0) + (bess.cashflows[1] || 0) : null,
      cashflows, irr: economicsReady ? irr(cashflows) : null, npv: economicsReady ? npv(discountRate, cashflows) : null,
      staticPayback: economicsReady ? payback(cashflows) : null, dynamicPayback: economicsReady ? payback(cashflows, discountRate) : null,
      combinedUseKWh, audit: combinedAudit, status,
      uncertainty: ["组合结果为冻结子模型现金流叠加", "未建立光伏充储、电需量管理和15分钟联合调度，因此不得解释为最优方案"]
    };
  }

  function nextActions(result) {
    const actions = [];
    const audits = [result.pv?.audit, result.bess?.audit, result.audit].flat().filter(Boolean);
    if (audits.some((item) => item.id === "pv_area_unit" && item.status !== "PASS")) actions.push("向业主索取可安装净面积、障碍物与承载条件，复核面积口径。");
    if (audits.some((item) => item.id === "pv_econ" && item.status === "BLOCKED")) actions.push("补齐自用比例、电价、运维、衰减、税率和项目寿命，再讨论收益。");
    if (audits.some((item) => ["bess_curve", "pv_profile"].includes(item.id) && item.status !== "PASS")) actions.push("获取连续12个月15分钟负荷曲线、光伏出力与完整分时电价日历，之后才能验证自用率或优化储能容量。");
    if (audits.some((item) => item.id === "bess_confidence")) actions.push("获取至少两家储能供应商同口径报价，替换低置信Benchmark CAPEX。");
    if (audits.some((item) => item.id === "pv_confidence")) actions.push("光伏投资需按组件、逆变器、并网、屋面加固等范围拆分询价。");
    if (audits.some((item) => item.status === "BLOCKED")) actions.unshift("先处理审计中的阻断项；当前经济性结果不可用于客户承诺。");
    if (!actions.length) actions.push("进入现场踏勘、用电资料核验与供应商询价，形成投资决策版模型。");
    return [...new Set(actions)].slice(0, 6);
  }

  return { MODEL_VERSION, FROZEN_ON, PARAMETERS, number, npv, irr, payback, worstStatus, calculatePV, calculateBESS, calculateCombined, nextActions };
});
