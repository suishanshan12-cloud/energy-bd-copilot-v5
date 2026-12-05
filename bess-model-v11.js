(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.BESSModelV11 = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const MODEL_ID = "BESS_Model_V1.1";
  const VERSION = "1.1.0-design-review";
  const MODE = Object.freeze({ FIXED_SCHEME: "MODE_A_FIXED_SCHEME", OPTIMIZATION: "MODE_B_OPTIMIZATION" });
  const UNKNOWN = "Unknown";

  const finite = (value) => value !== "" && value !== null && value !== undefined && value !== UNKNOWN && Number.isFinite(Number(value));
  const num = (value) => finite(value) ? Number(value) : null;
  const inRange = (value, low, high) => finite(value) && Number(value) >= low && Number(value) <= high;
  const nearly = (a, b, tolerance = 1e-8) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tolerance;
  const audit = (id, status, category, detail, affects = []) => ({ id, status, category, detail, affects });
  const npv = (rate, cashflows) => cashflows.reduce((sum, value, year) => sum + value / Math.pow(1 + rate, year), 0);

  function irr(cashflows) {
    if (!Array.isArray(cashflows) || cashflows.length < 2 || !cashflows.some((v) => v < 0) || !cashflows.some((v) => v > 0)) return null;
    let low = -0.9999;
    let high = 10;
    let lowValue = npv(low, cashflows);
    let highValue = npv(high, cashflows);
    if (!Number.isFinite(lowValue) || !Number.isFinite(highValue) || lowValue * highValue > 0) return null;
    for (let i = 0; i < 240; i += 1) {
      const mid = (low + high) / 2;
      const value = npv(mid, cashflows);
      if (Math.abs(value) < 1e-8) return mid;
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
    if (!Array.isArray(cashflows) || cashflows.length < 2) return null;
    let cumulative = 0;
    for (let year = 0; year < cashflows.length; year += 1) {
      const value = discountRate === undefined || discountRate === null ? cashflows[year] : cashflows[year] / Math.pow(1 + discountRate, year);
      const previous = cumulative;
      cumulative += value;
      if (year > 0 && cumulative >= 0 && previous < 0 && value > 0) return (year - 1) + (-previous / value);
    }
    return null;
  }

  function worstStatus(items) {
    const order = { PASS: 0, REVIEW: 1, UNAVAILABLE: 2, BLOCKED: 3 };
    return items.reduce((worst, item) => order[item.status] > order[worst] ? item.status : worst, "PASS");
  }

  function normalizePaths(paths) {
    if (!Array.isArray(paths)) return [];
    return paths.map((path) => ({
      charge_period: String(path.charge_period || "").toLowerCase(),
      discharge_period: String(path.discharge_period || "").toLowerCase(),
      efc_share: num(path.efc_share)
    }));
  }

  function opexForYear(opex, energyMWh, capexYuan) {
    if (!opex || opex.period_confirmed !== true || !finite(opex.value)) return null;
    const value = Number(opex.value);
    if (opex.basis === "fixed_yuan_year") return value;
    if (opex.basis === "yuan_Wh_year") return value * energyMWh * 1e6;
    if (opex.basis === "capex_ratio_year") return value * capexYuan;
    return null;
  }

  function buildDebtSchedule(capexYuan, financing, years) {
    const debtShare = num(financing?.debt_share);
    const equityShare = num(financing?.equity_share);
    const rate = num(financing?.interest_rate);
    const tenor = num(financing?.tenor_years);
    const method = financing?.repayment_method;
    const validShares = debtShare !== null && equityShare !== null && inRange(debtShare, 0, 1) && inRange(equityShare, 0, 1) && nearly(debtShare + equityShare, 1, 1e-6);
    const valid = validShares && inRange(rate, 0, 1) && Number.isInteger(tenor) && tenor > 0 && tenor <= years && method === "EQUAL_PRINCIPAL";
    if (!valid) return { valid: false, debt_amount_yuan: null, equity_amount_yuan: null, schedule: [] };
    const debt = capexYuan * debtShare;
    const principalAnnual = debt / tenor;
    let opening = debt;
    const schedule = [];
    for (let year = 1; year <= years; year += 1) {
      const interest = year <= tenor ? opening * rate : 0;
      const principal = year <= tenor ? Math.min(principalAnnual, opening) : 0;
      const closing = Math.max(0, opening - principal);
      schedule.push({ year, opening_balance_yuan: opening, interest_yuan: interest, principal_yuan: principal, closing_balance_yuan: closing });
      opening = closing;
    }
    return { valid: true, debt_amount_yuan: debt, equity_amount_yuan: capexYuan * equityShare, schedule };
  }

  function calculateOptimization(input) {
    const audits = [];
    const hasCurve = input.load_curve_15min === true || Array.isArray(input.load_curve_15min);
    const hasCalendar = input.tariff_calendar_complete === true;
    audits.push(audit("mode_b_curve", hasCurve ? "PASS" : "BLOCKED", hasCurve ? "NONE" : "SOURCE_MISSING", hasCurve ? "已提供15分钟负荷曲线。" : "容量优化必须提供连续12个月15分钟负荷曲线。", ["optimal_power_MW", "optimal_energy_MWh", "optimal_dispatch"]));
    audits.push(audit("mode_b_tariff_calendar", hasCalendar ? "PASS" : "BLOCKED", hasCalendar ? "NONE" : "SOURCE_MISSING", hasCalendar ? "已提供完整分时电价日历。" : "容量优化必须提供完整分时电价日历（含季节、工作日、节假日和时段）。", ["optimal_dispatch"]));
    audits.push(audit("mode_b_engine", "UNAVAILABLE", "MODEL_CAPABILITY_GAP", "V1.1仅建立Mode B严格入口与阻断规则，未实现15分钟优化求解器。", ["optimal_power_MW", "optimal_energy_MWh", "optimal_dispatch"]));
    return {
      model: MODEL_ID, version: VERSION, mode: MODE.OPTIMIZATION, status: worstStatus(audits),
      optimal_power_MW: null, optimal_energy_MWh: null, optimal_dispatch: null,
      audits,
      boundary_statement: "容量优化/调度模式。缺少负荷曲线、完整电价日历或优化引擎时，最优容量与最优调度保持UNAVAILABLE。"
    };
  }

  function calculateFixedScheme(input) {
    const audits = [];
    const powerMW = num(input.power_MW);
    const energyMWh = num(input.energy_nominal_MWh);
    const capexYuan = num(input.capex_total_yuan);
    const annualEfc = num(input.annual_efc);
    const cyclesPerDay = num(input.cycles_per_day);
    const dod = num(input.dod);
    const chargeEfficiency = num(input.charge_efficiency);
    const dischargeEfficiency = num(input.discharge_efficiency);
    const firstYearDegradation = num(input.degradation?.first_year);
    const laterYearDegradation = num(input.degradation?.later_year);
    const years = num(input.operating_years);
    const discountRate = num(input.discount_rate);
    const taxRate = num(input.income_tax_rate);
    const depreciationYears = num(input.depreciation_years);
    const salvage = num(input.salvage_value_yuan) ?? 0;
    const paths = normalizePaths(input.tariff_paths);
    const prices = input.tariff_prices || {};
    const physicalReady = powerMW > 0 && energyMWh > 0;
    const duration = physicalReady ? energyMWh / powerMW : null;
    audits.push(audit("physical_rating", physicalReady ? "PASS" : "BLOCKED", physicalReady ? "NONE" : "SOURCE_MISSING", physicalReady ? `${powerMW}MW / ${energyMWh}MWh，额定时长${duration.toFixed(3)}h。` : "固定方案复算需要明确MW与MWh。", ["energy_schedule", "financial_outputs"]));
    audits.push(audit("duration_boundary", !physicalReady ? "BLOCKED" : duration >= 0.25 && duration <= 12 ? "PASS" : "BLOCKED", !physicalReady ? "SOURCE_MISSING" : duration >= 0.25 && duration <= 12 ? "NONE" : "DATA_ERROR", "额定时长必须位于0.25–12小时的工商业初筛边界。", ["energy_schedule"]));

    const operationReady = annualEfc > 0 && annualEfc <= 1000 && inRange(dod, 0.01, 1) && inRange(chargeEfficiency, 0.01, 1) && inRange(dischargeEfficiency, 0.01, 1) && inRange(firstYearDegradation, 0, 0.3) && inRange(laterYearDegradation, 0, 0.3) && Number.isInteger(years) && years > 0 && years <= 30;
    audits.push(audit("annual_efc", annualEfc > 0 && annualEfc <= 1000 ? "PASS" : "BLOCKED", annualEfc === null ? "SOURCE_MISSING" : "DATA_ERROR", annualEfc === null ? "缺少年等效循环次数。" : `年EFC=${annualEfc}；允许范围(0,1000]。`, ["energy_schedule", "financial_outputs"]));
    audits.push(audit("efficiency", inRange(chargeEfficiency, 0.01, 1) && inRange(dischargeEfficiency, 0.01, 1) ? "PASS" : "BLOCKED", chargeEfficiency === null || dischargeEfficiency === null ? "SOURCE_MISSING" : "DATA_ERROR", "充电效率和放电效率必须分别提供且位于(0,100%]；往返效率由两者相乘核验。", ["energy_schedule", "financial_outputs"]));
    audits.push(audit("degradation", inRange(firstYearDegradation, 0, 0.3) && inRange(laterYearDegradation, 0, 0.3) ? "PASS" : "BLOCKED", firstYearDegradation === null || laterYearDegradation === null ? "SOURCE_MISSING" : "DATA_ERROR", "首年衰减与后续年衰减分别作用；年内吞吐采用年初/年末SOH平均值。", ["energy_schedule", "financial_outputs"]));
    if (cyclesPerDay !== null && annualEfc !== null) {
      const impliedDays = annualEfc / cyclesPerDay;
      audits.push(audit("cycle_strategy_consistency", cyclesPerDay > 0 && impliedDays <= 366 ? "PASS" : "BLOCKED", cyclesPerDay > 0 && impliedDays <= 366 ? "NONE" : "DATA_CONFLICT", `每日${cyclesPerDay}次与年EFC ${annualEfc}对应${impliedDays.toFixed(2)}个等效运行日。`, ["energy_schedule"]));
    } else {
      audits.push(audit("cycle_strategy_consistency", "REVIEW", "SOURCE_MISSING", "未同时提供每日循环次数与年EFC，无法反算等效运行天数；只按年EFC计算。", ["cycle_schedule"]));
    }

    const pathSharesReady = paths.length > 0 && paths.every((path) => path.efc_share !== null && path.efc_share >= 0) && nearly(paths.reduce((sum, path) => sum + path.efc_share, 0), 1, 1e-6);
    const pathPricesReady = pathSharesReady && paths.every((path) => finite(prices[path.charge_period]) && finite(prices[path.discharge_period]) && Number(prices[path.discharge_period]) > Number(prices[path.charge_period]));
    audits.push(audit("tariff_paths", pathSharesReady && pathPricesReady ? "PASS" : "BLOCKED", paths.length ? "DATA_CONFLICT" : "SOURCE_MISSING", pathSharesReady && pathPricesReady ? "充放电路径份额合计100%，且每条路径放电价高于充电价。" : "固定方案收益复算需要明确每条充放电价段路径及其EFC份额；不能仅凭“两充两放”猜测路径。", ["gross_arbitrage", "financial_outputs"]));

    const opexYear1 = physicalReady && capexYuan > 0 ? opexForYear(input.opex, energyMWh, capexYuan) : null;
    audits.push(audit("opex_definition", opexYear1 !== null ? "PASS" : "BLOCKED", input.opex && input.opex.period_confirmed !== true ? "DEFINITION_UNCERTAIN" : "SOURCE_MISSING", opexYear1 !== null ? `OPEX口径=${input.opex.basis}，首年${opexYear1.toFixed(2)}元。` : "OPEX必须明确为固定元/年、元/Wh·年或CAPEX%/年；只有“元/Wh”不能自动年化。", ["financial_outputs"]));
    audits.push(audit("capex", capexYuan > 0 ? "PASS" : "BLOCKED", capexYuan === null ? "SOURCE_MISSING" : "DATA_ERROR", capexYuan > 0 ? `CAPEX=${capexYuan.toFixed(2)}元。` : "固定方案经济性需要明确CAPEX。", ["financial_outputs"]));
    audits.push(audit("load_curve_mode_a", "REVIEW", "UNNECESSARY_BLOCKER", "Mode A不以15分钟负荷曲线阻断固定方案现金流；但不得据此输出最优容量、最优调度或需量管理收益。", ["optimal_power_MW", "optimal_dispatch", "demand_management_revenue"]));

    const energyReady = physicalReady && operationReady;
    const revenueReady = energyReady && pathSharesReady && pathPricesReady;
    const financeReady = revenueReady && capexYuan > 0 && opexYear1 !== null;
    const debt = capexYuan > 0 && Number.isInteger(years) ? buildDebtSchedule(capexYuan, input.financing, years) : { valid: false, schedule: [] };
    audits.push(audit("financing", debt.valid ? "PASS" : "REVIEW", debt.valid ? "NONE" : "SOURCE_MISSING", debt.valid ? "资本金与贷款比例合计100%，采用等额本金并生成独立债务表。" : "融资字段不完整或还款方式不是等额本金；项目现金流仍可计算，股权现金流保持UNAVAILABLE。", ["equity_irr", "equity_payback"]));
    audits.push(audit("tax", taxRate !== null && depreciationYears !== null ? "PASS" : "REVIEW", "SOURCE_MISSING", taxRate !== null && depreciationYears !== null ? "已提供所得税率和折旧年限，可输出税后项目/股权指标。" : "缺少所得税率或折旧年限；税前指标可计算，税后指标保持UNAVAILABLE。", ["after_tax_project_irr", "after_tax_equity_irr"]));
    audits.push(audit("discount_rate", discountRate !== null ? "PASS" : "REVIEW", "SOURCE_MISSING", discountRate !== null ? "已提供折现率，可输出NPV和动态回收期。" : "缺少折现率；IRR与静态回收期不受影响，NPV和动态回收期保持UNAVAILABLE。", ["npv", "dynamic_payback"]));

    const energySchedule = [];
    const projectPreTaxCashflows = financeReady ? [-capexYuan] : [];
    const projectAfterTaxCashflows = financeReady && taxRate !== null && depreciationYears !== null ? [-capexYuan] : [];
    const equityPreTaxCashflows = financeReady && debt.valid ? [-debt.equity_amount_yuan] : [];
    const equityAfterTaxCashflows = financeReady && debt.valid && taxRate !== null && depreciationYears !== null ? [-debt.equity_amount_yuan] : [];
    let startSoh = 1;
    const annualDepreciation = taxRate !== null && depreciationYears > 0 ? Math.max(0, capexYuan - salvage) / depreciationYears : null;

    if (energyReady) {
      for (let year = 1; year <= years; year += 1) {
        const degradationRate = year === 1 ? firstYearDegradation : laterYearDegradation;
        const endSoh = startSoh * (1 - degradationRate);
        const averageSoh = (startSoh + endSoh) / 2;
        const storedThroughputMWh = energyMWh * dod * averageSoh * annualEfc;
        const chargeGridMWh = storedThroughputMWh / chargeEfficiency;
        const dischargeGridMWh = storedThroughputMWh * dischargeEfficiency;
        let grossArbitrage = null;
        const pathResults = [];
        if (revenueReady) {
          grossArbitrage = 0;
          for (const path of paths) {
            const pathCharge = chargeGridMWh * path.efc_share;
            const pathDischarge = dischargeGridMWh * path.efc_share;
            const chargeCost = pathCharge * 1000 * Number(prices[path.charge_period]);
            const dischargeRevenue = pathDischarge * 1000 * Number(prices[path.discharge_period]);
            const margin = dischargeRevenue - chargeCost;
            grossArbitrage += margin;
            pathResults.push({ ...path, efc: annualEfc * path.efc_share, charge_grid_MWh: pathCharge, discharge_grid_MWh: pathDischarge, charge_cost_yuan: chargeCost, discharge_revenue_yuan: dischargeRevenue, margin_yuan: margin });
          }
        }
        const opex = financeReady ? opexForYear(input.opex, energyMWh, capexYuan) : null;
        const ebitda = financeReady ? grossArbitrage - opex : null;
        const depreciation = annualDepreciation !== null && year <= depreciationYears ? annualDepreciation : 0;
        const projectTax = financeReady && taxRate !== null && depreciationYears !== null ? Math.max(0, ebitda - depreciation) * taxRate : null;
        const projectPreTaxCash = financeReady ? ebitda + (year === years ? salvage : 0) : null;
        const projectAfterTaxCash = projectTax !== null ? ebitda - projectTax + (year === years ? salvage : 0) : null;
        const debtYear = debt.valid ? debt.schedule[year - 1] : null;
        const equityTax = financeReady && debt.valid && taxRate !== null && depreciationYears !== null ? Math.max(0, ebitda - depreciation - debtYear.interest_yuan) * taxRate : null;
        const equityPreTaxCash = financeReady && debt.valid ? ebitda - debtYear.interest_yuan - debtYear.principal_yuan + (year === years ? salvage : 0) : null;
        const equityAfterTaxCash = equityTax !== null ? ebitda - equityTax - debtYear.interest_yuan - debtYear.principal_yuan + (year === years ? salvage : 0) : null;
        if (financeReady) projectPreTaxCashflows.push(projectPreTaxCash);
        if (projectTax !== null) projectAfterTaxCashflows.push(projectAfterTaxCash);
        if (equityPreTaxCash !== null) equityPreTaxCashflows.push(equityPreTaxCash);
        if (equityAfterTaxCash !== null) equityAfterTaxCashflows.push(equityAfterTaxCash);
        energySchedule.push({ year, start_soh: startSoh, end_soh: endSoh, average_soh: averageSoh, stored_throughput_MWh: storedThroughputMWh, charge_grid_MWh: chargeGridMWh, discharge_grid_MWh: dischargeGridMWh, round_trip_efficiency: chargeEfficiency * dischargeEfficiency, paths: pathResults, gross_arbitrage_yuan: grossArbitrage, opex_yuan: opex, ebitda_yuan: ebitda, depreciation_yuan: depreciation, project_tax_yuan: projectTax, project_pre_tax_cashflow_yuan: projectPreTaxCash, project_after_tax_cashflow_yuan: projectAfterTaxCash, interest_yuan: debtYear?.interest_yuan ?? null, principal_yuan: debtYear?.principal_yuan ?? null, equity_tax_yuan: equityTax, equity_pre_tax_cashflow_yuan: equityPreTaxCash, equity_after_tax_cashflow_yuan: equityAfterTaxCash });
        startSoh = endSoh;
      }
    }

    if (energySchedule.length) {
      const conservationPass = energySchedule.every((row) => row.discharge_grid_MWh <= row.stored_throughput_MWh + 1e-8 && row.stored_throughput_MWh <= row.charge_grid_MWh + 1e-8);
      audits.push(audit("energy_conservation", conservationPass ? "PASS" : "BLOCKED", conservationPass ? "NONE" : "MODEL_ERROR", "同一计量边界逐年满足：交流放电量≤电芯侧吞吐量≤交流充电量。", ["energy_schedule"]));
    }
    if (debt.valid) {
      const principalSum = debt.schedule.reduce((sum, row) => sum + row.principal_yuan, 0);
      audits.push(audit("debt_reconciliation", nearly(principalSum, debt.debt_amount_yuan, 0.01) && nearly(debt.schedule.at(-1).closing_balance_yuan, 0, 0.01) ? "PASS" : "BLOCKED", "NONE", "等额本金合计必须等于初始贷款，期末贷款余额必须归零。", ["equity_cashflow"]));
    }
    if (financeReady) {
      const revenueCheck = energySchedule.every((row) => nearly(row.gross_arbitrage_yuan, row.paths.reduce((sum, path) => sum + path.margin_yuan, 0), 0.01));
      audits.push(audit("revenue_recalculation", revenueCheck ? "PASS" : "BLOCKED", revenueCheck ? "NONE" : "MODEL_ERROR", "逐年套利毛收益等于全部充放电路径收入减充电成本之和。", ["financial_outputs"]));
      audits.push(audit("cashflow_signs", projectPreTaxCashflows[0] < 0 && projectPreTaxCashflows.slice(1).some((value) => value > 0) ? "PASS" : "BLOCKED", "NONE", "第0年为CAPEX流出，运营期至少存在一个正项目现金流。", ["irr", "payback"]));
    }

    const projectPreTaxIrr = financeReady ? irr(projectPreTaxCashflows) : null;
    const projectAfterTaxIrr = projectAfterTaxCashflows.length ? irr(projectAfterTaxCashflows) : null;
    const equityPreTaxIrr = equityPreTaxCashflows.length ? irr(equityPreTaxCashflows) : null;
    const equityAfterTaxIrr = equityAfterTaxCashflows.length ? irr(equityAfterTaxCashflows) : null;
    const selectedProjectCashflows = projectAfterTaxCashflows.length ? projectAfterTaxCashflows : projectPreTaxCashflows;
    const selectedEquityCashflows = equityAfterTaxCashflows.length ? equityAfterTaxCashflows : equityPreTaxCashflows;
    return {
      model: MODEL_ID, version: VERSION, mode: MODE.FIXED_SCHEME, status: worstStatus(audits),
      boundary_statement: "固定方案经济性复算，不代表最优容量或最优调度。",
      physical: { power_MW: powerMW, energy_nominal_MWh: energyMWh, duration_hours: duration, dod, charge_efficiency: chargeEfficiency, discharge_efficiency: dischargeEfficiency, round_trip_efficiency: chargeEfficiency !== null && dischargeEfficiency !== null ? chargeEfficiency * dischargeEfficiency : null, annual_efc: annualEfc, cycles_per_day: cyclesPerDay },
      readiness: { physical: physicalReady, energy: energyReady, revenue: revenueReady, finance: financeReady, equity: financeReady && debt.valid, after_tax: financeReady && taxRate !== null && depreciationYears !== null, npv: financeReady && discountRate !== null },
      energy_schedule: energySchedule,
      debt_schedule: debt.schedule,
      cashflows: { project_pre_tax: projectPreTaxCashflows, project_after_tax: projectAfterTaxCashflows, equity_pre_tax: equityPreTaxCashflows, equity_after_tax: equityAfterTaxCashflows },
      metrics: {
        year1_charge_MWh: energySchedule[0]?.charge_grid_MWh ?? null,
        year1_discharge_MWh: energySchedule[0]?.discharge_grid_MWh ?? null,
        year1_gross_arbitrage_yuan: energySchedule[0]?.gross_arbitrage_yuan ?? null,
        year1_opex_yuan: energySchedule[0]?.opex_yuan ?? null,
        project_pre_tax_irr: projectPreTaxIrr,
        project_after_tax_irr: projectAfterTaxIrr,
        equity_pre_tax_irr: equityPreTaxIrr,
        equity_after_tax_irr: equityAfterTaxIrr,
        project_irr: projectAfterTaxIrr ?? projectPreTaxIrr,
        project_irr_basis: projectAfterTaxIrr !== null ? "AFTER_TAX" : projectPreTaxIrr !== null ? "PRE_TAX" : "UNAVAILABLE",
        equity_irr: equityAfterTaxIrr ?? equityPreTaxIrr,
        equity_irr_basis: equityAfterTaxIrr !== null ? "AFTER_TAX" : equityPreTaxIrr !== null ? "PRE_TAX" : "UNAVAILABLE",
        project_npv_yuan: financeReady && discountRate !== null ? npv(discountRate, selectedProjectCashflows) : null,
        project_static_payback_years: financeReady ? payback(selectedProjectCashflows) : null,
        project_dynamic_payback_years: financeReady && discountRate !== null ? payback(selectedProjectCashflows, discountRate) : null,
        equity_static_payback_years: selectedEquityCashflows.length ? payback(selectedEquityCashflows) : null,
        equity_dynamic_payback_years: selectedEquityCashflows.length && discountRate !== null ? payback(selectedEquityCashflows, discountRate) : null,
        optimal_power_MW: null,
        optimal_energy_MWh: null,
        optimal_dispatch: null,
        demand_management_revenue_yuan: null
      },
      audits
    };
  }

  function calculate(input = {}) {
    return input.mode === MODE.OPTIMIZATION ? calculateOptimization(input) : calculateFixedScheme(input);
  }

  return { MODEL_ID, VERSION, MODE, UNKNOWN, npv, irr, payback, calculate, calculateFixedScheme, calculateOptimization, buildDebtSchedule, opexForYear };
});
