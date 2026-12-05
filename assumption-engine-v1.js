(function (root, factory) {
  const api = factory(root && root.PVGenerationV12);
  if (typeof module === "object" && module.exports) module.exports = api;
  root.AssumptionEngineV1 = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (PVGenerationV12) {
  "use strict";
  const VERSION = "ASSUMPTION_ENGINE_V1.0.1_CONFIRM_E2E";
  const DATA_VERSION = "REGIONAL_BENCHMARK_LIBRARY_V2";
  const MODES = Object.freeze({ STRICT: "STRICT", SMART: "SMART", SCENARIO: "SCENARIO" });
  const APPROVED_FIELDS = Object.freeze([
    "pv_capex_yuan_per_W", "pv_equivalent_hours", "pv_roof_m2_per_kWp", "bess_capex_yuan_per_Wh"
  ]);
  const RUNTIME_DOWNGRADES = Object.freeze({
    pv_capex_yuan_per_W: "SCENARIO_ONLY",
    pv_roof_m2_per_kWp: "SCENARIO_ONLY",
    bess_capex_yuan_per_Wh: "SCENARIO_ONLY"
  });
  const FIELD_TO_INPUT = Object.freeze({
    pv_capex_yuan_per_W: "pvCapexYuanPerW",
    pv_roof_m2_per_kWp: "pvCapacityOverrideMWp",
    bess_capex_yuan_per_Wh: "bessCapexYuanPerWh"
  });
  const LABELS = Object.freeze({
    pv_capex_yuan_per_W: "光伏投资强度", pv_equivalent_hours: "年等效利用小时",
    pv_roof_m2_per_kWp: "单位装机屋顶面积", bess_capex_yuan_per_Wh: "储能投资强度"
  });
  const UNITS = Object.freeze({
    pv_capex_yuan_per_W: "元/W", pv_equivalent_hours: "小时/年",
    pv_roof_m2_per_kWp: "㎡/kWp", bess_capex_yuan_per_Wh: "元/Wh"
  });
  const TRACKED_INPUT_KEYS = Object.freeze(["region", "annualLoadKWh", "roofAreaM2", "pvCapacityOverrideMWp", "pvCapexYuanPerW", "pvEquivalentHours", "pvSelfUseRatio", "retailTariff", "exportTariff", "pvOpexYuanPerWYear", "pvDegradation", "pvLifeYears", "bessPowerMW", "bessEnergyMWh", "bessCapexYuanPerWh", "valleyTariff", "flatTariff", "peakTariff", "sharpTariff", "cycle1Days", "cycle2Days", "bessDod", "bessRoundTripEfficiency", "bessDegradation", "bessOpexRatio", "bessLifeYears", "discountRate", "incomeTaxRate"]);
  const COMMON_INPUT_KEYS = Object.freeze(["region", "annualLoadKWh", "discountRate", "incomeTaxRate"]);
  const PV_INPUT_KEYS = Object.freeze(["roofAreaM2", "pvCapacityOverrideMWp", "pvCapexYuanPerW", "pvEquivalentHours", "pvSelfUseRatio", "retailTariff", "exportTariff", "pvOpexYuanPerWYear", "pvDegradation", "pvLifeYears"]);
  const BESS_INPUT_KEYS = Object.freeze(["bessPowerMW", "bessEnergyMWh", "bessCapexYuanPerWh", "valleyTariff", "flatTariff", "peakTariff", "sharpTariff", "cycle1Days", "cycle2Days", "bessDod", "bessRoundTripEfficiency", "bessDegradation", "bessOpexRatio", "bessLifeYears"]);
  const REGIONS = Object.freeze({
    北京: "华北", 天津: "华北", 河北: "华北", 山西: "华北", 内蒙古: "华北",
    辽宁: "东北", 吉林: "东北", 黑龙江: "东北",
    上海: "华东", 江苏: "华东", 浙江: "华东", 安徽: "华东", 福建: "华东", 江西: "华东", 山东: "华东",
    河南: "华中", 湖北: "华中", 湖南: "华中",
    广东: "华南", 广西: "华南", 海南: "华南",
    重庆: "西南", 四川: "西南", 贵州: "西南", 云南: "西南", 西藏: "西南",
    陕西: "西北", 甘肃: "西北", 青海: "西北", 宁夏: "西北", 新疆: "西北"
  });
  const GD_PV_HOURS_CONFIRM_PROFILE = Object.freeze({
    caseIds: ["PV-020", "PV-021", "PV-023", "PV-024", "PV-028", "PV-030"],
    matchingTier: "PROVINCE_TYPE_VALIDATED_LOO_NEAREST_SIZE",
    matchingTierLabel: "广东同省+同类型+经留一验证近邻规模（<1MWp）",
    validation: Object.freeze({ testedN: 6, maeHours: 116.99502, mape: 0.1148388, coverageP25P75: 0.3333333, meanIrrAbsPp: 2.279634, meanRevenueApe: 0.1234588, meanPaybackAbsYears: 1.015828 })
  });

  const number = (value) => value === "" || value === null || value === undefined || !Number.isFinite(Number(value)) ? null : Number(value);
  const inRange = (value, minimum, maximum) => value !== null && value >= minimum && value <= maximum;
  const quantile = (values, q) => {
    const sorted = values.filter(Number.isFinite).slice().sort((a, b) => a - b);
    if (!sorted.length) return null;
    const pos = (sorted.length - 1) * q;
    const lo = Math.floor(pos), hi = Math.ceil(pos);
    return lo === hi ? sorted[lo] : sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  };
  const mean = (values) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  const sourceIds = (rows) => [...new Set(rows.flatMap((row) => (row.source_ids || []).flatMap((id) => String(id).split(/[;；]/).map((part) => part.trim()).filter(Boolean))))];
  const normalizeType = (value, technology) => {
    const text = String(value || "");
    if (technology === "PV") return /公共|学校|医院|机关/.test(text) ? "公共机构分布式" : /园区|综合/.test(text) ? "园区/综合分布式" : "工商业屋顶分布式";
    return "工商业用户侧储能";
  };
  const sizeBand = (technology, input) => {
    const size = technology === "PV" ? number(input.pvCapacityOverrideMWp) : number(input.bessEnergyMWh);
    if (size === null || size <= 0) return null;
    if (size < 1) return technology === "PV" ? "<1MWp" : "<1MWh";
    if (size <= 5) return technology === "PV" ? "1–5MWp" : "1–5MWh";
    if (size <= 20) return technology === "PV" ? "5–20MWp" : "5–20MWh";
    return technology === "PV" ? ">20MWp" : ">20MWh";
  };
  const isMissing = (input, field) => {
    if (field === "pv_roof_m2_per_kWp") return number(input.roofAreaM2) > 0 && !(number(input.pvCapacityOverrideMWp) > 0);
    if (field === "pv_equivalent_hours") return (number(input.roofAreaM2) > 0 || number(input.pvCapacityOverrideMWp) > 0) && number(input.pvEquivalentHours) === null;
    if (field === "pv_capex_yuan_per_W") return (number(input.roofAreaM2) > 0 || number(input.pvCapacityOverrideMWp) > 0) && number(input.pvCapexYuanPerW) === null;
    if (field === "bess_capex_yuan_per_Wh") return number(input.bessEnergyMWh) > 0 && number(input.bessCapexYuanPerWh) === null;
    return number(input[FIELD_TO_INPUT[field]]) === null;
  };
  const baseDecision = (data, field, context) => {
    const base = data.policy.rows.find((row) => row.field === field)?.decision || "FORBIDDEN";
    const override = (data.policy.scope_overrides || []).find((row) => row.field === field && row.province === context.province);
    return override?.decision || base;
  };
  const candidates = (data, field, context, excludedCaseId) => data.observations.filter((row) =>
    row.field === field && row.definition_status === "CLEAR" && ["A", "B"].includes(row.evidence_grade) &&
    row.case_id !== excludedCaseId && Number.isFinite(Number(row.value)) && Number(row.value) > 0 &&
    (row.value_basis === "DERIVED" || row.value_basis === "DISCLOSED")
  );
  const chooseNationalV2Group = (field, context) => {
    if (field !== "pv_equivalent_hours") return null;
    const nat = typeof globalThis !== "undefined" ? globalThis.NATIONAL_RESOURCE_V5 : null;
    const pData = nat?.provinces?.[context.province]?.pv_v2;
    if (!pData?.hours || pData.hours.n < 3) return null;
    const samples = (pData.sample_cases || []).filter((c) => c.source_url);
    return {
      matchingTier: "PROVINCE_PV_V2_DB",
      matchingTierLabel: `${context.province}同省PV案例库V2（N=${pData.hours.n}）`,
      rows: [], N: pData.hours.n,
      p25: pData.hours.p25, p50: pData.hours.p50, p75: pData.hours.p75, mean: pData.hours.mean,
      caseIds: (pData.sample_cases || []).map((c) => c.case_id),
      evidenceGrades: [...new Set((pData.sample_cases || []).map((c) => c.evidence_grade).filter(Boolean))],
      valueBasis: ["DERIVED"],
      sourceIds: (pData.sample_cases || []).map((c) => c.case_id),
      sourceUrls: samples.map((c) => ({ sourceId: c.case_id, organization: c.city || context.province, title: c.name, url: c.source_url, evidenceGrade: c.evidence_grade || "A" })),
      sourceSizeBand: "同省全规模研究样本"
    };
  };
  const chooseGroup = (data, field, context, excludedCaseId) => {
    const all = candidates(data, field, context, excludedCaseId);
    const typed = all.filter((row) => normalizeType(row.project_type, context.technology) === context.projectType);
    const levels = [
      { code: "PROVINCE_TYPE_SIZE", label: "同省+同类型+相近规模", rows: context.sizeBand ? typed.filter((row) => row.province === context.province && row.size_band === context.sizeBand) : [] },
      { code: "REGION_TYPE_SIZE", label: "同区域+同类型+相近规模", rows: context.sizeBand ? typed.filter((row) => row.region === context.region && row.size_band === context.sizeBand) : [] },
      { code: "NATIONAL_TYPE_SIZE", label: "全国+同类型+相近规模", rows: context.sizeBand ? typed.filter((row) => row.size_band === context.sizeBand) : [] },
      { code: "NATIONAL_TYPE", label: "全国同类型", rows: typed }
    ];
    // Prefer province-level PV V2 SQLite database (N>=3) over generic national fallback when province has >=3 real cases
    const localSelected = levels.slice(0, 2).find((level) => new Set(level.rows.map((row) => row.case_id)).size >= 3);
    if (!localSelected) {
      const natGroup = chooseNationalV2Group(field, context);
      if (natGroup) return natGroup;
    }
    const selected = localSelected || levels.slice(2).find((level) => new Set(level.rows.map((row) => row.case_id)).size >= 3);
    if (!selected) return null;
    const unique = [...new Map(selected.rows.map((row) => [`${row.case_id}|${row.field}`, row])).values()];
    const values = unique.map((row) => Number(row.value));
    const ids = sourceIds(unique);
    const sources = (data.sources || []).filter((source) => ids.includes(source.source_id));
    return {
      matchingTier: selected.code, matchingTierLabel: selected.label, rows: unique, N: unique.length,
      p25: quantile(values, .25), p50: quantile(values, .5), p75: quantile(values, .75), mean: mean(values),
      caseIds: unique.map((row) => row.case_id), evidenceGrades: [...new Set(unique.map((row) => row.evidence_grade))],
      valueBasis: [...new Set(unique.map((row) => row.value_basis))], sourceIds: ids,
      sourceUrls: sources.map((source) => ({ sourceId: source.source_id, organization: source.organization, title: source.title, url: source.url, evidenceGrade: source.evidence_grade }))
    };
  };
  const chooseValidatedConfirmGroup = (data, field, context, excludedCaseId) => {
    if (field !== "pv_equivalent_hours" || context.province !== "广东" || context.projectType !== "工商业屋顶分布式") return null;
    const ids = GD_PV_HOURS_CONFIRM_PROFILE.caseIds.filter((id) => id !== excludedCaseId);
    if (ids.length !== GD_PV_HOURS_CONFIRM_PROFILE.caseIds.length) return null;
    const rows = candidates(data, field, context, excludedCaseId).filter((row) => ids.includes(row.case_id));
    const unique = [...new Map(rows.map((row) => [row.case_id, row])).values()];
    if (unique.length !== 6) return null;
    const values = unique.map((row) => Number(row.value));
    const idsFromRows = sourceIds(unique);
    const sources = (data.sources || []).filter((source) => idsFromRows.includes(source.source_id));
    return {
      matchingTier: GD_PV_HOURS_CONFIRM_PROFILE.matchingTier,
      matchingTierLabel: GD_PV_HOURS_CONFIRM_PROFILE.matchingTierLabel,
      rows: unique, N: unique.length, p25: quantile(values, .25), p50: quantile(values, .5), p75: quantile(values, .75), mean: mean(values),
      caseIds: unique.map((row) => row.case_id), evidenceGrades: [...new Set(unique.map((row) => row.evidence_grade))],
      valueBasis: [...new Set(unique.map((row) => row.value_basis))], sourceIds: idsFromRows,
      sourceUrls: sources.map((source) => ({ sourceId: source.source_id, organization: source.organization, title: source.title, url: source.url, evidenceGrade: source.evidence_grade })),
      validation: GD_PV_HOURS_CONFIRM_PROFILE.validation,
      sourceSizeBand: "<1MWp（经Phase 2留一验证的近邻规模组）"
    };
  };
  const autoGate = (field, context, group, decision) => {
    // Final Phase 2 policy supersedes the historical V2 candidate override.
    // Even if a future data update makes N>=10, permission cannot increase silently.
    return { allowed: false, reason: "Phase 2最终冻结政策不开放静默自动补值；必须由用户确认" };
  };
  const contextFor = (input, field) => {
    const technology = field.startsWith("pv_") ? "PV" : "BESS";
    const province = String(input.region || input.province || "");
    return { technology, province, region: REGIONS[province] || "其他", projectType: normalizeType(input.projectType, technology), sizeBand: sizeBand(technology, input) };
  };
  function suggest(data, input, options = {}) {
    const mode = options.mode || MODES.STRICT;
    if (mode === MODES.STRICT) return [];
    const suggestions = [];
    for (const field of APPROVED_FIELDS) {
      if (!isMissing(input, field)) continue;
      const context = contextFor(input, field);
      const group = chooseValidatedConfirmGroup(data, field, context, options.excludedCaseId || null) || chooseGroup(data, field, context, options.excludedCaseId || null);
      const policyDecision = baseDecision(data, field, context);
      const runtimeDecision = RUNTIME_DOWNGRADES[field] || policyDecision;
      if (!group || !["AUTO", "CONFIRM"].includes(policyDecision) || (runtimeDecision === "SCENARIO_ONLY" && mode !== MODES.SCENARIO)) continue;
      const gate = autoGate(field, context, group, runtimeDecision);
      const effectiveDecision = runtimeDecision === "SCENARIO_ONLY" ? "SCENARIO_ONLY" : gate.allowed ? "AUTO" : "CONFIRM";
      suggestions.push({
        field, label: LABELS[field], unit: UNITS[field], sourcePolicyDecision: policyDecision, policyDecision: effectiveDecision, decision: effectiveDecision,
        originalStatus: "Unknown", autoGateReason: runtimeDecision === "SCENARIO_ONLY" ? "Phase 2经济性传播验证失真，已降级为仅三情景分析" : gate.reason, adoptedValue: group.p50, p25: group.p25, p50: group.p50, p75: group.p75, mean: group.mean,
        N: group.N, province: context.province, region: context.region, projectType: context.projectType,
        sizeBand: context.sizeBand || "规模待确认", matchingTier: group.matchingTier,
        matchingTierLabel: group.matchingTierLabel, dataVersion: DATA_VERSION, sourceCaseIds: group.caseIds,
        sourceIds: group.sourceIds, sourceUrls: group.sourceUrls, evidenceGrades: group.evidenceGrades,
        valueBasis: group.valueBasis, isDerived: group.valueBasis.includes("DERIVED"), estimatedAt: new Date().toISOString(),
        labelTag: "【案例库估算】", leaveOneOutExcludedCaseId: options.excludedCaseId || null,
        sourceSizeBand: group.sourceSizeBand || context.sizeBand || "规模待确认", validationMetrics: group.validation || null
      });
    }
    return suggestions;
  }
  const scenarioValue = (suggestion, scenario) => {
    if (scenario === "BASE") return suggestion.p50;
    const higherBetter = ["pv_equivalent_hours"].includes(suggestion.field);
    const lowerBetter = ["pv_capex_yuan_per_W", "pv_roof_m2_per_kWp", "bess_capex_yuan_per_Wh"].includes(suggestion.field);
    if (scenario === "CONSERVATIVE") return higherBetter ? suggestion.p25 : lowerBetter ? suggestion.p75 : suggestion.p50;
    return higherBetter ? suggestion.p75 : lowerBetter ? suggestion.p25 : suggestion.p50;
  };
  function apply(input, suggestions, options = {}) {
    const effective = { ...input };
    const applied = [], pending = [];
    const confirmed = new Set(options.confirmedFields || []);
    const scenario = options.scenario || "BASE";
    for (const item of suggestions) {
      const allowedField = APPROVED_FIELDS.includes(item.field);
      const canApply = allowedField && (options.mode === MODES.SCENARIO && ["CONFIRM", "SCENARIO_ONLY"].includes(item.decision) || options.mode === MODES.SMART && item.decision === "CONFIRM" && confirmed.has(item.field));
      if (!canApply) { pending.push(item); continue; }
      const adoptedValue = options.mode === MODES.SCENARIO ? scenarioValue(item, scenario) : item.p50;
      if (item.field === "pv_roof_m2_per_kWp") {
        const roof = number(effective.roofAreaM2);
        if (roof > 0) effective.pvCapacityOverrideMWp = roof / adoptedValue / 1000;
      } else if (item.field === "pv_equivalent_hours") effective.pvEquivalentHours = adoptedValue;
      else effective[FIELD_TO_INPUT[item.field]] = adoptedValue;
      applied.push({ ...item, adoptedValue, applicationStatus: options.mode === MODES.SCENARIO ? "SCENARIO_ASSUMPTION" : "USER_CONFIRMED" });
    }
    return { input: effective, applied, pending };
  }
  function overlayPVHours(model, input, pv, evidence = {}) {
    const hours = number(input.pvEquivalentHours);
    if (!(hours > 0) || !(pv.capacityMWp > 0)) return pv;
    const copy = { ...pv, yearly: [], cashflows: [], assumptionOverlay: { field: "pv_equivalent_hours", hours, coreModelUnchanged: true } };
    const v12 = PVGenerationV12 ? PVGenerationV12.calculate({
      capacityDCMWp: pv.capacityMWp,
      capacityACMW: number(input.pvCapacityAcMW),
      equivalentHours: hours,
      hoursType: evidence.hoursType || input.pvEquivalentHoursType || PVGenerationV12.HOURS_TYPES.UNRESOLVED,
      periodBasis: evidence.periodBasis || input.pvEquivalentHoursPeriodBasis || "REFERENCE_YEAR_UNSPECIFIED",
      sourceMode: evidence.sourceMode || input.pvEquivalentHoursSourceMode || PVGenerationV12.SOURCE_MODES.PROJECT_DISCLOSED,
      sourceLabel: evidence.sourceLabel || input.pvEquivalentHoursSourceLabel || "项目资料直接输入",
      evidenceGrade: evidence.evidenceGrade || input.pvEquivalentHoursEvidenceGrade || "待复核",
      matchingTier: evidence.matchingTier || null,
      sampleN: evidence.sampleN,
      benchmarkVersion: evidence.benchmarkVersion || null,
      sourceCaseIds: evidence.sourceCaseIds || [],
      sourceUrls: evidence.sourceUrls || []
    }) : null;
    if (v12 && !v12.available) {
      const audit = [...(pv.audit || []), ...v12.audits.map((item) => ({ ...item, id: `pv_v12_${item.id}`, label: "发电量V1.2计算依据" }))];
      return { ...copy, generationModel: v12.model, generationBasis: v12.basis, generationKWh: null, generationLowKWh: null, generationHighKWh: null, year1GrossValue: null, year1NetCash: null, selfUseKWh: null, exportKWh: null, irr: null, npv: null, staticPayback: null, dynamicPayback: null, economicsReady: false, partialEconomicsReady: false, audit, status: "BLOCKED" };
    }
    copy.generationKWh = v12 ? v12.generationKWh : pv.capacityMWp * 1000 * hours;
    copy.generationModel = v12?.model || "PV_GENERATION_OVERLAY_LEGACY";
    copy.generationBasis = v12?.basis || null;
    if (v12) copy.audit = [...(pv.audit || []), ...v12.audits.map((item) => ({ ...item, id: `pv_v12_${item.id}`, label: "发电量V1.2计算依据" }))];
    const selfUse = number(input.pvSelfUseRatio), retail = number(input.retailTariff), exported = number(input.exportTariff);
    const opexPerW = number(input.pvOpexYuanPerWYear), degradation = number(input.pvDegradation), tax = number(input.incomeTaxRate), discount = number(input.discountRate), life = number(input.pvLifeYears);
    if ((String(input.gridExportMode || "") === "全额上网" || selfUse === 0) && inRange(exported, 0, 10)) {
      copy.selfUseKWh = 0;
      copy.exportKWh = copy.generationKWh;
      copy.year1GrossValue = copy.generationKWh * exported;
      copy.partialEconomicsReady = true;
      copy.partialEconomicsBasis = selfUse === 0 && String(input.gridExportMode || "") !== "全额上网"
        ? "自用比例0%（全额余电上网）：年发电量 × 上网电价；未扣税费和融资成本"
        : "全额上网：年发电量 × 上网电价；未扣年度运营维护成本、税费和融资成本";
      if (inRange(opexPerW, 0, 5)) {
        copy.year1OpexYuan = copy.capacityMWp * 1e6 * opexPerW;
        copy.year1PreTaxOperatingCash = copy.year1GrossValue - copy.year1OpexYuan;
      }
    } else if (selfUse === 1 && inRange(retail, 0, 10)) {
      copy.selfUseKWh = copy.generationKWh;
      copy.exportKWh = 0;
      copy.year1GrossValue = copy.generationKWh * retail;
      copy.partialEconomicsReady = true;
      copy.partialEconomicsBasis = "100%自发自用：年发电量 × 购电价；未扣税费和融资成本";
      if (inRange(opexPerW, 0, 5)) {
        copy.year1OpexYuan = copy.capacityMWp * 1e6 * opexPerW;
        copy.year1PreTaxOperatingCash = copy.year1GrossValue - copy.year1OpexYuan;
      }
    } else if (inRange(selfUse, 0, 1) && inRange(retail, 0, 10) && inRange(exported, 0, 10) && inRange(opexPerW, 0, 5)) {
      copy.selfUseKWh = copy.generationKWh * selfUse;
      copy.exportKWh = copy.generationKWh - copy.selfUseKWh;
      copy.year1GrossValue = copy.selfUseKWh * retail + copy.exportKWh * exported;
      copy.year1OpexYuan = copy.capacityMWp * 1e6 * opexPerW;
      copy.year1PreTaxOperatingCash = copy.year1GrossValue - copy.year1OpexYuan;
      copy.partialEconomicsReady = true;
    }
    if (!pv.economicsReady) return copy;
    copy.cashflows.push(-copy.investmentYuan);
    for (let year = 1; year <= Math.floor(life); year += 1) {
      const generationKWh = copy.generationKWh * Math.pow(1 - degradation, year - 1);
      const selfUseKWh = generationKWh * selfUse, exportKWh = generationKWh - selfUseKWh;
      const grossValueYuan = selfUseKWh * retail + exportKWh * exported, opexYuan = copy.capacityMWp * 1e6 * opexPerW;
      const cashflowYuan = (grossValueYuan - opexYuan) * (1 - tax);
      copy.yearly.push({ year, generationKWh, grossValueYuan, opexYuan, taxYuan: (grossValueYuan - opexYuan) * tax, cashflowYuan });
      copy.cashflows.push(cashflowYuan);
      if (year === 1) Object.assign(copy, { year1GrossValue: grossValueYuan, year1NetCash: cashflowYuan, selfUseKWh, exportKWh });
    }
    copy.irr = model.irr(copy.cashflows); copy.npv = model.npv(discount, copy.cashflows);
    copy.staticPayback = model.payback(copy.cashflows); copy.dynamicPayback = model.payback(copy.cashflows, discount);
    return copy;
  }
  function blockPVForExplicitUnknownHours(pv) {
    const audit = (pv.audit || []).filter((item) => item.id !== "pv_hours_evidence");
    audit.push({ id: "pv_hours_evidence", label: "年等效利用小时证据", status: "BLOCKED", detail: "原始字段为Unknown；严格测算或未确认建议值时，不使用冻结区域默认值生成发电量与经济性结果" });
    return { ...pv, generationKWh: null, generationLowKWh: null, generationHighKWh: null, year1GrossValue: null, year1NetCash: null, selfUseKWh: null, exportKWh: null, cashflows: [], yearly: [], irr: null, npv: null, staticPayback: null, dynamicPayback: null, economicsReady: false, partialEconomicsReady: false, explicitHoursUnknownBlocked: true, audit, status: "BLOCKED" };
  }
  function calculate(model, data, input, options = {}) {
    const mode = options.mode || MODES.STRICT;
    const suggestions = suggest(data, input, { mode, excludedCaseId: options.excludedCaseId });
    const application = apply(input, suggestions, { mode, scenario: options.scenario, confirmedFields: options.confirmedFields });
    let pv = model.calculatePV(application.input);
    const hoursAppliedRow = application.applied.find((row) => row.field === "pv_equivalent_hours");
    const hoursApplied = Boolean(hoursAppliedRow);
    const hasPVInput = number(input.roofAreaM2) > 0 || number(input.pvCapacityOverrideMWp) > 0;
    const hoursEvidence = hoursAppliedRow ? {
      hoursType: PVGenerationV12?.HOURS_TYPES.NET || "NET",
      sourceMode: hoursAppliedRow.applicationStatus === "SCENARIO_ASSUMPTION" ? (PVGenerationV12?.SOURCE_MODES.SCENARIO || "SCENARIO") : (PVGenerationV12?.SOURCE_MODES.BENCHMARK_CONFIRMED || "BENCHMARK_CONFIRMED"),
      sourceLabel: hoursAppliedRow.applicationStatus === "SCENARIO_ASSUMPTION" ? "案例库情景假设" : "用户确认的案例库建议",
      periodBasis: "REFERENCE_YEAR_UNSPECIFIED",
      evidenceGrade: (hoursAppliedRow.evidenceGrades || []).join("/") || "待复核",
      matchingTier: hoursAppliedRow.matchingTierLabel,
      sampleN: hoursAppliedRow.N,
      benchmarkVersion: hoursAppliedRow.dataVersion,
      sourceCaseIds: hoursAppliedRow.sourceCaseIds,
      sourceUrls: hoursAppliedRow.sourceUrls
    } : {};
    if ((input.pvEquivalentHoursDeclaredUnknown && !hoursApplied) || (PVGenerationV12 && hasPVInput && !(number(application.input.pvEquivalentHours) > 0))) pv = blockPVForExplicitUnknownHours(pv);
    else pv = overlayPVHours(model, application.input, pv, hoursEvidence);
    const bess = model.calculateBESS(application.input);
    let combo = model.calculateCombined(application.input);
    const hasPV = number(input.roofAreaM2) > 0 || number(input.pvCapacityOverrideMWp) > 0;
    const hasBESS = number(input.bessPowerMW) > 0 || number(input.bessEnergyMWh) > 0;
    if (pv.explicitHoursUnknownBlocked) combo = { ...combo, pv, cashflows: [], year1NetCash: null, irr: null, npv: null, staticPayback: null, dynamicPayback: null, economicsReady: false, explicitHoursUnknownBlocked: true, status: "BLOCKED", audit: [...(combo.audit || []), { id: "combo_pv_hours_evidence", label: "组合发电证据", status: "BLOCKED", detail: "光伏年等效利用小时仍为Unknown，组合经济性不得使用区域默认值" }] };
    if (pv.assumptionOverlay && !hasBESS) {
      combo = { ...combo, pv, bess, cashflows: pv.cashflows, investmentYuan: pv.investmentYuan, year1NetCash: pv.year1NetCash, irr: pv.irr, npv: pv.npv, staticPayback: pv.staticPayback, dynamicPayback: pv.dynamicPayback, economicsReady: pv.economicsReady, partialEconomicsReady: pv.partialEconomicsReady, assumptionOverlay: true, status: pv.status };
    } else if (pv.assumptionOverlay && pv.economicsReady && bess.economicsReady) {
      const cashflows = Array.from({ length: Math.max(pv.cashflows.length, bess.cashflows.length) }, (_, i) => (pv.cashflows[i] || 0) + (bess.cashflows[i] || 0));
      const discount = number(application.input.discountRate);
      combo = { ...combo, pv, bess, cashflows, investmentYuan: pv.investmentYuan + bess.investmentYuan, year1NetCash: (pv.cashflows[1] || 0) + (bess.cashflows[1] || 0), irr: model.irr(cashflows), npv: model.npv(discount, cashflows), staticPayback: model.payback(cashflows), dynamicPayback: model.payback(cashflows, discount), assumptionOverlay: true };
    }
    const relevantKeys = [...new Set([...COMMON_INPUT_KEYS, ...(hasPV ? PV_INPUT_KEYS : []), ...(hasBESS ? BESS_INPUT_KEYS : [])])];
    const realInputCount = relevantKeys.filter((key) => number(input[key]) !== null || (key === "region" && String(input[key] || "").trim())).length;
    const benchmarkEstimatedCount = application.applied.filter((row) => row.applicationStatus === "BENCHMARK_AUTO").length;
    const userConfirmedCount = application.applied.filter((row) => row.applicationStatus === "USER_CONFIRMED").length;
    const scenarioAssumptionCount = application.applied.filter((row) => row.applicationStatus === "SCENARIO_ASSUMPTION").length;
    const unknownKeys = relevantKeys.filter((key) => {
      if (key === "region") return !String(application.input[key] || "").trim();
      if (key === "pvCapacityOverrideMWp" && number(application.input.roofAreaM2) > 0) return false;
      if (key === "roofAreaM2" && number(application.input.pvCapacityOverrideMWp) > 0) return false;
      if ((key === "sharpTariff" || key === "flatTariff") && number(application.input.cycle2Days) === 0 && number(application.input.cycle1Days) > 0) return false;
      return number(application.input[key]) === null;
    });
    const unknownCount = unknownKeys.length;
    const nonCriticalModelDefaultKeys = new Set(input.pvEquivalentHoursDeclaredUnknown ? [] : ["pvEquivalentHours"]);
    const criticalUnknownKeys = unknownKeys.filter((key) => !nonCriticalModelDefaultKeys.has(key));
    const economicsAvailable = pv.economicsReady || bess.economicsReady || combo.economicsReady;
    const highQualityBenchmark = application.applied.length > 0 && application.applied.length <= 2 && application.applied.every((row) => row.N >= 10 && ["PROVINCE_TYPE_SIZE", "REGION_TYPE_SIZE"].includes(row.matchingTier));
    const grade = !economicsAvailable || criticalUnknownKeys.length > 0 || application.applied.some((row) => row.N < 5) ? "D" : !unknownCount && !application.applied.length ? "A" : highQualityBenchmark ? "B" : "C";
    return { mode, input: application.input, suggestions, applied: application.applied, pending: application.pending, pv, bess, combo, counts: { realInput: realInputCount, benchmarkEstimated: benchmarkEstimatedCount, userConfirmed: userConfirmedCount, scenarioAssumption: scenarioAssumptionCount, unknown: unknownCount }, unknownKeys, criticalUnknownKeys, confidenceGrade: grade };
  }
  function calculateScenarios(model, data, input, options = {}) {
    return ["CONSERVATIVE", "BASE", "OPTIMISTIC"].map((scenario) => ({ scenario, ...calculate(model, data, input, { ...options, mode: MODES.SCENARIO, scenario }) }));
  }
  return { VERSION, DATA_VERSION, MODES, APPROVED_FIELDS, RUNTIME_DOWNGRADES, LABELS, UNITS, GD_PV_HOURS_CONFIRM_PROFILE, quantile, normalizeType, sizeBand, suggest, apply, calculate, calculateScenarios };
});
