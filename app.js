(function () {
  "use strict";
  const Model = window.EnergyModel;
  const BESSV11 = window.BESSModelV11;
  const Confidence = window.ConfidenceEngine;
  const CaseLibrary = window.CASE_LIBRARY_V1 || { cases: [] };
  const Canonical = window.CanonicalSchemaV052;
  const CaseCanonical = window.CASE_CANONICAL_V052 || { cases: {} };
  const SmartIntake = window.SmartIntake;
  const Compatibility = window.CASE_COMPATIBILITY_V052 || { cases: {} };
  const AssumptionEngine = window.AssumptionEngineV1;
  const AssumptionData = window.REGIONAL_BENCHMARK_V2;
  const form = document.getElementById("projectForm");
  const byId = (id) => document.getElementById(id);
  const STORE_KEY = "energy-bd-copilot-v0.5.2-project";
  const LEGACY_STORE_KEY = "energy-bd-copilot-v0.5.1-project";
  let current = null;
  let loadedCaseId = null;
  let currentCanonicalRecord = null;
  let intakeEvidence = {};
  let intakeReport = null;
  let assumptionRun = null;
  let activeEffectiveInput = null;
  let confirmedAssumptions = new Set();
  let retainedUnknownAssumptions = new Set();
  let confirmedAssumptionEvidence = {};
  let currentDerivedPVHoursEvidence = null;
  let currentPVHoursAudit = null;
  let pvHoursManuallyEdited = false;
  let deferredInstall = null;
  let caseFilters = { province: "湖北", city: "宜昌", selectedCaseId: "DEMO-HB-YC-001" };

  const STATUS_LABELS = Object.freeze({
    DIRECT: "直接识别", CONVERTED: "已换算", AMBIGUOUS: "存在歧义·待确认", UNKNOWN: "数据缺失·待获取",
    UNAVAILABLE: "数据不足·暂无法计算", ESTIMATED: "模型估算", VERIFIED: "已验证",
    PASS: "审计通过", PASSED: "审计通过", FAIL: "审计未通过", FAILED: "审计未通过",
    REVIEW: "需要复核", BLOCKED: "已阻断", UNSUPPORTED: "当前不支持",
    DEFINITION_CONFLICT: "定义冲突", DEFINITION_UNCERTAIN: "定义待确认"
  });
  const LEVEL_LABELS = Object.freeze({ A: "A级·完整测算", B: "B级·情景测算", C: "C级·机会初筛", D: "D级·关键数据不足" });
  const TAG_LABELS = Object.freeze({ DEMO: "演示案例", REAL: "真实案例", BENCHMARK: "回测案例" });
  const TECHNOLOGY_LABELS = Object.freeze({ PV: "光伏", BESS: "储能", "PV+BESS": "光伏+储能" });
  const METRIC_LABELS = Object.freeze({
    pv_capacity: "光伏装机容量", pv_generation: "首年发电量", pv_investment: "光伏初始投资", pv_economics: "光伏经济性",
    bess_configuration: "储能额定配置", bess_optimal_capacity: "最优储能容量", bess_investment: "储能初始投资",
    bess_economics: "储能经济性", combo_economics: "光储组合经济性"
  });
  const FIELD_LABELS = Object.freeze({
    case_id: "案例编号", project_name: "案例名称", province: "省份", city: "城市", year: "年份", data_year: "数据年份",
    industry: "行业", project_type: "项目类型", business_model: "商业模式", data_type: "数据类型", evidence_grade: "证据等级",
    annual_load_kWh: "企业年用电量", roof_area_gross_m2: "建筑总面积", roof_area_m2: "来源披露屋顶面积",
    roof_area_usable_m2: "实际可利用屋顶面积", roof_area_basis: "屋顶面积口径", roof_type: "屋顶类型",
    capacity_dc_MWp: "光伏直流装机容量", pv_capacity_MWp: "光伏装机容量", capacity_ac_MW: "光伏交流容量",
    dc_ac_ratio: "直流/交流容配比", capacity_basis: "装机容量口径", annual_generation_kWh: "年发电量",
    annual_generation_actual_kWh: "真实年发电量", annual_generation_design_kWh: "设计年发电量", annual_generation_year: "发电量年份",
    annual_generation_first_year_kWh: "首年发电量", generation_data_type: "发电量数据类型", self_use_ratio: "自发自用率",
    self_use_constraint: "自发自用约束", grid_export_mode: "余电上网方式", retail_tariff_yuan_kWh: "购电电价",
    export_tariff_yuan_kWh: "余电上网电价", pv_capex_total_yuan: "光伏静态投资", pv_capex_dynamic_total_yuan: "光伏动态总投资", pv_capex_yuan_per_W: "光伏单位投资（元/W）",
    capex_yuan_per_W: "光伏投资强度", capex_yuan_per_Wdc: "光伏直流侧投资强度", capex_scope: "投资范围", epc_scope: "工程总承包范围",
    pv_opex_fixed_yuan_year: "光伏固定年运维费用", pv_opex_yuan_W_year: "光伏单位年运维费用",
    pv_degradation_constant_annual: "光伏年衰减率", pv_operating_years: "光伏运营年限",
    bess_power_MW: "储能额定功率", power_MW: "储能额定功率", charge_power_MW: "储能充电功率", discharge_power_MW: "储能放电功率",
    bess_energy_MWh: "储能额定容量", bess_energy_nominal_MWh: "储能额定容量", energy_MWh: "储能额定容量",
    bess_energy_usable_MWh: "储能可用容量", bess_duration_hours: "储能额定时长", duration_hours: "储能额定时长",
    battery_chemistry: "电池类型", footprint_m2: "占地面积", fire_protection: "消防配置", bess_connection_voltage_kV: "储能接入电压",
    connection_voltage_kV: "储能接入电压", bess_connection_position: "储能接入位置", bess_system_count: "储能系统/柜数量",
    system_count: "储能系统/柜数量", bess_unit_spec: "单套储能规格", bess_c_rate: "充放电倍率", c_rate: "充放电倍率",
    bess_dod: "放电深度", dod: "放电深度", bess_soc_min: "最低荷电状态", bess_soc_max: "最高荷电状态",
    bess_charge_efficiency: "充电效率", bess_discharge_efficiency: "放电效率", bess_round_trip_efficiency: "往返效率",
    round_trip_efficiency: "往返效率", bess_auxiliary_loss: "辅助用电损耗", bess_degradation_constant_annual: "储能年衰减率",
    degradation_rate: "年衰减率", bess_degradation_first_year: "储能首年衰减率", bess_degradation_later_year: "储能后续年衰减率",
    bess_soh_curve: "逐年健康状态曲线", bess_annual_charge_energy_MWh: "储能年度充电量", annual_charge_energy_MWh: "储能年度充电量",
    bess_annual_discharge_energy_MWh: "储能年度放电量", annual_discharge_energy_MWh: "储能年度放电量",
    bess_energy_metering_boundary: "储能能量计量边界", bess_efc_per_year: "年等效全循环次数", cycles_per_year: "年循环次数",
    bess_cycles_per_day: "每日循环次数", cycles_per_day: "每日循环次数", bess_cycle_strategy: "每日循环策略",
    bess_operating_days: "年度运行天数", bess_charge_tariff_path: "充电价段路径", bess_discharge_tariff_path: "放电价段路径",
    tariff_sharp_yuan_kWh: "尖峰电价", sharp_tariff_yuan_kWh: "尖峰电价", tariff_peak_yuan_kWh: "峰时电价",
    peak_tariff_yuan_kWh: "峰时电价", tariff_flat_yuan_kWh: "平时电价", flat_tariff_yuan_kWh: "平时电价",
    tariff_valley_yuan_kWh: "谷时电价", valley_tariff_yuan_kWh: "谷时电价", bess_capex_total_yuan: "储能总投资",
    bess_capex_yuan_per_Wh: "储能投资强度", capex_yuan_per_Wh: "储能投资强度", bess_opex_fixed_yuan_year: "储能固定年运维费用",
    bess_opex_yuan_Wh_year: "储能单位年运维费用", bess_opex_capex_ratio: "储能年运维费率", bess_opex_original_basis: "储能运维费用原始口径",
    opex: "运维费用", bess_operating_years: "储能运营年限", annual_revenue_yuan: "年收益", project_irr: "项目内部收益率",
    irr: "内部收益率", equity_irr: "股权内部收益率", npv_yuan: "净现值", static_payback_years: "静态回收期",
    dynamic_payback_years: "动态回收期", payback_years: "回收期", capex_original_value: "初始投资原始金额",
    capex_original_unit: "初始投资原始单位", capex_domain: "初始投资归属", capex_total_yuan: "总投资",
    capex_equipment_yuan: "设备投资", capex_epc_yuan: "工程总承包投资", capex_civil_yuan: "土建投资", capex_grid_yuan: "并网投入",
    source_type: "来源类型", source_reference: "来源引用", raw_text: "原始资料", calculation_basis: "计算口径",
    definition_status: "定义状态", mapping_status: "映射状态", load_curve_15min: "15分钟负荷曲线",
    demand_charge_rule: "需量电费规则", demand_management_revenue: "需量管理收益", ancillary_service_revenue: "辅助服务收益",
    spot_market_revenue: "现货交易收益", replacement_schedule: "电池更换计划", salvage_value: "残值",
    equity_share: "资本金比例", debt_share: "贷款比例", debt_interest_rate: "贷款利率", debt_tenor_years: "贷款期限",
    repayment_method: "贷款还款方式", vat_rate: "增值税率", depreciation_schedule: "折旧计划", joint_dispatch_configuration: "光储联合调度配置",
    capex_total_unspecified: "未明确归属的总投资"
  });

  const escapeHTML = (value) => String(value ?? "").replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char]));
  const statusLabel = (status) => STATUS_LABELS[status] || status || "待输入";
  const levelLabel = (code) => LEVEL_LABELS[code] || `等级${code || "待定"}`;
  const fieldLabel = (field) => FIELD_LABELS[field] || field || "未命名字段";
  const assumptionInputLabel = (field) => ({
    region: "地区", annualLoadKWh: "企业年用电量", discountRate: "折现率", incomeTaxRate: "所得税率",
    roofAreaM2: "可利用屋顶面积", pvCapacityOverrideMWp: "光伏装机容量", pvCapexYuanPerW: "光伏投资强度",
    pvEquivalentHours: "年等效利用小时", pvSelfUseRatio: "自发自用率", retailTariff: "购电电价",
    exportTariff: "余电上网电价", pvOpexYuanPerWYear: "光伏年运维费用", pvDegradation: "光伏年衰减率",
    pvLifeYears: "光伏运营年限", bessPowerMW: "储能额定功率", bessEnergyMWh: "储能额定容量",
    bessCapexYuanPerWh: "储能投资强度", valleyTariff: "谷时电价", flatTariff: "平时电价",
    peakTariff: "峰时电价", sharpTariff: "尖峰电价", cycle1Days: "第一充放电路径运行天数",
    cycle2Days: "第二充放电路径运行天数", bessDod: "储能放电深度", bessRoundTripEfficiency: "储能往返效率",
    bessDegradation: "储能年衰减率", bessOpexRatio: "储能年运维费率", bessLifeYears: "储能运营年限"
  }[field] || fieldLabel(field));
  const tagLabel = (tag) => TAG_LABELS[tag] || tag;
  const technologyLabel = (technology) => TECHNOLOGY_LABELS[technology] || technology;
  const unitLabel = (unit) => ({ text: "文本", ratio: "比例", year: "年", count: "个", enum: "选项", yuan: "元", m2: "㎡", "EFC/year": "等效全循环次数/年", "day/year": "天/年", "yuan/kWh": "元/kWh", "yuan/W": "元/W", "yuan/Wh": "元/Wh", "yuan/year": "元/年", "yuan/Wh/year": "元/Wh·年", "ratio/year": "比例/年" }[unit] || unit || "");
  const displayModelVersion = (version) => String(version || "").replace(/-rc(\d+)/i, "-候选版$1");
  const displayGenerationVersion = () => "光伏发电量 V1.2（冻结）";
  const localizeFieldText = (text) => String(text ?? "").replace(/[A-Za-z][A-Za-z0-9_]*/g, (token) => FIELD_LABELS[token] || token)
    .replaceAll("PARTIAL COMPATIBILITY", "部分兼容").replaceAll("COMPLETE FOR DISCLOSED MODEL-DRIVING FIELDS", "已披露模型关键字段完整");
  const localizeMetricItem = (text) => String(text ?? "").replace(/^([a-z_]+)(\s+—)/, (_, key, suffix) => `${METRIC_LABELS[key] || fieldLabel(key)}${suffix}`);
  const localizeConversionRule = (text) => localizeFieldText(String(text ?? "").replaceAll("DIRECT", "直接识别").replaceAll("confirmed by user", "经用户确认").replaceAll("USER_CONFIRMED", "用户已确认").replace(/unit already/gi, "单位已为").replace(/ratio/g, "比例").replace(/yuan/g, "元"));
  const localizeUserText = (text) => String(text ?? "")
    .replace(/\bUnknown\b/gi, "数据缺失/待获取").replace(/\bDerived\b/gi, "推导值")
    .replace(/\bCAPEX\b/gi, "初始投资").replace(/\bOPEX\b/gi, "运维费用").replace(/\bIRR\b/g, "内部收益率")
    .replace(/\bNPV\b/g, "净现值").replace(/\bDOD\b/gi, "放电深度").replace(/\bBenchmark\b/gi, "真实案例回测")
    .replace(/\bDemo\b/gi, "演示案例").replace(/\bEPC\b/g, "工程总承包").replace(/\bPV\b/g, "光伏").replace(/\bBESS\b/g, "储能")
    .replace(/\bEFC\b/g, "等效全循环").replace(/\bSOH\b/g, "健康状态").replace(/\bGlobal\b/g, "全区域样本")
    .replace(/\bn=(\d+)/g, "样本数=$1").replace(/真实案例回测\s+初始投资/g, "真实案例回测投资参数")
    .replace(/光伏\s+初始投资/g, "光伏初始投资").replace(/储能\s+初始投资/g, "储能初始投资");
  const safeUrl = (value) => { try { const url = new URL(value); return ["http:", "https:"].includes(url.protocol) ? url.href : "#"; } catch { return "#"; } };
  const value = (name) => form.elements[name]?.value ?? "";
  const percentValue = (name) => value(name) === "" ? "" : Number(value(name)) / 100;
  const formatNumber = (number, digits = 2) => number === null || number === undefined || !Number.isFinite(number) ? "—" : new Intl.NumberFormat("zh-CN", { maximumFractionDigits: digits }).format(number);
  const formatMoney = (number) => number === null || !Number.isFinite(number) ? "—" : number >= 1e8 ? `¥${formatNumber(number / 1e8, 2)}亿` : number >= 1e4 ? `¥${formatNumber(number / 1e4, 1)}万` : `¥${formatNumber(number, 0)}`;
  const formatPercent = (number) => number === null || !Number.isFinite(number) ? "—" : `${formatNumber(number * 100, 1)}%`;
  const formatYears = (number) => number === null || !Number.isFinite(number) ? "寿命期内未回收" : `${formatNumber(number, 1)}年`;
  // Legacy (frozen-model) cards: a null payback caused by BLOCKED economics (e.g. missing 所得税率)
  // must never be displayed as "寿命期内未回收"; only a computed-but-never-recovered result may say so.
  const formatPaybackFor = (number, result) => {
    if (number !== null && number !== undefined && Number.isFinite(number)) return `${formatNumber(number, 1)}年`;
    if (result && result.economicsReady === false) {
      const missing = Array.isArray(result.completeness?.missing) ? result.completeness.missing : [];
      if (missing.length && missing.every((m) => /税/.test(String(m)))) return "暂不可计算／待补税务参数";
      if (missing.length) return `暂不可计算／待补参数（${missing.slice(0, 3).join("、")}${missing.length > 3 ? "等" : ""}）`;
      return "暂不可计算／待补或待核参数";
    }
    return formatYears(number);
  };
  const statusClass = (status) => (status || "BLOCKED").toLowerCase();
  const statusText = (status) => ({ PASS: "审计通过", REVIEW: "需要复核", BLOCKED: "已阻断", FAIL: "审计未通过", FAILED: "审计未通过" }[status] || "待输入");
  const confidenceText = (status) => ({ VERIFIED: "已验证", ESTIMATED: "模型估算", UNAVAILABLE: "数据不足·暂无法计算" }[status] || "数据不足·暂无法计算");
  const confidenceClass = (status) => ({ VERIFIED: "verified", ESTIMATED: "estimated", UNAVAILABLE: "unavailable" }[status] || "unavailable");
  const confidenceMetric = (key) => current?.confidence?.metrics?.[key] || { status: "UNAVAILABLE", reason: "当前证据不足" };
  const gated = (key, value) => confidenceMetric(key).status === "UNAVAILABLE" ? "数据不足·暂无法计算" : value;
  const confidenceHint = (key, fallback = "") => `${confidenceText(confidenceMetric(key).status)} · ${localizeUserText(confidenceMetric(key).reason || fallback)}`;
  const MODE_A_BOUNDARY = "固定方案经济性复算，不代表最优容量或最优调度。";
  const PUBLIC_COMPARISON_WARNING = "公开值与本模型诊断值口径不同，仅用于Benchmark参考，不构成同口径精度验证。";

  function pvHoursInputEvidence() {
    const hours = Number(value("pvEquivalentHours"));
    if (!(hours > 0)) return { type: "UNRESOLVED", sourceMode: "MISSING", sourceLabel: "数据缺失/待获取", evidenceGrade: "Unknown", periodBasis: "REFERENCE_YEAR_UNSPECIFIED" };
    if (currentDerivedPVHoursEvidence) return { type: "NET", sourceMode: "TRACEABLE_DERIVED", sourceLabel: "同源年发电量÷直流装机容量推导", evidenceGrade: "可追溯推导", periodBasis: "REFERENCE_YEAR_UNSPECIFIED" };
    if (pvHoursManuallyEdited) return { type: "NET", sourceMode: "PROJECT_DISCLOSED", sourceLabel: "用户在年等效利用小时专用字段明确确认；按净利用小时处理，不再重复扣系统效率", evidenceGrade: "用户确认输入", periodBasis: "REFERENCE_YEAR_UNSPECIFIED" };
    const normalized = currentCanonicalRecord?.normalized || {};
    const capacity = Number(normalized.capacity_dc_MWp || value("pvCapacityOverrideMWp"));
    const generationCandidates = [
      ["annual_generation_actual_kWh", "实际年发电量"],
      ["annual_generation_design_kWh", "设计年发电量"]
    ].map(([field, label]) => {
      const evidence = currentCanonicalRecord?.raw?.[field] || intakeEvidence?.[field] || {};
      const evidenceText = String(evidence.raw_text_fragment || evidence.definition || "");
      const generationKWh = /发电|上网电量/.test(evidenceText) ? Number(normalized[field]) : NaN;
      const impliedHours = capacity > 0 && generationKWh > 0 ? generationKWh / (capacity * 1000) : NaN;
      const relativeDifference = Number.isFinite(impliedHours) ? Math.abs(impliedHours - hours) / hours : Infinity;
      return { field, label, generationKWh, impliedHours, relativeDifference };
    }).filter((item) => Number.isFinite(item.generationKWh));
    const raw = currentCanonicalRecord?.raw?.equivalent_hours || intakeEvidence?.equivalent_hours || {};
    const periodBasis = /平均|多年/.test(String(raw.raw_text_fragment || raw.definition || "")) ? "AVERAGE_ANNUAL" : "REFERENCE_YEAR_UNSPECIFIED";
    if (capacity > 0 && generationCandidates.length) {
      const closest = generationCandidates.slice().sort((a, b) => a.relativeDifference - b.relativeDifference)[0];
      if (closest.relativeDifference <= .02) return { type: "NET", sourceMode: "PROJECT_DISCLOSED", sourceLabel: `项目资料直接披露；容量×小时与${closest.label}偏差${formatNumber(closest.relativeDifference * 100, 3)}%`, evidenceGrade: normalized.evidence_grade || "项目资料待核验", periodBasis };
      return { type: "UNRESOLVED", sourceMode: "PROJECT_DISCLOSED", sourceLabel: `项目利用小时与最接近的披露发电量口径冲突（偏差${formatNumber(closest.relativeDifference * 100, 3)}%）`, evidenceGrade: normalized.evidence_grade || "定义冲突", periodBasis };
    }
    const sourceText = String(raw.raw_text_fragment || raw.definition || "");
    if (!/毛等效|理论等效|峰值日照|太阳辐照/.test(sourceText)) {
      return {
        type: "NET",
        sourceMode: "PROJECT_DISCLOSED",
        sourceLabel: "项目资料直接披露年等效利用小时；按上网/发电量÷直流装机容量的净利用小时定义处理，不再重复扣系统效率",
        evidenceGrade: normalized.evidence_grade || "项目资料待核验",
        periodBasis
      };
    }
    return { type: "UNRESOLVED", sourceMode: "PROJECT_DISCLOSED", sourceLabel: "项目资料提供利用小时，但缺少同口径直流容量与年发电量验证毛/净定义", evidenceGrade: normalized.evidence_grade || "定义待确认", periodBasis };
  }

  function rawForm() { return Object.fromEntries(new FormData(form).entries()); }
  function readInput() {
    const hoursEvidence = pvHoursInputEvidence();
    return {
      projectName: value("projectName"), region: value("region"), industry: value("industry"), projectType: value("projectType"), annualLoadKWh: value("annualLoadKWh"), loadCurveAvailable: value("loadCurveAvailable"),
      roofAreaM2: value("roofAreaM2"), pvCapacityOverrideMWp: value("pvCapacityOverrideMWp"), pvEquivalentHours: value("pvEquivalentHours"),
      pvCapacityAcMW: canonicalValue("capacity_ac_MW") ?? "", pvEquivalentHoursType: hoursEvidence.type, pvEquivalentHoursSourceMode: hoursEvidence.sourceMode,
      pvEquivalentHoursSourceLabel: hoursEvidence.sourceLabel, pvEquivalentHoursEvidenceGrade: hoursEvidence.evidenceGrade, pvEquivalentHoursPeriodBasis: hoursEvidence.periodBasis,
      pvEquivalentHoursDeclaredUnknown: value("pvEquivalentHours") === "" && unknown(currentCanonicalRecord?.normalized?.equivalent_hours),
      pvCapexYuanPerW: value("pvCapexYuanPerW"), pvSelfUseRatio: percentValue("pvSelfUseRatio"),
      retailTariff: value("retailTariff"), exportTariff: value("exportTariff"), gridExportMode: stateText("pvGridExportMode", "grid_export_mode"), pvOpexYuanPerWYear: value("pvOpexYuanPerWYear"), pvDegradation: percentValue("pvDegradation"), pvLifeYears: value("pvLifeYears"),
      bessPowerMW: value("bessPowerMW"), bessEnergyMWh: value("bessEnergyMWh"), bessCapexYuanPerWh: value("bessCapexYuanPerWh"), valleyTariff: value("valleyTariff"), flatTariff: value("flatTariff"),
      peakTariff: value("peakTariff"), sharpTariff: value("sharpTariff"), cycle1Days: value("cycle1Days"), cycle2Days: value("cycle2Days"), bessDod: percentValue("bessDod"),
      bessRoundTripEfficiency: percentValue("bessRoundTripEfficiency"), bessDegradation: percentValue("bessDegradation"), bessOpexRatio: percentValue("bessOpexRatio"),
      bessOtherRevenueYuan: value("bessOtherRevenueYuan"), bessLifeYears: value("bessLifeYears"), discountRate: percentValue("discountRate"), incomeTaxRate: percentValue("incomeTaxRate"),
      debtShare: percentValue("debtShare"), debtInterestRate: percentValue("debtInterestRate"), debtTenorYears: value("debtTenorYears")
    };
  }

  const canonicalValue = (field) => {
    const item = currentCanonicalRecord?.normalized?.[field];
    return unknown(item) ? null : item;
  };

  const stateNumber = (formField, canonicalField, options = {}) => {
    const formValue = value(formField);
    if (formValue !== "" && Number.isFinite(Number(formValue))) return Number(formValue) / (options.formPercent ? 100 : 1);
    const canonical = canonicalValue(canonicalField);
    return canonical === null || !Number.isFinite(Number(canonical)) ? null : Number(canonical);
  };
  const stateText = (formField, canonicalField) => value(formField) !== "" ? value(formField) : canonicalValue(canonicalField);

  function assumptionStateSnapshot() {
    return JSON.parse(JSON.stringify({
      confirmed_fields: [...confirmedAssumptions],
      retained_unknown_fields: [...retainedUnknownAssumptions],
      evidence: confirmedAssumptionEvidence
    }));
  }

  function restoreAssumptionState(state = null) {
    confirmedAssumptions = new Set(Array.isArray(state?.confirmed_fields) ? state.confirmed_fields : []);
    retainedUnknownAssumptions = new Set(Array.isArray(state?.retained_unknown_fields) ? state.retained_unknown_fields : []);
    confirmedAssumptionEvidence = state?.evidence && typeof state.evidence === "object" ? JSON.parse(JSON.stringify(state.evidence)) : {};
  }

  function resetAssumptionState() {
    restoreAssumptionState(null);
    currentDerivedPVHoursEvidence = null;
    currentPVHoursAudit = null;
  }

  function syncAssumptionState() {
    if (currentCanonicalRecord) currentCanonicalRecord.assumption_state = assumptionStateSnapshot();
  }

  function capexTotalYuan() {
    const raw = Number(value("capexOriginalValue"));
    const unit = value("capexOriginalUnit");
    const domain = value("capexDomain");
    if (raw > 0 && domain === "BESS") return unit === "万元" ? raw * 10000 : unit === "亿元" ? raw * 1e8 : raw;
    const canonical = Number(canonicalValue("bess_capex_total_yuan"));
    if (canonical > 0) return canonical;
    const intensity = Number(value("bessCapexYuanPerWh") || activeEffectiveInput?.bessCapexYuanPerWh);
    const energy = Number(value("bessEnergyMWh") || activeEffectiveInput?.bessEnergyMWh);
    return intensity > 0 && energy > 0 ? intensity * energy * 1e6 : null;
  }

  function strictOpex() {
    const fixed = stateNumber("bessOpexFixedYuanYear", "bess_opex_fixed_yuan_year");
    if (fixed > 0) return { basis: "fixed_yuan_year", value: fixed, period_confirmed: true };
    const unit = stateNumber("bessOpexYuanWhYear", "bess_opex_yuan_Wh_year");
    if (unit > 0) return { basis: "yuan_Wh_year", value: unit, period_confirmed: true };
    const ratio = stateNumber("bessOpexRatio", "bess_opex_capex_ratio", { formPercent: true });
    if (ratio > 0) return { basis: "capex_ratio_year", value: ratio, period_confirmed: true };
    const rawBasis = String(stateText("bessOpexOriginalBasis", "bess_opex_original_basis") || "");
    const match = rawBasis.match(/([0-9]+(?:\.[0-9]+)?)\s*元\s*\/\s*Wh/i);
    return match ? { basis: "yuan_Wh", value: Number(match[1]), period_confirmed: false } : null;
  }

  function explicitTariffPaths() {
    const charge = String(stateText("bessChargeTariffPath", "bess_charge_tariff_path") || "").split(/[，,；;]/).map((item) => item.trim()).filter(Boolean);
    const discharge = String(stateText("bessDischargeTariffPath", "bess_discharge_tariff_path") || "").split(/[，,；;]/).map((item) => item.trim()).filter(Boolean);
    if (!charge.length || charge.length !== discharge.length) return [];
    const period = (text) => ({ 谷: "valley", 平: "flat", 峰: "peak", 尖: "sharp" }[text.match(/[谷平峰尖]/)?.[0]] || "");
    const paths = charge.map((item, index) => {
      const shareText = `${item} ${discharge[index]}`.match(/(?:份额|占比|@)?\s*([0-9]+(?:\.[0-9]+)?)\s*%/);
      return { charge_period: period(item), discharge_period: period(discharge[index]), efc_share: shareText ? Number(shareText[1]) / 100 : null };
    });
    return paths.every((item) => item.charge_period && item.discharge_period && item.efc_share !== null) ? paths : [];
  }

  function v11ProjectState() {
    const debtShare = stateNumber("debtShare", "debt_share", { formPercent: true });
    const equityCanonical = stateNumber("equityShare", "equity_share", { formPercent: true });
    const repayment = stateText("repaymentMethod", "repayment_method") || stateText("financeV3Method", "repayment_method");
    const rawChargeEff = stateNumber("bessChargeEfficiency", "bess_charge_efficiency", { formPercent: true });
    const rawDischargeEff = stateNumber("bessDischargeEfficiency", "bess_discharge_efficiency", { formPercent: true });
    const rte = stateNumber("bessRoundTripEfficiency", "bess_round_trip_efficiency", { formPercent: true });
    const symmetricEff = (rawChargeEff === null && rawDischargeEff === null && rte > 0 && rte <= 1) ? Math.sqrt(rte) : null;
    const rawFirstDeg = stateNumber("bessFirstYearDegradation", "bess_degradation_first_year", { formPercent: true });
    const rawLaterDeg = stateNumber("bessLaterYearDegradation", "bess_degradation_later_year", { formPercent: true });
    const constDeg = stateNumber("bessDegradation", "bess_degradation_constant_annual", { formPercent: true });
    const c1 = stateNumber("cycle1Days", "cycle1_days");
    const c2 = stateNumber("cycle2Days", "cycle2_days");
    const rawEfc = stateNumber("bessEfcPerYear", "bess_efc_per_year");
    const explicitPaths = explicitTariffPaths();
    let derivedPaths = explicitPaths;
    if (!derivedPaths.length && (c1 > 0 || c2 > 0)) {
      const totalC = (c1 || 0) + (c2 || 0);
      derivedPaths = [];
      if (c1 > 0) derivedPaths.push({ charge_period: "valley", discharge_period: "peak", efc_share: c1 / totalC, derived_from: "cycle1Days" });
      if (c2 > 0) derivedPaths.push({ charge_period: "flat", discharge_period: "sharp", efc_share: c2 / totalC, derived_from: "cycle2Days" });
    }
    const derivedEfc = rawEfc !== null ? rawEfc : ((c1 > 0 || c2 > 0) ? (c1 || 0) + (c2 || 0) : null);
    const depYears = stateNumber("financeV3DepYears", "depreciation_years");
    return {
      project_name: stateText("projectName", "project_name"),
      region: stateText("region", "province"),
      project_type: stateText("projectType", "project_type"),
      power_MW: stateNumber("bessPowerMW", "bess_power_MW"),
      energy_nominal_MWh: stateNumber("bessEnergyMWh", "bess_energy_nominal_MWh"),
      capex_total_yuan: capexTotalYuan(),
      annual_efc: derivedEfc,
      annual_efc_basis: rawEfc !== null ? "EXPLICIT_EFC" : derivedEfc !== null ? "DERIVED_FROM_CYCLE_DAYS" : "MISSING",
      cycles_per_day: stateNumber("bessCyclesPerDayRaw", "bess_cycles_per_day"),
      cycle_strategy: stateText("bessCycleStrategy", "bess_cycle_strategy"),
      dod: stateNumber("bessDod", "bess_dod", { formPercent: true }),
      charge_efficiency: rawChargeEff !== null ? rawChargeEff : symmetricEff,
      discharge_efficiency: rawDischargeEff !== null ? rawDischargeEff : symmetricEff,
      efficiency_basis: rawChargeEff !== null && rawDischargeEff !== null ? "EXPLICIT_SPLIT" : symmetricEff !== null ? "SYMMETRIC_SQRT_RTE" : "MISSING",
      degradation_first_year: rawFirstDeg !== null ? rawFirstDeg : constDeg,
      degradation_later_year: rawLaterDeg !== null ? rawLaterDeg : constDeg,
      operating_years: stateNumber("bessLifeYears", "bess_operating_years"),
      tariff_valley: stateNumber("valleyTariff", "tariff_valley_yuan_kWh"),
      tariff_flat: stateNumber("flatTariff", "tariff_flat_yuan_kWh"),
      tariff_peak: stateNumber("peakTariff", "tariff_peak_yuan_kWh"),
      tariff_sharp: stateNumber("sharpTariff", "tariff_sharp_yuan_kWh"),
      tariff_paths: derivedPaths,
      opex: strictOpex(),
      opex_original_basis: stateText("bessOpexOriginalBasis", "bess_opex_original_basis"),
      equity_share: Number.isFinite(equityCanonical) && equityCanonical >= 0 ? equityCanonical : Number.isFinite(debtShare) ? 1 - debtShare : null,
      debt_share: debtShare,
      interest_rate: stateNumber("debtInterestRate", "debt_interest_rate", { formPercent: true }),
      tenor_years: stateNumber("debtTenorYears", "debt_tenor_years"),
      repayment_method: repayment === "等额本金" || repayment === "EQUAL_PRINCIPAL" ? "EQUAL_PRINCIPAL" : repayment === "等额本息" || repayment === "ANNUITY" ? "ANNUITY" : repayment,
      discount_rate: stateNumber("discountRate", "discount_rate", { formPercent: true }),
      income_tax_rate: stateNumber("incomeTaxRate", "income_tax_rate", { formPercent: true }),
      depreciation_years: depYears,
      load_curve_15min: value("loadCurveAvailable") === "Yes"
    };
  }

  function v11FixedInput(projectState = v11ProjectState()) {
    return {
      mode: BESSV11.MODE.FIXED_SCHEME,
      power_MW: projectState.power_MW,
      energy_nominal_MWh: projectState.energy_nominal_MWh,
      capex_total_yuan: projectState.capex_total_yuan,
      annual_efc: projectState.annual_efc,
      cycles_per_day: projectState.cycles_per_day,
      dod: projectState.dod,
      charge_efficiency: projectState.charge_efficiency,
      discharge_efficiency: projectState.discharge_efficiency,
      degradation: {
        first_year: projectState.degradation_first_year,
        later_year: projectState.degradation_later_year
      },
      operating_years: projectState.operating_years,
      tariff_prices: { valley: projectState.tariff_valley, flat: projectState.tariff_flat, peak: projectState.tariff_peak, sharp: projectState.tariff_sharp },
      tariff_paths: projectState.tariff_paths,
      opex: projectState.opex,
      financing: {
        equity_share: projectState.equity_share,
        debt_share: projectState.debt_share,
        interest_rate: projectState.interest_rate,
        tenor_years: projectState.tenor_years,
        repayment_method: projectState.repayment_method
      },
      discount_rate: projectState.discount_rate,
      income_tax_rate: projectState.income_tax_rate,
      depreciation_years: projectState.depreciation_years,
      salvage_value_yuan: 0,
      load_curve_15min: projectState.load_curve_15min
    };
  }

  function isHubeiBenchmarkInput(input) {
    const close = (a, b, tolerance = 1e-6) => Number.isFinite(Number(a)) && Math.abs(Number(a) - b) <= tolerance;
    return value("region") === "湖北" && close(input.power_MW, 1) && close(input.energy_nominal_MWh, 2) && close(input.capex_total_yuan, 2800000, 1)
      && close(input.annual_efc, 600) && close(input.dod, .95) && close(input.charge_efficiency, .9275) && close(input.discharge_efficiency, .9275)
      && close(input.degradation.first_year, .03) && close(input.degradation.later_year, .02) && close(input.tariff_prices.valley, .3564)
      && close(input.tariff_prices.flat, .6711) && close(input.tariff_prices.peak, .9675) && close(input.tariff_prices.sharp, 1.1551)
      && close(input.operating_years, 10) && close(input.financing.debt_share, .8) && close(input.financing.interest_rate, .042)
      && close(input.financing.tenor_years, 8) && input.financing.repayment_method === "EQUAL_PRINCIPAL";
  }

  function calculateV11() {
    const projectState = v11ProjectState();
    const strictInput = v11FixedInput(projectState);
    const strict = BESSV11.calculateFixedScheme(strictInput);
    const hubeiBenchmark = isHubeiBenchmarkInput(strictInput);
    const diagnosticInput = hubeiBenchmark ? {
      ...strictInput,
      tariff_paths: [
        { charge_period: "valley", discharge_period: "peak", efc_share: .5 },
        { charge_period: "flat", discharge_period: "sharp", efc_share: .5 }
      ],
      opex: { basis: "yuan_Wh_year", value: .027, period_confirmed: true },
      discount_rate: null,
      income_tax_rate: null,
      depreciation_years: null
    } : null;
    const diagnostic = diagnosticInput ? BESSV11.calculateFixedScheme(diagnosticInput) : null;
    const optimization = BESSV11.calculateOptimization({
      load_curve_15min: value("loadCurveAvailable") === "Yes",
      tariff_calendar_complete: false
    });
    return { projectState, strictInput, strict, diagnosticInput, diagnostic, optimization, hubeiBenchmark };
  }

  let adoptedProvinceRef = null;

  function validateProjectInputs(raw = {}, effective = {}, canonical = null) {
    const pvErrors = [];
    const bessErrors = [];
    const generalErrors = [];
    const financingErrors = [];
    const numVal = (v) => (v === "" || v === null || v === undefined || typeof v === "boolean" || !Number.isFinite(Number(v)) ? null : Number(v));

    const selfUseRaw = form?.elements?.pvSelfUseRatio?.value;
    const selfUsePct = selfUseRaw !== undefined && selfUseRaw !== "" ? numVal(selfUseRaw) : (numVal(effective.pvSelfUseRatio) !== null ? numVal(effective.pvSelfUseRatio) * 100 : null);
    if (selfUsePct !== null && (selfUsePct < 0 || selfUsePct > 100)) {
      pvErrors.push(`自发自用比例（${selfUsePct}%）越界，必须在 0%–100% 之间`);
    }

    const hoursVal = numVal(form?.elements?.pvEquivalentHours?.value ?? effective.pvEquivalentHours);
    if (hoursVal !== null && (hoursVal <= 0 || hoursVal > 3000)) {
      pvErrors.push(`年等效利用小时（${hoursVal} h/年）越界，必须在 0–3,000 小时/年以内`);
    }

    const pvDegRaw = form?.elements?.pvDegradation?.value;
    const pvDegPct = pvDegRaw !== undefined && pvDegRaw !== "" ? numVal(pvDegRaw) : (numVal(effective.pvDegradation) !== null ? numVal(effective.pvDegradation) * 100 : null);
    if (pvDegPct !== null && (pvDegPct < 0 || pvDegPct > 20)) {
      pvErrors.push(`光伏年衰减率（${pvDegPct}%）越界，必须在 0%–20% 之间`);
    }

    const pvLife = numVal(form?.elements?.pvLifeYears?.value ?? effective.pvLifeYears);
    if (pvLife !== null && (pvLife < 1 || pvLife > 40 || !Number.isInteger(pvLife))) {
      pvErrors.push(`光伏运营年限（${pvLife}年）越界，必须为 1–40 年整数`);
    }

    [
      ["pvCapacityOverrideMWp", "光伏装机容量(MWp)", pvErrors, true],
      ["roofAreaM2", "可利用屋顶面积(㎡)", pvErrors, true],
      ["pvCapexYuanPerW", "光伏单位投资(元/W)", pvErrors, true],
      ["pvOpexYuanPerWYear", "光伏年运维(元/W·年)", pvErrors, false],
      ["retailTariff", "企业购电价(元/kWh)", pvErrors, false],
      ["exportTariff", "余电上网电价(元/kWh)", pvErrors, false],
      ["bessPowerMW", "储能额定功率(MW)", bessErrors, true],
      ["bessEnergyMWh", "储能额定容量(MWh)", bessErrors, true],
      ["bessCapexYuanPerWh", "储能单位投资(元/Wh)", bessErrors, true],
      ["valleyTariff", "谷电价(元/kWh)", bessErrors, false],
      ["flatTariff", "平电价(元/kWh)", bessErrors, false],
      ["peakTariff", "峰电价(元/kWh)", bessErrors, false],
      ["sharpTariff", "尖峰电价(元/kWh)", bessErrors, false],
      ["bessOpexYuanWhYear", "储能年运维(元/Wh·年)", bessErrors, false],
      ["bessOpexFixedYuanYear", "储能固定年运维(元/年)", bessErrors, false],
      ["annualLoadKWh", "企业年用电量(kWh)", generalErrors, true],
      ["otherAnnualOpexWanYuan", "其他年度运营费用(万元/年)", generalErrors, false],
      ["replacementCostWanYuan", "设备更新投资(万元)", generalErrors, false],
      ["terminalRecoveryWanYuan", "期末现金回收(万元)", generalErrors, false]
    ].forEach(([fieldName, label, bucket, strictPositive]) => {
      const rawField = form?.elements?.[fieldName]?.value;
      const v = rawField !== undefined && rawField !== "" ? numVal(rawField) : numVal(raw[fieldName]);
      if (v === null) return;
      if (strictPositive ? v <= 0 : v < 0) {
        bucket.push(`${label}（${v}）非法，必须${strictPositive ? "大于 0" : "为非负数"}`);
      }
    });

    [
      ["bessDod", "储能放电深度(DOD)", bessErrors, true],
      ["bessRoundTripEfficiency", "储能往返效率", bessErrors, true],
      ["bessChargeEfficiency", "储能充电效率", bessErrors, true],
      ["bessDischargeEfficiency", "储能放电效率", bessErrors, true],
      ["bessDegradation", "储能年衰减率", bessErrors, false],
      ["bessFirstYearDegradation", "储能首年衰减率", bessErrors, false],
      ["bessLaterYearDegradation", "储能后续年衰减率", bessErrors, false],
      ["bessOpexRatio", "储能运维费率", bessErrors, false],
      ["discountRate", "折现率", generalErrors, false],
      ["incomeTaxRate", "企业所得税率", generalErrors, false],
      ["debtShare", "贷款比例", financingErrors, false],
      ["equityShare", "资本金比例", financingErrors, false],
      ["debtInterestRate", "贷款利率", financingErrors, false]
    ].forEach(([fieldName, label, bucket, strictPositive]) => {
      const rawField = form?.elements?.[fieldName]?.value;
      if (rawField === undefined || rawField === "") return;
      const v = numVal(rawField);
      if (v === null) return;
      if ((strictPositive ? v <= 0 : v < 0) || v > 100) {
        bucket.push(`${label}（${v}%）越界，必须在 ${strictPositive ? "0%（不含）–100%" : "0%–100%"} 之间`);
      }
    });

    const bessLife = numVal(form?.elements?.bessLifeYears?.value ?? effective.bessLifeYears);
    if (bessLife !== null && (bessLife < 1 || bessLife > 40 || !Number.isInteger(bessLife))) {
      bessErrors.push(`储能运营年限（${bessLife}年）越界，必须为 1–40 年整数`);
    }

    // CAPEX total vs unit × capacity consistency check
    const staticWan = numVal(form?.elements?.pvStaticInvestmentWanYuan?.value);
    const pvCapMWp = numVal(form?.elements?.pvCapacityOverrideMWp?.value ?? effective.pvCapacityOverrideMWp);
    const pvUnitW = numVal(form?.elements?.pvCapexYuanPerW?.value ?? effective.pvCapexYuanPerW);
    if (staticWan !== null && staticWan > 0 && pvCapMWp !== null && pvCapMWp > 0 && pvUnitW !== null && pvUnitW > 0) {
      const impliedWan = pvCapMWp * 100 * pvUnitW;
      if (Math.abs(staticWan - impliedWan) / Math.max(staticWan, impliedWan) > 0.01) {
        pvErrors.push(`光伏静态总投资（${staticWan}万元）与装机×单位投资（${impliedWan.toFixed(2)}万元）冲突，偏差超过1%，请核对统一口径`);
      }
    }

    // Financing equityShare + debtShare consistency check
    const eqPct = numVal(form?.elements?.equityShare?.value);
    const dtPct = numVal(form?.elements?.debtShare?.value);
    const v3EqPct = numVal(form?.elements?.financeV3Equity?.value);
    if (eqPct !== null && dtPct !== null && Math.abs(eqPct + dtPct - 100) > 0.01) {
      financingErrors.push(`融资比例冲突：资本金比例（${eqPct}%）与贷款比例（${dtPct}%）之和为 ${(eqPct + dtPct).toFixed(2)}%，不等于 100%`);
    }
    if (v3EqPct !== null && dtPct !== null && Math.abs(v3EqPct + dtPct - 100) > 0.01) {
      const msg = `融资比例冲突：独立财务资本金比例（${v3EqPct}%）与主表单贷款比例（${dtPct}%）之和为 ${(v3EqPct + dtPct).toFixed(2)}%，不等于 100%`;
      if (!financingErrors.includes(msg)) financingErrors.push(msg);
    }

    const blockingErrors = [...generalErrors, ...pvErrors, ...bessErrors];
    const allErrors = [...blockingErrors, ...financingErrors];
    return { pvErrors, bessErrors, generalErrors, financingErrors, blockingErrors, allErrors };
  }
  window.EnergyBDValidateInputs = validateProjectInputs;

  function clearFormFields() {
    [...form.elements].filter((element) => element.name && element.name !== "assumptionMode").forEach((element) => { if (element.type === "checkbox") element.checked = false; else element.value = ""; });
  }

  function setRawForm(data, options = {}) {
    if (options.replace || Object.prototype.hasOwnProperty.call(data || {}, "pvEquivalentHours")) {
      pvHoursManuallyEdited = false;
      adoptedProvinceRef = null;
    }
    if (options.replace) clearFormFields();
    Object.entries(data || {}).forEach(([key, val]) => {
      const element = form.elements[key];
      if (!element || val === undefined || val === null) return;
      if (element.type === "checkbox") { element.checked = [true, "true", "on", "1"].includes(val); return; }
      if (element.tagName === "SELECT" && ![...element.options].some((option) => option.value === String(val))) element.add(new Option(String(val), String(val)));
      element.value = val;
    });
    if (!options.defer) calculate();
  }

  function calculate() {
    const rawInput = readInput();
    const mode = document.querySelector('input[name="assumptionMode"]:checked')?.value || "STRICT";
    const engineOptions = { mode, confirmedFields: [...confirmedAssumptions], excludedCaseId: loadedCaseId };
    const scenarios = mode === "SCENARIO" ? AssumptionEngine.calculateScenarios(Model, AssumptionData, rawInput, { excludedCaseId: loadedCaseId }) : [];
    assumptionRun = mode === "SCENARIO" ? scenarios.find((row) => row.scenario === "BASE") : AssumptionEngine.calculate(Model, AssumptionData, rawInput, engineOptions);
    assumptionRun.scenarios = scenarios;
    const input = assumptionRun.input;
    activeEffectiveInput = input;
    const validation = validateProjectInputs(rawInput, input, currentCanonicalRecord);
    let { pv, bess, combo } = assumptionRun;
    const loadedCase = CaseLibrary.cases.find((item) => item.case_id === loadedCaseId) || null;
    let v11 = calculateV11();

    // Hard-block affected domain outputs when out-of-range or conflicting parameters exist (without touching frozen cores!)
    if (validation.pvErrors.length || validation.generalErrors.length) {
      const errs = [...validation.generalErrors, ...validation.pvErrors];
      const auditItems = errs.map((detail) => ({ status: "BLOCKED", label: "输入参数越界或冲突", detail }));
      pv = { ...pv, status: "BLOCKED", economicsReady: false, irr: null, npv: null, staticPayback: null, dynamicPayback: null, year1NetCash: null, year1PreTaxOperatingCash: null, cashflows: [], audit: [...auditItems, ...(pv.audit || [])] };
      combo = { ...combo, status: "BLOCKED", economicsReady: false, irr: null, npv: null, staticPayback: null, dynamicPayback: null, year1NetCash: null, cashflows: [], audit: [...auditItems, ...(combo.audit || [])] };
    }
    if (validation.bessErrors.length || validation.generalErrors.length) {
      const errs = [...validation.generalErrors, ...validation.bessErrors];
      const auditItems = errs.map((detail) => ({ status: "BLOCKED", label: "储能参数越界或冲突", detail }));
      bess = { ...bess, status: "BLOCKED", economicsReady: false, irr: null, equityIRR: null, npv: null, staticPayback: null, dynamicPayback: null, cashflows: [], audit: [...auditItems, ...(bess.audit || [])] };
      combo = { ...combo, status: "BLOCKED", economicsReady: false, irr: null, npv: null, staticPayback: null, dynamicPayback: null, year1NetCash: null, cashflows: [], audit: [...auditItems, ...(combo.audit || [])] };
      if (v11?.strict) {
        v11 = {
          ...v11,
          strict: {
            ...v11.strict,
            status: "BLOCKED",
            readiness: { ...(v11.strict.readiness || {}), finance: false, equity: false, npv: false },
            metrics: { ...(v11.strict.metrics || {}), project_pre_tax_irr: null, equity_pre_tax_irr: null, project_npv_yuan: null, project_static_payback_years: null, project_dynamic_payback_years: null },
            audits: [...errs.map((detail, idx) => ({ id: `INPUT_RANGE_${idx + 1}`, category: "INPUT_VALIDATION", status: "BLOCKED", detail })), ...(v11.strict.audits || [])]
          }
        };
      }
    }

    const pvCapOk = !validation.pvErrors.length && !validation.generalErrors.length && pv.generationKWh > 0 && Number(input.pvCapexYuanPerW) > 0 && Number(input.pvLifeYears) > 0 && input.pvDegradation !== "" && input.pvOpexYuanPerWYear !== "" && input.pvSelfUseRatio !== "" && (Number(input.pvSelfUseRatio) === 0 || input.retailTariff !== "") && (Number(input.pvSelfUseRatio) === 1 || input.exportTariff !== "");
    const bessCapOk = !validation.bessErrors.length && !validation.generalErrors.length && Boolean(v11.strict?.readiness?.finance || bess.economicsReady);
    const hasPv = Number(input.roofAreaM2) > 0 || Number(input.pvCapacityOverrideMWp) > 0;
    const hasBess = Number(input.bessPowerMW) > 0 || Number(input.bessEnergyMWh) > 0;
    const strictPreTaxReady = hasPv && hasBess ? (pvCapOk && bessCapOk) : hasPv ? pvCapOk : hasBess ? bessCapOk : false;
    const strictAfterTaxReady = strictPreTaxReady && (Boolean(form.elements.financeV3TaxConfirmed?.checked) || (input.incomeTaxRate !== "" && Number(form.elements.financeV3DepYears?.value) > 0));
    const strictEquityReady = strictPreTaxReady && !validation.financingErrors.length && (Boolean(v11.strict?.readiness?.equity) || (input.debtShare !== "" && (Number(input.debtShare) === 0 || (input.debtInterestRate !== "" && Number(input.debtTenorYears) > 0 && Boolean(value("repaymentMethod") || value("financeV3Method"))))));
    const strictMeta = { preTaxReady: strictPreTaxReady, afterTaxReady: strictAfterTaxReady, equityReady: strictEquityReady, pvPreTaxReady: pvCapOk, bessPreTaxReady: bessCapOk, comboPreTaxReady: pvCapOk && bessCapOk };
    const enrichedInput = {
      ...input,
      bessChargeEfficiency: value("bessChargeEfficiency"),
      bessDischargeEfficiency: value("bessDischargeEfficiency"),
      bessEfcPerYear: value("bessEfcPerYear"),
      bessOpexYuanWhYear: value("bessOpexYuanWhYear"),
      bessOpexFixedYuanYear: value("bessOpexFixedYuanYear"),
      bessFirstYearDegradation: value("bessFirstYearDegradation"),
      bessLaterYearDegradation: value("bessLaterYearDegradation")
    };
    const confidence = Confidence.evaluate(enrichedInput, { pv, bess, combo, v11Strict: v11.strict }, loadedCase, strictMeta);
    current = { input, rawInput, pv, bess, combo, v11, confidence, validation, adoptedProvinceRef, loadedCase, assumption: assumptionRun, assumptionState: assumptionStateSnapshot(), pvHoursAudit: currentPVHoursAudit, raw: rawForm(), canonicalRecord: currentCanonicalRecord, intakeEvidence };
    const e2eSnapshot = JSON.parse(JSON.stringify({
      canonical: currentCanonicalRecord,
      smart_intake: intakeReport,
      raw_project_input: rawInput,
      effective_model_input: input,
      validation,
      adopted_province_ref: adoptedProvinceRef,
      confidence: {
        completeness: confidence.completeness,
        evidence_completeness: confidence.evidence_completeness,
        level: confidence.level,
        metrics: confidence.metrics
      },
      assumption: { mode: assumptionRun.mode, suggestions: assumptionRun.suggestions, applied: assumptionRun.applied, pending: assumptionRun.pending, counts: assumptionRun.counts, confidence_grade: assumptionRun.confidenceGrade, scenarios: (assumptionRun.scenarios || []).map((row) => ({ scenario: row.scenario, hours: row.input.pvEquivalentHours, generation_kWh: row.pv.generationKWh, year1_gross_value_yuan: row.pv.year1GrossValue, irr: row.pv.irr, static_payback_years: row.pv.staticPayback })) },
      assumption_project_state: assumptionStateSnapshot(),
      pv_hours_audit: currentPVHoursAudit,
      pv_hours_input_evidence: pvHoursInputEvidence(),
      pv_hours_raw_evidence: currentCanonicalRecord?.raw?.equivalent_hours || intakeEvidence?.equivalent_hours || null,
      pv_result: pv,
      bess_result: bess,
      combo_result: combo,
      project_state: v11.projectState,
      v11_strict_input: v11.strictInput,
      v11_strict_result: v11.strict,
      v11_diagnostic_input: v11.diagnosticInput,
      v11_diagnostic_result: v11.diagnostic,
      v11_optimization_result: v11.optimization,
      hubei_benchmark: v11.hubeiBenchmark
    }));
    window.CATL_E2E_SNAPSHOT = Object.freeze(e2eSnapshot);
    const snapshotNode = byId("catlE2ESnapshot");
    if (snapshotNode) snapshotNode.textContent = JSON.stringify(e2eSnapshot);
    renderLive();
    renderResults();
    renderAudit();
    renderReport();
    renderAssumptionEngine();
    window.dispatchEvent(new CustomEvent("energybd:calculated", { detail: e2eSnapshot }));
  }

  function renderAssumptionEngine() {
    const panel = byId("assumptionEnginePanel");
    if (!panel || !assumptionRun) return;
    const modeLabels = { STRICT: "严格测算", SMART: "智能估算", SCENARIO: "三情景分析" };
    const counts = assumptionRun.counts;
    const confidenceReasons = {
      A: "关键输入均为真实或已确认数据，未使用案例库建议。",
      B: "少量非关键字段采用高质量同省或同区域案例库建议，且没有关键数据缺失。",
      C: "使用了全国回退、模型默认或情景假设；结果只适合项目机会初筛。",
      D: `关键数据不足${assumptionRun.criticalUnknownKeys?.length ? `：${assumptionRun.criticalUnknownKeys.map(assumptionInputLabel).join("、")}` : "，暂不允许形成经济性结论"}。`
    };
    const displaySuggestions = assumptionRun.mode === "STRICT"
      ? AssumptionEngine.suggest(AssumptionData, current.rawInput, { mode: "SMART", excludedCaseId: loadedCaseId })
      : assumptionRun.suggestions;
    const cards = displaySuggestions.map((item) => {
      const applied = assumptionRun.applied.find((row) => row.field === item.field);
      const pending = !applied && item.decision === "CONFIRM";
      const retainedUnknown = retainedUnknownAssumptions.has(item.field);
      const provenanceTag = applied?.applicationStatus === "USER_CONFIRMED" ? "【用户确认的案例库估算】" : applied?.applicationStatus === "SCENARIO_ASSUMPTION" ? "【案例库情景假设】" : "【案例库建议】";
      const policyExplanation = item.decision === "SCENARIO_ONLY" ? "仅用于三情景分析，不进入严格测算或单点智能估算。" : assumptionRun.mode === "STRICT" ? "严格测算只展示证据，不消费建议值；采用后将进入智能估算模式。" : "该数值不是客户提供，必须由用户明确确认后才进入计算。";
      const sourceLinks = (item.sourceUrls || []).slice(0, 4).map((source) => `<a href="${safeUrl(source.url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(source.sourceId)} · ${escapeHTML(source.organization || source.title)} ↗</a>`).join("");
      const validation = item.validationMetrics ? `<p class="assumption-validation"><strong>Leave-One-Out验证：</strong>N=${item.validationMetrics.testedN}；MAE ${formatNumber(item.validationMetrics.maeHours, 2)}小时；MAPE ${formatNumber(item.validationMetrics.mape * 100, 2)}%；P25–P75覆盖率 ${formatNumber(item.validationMetrics.coverageP25P75 * 100, 2)}%；平均内部收益率偏差 ${formatNumber(item.validationMetrics.meanIrrAbsPp, 2)}个百分点。</p>` : "";
      const confirmActions = item.decision === "CONFIRM" && assumptionRun.mode !== "SCENARIO"
        ? `<div class="assumption-actions">${applied?.applicationStatus === "USER_CONFIRMED" ? "" : `<button type="button" class="primary confirm-assumption" data-field="${escapeHTML(item.field)}">采用案例库建议值</button>`}<button type="button" class="ghost keep-unknown-assumption" data-field="${escapeHTML(item.field)}">保持未知</button></div>${retainedUnknown ? `<small class="kept-unknown-note">已选择保持未知；模型不会消费该建议值。</small>` : ""}`
        : `<small>${applied ? "已进入当前情景计算；原始客户字段仍保持Unknown" : "未采用"}</small>`;
      return `<article class="assumption-card ${pending ? "pending" : applied ? "confirmed" : ""} ${retainedUnknown ? "retained-unknown" : ""}" data-assumption-field="${escapeHTML(item.field)}"><details class="assumption-evidence" open><summary><span class="estimate-tag">${provenanceTag}${escapeHTML(item.label)}</span><strong>推荐基准值 P50：${formatNumber(item.p50, 4)} ${escapeHTML(item.unit)}</strong><small>发现案例库建议 · 点击查看/收起来源证据</small></summary><div class="assumption-evidence-body"><span>P25 ${formatNumber(item.p25, 4)} / P50 ${formatNumber(item.p50, 4)} / P75 ${formatNumber(item.p75, 4)} / 均值 ${formatNumber(item.mean, 4)}</span><p class="assumption-meta">原始状态：数据缺失 · 有效样本N=${item.N} · 地区：${escapeHTML(item.province || item.region)}（${escapeHTML(item.region)}） · 项目类型：${escapeHTML(item.projectType)} · 规模区间：${escapeHTML(item.sizeBand)}<br>匹配层级：${escapeHTML(item.matchingTierLabel)} · 来源规模：${escapeHTML(item.sourceSizeBand || item.sizeBand)}<br>案例库版本 ${escapeHTML(item.dataVersion)} · 证据${escapeHTML(item.evidenceGrades.join("/"))}<br>${item.isDerived ? "样本含可追溯推导值" : "公开披露值"} · 估算时间 ${escapeHTML(item.estimatedAt)}<br>来源案例：${escapeHTML(item.sourceCaseIds.join("、"))}<br>${escapeHTML(policyExplanation)}</p>${validation}${sourceLinks ? `<div class="assumption-sources">${sourceLinks}</div>` : `<small>来源网址未进入当前索引；保留来源ID追溯。</small>`}</div></details>${confirmActions}</article>`;
    }).join("");
    const scenarioRows = (assumptionRun.scenarios || []).map((row) => `<tr><td>${({ CONSERVATIVE: "保守", BASE: "基准", OPTIMISTIC: "乐观" })[row.scenario]}</td><td>${formatNumber(row.input.pvEquivalentHours, 2)}小时</td><td>${row.pv.generationKWh === null ? "—" : `${formatNumber(row.pv.generationKWh / 10000, 2)}万kWh`}</td><td>${formatMoney(row.pv.year1GrossValue)}</td><td>${formatPercent(row.combo.irr)}</td><td>${formatPaybackFor(row.combo.staticPayback, row.combo)}</td></tr>`).join("");
    panel.className = "assumption-panel";
    const scenarioBoundary = assumptionRun.mode === "SCENARIO" ? `<p class="scope-warning"><strong>案例库情景假设，不是客户真实数据。</strong></p>` : "";
    const auditSourceLinks = (currentPVHoursAudit?.sources || []).map((source) => unknown(source.url) ? `<span>${escapeHTML(source.source_id)} · ${escapeHTML(source.title || source.organization)}</span>` : `<a href="${safeUrl(source.url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(source.source_id)} · ${escapeHTML(source.title || source.organization)} ↗</a>`).join("");
    const pvHoursAuditHTML = currentPVHoursAudit?.status === "DERIVED"
      ? `<article class="derived-evidence-card"><strong>【推导值】年等效利用小时 ${formatNumber(currentPVHoursAudit.value, 3)}小时/年</strong><p>原始年发电量 ${formatNumber(currentPVHoursAudit.generation_kWh, 0)}kWh ÷ 原始直流装机容量 ${formatNumber(currentPVHoursAudit.capacity_dc_MWp, 6)}MWp ÷ 1000 = ${formatNumber(currentPVHoursAudit.value, 3)}小时/年。</p><small>${escapeHTML(currentPVHoursAudit.formula)}</small><div class="assumption-sources">${auditSourceLinks}</div></article>`
      : currentPVHoursAudit?.status === "UNKNOWN" ? `<p class="scope-warning"><strong>宜昌演示案例等效小时审计：</strong>${escapeHTML(currentPVHoursAudit.reason)}；因此不能标记为真实值或推导值，原始状态保持Unknown。</p>` : "";
    const strictBoundary = assumptionRun.mode === "STRICT" ? `<p>严格测算不调用案例库建议；年等效利用小时保持数据缺失，相关发电量和经济性结果继续阻断。下方建议仅供查看，必须明确采用后才切换到智能估算并进入模型。</p>` : "";
    panel.innerHTML = `<header><div><p class="eyebrow">缺失参数智能估算 V1</p><h3>${modeLabels[assumptionRun.mode]} · <span class="grade-${assumptionRun.confidenceGrade.toLowerCase()}">${levelLabel(assumptionRun.confidenceGrade)}</span></h3><p class="confidence-reason">${escapeHTML(confidenceReasons[assumptionRun.confidenceGrade])}</p></div><small>严格执行已批准字段政策</small></header><div class="assumption-counts"><span>真实输入 ${counts.realInput}项</span><span>案例库建议 ${counts.benchmarkEstimated}项</span><span>用户确认 ${counts.userConfirmed}项</span><span>情景假设 ${counts.scenarioAssumption}项</span><span>仍缺失 ${counts.unknown}项</span></div><div class="assumption-provenance"><span>【真实数据】</span><span>【公开项目数据】</span><span>【案例库建议】</span><span>【用户确认】</span><span>【情景假设】</span><span>【数据缺失】</span></div>${pvHoursAuditHTML}${scenarioBoundary}${strictBoundary}${cards || `<p>当前没有满足最终政策、样本门槛和回退规则的可建议字段。</p>`}${scenarioRows ? `<div class="table-wrap"><table class="scenario-table"><thead><tr><th>情景</th><th>等效小时</th><th>首年发电量</th><th>首年用能价值</th><th>项目内部收益率</th><th>静态回收期</th></tr></thead><tbody>${scenarioRows}</tbody></table></div>` : ""}`;
    panel.querySelectorAll(".confirm-assumption").forEach((button) => button.addEventListener("click", () => {
      const item = displaySuggestions.find((row) => row.field === button.dataset.field);
      if (!item || item.decision !== "CONFIRM") return;
      confirmedAssumptions.add(item.field);
      retainedUnknownAssumptions.delete(item.field);
      confirmedAssumptionEvidence[item.field] = {
        original_status: "Unknown", adopted_value: item.p50, P25: item.p25, P50: item.p50, P75: item.p75,
        sample_N: item.N, region: item.province || item.region, project_type: item.projectType, size_band: item.sizeBand,
        matching_tier: item.matchingTier, matching_tier_label: item.matchingTierLabel, benchmark_version: item.dataVersion,
        source_case_ids: item.sourceCaseIds, source_ids: item.sourceIds, source_urls: item.sourceUrls,
        evidence_grades: item.evidenceGrades, value_basis: item.valueBasis, confirmed_at: new Date().toISOString()
      };
      syncAssumptionState();
      if (assumptionRun.mode === "STRICT") form.querySelector('input[name="assumptionMode"][value="SMART"]').checked = true;
      calculate();
      showToast("已由用户确认采用案例库P50建议值；原始Unknown与完整来源证据均已保留");
    }));
    panel.querySelectorAll(".keep-unknown-assumption").forEach((button) => button.addEventListener("click", () => {
      confirmedAssumptions.delete(button.dataset.field);
      retainedUnknownAssumptions.add(button.dataset.field);
      delete confirmedAssumptionEvidence[button.dataset.field];
      syncAssumptionState();
      calculate();
      showToast("已保持未知；案例库建议未进入模型");
    }));
    const hoursSource = byId("pvEquivalentHoursSource");
    if (hoursSource) {
      const hoursApplied = assumptionRun.applied.find((row) => row.field === "pv_equivalent_hours");
      const hoursPending = displaySuggestions.find((row) => row.field === "pv_equivalent_hours");
      const curHoursVal = Number(value("pvEquivalentHours"));
      const curRegion = value("region");
      const matchesAdoptedRef = adoptedProvinceRef && Number.isFinite(curHoursVal) && Math.abs(curHoursVal - Number(adoptedProvinceRef.hours)) < 1e-6;
      const isCrossProvinceRef = matchesAdoptedRef && curRegion && curRegion !== adoptedProvinceRef.province;
      hoursSource.className = `field-source-tag${isCrossProvinceRef ? " cross-province-warn" : (matchesAdoptedRef || hoursApplied?.applicationStatus === "USER_CONFIRMED") ? " confirmed" : ""}`;
      hoursSource.textContent = isCrossProvinceRef
        ? `【跨省参考告警】当前 ${formatNumber(adoptedProvinceRef.hours, 2)}小时/年 源自【${adoptedProvinceRef.province}】${adoptedProvinceRef.sourceLabel}，已切换至【${curRegion}】，请核对或更新同省参考`
        : matchesAdoptedRef
          ? `【数据库参考值·已确认｜来源：${adoptedProvinceRef.province} ${adoptedProvinceRef.sourceLabel}】${formatNumber(adoptedProvinceRef.hours, 2)}小时/年`
          : currentDerivedPVHoursEvidence
            ? `【推导值】${formatNumber(currentDerivedPVHoursEvidence.value, 2)}小时/年；可展开查看原始字段与公式`
            : hoursApplied?.applicationStatus === "USER_CONFIRMED"
              ? `【用户确认的案例库估算】${formatNumber(hoursApplied.adoptedValue, 2)}小时/年`
              : assumptionRun.mode === "STRICT" && confirmedAssumptions.has("pv_equivalent_hours")
                ? "【数据缺失】严格测算不消费已确认的案例库建议"
                : retainedUnknownAssumptions.has("pv_equivalent_hours")
                  ? "【数据缺失】已选择保持未知"
                  : hoursPending
                    ? `【案例库建议】发现P50 ${formatNumber(hoursPending.p50, 2)}小时/年，尚未采用`
                    : value("pvEquivalentHours")
                      ? "【真实数据】用户已输入"
                      : "【数据缺失】当前没有满足政策的案例库建议";
    }
    byId("assumptionResultSummary")?.remove();
    byId("resultsRoot")?.insertAdjacentHTML("afterbegin", `<section id="assumptionResultSummary" class="assumption-panel"><p class="eyebrow">本次测算用了什么数据</p><strong>${modeLabels[assumptionRun.mode]} · ${levelLabel(assumptionRun.confidenceGrade)}</strong><p class="confidence-reason">${escapeHTML(confidenceReasons[assumptionRun.confidenceGrade])}</p><div class="assumption-counts"><span>真实输入 ${counts.realInput}项</span><span>案例库建议 ${counts.benchmarkEstimated}项</span><span>用户确认 ${counts.userConfirmed}项</span><span>情景假设 ${counts.scenarioAssumption}项</span><span>仍缺失 ${counts.unknown}项</span></div><small>已填写字段来源为${current.loadedCase?.tags?.includes("REAL") ? "【公开项目数据】" : "【真实数据】"}；案例库建议和情景假设绝不显示为真实数据。</small></section>`);
  }

  function activate(viewName) {
    document.querySelectorAll(".tab,.view").forEach((el) => el.classList.remove("active"));
    document.querySelector(`[data-view="${viewName}"]`)?.classList.add("active");
    byId(viewName)?.classList.add("active");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderLive() {
    const { pv, bess, combo, confidence } = current;
    const hasPv = Number(current.input.roofAreaM2) > 0 || Number(current.input.pvCapacityOverrideMWp) > 0;
    const hasBess = Number(current.input.bessPowerMW) > 0 || Number(current.input.bessEnergyMWh) > 0;
    const comboV5Ready = hasPv && hasBess && current.pv.economicsReady && current.v11?.strict?.readiness?.finance;
    const effectiveStatus = hasPv && !hasBess ? pv.status : hasBess && !hasPv ? (current.v11?.strict?.readiness?.finance ? "PASS" : bess.status) : (comboV5Ready ? "PASS" : combo.status);
    const overall = byId("overallStatus");
    overall.className = `badge ${statusClass(effectiveStatus)}`;
    overall.textContent = statusText(effectiveStatus);
    const percent = confidence.completeness.overall;
    const badge = byId("completenessBadge");
    badge.textContent = `${confidence.level.name || levelLabel(confidence.level.code)} · ${percent}%`;
    badge.className = `badge ${percent >= 80 ? "pass" : percent >= 45 ? "review" : "blocked"}`;
    const c = confidence.completeness;
    byId("dataCompletenessPanel").innerHTML = `<div class="completeness-head"><strong>四维完整度与就绪度</strong><span class="level-chip level-${confidence.level.code.toLowerCase()}">${escapeHTML(confidence.level.name || levelLabel(confidence.level.code))}</span></div><div class="completeness-grid"><div><small>光伏基础输入</small><strong>${c.pv}%</strong></div><div><small>储能基础输入</small><strong>${c.bess}%</strong></div><div><small>严格财务就绪度</small><strong>${c.strict_finance_readiness ?? c.finance}%</strong></div><div><small>证据完整度</small><strong>${confidence.evidence_completeness ?? c.overall}%</strong></div></div><p class="readiness-pills"><span>税前测算：${c.strict_pre_tax_ready ? "已就绪" : "待补参"}</span> · <span>税后测算：${c.strict_after_tax_ready ? "已就绪" : "待补参"}</span> · <span>资本金测算：${c.strict_equity_ready ? "已就绪" : "待补参"}</span></p><p><b>关键缺失：</b>${c.critical_missing.length ? escapeHTML(c.critical_missing.map(localizeUserText).join("、")) : "无"}</p><p><b>当前能力：</b>${escapeHTML(localizeUserText(confidence.level.description))}</p>`;
    byId("liveCards").innerHTML = `
      <div class="metric"><small>光伏装机</small><strong>${gated("pv_capacity", `${formatNumber(pv.capacityMWp, 2)} MWp`)}</strong><em>${escapeHTML(confidenceHint("pv_capacity"))}</em></div>
      <div class="metric"><small>首年发电量</small><strong>${gated("pv_generation", pv.generationKWh === null ? "数据不足·暂无法计算" : `${formatNumber(pv.generationKWh / 10000, 1)} 万kWh`)}</strong><em>${escapeHTML(confidenceHint("pv_generation"))}</em></div>
      <div class="metric"><small>储能额定配置</small><strong>${gated("bess_configuration", `${formatNumber(Number(current.input.bessPowerMW), 2)} MW / ${formatNumber(Number(current.input.bessEnergyMWh), 2)} MWh`)}</strong><em>${escapeHTML(confidenceHint("bess_configuration"))}</em></div>
      <div class="metric"><small>${hasPv && !hasBess ? "光伏经济性" : hasBess && !hasPv ? "储能经济性" : "光储组合经济性"}</small><strong>${hasPv && !hasBess ? gated("pv_economics", formatMoney(pv.investmentYuan)) : hasBess && !hasPv ? gated("bess_economics", formatMoney(current.v11?.strictInput?.capex_total_yuan ?? bess.investmentYuan)) : gated("combo_economics", formatMoney(combo.investmentYuan))}</strong><em>${escapeHTML(confidenceHint(hasPv && !hasBess ? "pv_economics" : hasBess && !hasPv ? "bess_economics" : "combo_economics"))}</em></div>`;
  }

  function resultMetric(key, label, value, hint = "", options = {}) {
    const confidence = confidenceMetric(key);
    const status = options.confidence || confidence.status;
    return { key, label, value: status === "UNAVAILABLE" ? "数据不足·暂无法计算" : value, hint: localizeUserText(options.preferHint ? hint : confidence.reason || hint), confidence: status };
  }

  function resultCard(title, eyebrow, status, metrics, note) {
    return `<article class="result-card panel"><div class="card-head"><div><small>${escapeHTML(eyebrow)}</small><h3>${escapeHTML(title)}</h3></div><span class="badge ${statusClass(status)}">${statusText(status)}</span></div><div class="result-metrics">${metrics.map((metric) => `<div><small>${escapeHTML(metric.label)}</small><span class="confidence-tag ${confidenceClass(metric.confidence)}">${confidenceText(metric.confidence)}</span><strong>${escapeHTML(metric.value)}</strong>${metric.hint ? `<span>${escapeHTML(metric.hint)}</span>` : ""}</div>`).join("")}</div><p class="model-note">${escapeHTML(localizeUserText(note))}</p></article>`;
  }

  function computeV5ComboSummary(pvObj = current.pv, v11Strict = current.v11?.strict, v11In = current.v11?.strictInput, inputObj = current.input) {
    if (!pvObj?.economicsReady || !v11Strict?.readiness?.finance || !v11In) return null;
    const pvYears = Math.max(1, Math.floor(Number(inputObj.pvLifeYears) || 25));
    const bessYears = Math.max(1, Math.floor(Number(v11In.operating_years) || Number(inputObj.bessLifeYears) || 10));
    const totalYears = Math.max(pvYears, bessYears);
    const pvCapex = Number(pvObj.investmentYuan) || 0;
    const bessCapex = Number(v11In.capex_total_yuan) || 0;
    const totalCapex = pvCapex + bessCapex;
    const deg = Number(inputObj.pvDegradation) || 0;
    const selfUse = Number(inputObj.pvSelfUseRatio) || 0;
    const retail = Number(inputObj.retailTariff) || 0;
    const expT = Number(inputObj.exportTariff) || 0;
    const pvOpex = Number(pvObj.capacityMWp) * 1e6 * (Number(inputObj.pvOpexYuanPerWYear) || 0);
    const otherOpex = (Number(form.elements.otherAnnualOpexWanYuan?.value) || 0) * 10000;
    const cfs = [-totalCapex];
    for (let y = 0; y < totalYears; y++) {
      const pNet = y < pvYears
        ? (pvObj.generationKWh * ((1 - deg) ** y)) * (selfUse * retail + (1 - selfUse) * expT) - pvOpex
        : 0;
      const bRow = v11Strict.energy_schedule[y];
      const bNet = bRow ? Number(bRow.project_pre_tax_cashflow_yuan) : 0;
      cfs.push(pNet + bNet - otherOpex);
    }
    const disc = Number(inputObj.discountRate);
    const hasDisc = Number.isFinite(disc) && inputObj.discountRate !== "";
    return {
      investmentYuan: totalCapex,
      year1NetCash: cfs[1] ?? null,
      cashflows: cfs,
      irr: Model.irr(cfs),
      npv: hasDisc ? Model.npv(disc, cfs) : null,
      staticPayback: Model.payback(cfs),
      dynamicPayback: hasDisc ? Model.payback(cfs, disc) : null,
      combinedUseKWh: (pvObj.selfUseKWh || 0) + ((v11Strict.metrics?.year1_discharge_MWh || 0) * 1000),
      status: "PASS"
    };
  }

  function sensitivityRows() {
    const base = current.input;
    const hasPv = Number(base.roofAreaM2) > 0 || Number(base.pvCapacityOverrideMWp) > 0;
    const hasBess = Number(base.bessPowerMW) > 0 || Number(base.bessEnergyMWh) > 0;
    const engineOpts = { mode: current.assumption?.mode || "STRICT", confirmedFields: [...confirmedAssumptions], excludedCaseId: loadedCaseId };

    // Always run via AssumptionEngine so pvEquivalentHours is honored (never silently reverting to frozen region default!)
    const runPVOrCombo = (changes) => {
      const nextInput = { ...base, ...changes };
      const run = AssumptionEngine.calculate(Model, AssumptionData, nextInput, engineOpts);
      return hasPv && hasBess ? run.combo : run.pv;
    };

    if (hasPv && hasBess && current.combo.economicsReady) {
      const scenarios = [
        ["总投资 -10%", { pvCapexYuanPerW: current.pv.capexYuanPerW * 0.9, bessCapexYuanPerWh: current.bess.capexYuanPerWh * 0.9 }],
        ["总投资 +10%", { pvCapexYuanPerW: current.pv.capexYuanPerW * 1.1, bessCapexYuanPerWh: current.bess.capexYuanPerWh * 1.1 }],
        ["基准情景", {}],
        ["电价及价差 +15%", { retailTariff: Number(base.retailTariff) * 1.15, peakTariff: Number(base.valleyTariff) + (Number(base.peakTariff) - Number(base.valleyTariff)) * 1.15, sharpTariff: Number(base.flatTariff) + (Number(base.sharpTariff) - Number(base.flatTariff)) * 1.15 }],
        ["电价及价差 -15%", { retailTariff: Number(base.retailTariff) * 0.85, peakTariff: Number(base.valleyTariff) + (Number(base.peakTariff) - Number(base.valleyTariff)) * 0.85, sharpTariff: Number(base.flatTariff) + (Number(base.sharpTariff) - Number(base.flatTariff)) * 0.85 }],
        ["等效利用小时 +10%", { pvEquivalentHours: Number(base.pvEquivalentHours) * 1.1 }],
        ["等效利用小时 -10%", { pvEquivalentHours: Number(base.pvEquivalentHours) * 0.9 }]
      ];
      return scenarios.map(([name, changes]) => ({ name, result: runPVOrCombo(changes), basis: "光储组合（含确认利用小时）" }));
    }
    if (hasPv && hasBess && current.pv.economicsReady && current.v11?.strict?.readiness?.finance) {
      const sIn = current.v11.strictInput;
      const scaleSpread = (f) => ({
        valley: sIn.tariff_prices.valley,
        flat: sIn.tariff_prices.flat,
        peak: sIn.tariff_prices.peak !== null ? sIn.tariff_prices.valley + (sIn.tariff_prices.peak - sIn.tariff_prices.valley) * f : null,
        sharp: sIn.tariff_prices.sharp !== null && sIn.tariff_prices.flat !== null ? sIn.tariff_prices.flat + (sIn.tariff_prices.sharp - sIn.tariff_prices.flat) * f : sIn.tariff_prices.sharp
      });
      const runComboV5 = (pvPatch, bessPatch) => {
        const nextPvIn = { ...base, ...pvPatch };
        const nextPv = AssumptionEngine.calculate(Model, AssumptionData, nextPvIn, engineOpts).pv;
        const nextBessIn = { ...sIn, ...bessPatch };
        const nextBess = BESSV11.calculateFixedScheme(nextBessIn);
        return computeV5ComboSummary(nextPv, nextBess, nextBessIn, nextPvIn);
      };
      return [
        ["总投资 -10%", { pvCapexYuanPerW: current.pv.capexYuanPerW * 0.9 }, { capex_total_yuan: sIn.capex_total_yuan * 0.9 }],
        ["总投资 +10%", { pvCapexYuanPerW: current.pv.capexYuanPerW * 1.1 }, { capex_total_yuan: sIn.capex_total_yuan * 1.1 }],
        ["基准情景", {}, {}],
        ["电价及价差 +15%", { retailTariff: Number(base.retailTariff) * 1.15 }, { tariff_prices: scaleSpread(1.15) }],
        ["电价及价差 -15%", { retailTariff: Number(base.retailTariff) * 0.85 }, { tariff_prices: scaleSpread(0.85) }],
        ["等效利用小时 +10%", { pvEquivalentHours: Number(base.pvEquivalentHours) * 1.1 }, {}],
        ["等效利用小时 -10%", { pvEquivalentHours: Number(base.pvEquivalentHours) * 0.9 }, {}]
      ].map(([name, pvPatch, bessPatch]) => ({ name, result: runComboV5(pvPatch, bessPatch), basis: "光储联合税前独立现金流（PV V1.2 + 储能 V1.1）" }));
    }
    if (hasPv && current.pv.economicsReady) {
      const scenarios = [
        ["光伏投资 -10%", { pvCapexYuanPerW: current.pv.capexYuanPerW * 0.9 }],
        ["光伏投资 +10%", { pvCapexYuanPerW: current.pv.capexYuanPerW * 1.1 }],
        ["基准情景", {}],
        ["购电/上网电价 +10%", { retailTariff: Number(base.retailTariff) * 1.1, exportTariff: Number(base.exportTariff) * 1.1 }],
        ["购电/上网电价 -10%", { retailTariff: Number(base.retailTariff) * 0.9, exportTariff: Number(base.exportTariff) * 0.9 }],
        ["利用小时 +10%", { pvEquivalentHours: Number(base.pvEquivalentHours) * 1.1 }],
        ["利用小时 -10%", { pvEquivalentHours: Number(base.pvEquivalentHours) * 0.9 }],
        ["自用比例 +10百分点", { pvSelfUseRatio: Math.min(1, Number(base.pvSelfUseRatio) + 0.1) }],
        ["自用比例 -10百分点", { pvSelfUseRatio: Math.max(0, Number(base.pvSelfUseRatio) - 0.1) }]
      ];
      return scenarios.map(([name, changes]) => ({ name, result: runPVOrCombo(changes), basis: "光伏独立测算（含确认利用小时）" }));
    }
    if (hasBess && current.v11?.strict?.readiness?.finance) {
      const sIn = current.v11.strictInput;
      const runBess = (patch) => {
        const res = BESSV11.calculateFixedScheme({ ...sIn, ...patch });
        return {
          investmentYuan: patch.capex_total_yuan ?? sIn.capex_total_yuan,
          irr: res.metrics.project_pre_tax_irr,
          npv: res.metrics.project_npv_yuan,
          staticPayback: res.metrics.project_static_payback_years,
          status: res.status
        };
      };
      const scaleSpread = (f) => ({
        valley: sIn.tariff_prices.valley,
        flat: sIn.tariff_prices.flat,
        peak: sIn.tariff_prices.valley + (sIn.tariff_prices.peak - sIn.tariff_prices.valley) * f,
        sharp: sIn.tariff_prices.sharp !== null && sIn.tariff_prices.flat !== null ? sIn.tariff_prices.flat + (sIn.tariff_prices.sharp - sIn.tariff_prices.flat) * f : sIn.tariff_prices.sharp
      });
      return [
        ["储能投资 -10%", { capex_total_yuan: sIn.capex_total_yuan * 0.9 }],
        ["储能投资 +10%", { capex_total_yuan: sIn.capex_total_yuan * 1.1 }],
        ["基准情景", {}],
        ["峰谷价差 +15%", { tariff_prices: scaleSpread(1.15) }],
        ["峰谷价差 -15%", { tariff_prices: scaleSpread(0.85) }],
        ["年循环次数 +10%", { annual_efc: sIn.annual_efc * 1.1 }],
        ["年循环次数 -10%", { annual_efc: sIn.annual_efc * 0.9 }]
      ].map(([name, patch]) => ({ name, result: runBess(patch), basis: "储能V1.1税前固定方案" }));
    }
    return [];
  }

  const formatPercent2 = (number) => number === null || number === undefined || !Number.isFinite(number) ? "数据不足·暂无法计算" : `${formatNumber(number * 100, 2)}%`;
  const formatYears2 = (number) => number === null || number === undefined || !Number.isFinite(number) ? "数据不足·暂无法计算" : `${formatNumber(number, 2)}年`;
  const v11Metric = (label, value, note = "") => `<div><small>${escapeHTML(label)}</small><strong>${escapeHTML(value)}</strong>${note ? `<span>${escapeHTML(note)}</span>` : ""}</div>`;

  function hubeiPublicComparisonHTML(diagnostic = current?.v11?.diagnostic) {
    if (!diagnostic) return "";
    const metrics = diagnostic.metrics;
    const rows = [
      ["项目内部收益率", formatPercent2(metrics.project_pre_tax_irr), "5.83%（税后）", `${formatNumber((metrics.project_pre_tax_irr - .0583) * 100, 2)}个百分点`, `${formatNumber((metrics.project_pre_tax_irr / .0583 - 1) * 100, 2)}%`],
      ["项目静态回收期", formatYears2(metrics.project_static_payback_years), "8.34年（税后口径）", `${formatNumber(metrics.project_static_payback_years - 8.34, 2)}年`, `${formatNumber((metrics.project_static_payback_years / 8.34 - 1) * 100, 2)}%`],
      ["股权内部收益率", formatPercent2(metrics.equity_pre_tax_irr), "10.85%（税后）", `${formatNumber((metrics.equity_pre_tax_irr - .1085) * 100, 2)}个百分点`, `${formatNumber((metrics.equity_pre_tax_irr / .1085 - 1) * 100, 2)}%`],
      ["股权静态回收期", formatYears2(metrics.equity_static_payback_years), "9.43年（税后口径）", `${formatNumber(metrics.equity_static_payback_years - 9.43, 2)}年`, `${formatNumber((metrics.equity_static_payback_years / 9.43 - 1) * 100, 2)}%`]
    ];
    return `<section class="v11-public-comparison"><h4>湖北1MW/2MWh公开案例对照</h4><p>公开指标来源：用户提供的公开案例基准；原始报告URL尚未取得，证据边界保持“待补充”。</p><div class="table-wrap"><table><thead><tr><th>指标</th><th>V1.1税前诊断值</th><th>公开值</th><th>绝对差</th><th>相对差</th></tr></thead><tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHTML(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div><p class="scope-warning">${escapeHTML(PUBLIC_COMPARISON_WARNING)}</p></section>`;
  }

  function renderV11ModeA() {
    const { strict, diagnostic, hubeiBenchmark, optimization } = current.v11;
    const strictMetrics = strict.metrics;
    const strictBlockers = strict.audits.filter((item) => item.status === "BLOCKED");
    const strictFinancial = strict.readiness.finance;
    const strictPane = `<article class="v11-pane strict"><span class="pane-kicker">严格证据结果</span><h3>仅使用已确认输入</h3><p>不补充充放电路径，不把“元/Wh”自动解释成年度运维费。证据不足的财务指标保持“数据不足·暂无法计算”。</p><div class="v11-metrics">${v11Metric("首年充电量", strictMetrics.year1_charge_MWh === null ? "数据不足·暂无法计算" : `${formatNumber(strictMetrics.year1_charge_MWh, 3)} MWh`)}${v11Metric("首年放电量", strictMetrics.year1_discharge_MWh === null ? "数据不足·暂无法计算" : `${formatNumber(strictMetrics.year1_discharge_MWh, 3)} MWh`)}${v11Metric("首年套利毛收益", strictFinancial ? formatMoney(strictMetrics.year1_gross_arbitrage_yuan) : "数据不足·暂无法计算")}${v11Metric("项目税前IRR（内部收益率）", strictFinancial ? formatPercent2(strictMetrics.project_pre_tax_irr) : "数据不足·暂无法计算")}${v11Metric("资本金税前IRR", strict.readiness.equity ? formatPercent2(strictMetrics.equity_pre_tax_irr) : "数据不足·暂无法计算")}${v11Metric("净现值 / 动态回收期", strict.readiness.npv ? `${formatMoney(strictMetrics.project_npv_yuan)} / ${formatYears2(strictMetrics.project_dynamic_payback_years)}` : "数据不足·暂无法计算")}</div><h4>当前阻断证据</h4><ul class="v11-blockers">${strictBlockers.length ? strictBlockers.map((item) => `<li>${escapeHTML(item.detail)}</li>`).join("") : "<li>没有严格证据阻断项。</li>"}</ul></article>`;
    const diagnosticPane = diagnostic ? `<article class="v11-pane diagnostic"><span class="pane-kicker">诊断场景</span><h3>税前诊断值</h3><span class="v11-tax-label">不是税后结果，不是同口径精度验证</span><p>该区域只用于解释模型如何消费显式假设；不覆盖严格证据结果。</p><h4>新增假设</h4><ul class="v11-assumptions"><li>50% EFC谷充峰放</li><li>50% EFC平充尖放</li><li>0.027元/Wh按年度OPEX解释</li></ul><div class="v11-metrics">${v11Metric("首年套利毛收益｜税前诊断", formatMoney(diagnostic.metrics.year1_gross_arbitrage_yuan), `${formatNumber(diagnostic.metrics.year1_gross_arbitrage_yuan, 2)}元`)}${v11Metric("首年税前经营现金流", formatMoney(diagnostic.energy_schedule[0]?.project_pre_tax_cashflow_yuan), `${formatNumber(diagnostic.energy_schedule[0]?.project_pre_tax_cashflow_yuan, 2)}元`)}${v11Metric("项目内部收益率｜税前诊断", formatPercent2(diagnostic.metrics.project_pre_tax_irr))}${v11Metric("股权内部收益率｜税前诊断", formatPercent2(diagnostic.metrics.equity_pre_tax_irr))}${v11Metric("项目静态回收期｜税前诊断", formatYears2(diagnostic.metrics.project_static_payback_years))}${v11Metric("股权静态回收期｜税前诊断", formatYears2(diagnostic.metrics.equity_static_payback_years))}${v11Metric("项目净现值", "数据不足·暂无法计算", "缺少折现率")}${v11Metric("动态回收期", "数据不足·暂无法计算", "缺少折现率")}</div>${hubeiPublicComparisonHTML(diagnostic)}</article>` : `<article class="v11-pane diagnostic"><span class="pane-kicker">诊断场景</span><h3>未启用额外假设</h3><p>仅湖北1MW/2MWh回测案例展示经设计评审确认的税前诊断情景；其他项目均严格按您的实际输入计算。</p></article>`;
    const modeBText = optimization.optimal_power_MW === null && optimization.optimal_dispatch === null ? "最优容量与最优调度：需15分钟负荷曲线（暂不可计算）" : "";
    return `<section class="panel v11-mode-a"><div class="section-title"><div><span>储能模型V1.1</span><h2>固定方案经济性复算（Mode A）</h2></div><span class="badge ${hubeiBenchmark ? "review" : statusClass(strict.status)}">${hubeiBenchmark ? "需要复核" : statusLabel(strict.status)}</span></div><p class="v11-boundary">${escapeHTML(MODE_A_BOUNDARY)}</p><div class="v11-split">${strictPane}${diagnosticPane}</div><p class="model-note">${escapeHTML(modeBText)}；缺少15分钟负荷曲线不影响已明确配置的固定储能方案复算。</p></section>`;
  }

  function renderResults() {
    const { pv, bess, combo, v11 } = current;
    const actions = Model.nextActions(combo);
    const hasPv = Number(current.input.roofAreaM2) > 0 || Number(current.input.pvCapacityOverrideMWp) > 0;
    const hasBess = Number(current.input.bessPowerMW) > 0 || Number(current.input.bessEnergyMWh) > 0;
    const v5Combo = hasPv && hasBess && !combo.economicsReady ? computeV5ComboSummary() : null;
    const activeCombo = v5Combo || combo;
    const cashflow = hasPv && hasBess
      ? (activeCombo.cashflows.length ? activeCombo.cashflows : [])
      : hasPv
        ? (pv.cashflows.length ? pv.cashflows : [])
        : hasBess
          ? (v11?.strict?.cashflows?.project_pre_tax?.length ? v11.strict.cashflows.project_pre_tax : bess.cashflows)
          : [];
    const maxAbs = Math.max(1, ...cashflow.map((v) => Math.abs(v)));
    const bars = cashflow.slice(0, 41).map((value, year) => `<div class="cashflow-col" title="第${year}年 ${formatMoney(value)}"><div class="cashflow-bar ${value < 0 ? "negative" : "positive"}" style="height:${Math.max(3, Math.abs(value) / maxAbs * 110)}px"></div><small>${year}</small></div>`).join("");
    const scenarios = sensitivityRows();
    const directCapacity = Number(current.rawInput.pvCapacityOverrideMWp) > 0;
    const directStaticInvestment = Number(current.canonicalRecord?.normalized?.pv_capex_total_yuan) > 0;
    const generationBasis = pv.generationBasis;
    const generationBasisHTML = generationBasis ? `<section class="panel generation-basis-card"><div class="section-title"><div><span>光伏发电量模型V1.2</span><h2>计算依据</h2></div><span class="badge ${pv.generationKWh === null ? "blocked" : "pass"}">${pv.generationKWh === null ? "数据不足" : "依据已确认"}</span></div><div class="case-fields"><div><dt>年等效利用小时</dt><dd>${generationBasis.equivalentHours ? `${formatNumber(generationBasis.equivalentHours, 3)}小时/年` : "数据缺失/待获取"}</dd></div><div><dt>来源</dt><dd>${escapeHTML(generationBasis.sourceLabel || "来源待补充")}</dd></div><div><dt>类型</dt><dd>${generationBasis.hoursType === "NET" ? "净等效利用小时" : generationBasis.hoursType === "GROSS" ? "毛等效利用小时" : "口径待确认"}</dd></div><div><dt>统计口径</dt><dd>${generationBasis.periodBasis === "AVERAGE_ANNUAL" ? "多年平均年度" : "来源披露参考年度"}</dd></div><div><dt>计算公式</dt><dd>${escapeHTML(generationBasis.formula || "—")}</dd></div><div><dt>证据等级</dt><dd>${escapeHTML(generationBasis.evidenceGrade || "待复核")}</dd></div></div><p class="model-note">净等效利用小时已包含系统损失，不再重复乘系统、逆变、线路或可利用率效率。</p></section>` : `<section class="panel generation-basis-card"><div class="section-title"><div><span>光伏发电量模型V1.2</span><h2>计算依据</h2></div><span class="badge blocked">数据不足</span></div><p>尚未提供年等效利用小时，系统不会静默使用全国默认小时；可在下方参考全国资源库/同省案例或切换智能估算确认采用。</p></section>`;
    const heroStatus = hasPv && !hasBess ? pv.status : hasBess && !hasPv ? (v11?.strict?.readiness?.finance ? "PASS" : bess.status) : activeCombo.status;
    byId("resultsRoot").innerHTML = `
      <div class="result-hero panel"><div><p class="eyebrow">项目初筛结果 · ${escapeHTML(current.confidence.level.name || "")}</p><h2>${escapeHTML(localizeUserText(current.input.projectName || "未命名项目"))}</h2><p>${escapeHTML(current.input.region || "地区待选择")} · ${escapeHTML(current.input.industry || "行业待补充")} · 发电量模型 ${displayGenerationVersion()}</p></div><div class="decision ${statusClass(heroStatus)}"><small>当前状态</small><strong>${statusText(heroStatus)}</strong></div></div>
      ${hasPv ? generationBasisHTML : ""}
      <div class="result-grid">
        ${resultCard("光伏经济性测算", "光伏模型V1（简化税后口径）", pv.status, [
          resultMetric("pv_capacity", directCapacity ? "光伏直流装机容量" : "建议装机容量（P50）", `${formatNumber(pv.capacityMWp, 4)} MWp`, directCapacity ? "项目资料直接输入" : `${formatNumber(pv.capacityLowMWp, 2)}–${formatNumber(pv.capacityHighMWp, 2)} MWp 情景带`, directCapacity ? { confidence: "VERIFIED", preferHint: true } : {}),
          resultMetric("pv_generation", generationBasis?.periodBasis === "AVERAGE_ANNUAL" ? "多年平均年发电量" : "首年/参考年发电量", pv.generationKWh === null ? "—" : `${formatNumber(pv.generationKWh / 10000, 2)} 万kWh`, generationBasis ? `${generationBasis.hoursType === "NET" ? "净" : "毛"}等效利用小时` : "缺少可信利用小时"),
          resultMetric("pv_investment", directStaticInvestment ? "光伏静态初始投资" : "光伏初始投资（CAPEX）", formatMoney(pv.investmentYuan), directStaticInvestment ? `来源直接提供；动态总投资${formatMoney(Number(current.canonicalRecord.normalized.pv_capex_dynamic_total_yuan))}独立保存` : `${formatNumber(pv.capexYuanPerW, 3)} 元/W`, directStaticInvestment ? { confidence: "VERIFIED", preferHint: true } : {}),
          resultMetric("pv_generation", "首年售电/节电毛收入", formatMoney(pv.year1GrossValue), pv.partialEconomicsBasis || "自发自用节电价值 + 余电上网价值", { preferHint: true }),
          resultMetric("pv_economics", "首年税前经营现金流", formatMoney(pv.year1PreTaxOperatingCash ?? pv.year1NetCash), "毛收入减年度运维（OPEX）", { preferHint: true }),
          resultMetric("pv_economics", "简化项目IRR（内部收益率）", formatPercent(pv.irr), `净现值（NPV）${formatMoney(pv.npv)}（详见下方独立财务复算）`, { preferHint: true }),
          resultMetric("pv_economics", "静态投资回收期", formatPaybackFor(pv.staticPayback, pv), `动态回收期 ${formatPaybackFor(pv.dynamicPayback, pv)}`, { preferHint: true })
        ], "光伏模块独立测算，不受储能参数缺失阻断；完整税费与融资口径请查看下方独立财务复算。")}
        ${resultCard("储能固定方案测算", "储能模型V1 / V1.1（BESS）", v11?.strict?.readiness?.finance ? "PASS" : bess.status, [
          resultMetric("bess_configuration", "额定功率 / 容量", `${formatNumber(Number(current.input.bessPowerMW), 2)} MW / ${formatNumber(Number(current.input.bessEnergyMWh), 2)} MWh`, `${formatNumber(bess.durationHours)} 小时`),
          resultMetric("bess_economics", "首年峰谷套利毛收益", formatMoney(v11?.strict?.metrics?.year1_gross_arbitrage_yuan ?? bess.year1GrossArbitrage), `年放电 ${formatNumber(v11?.strict?.metrics?.year1_discharge_MWh ?? bess.annualDischargeMWh, 1)} MWh`, { preferHint: true }),
          resultMetric("bess_investment", "储能初始投资（CAPEX）", formatMoney(v11?.strictInput?.capex_total_yuan ?? bess.investmentYuan), `${formatNumber(bess.capexYuanPerWh, 3)} 元/Wh`, { preferHint: true }),
          resultMetric("bess_economics", "储能项目IRR（内部收益率）", formatPercent(v11?.strict?.metrics?.project_pre_tax_irr ?? bess.irr), `资本金IRR ${formatPercent(v11?.strict?.metrics?.equity_pre_tax_irr ?? bess.equityIRR)}`, { preferHint: true }),
          resultMetric("bess_economics", "储能静态回收期", formatPaybackFor(v11?.strict?.metrics?.project_static_payback_years ?? bess.staticPayback, v11?.strict?.readiness?.finance ? null : bess), `动态 ${formatPaybackFor(v11?.strict?.metrics?.project_dynamic_payback_years ?? bess.dynamicPayback, v11?.strict?.readiness?.finance ? null : bess)}`, { preferHint: true }),
          resultMetric("bess_optimal_capacity", "容量优化（Mode B）", "需15分钟负荷曲线", "固定方案复算不受此项阻断")
        ], bess.sizingConclusion)}
        ${resultCard("光储联合合并", v5Combo ? "独立税前现金流合并（PV V1.2 + 储能 V1.1）" : "独立现金流合并（防重复计价）", activeCombo.status, [
          resultMetric("combo_economics", "光储总投资", formatMoney(activeCombo.investmentYuan), "光伏与储能投资合计", { preferHint: true }),
          resultMetric("combo_economics", "首年净现金流", formatMoney(activeCombo.year1NetCash), v5Combo ? "全投资税前经营净现金流" : "简化税后非融资口径", { preferHint: true }),
          resultMetric("combo_economics", "组合IRR（内部收益率）", formatPercent(activeCombo.irr), `净现值（NPV）${formatMoney(activeCombo.npv)}`, { preferHint: true }),
          resultMetric("combo_economics", "组合静态回收期", formatPaybackFor(activeCombo.staticPayback, activeCombo), `动态 ${formatPaybackFor(activeCombo.dynamicPayback, activeCombo)}`, { preferHint: true }),
          resultMetric("combo_economics", "组合年消纳电量", activeCombo.combinedUseKWh === null ? "—" : `${formatNumber(activeCombo.combinedUseKWh / 10000, 1)} 万kWh`, "已校核不超过企业年用电量", { preferHint: true })
        ], "光储组合基于独立能源边界合并现金流，不包含15分钟级联合优化调度。")}
      </div>
      ${hasBess ? renderV11ModeA() : ""}
      <div class="analysis-grid">
        <section class="panel analysis-panel"><div class="section-title"><div><span>现金流</span><h2>逐年现金流柱图</h2></div><small>${cashflow.length ? `第0–${cashflow.length - 1}年` : "待补齐经济性参数"}</small></div>${cashflow.length ? `<div class="cashflow-chart">${bars}</div>` : `<div class="empty-inline">补齐基础投资与电价参数后自动生成逐年现金流。</div>`}</section>
        <section class="panel analysis-panel"><div class="section-title"><div><span>下一步</span><h2>商务跟进建议</h2></div></div><ol class="action-list">${actions.map((item) => `<li>${escapeHTML(localizeUserText(item))}</li>`).join("")}</ol></section>
      </div>
      <section class="panel analysis-panel sensitivity"><div class="section-title"><div><span>Δ</span><h2>敏感性分析</h2></div><small>${scenarios[0]?.basis || "基于当前有效输入（含确认利用小时）"}</small></div>${scenarios.length ? `<div class="table-wrap"><table><thead><tr><th>敏感性情景</th><th>项目投资</th><th>IRR（内部收益率）</th><th>NPV（净现值）</th><th>静态回收期</th><th>状态</th></tr></thead><tbody>${scenarios.map(({ name, result }) => `<tr><td>${escapeHTML(name)}</td><td>${formatMoney(result.investmentYuan)}</td><td>${formatPercent(result.irr)}</td><td>${formatMoney(result.npv)}</td><td>${formatPaybackFor(result.staticPayback, result)}</td><td><span class="badge ${statusClass(result.status)}">${statusText(result.status)}</span></td></tr>`).join("")}</tbody></table></div>` : `<div class="empty-inline">光伏或储能任一模块经济性就绪后自动生成敏感性分析表。</div>`}</section>`;
  }

  function auditGroup(title, model, items) {
    return `<section class="panel audit-panel"><div class="section-title"><div><span>${escapeHTML(model)}</span><h2>${escapeHTML(title)}</h2></div><span class="badge ${statusClass(Model.worstStatus(items))}">${statusText(Model.worstStatus(items))}</span></div><div class="audit-list">${items.map((item) => `<div class="audit-row"><span class="audit-icon ${statusClass(item.status)}">${item.status === "PASS" ? "✓" : item.status === "REVIEW" ? "!" : "×"}</span><div><strong>${escapeHTML(localizeUserText(item.label))}</strong><p>${escapeHTML(localizeUserText(item.detail))}</p></div><span class="badge ${statusClass(item.status)}">${statusText(item.status)}</span></div>`).join("")}</div></section>`;
  }

  function v11AuditGroup(title, tone, items, note) {
    const order = { PASS: 0, REVIEW: 1, UNAVAILABLE: 2, BLOCKED: 3 };
    const worst = items.reduce((result, item) => order[item.status] > order[result] ? item.status : result, "PASS");
    return `<section class="panel audit-panel v11-pane ${tone}"><div class="section-title"><div><span>储能模型V1.1</span><h2>${escapeHTML(title)}</h2></div><span class="badge ${statusClass(worst)}">${statusLabel(worst)}</span></div><p>${escapeHTML(note)}</p><div class="audit-list">${items.map((item) => `<div class="audit-row"><span class="audit-icon ${statusClass(item.status)}">${item.status === "PASS" ? "✓" : item.status === "REVIEW" ? "!" : "×"}</span><div><strong>${escapeHTML(item.id)}</strong><p>${escapeHTML(item.detail)}</p><small>${escapeHTML(item.category)}</small></div><span class="badge ${statusClass(item.status)}">${statusLabel(item.status)}</span></div>`).join("")}</div></section>`;
  }

  function renderAudit() {
    const { pv, bess, combo } = current;
    const all = [...pv.audit, ...bess.audit, ...combo.audit];
    const blocks = all.filter((item) => item.status === "BLOCKED").length;
    const reviews = all.filter((item) => item.status === "REVIEW").length;
    const diagnosticAudit = current.v11.diagnostic ? v11AuditGroup("诊断场景审计｜税前诊断值", "diagnostic", current.v11.diagnostic.audits, "仅审计三项显式诊断假设，不与严格证据结果合并，也不构成同口径精度验证。") : "";
    byId("auditRoot").innerHTML = `<div class="audit-summary panel"><div><p class="eyebrow">自动计算审计</p><h2>${blocks ? `${blocks}项阻断` : "没有阻断项"}</h2><p>${reviews}项需要人工复核。被阻断的结果不能用于客户承诺或投资决策。</p></div><button class="primary" id="auditBackBtn">返回修改输入</button></div><div class="audit-grid">${auditGroup("光伏审计", "光伏", pv.audit)}${auditGroup("储能审计", "储能V1历史基线", bess.audit)}${auditGroup("组合审计", "光伏+储能", combo.audit)}</div><div class="v11-audit-grid"><p class="v11-boundary">${escapeHTML(MODE_A_BOUNDARY)}</p><div class="v11-split">${v11AuditGroup("严格证据结果审计", "strict", current.v11.strict.audits, "只使用已确认输入；证据不足继续阻断相关财务输出。")} ${diagnosticAudit}</div></div>`;
    byId("auditBackBtn").addEventListener("click", () => activate("input"));
  }

  const unknown = (value) => value === "Unknown" || value === null || value === undefined || value === "";
  const caseValue = (value, unit = "") => unknown(value) ? "数据缺失·待获取" : `${formatNumber(Number(value), 3)}${unit}`;
  const caseById = (caseId) => CaseLibrary.cases.find((entry) => entry.case_id === caseId) || null;

  function rawToModelInput(raw = {}) {
    const percentKeys = ["pvSelfUseRatio", "pvDegradation", "bessDod", "bessRoundTripEfficiency", "bessDegradation", "bessOpexRatio", "discountRate", "incomeTaxRate", "debtShare", "debtInterestRate"];
    return Object.fromEntries(Object.entries(raw).map(([key, val]) => [key, percentKeys.includes(key) && val !== "" ? Number(val) / 100 : val]));
  }

  const STORAGE_FORM_MAPPING = {
    project_type: "projectType", city: "city", roof_type: "roofType", roof_area_gross_m2: "roofAreaGrossM2", roof_area_m2: "roofAreaDisclosedM2",
    capacity_ac_MW: "pvCapacityAcMW", dc_ac_ratio: "pvDcAcRatio", grid_export_mode: "pvGridExportMode", annual_generation_actual_kWh: "pvActualGenerationKWh",
    annual_generation_design_kWh: "pvDesignGenerationKWh", annual_generation_year: "pvGenerationYear",
    bess_connection_voltage_kV: "bessConnectionVoltageKV", bess_connection_position: "bessConnectionPosition",
    bess_system_count: "bessSystemCount", bess_unit_spec: "bessUnitSpec", bess_c_rate: "bessCRate",
    bess_annual_charge_energy_MWh: "bessAnnualChargeMWh", bess_annual_discharge_energy_MWh: "bessAnnualDischargeMWh",
    bess_energy_metering_boundary: "bessMeteringBoundary", bess_efc_per_year: "bessEfcPerYear",
    bess_cycles_per_day: "bessCyclesPerDayRaw", bess_cycle_strategy: "bessCycleStrategy", bess_operating_days: "bessOperatingDaysRaw",
    bess_charge_tariff_path: "bessChargeTariffPath", bess_discharge_tariff_path: "bessDischargeTariffPath",
    bess_charge_efficiency: "bessChargeEfficiency", bess_discharge_efficiency: "bessDischargeEfficiency",
    bess_degradation_first_year: "bessFirstYearDegradation", bess_degradation_later_year: "bessLaterYearDegradation",
    bess_soh_curve: "bessSohCurve", pv_capex_total_yuan: "pvStaticInvestmentWanYuan", pv_capex_dynamic_total_yuan: "pvDynamicTotalInvestmentWanYuan", capex_original_value: "capexOriginalValue", capex_original_unit: "capexOriginalUnit",
    capex_domain: "capexDomain", capex_scope: "capexScope", bess_opex_fixed_yuan_year: "bessOpexFixedYuanYear",
    bess_opex_yuan_Wh_year: "bessOpexYuanWhYear", bess_opex_original_basis: "bessOpexOriginalBasis",
    equity_share: "equityShare", repayment_method: "repaymentMethod"
  };
  const PERCENT_STORAGE_FIELDS = new Set(["bess_charge_efficiency", "bess_discharge_efficiency", "bess_degradation_first_year", "bess_degradation_later_year", "equity_share"]);

  function applyCanonicalToStorage(record) {
    if (!record?.normalized) return;
    Object.entries(STORAGE_FORM_MAPPING).forEach(([canonicalField, formField]) => {
      const val = record.normalized[canonicalField];
      if (unknown(val) || !form.elements[formField]) return;
      const moneyInWan = canonicalField === "pv_capex_total_yuan" || canonicalField === "pv_capex_dynamic_total_yuan";
      form.elements[formField].value = moneyInWan ? Number(val) / 10000 : PERCENT_STORAGE_FIELDS.has(canonicalField) ? Number(val) * 100 : Array.isArray(val) ? val.join(",") : val;
    });
    if (!unknown(record.normalized.pv_capex_total_yuan) || !unknown(record.normalized.bess_capex_total_yuan)) {
      const isBess = !unknown(record.normalized.bess_capex_total_yuan);
      form.elements.capexOriginalValue.value = isBess ? record.normalized.bess_capex_total_yuan : record.normalized.pv_capex_total_yuan;
      form.elements.capexOriginalUnit.value = "元";
      form.elements.capexDomain.value = isBess ? "BESS" : "PV";
    }
  }

  function compatibilityFor(caseId) {
    return Compatibility.cases?.[caseId] || { direct_mapping: 0, convertible: 0, unknown: 0, unsupported: 0, definition_conflict: 0, verifiable_metrics: "尚无兼容性记录", non_verifiable_metrics: "需人工复核", score_warning: "兼容度不是模型准确率" };
  }

  const candidateLabels = {
    roof_area_m2: "仅保存为来源披露屋顶面积", roof_area_usable_m2: "确认为可利用面积并填入V1",
    bess_charge_efficiency: "充电效率", bess_discharge_efficiency: "放电效率", bess_round_trip_efficiency: "往返效率",
    pv_capex_total_yuan: "光伏总投资", bess_capex_total_yuan: "储能总投资"
  };

  function renderIntakeReport(report) {
    intakeReport = report;
    const errors = report.errors.length ? `<div class="intake-error"><strong>已阻断</strong><ul>${report.errors.map((item) => `<li>${escapeHTML(item.message)}</li>`).join("")}</ul></div>` : "";
    const unknowns = report.unknown_critical_fields.length ? `<div class="intake-warning"><strong>数据缺失·待获取的关键字段：</strong>${escapeHTML(report.unknown_critical_fields.map(fieldLabel).join("、"))}</div>` : "";
    const audit = report.entity_audit || {
      detected: report.summary.entities_detected ?? report.summary.recognized,
      mapped: report.summary.entities_mapped ?? report.summary.high_confidence,
      ambiguous: report.summary.entities_ambiguous ?? report.summary.ambiguous,
      unmapped: report.summary.entities_unmapped ?? 0
    };
    const unmapped = report.unmapped_entities?.length
      ? `<div class="intake-warning"><strong>发现数据，但当前尚未映射：</strong><ul>${report.unmapped_entities.map((item) => `<li>${escapeHTML(item.raw_text_fragment || item.raw_text || String(item))}</li>`).join("")}</ul></div>`
      : "";
    const rows = report.fields.map((item) => {
      const resolver = item.status === "AMBIGUOUS" ? `<select class="intake-resolution" data-intake-id="${escapeHTML(item.id)}"><option value="">请选择，不自动猜测</option>${item.candidates.map((candidate) => `<option value="${escapeHTML(candidate)}">${escapeHTML(candidateLabels[candidate] || fieldLabel(candidate))}</option>`).join("")}<option value="IGNORE">忽略该字段</option></select>` : `<small>${escapeHTML(item.standard_value)} ${escapeHTML(unitLabel(item.standard_unit))}<br>${escapeHTML(localizeConversionRule(item.conversion_rule))}</small>`;
      return `<div class="intake-field"><div><strong>${escapeHTML(localizeUserText(item.label || fieldLabel(item.field)))}</strong><br><small>${escapeHTML(item.raw_text_fragment)}</small></div>${resolver}<span class="mapping-status ${item.status.toLowerCase()}">${escapeHTML(statusLabel(item.status))}</span>${item.reason ? `<small>${escapeHTML(localizeUserText(localizeFieldText(item.reason)))}</small>` : ""}</div>`;
    }).join("");
    byId("intakeResult").innerHTML = `<div class="intake-summary"><div><small>原始文本已识别实体数</small><strong>${audit.detected}</strong></div><div><small>成功映射数</small><strong>${audit.mapped}</strong></div><div><small>歧义数</small><strong>${audit.ambiguous}</strong></div><div><small>未映射数</small><strong>${audit.unmapped}</strong></div></div>${errors}${unknowns}${unmapped}<div class="intake-field-list">${rows || `<div class="empty-inline">没有识别到可映射字段，请改用手动录入。</div>`}</div>${report.fields.length ? `<div class="intake-confirm"><button type="button" id="confirmIntakeBtn" class="primary" ${report.errors.length ? "disabled" : ""}>确认并填入项目</button></div>` : ""}`;
    byId("confirmIntakeBtn")?.addEventListener("click", confirmIntake);
  }

  function confirmIntake() {
    const resolutions = Object.fromEntries([...document.querySelectorAll(".intake-resolution")].map((element) => [element.dataset.intakeId, element.value]));
    const result = SmartIntake.confirm(intakeReport, resolutions);
    if (!result.ok) {
      const message = result.reason === "AMBIGUOUS_UNRESOLVED" ? "仍有歧义字段未确认；也可以选择忽略。" : "存在错误或极端值，已阻止写入。";
      showToast(message);
      return;
    }
    loadedCaseId = null;
    resetAssumptionState();
    currentCanonicalRecord = result.canonical_record;
    intakeEvidence = result.canonical_record.raw;
    setRawForm(result.form_values, { replace: true, defer: true });
    applyCanonicalToStorage(result.canonical_record);
    calculate();
    byId("smartIntakePanel").hidden = true;
    showToast(`已确认并填入${result.evidence_count}个字段；旧项目残留已清空，缺失数据保持待获取`);
  }

  function canonicalSnapshot() {
    const record = currentCanonicalRecord ? JSON.parse(JSON.stringify(currentCanonicalRecord)) : { schema_version: Canonical.VERSION, source: "USER_MANUAL", raw: {}, normalized: Canonical.emptyNormalized(), unknown_fields: [], conversion_log: [] };
    const reverse = {
      projectName: "project_name", region: "province", industry: "industry", annualLoadKWh: "annual_load_kWh",
      roofAreaM2: "roof_area_usable_m2", pvCapacityOverrideMWp: "capacity_dc_MWp", pvEquivalentHours: "equivalent_hours", pvCapexYuanPerW: "pv_capex_yuan_per_W",
      pvSelfUseRatio: "self_use_ratio", retailTariff: "retail_tariff_yuan_kWh", exportTariff: "export_tariff_yuan_kWh",
      pvOpexYuanPerWYear: "pv_opex_yuan_W_year", pvDegradation: "pv_degradation_constant_annual", pvLifeYears: "pv_operating_years",
      bessPowerMW: "bess_power_MW", bessEnergyMWh: "bess_energy_nominal_MWh", bessCapexYuanPerWh: "bess_capex_yuan_per_Wh",
      valleyTariff: "tariff_valley_yuan_kWh", flatTariff: "tariff_flat_yuan_kWh", peakTariff: "tariff_peak_yuan_kWh", sharpTariff: "tariff_sharp_yuan_kWh",
      bessDod: "bess_dod", bessRoundTripEfficiency: "bess_round_trip_efficiency", bessDegradation: "bess_degradation_constant_annual",
      bessOpexRatio: "bess_opex_capex_ratio", bessLifeYears: "bess_operating_years",
      ...Object.fromEntries(Object.entries(STORAGE_FORM_MAPPING).filter(([canonicalField]) => !["pv_capex_total_yuan", "pv_capex_dynamic_total_yuan"].includes(canonicalField)).map(([canonicalField, formField]) => [formField, canonicalField]))
    };
    const percentFormFields = new Set(["pvSelfUseRatio", "pvDegradation", "bessDod", "bessRoundTripEfficiency", "bessDegradation", "bessOpexRatio", "bessChargeEfficiency", "bessDischargeEfficiency", "bessFirstYearDegradation", "bessLaterYearDegradation"]);
    Object.entries(rawForm()).forEach(([formField, rawValue]) => {
      const canonicalField = reverse[formField];
      if (!canonicalField || rawValue === "") return;
      const numeric = form.elements[formField]?.type === "number" ? Number(rawValue) : rawValue;
      const normalized = percentFormFields.has(formField) ? Number(rawValue) / 100 : numeric;
      record.normalized[canonicalField] = normalized;
      if (!record.raw[canonicalField] || String(record.raw[canonicalField].standard_value) !== String(normalized)) {
        record.raw[canonicalField] = { raw_text_fragment: `${formField}=${rawValue}`, raw_value: rawValue, raw_unit: percentFormFields.has(formField) ? "%" : "FORM_UNIT", standard_value: normalized, standard_unit: percentFormFields.has(formField) ? "ratio" : "CANONICAL_UNIT", conversion_rule: percentFormFields.has(formField) ? "% ÷ 100 → ratio" : "DIRECT", definition: "用户手动录入或确认后编辑", source: "USER_MANUAL", mapping_status: percentFormFields.has(formField) ? "CONVERTED" : "DIRECT" };
      }
    });
    [["pvStaticInvestmentWanYuan", "pv_capex_total_yuan", "光伏静态投资"], ["pvDynamicTotalInvestmentWanYuan", "pv_capex_dynamic_total_yuan", "光伏动态总投资"]].forEach(([formField, canonicalField, definition]) => {
      const rawValue = form.elements[formField]?.value;
      if (rawValue === "" || !Number.isFinite(Number(rawValue))) return;
      const normalized = Number(rawValue) * 10000;
      record.normalized[canonicalField] = normalized;
      record.raw[canonicalField] = { raw_text_fragment: `${formField}=${rawValue}万元`, raw_value: rawValue, raw_unit: "万元", standard_value: normalized, standard_unit: "yuan", conversion_rule: "万元 × 10,000 → 元", definition: `${definition}；用户手动录入或确认后编辑`, source: "USER_MANUAL", mapping_status: "CONVERTED" };
    });
    record.unknown_fields = Canonical.allFields.filter((field) => unknown(record.normalized[field]));
    return record;
  }

  function backtestRows(caseItem) {
    if (!caseItem.tags.includes("REAL")) return [];
    const rows = [];
    const f = caseItem.fields;
    const region = caseItem.province === "湖北" || caseItem.province === "广东" ? caseItem.province : "其他";
    if (!unknown(f.roof_area_m2) && !unknown(f.pv_capacity_MWp)) {
      const predicted = Model.calculatePV({ region, roofAreaM2: f.roof_area_m2 }).capacityMWp;
      rows.push(["装机容量", `${f.pv_capacity_MWp}MWp`, `${formatNumber(predicted, 3)}MWp`, (predicted / f.pv_capacity_MWp - 1) * 100, "屋顶面积→容量"]);
    }
    if (!unknown(f.pv_capacity_MWp) && !unknown(f.annual_generation_kWh)) {
      const predicted = Model.calculatePV({ region, pvCapacityOverrideMWp: f.pv_capacity_MWp }).generationKWh;
      rows.push(["年发电量", `${formatNumber(f.annual_generation_kWh, 0)}kWh`, `${formatNumber(predicted, 0)}kWh`, (predicted / f.annual_generation_kWh - 1) * 100, "装机→发电量"]);
    }
    if (!unknown(f.bess_power_MW) && !unknown(f.bess_energy_MWh) && Number(f.bess_power_MW) > 0) {
      const actual = Number(f.bess_energy_MWh) / Number(f.bess_power_MW);
      const band = Number(f.bess_power_MW) <= .25 ? "≤0.25MW" : Number(f.bess_power_MW) <= 1 ? "0.25-1MW" : ">1MW";
      const predicted = Model.PARAMETERS.bess.duration[band].p50;
      rows.push(["额定时长", `${formatNumber(actual, 3)}h`, `${formatNumber(predicted, 3)}h`, (predicted / actual - 1) * 100, "公开MW/MWh一致性"]);
    }
    if (!unknown(f.capex_yuan_per_W)) rows.push(["光伏投资强度", `${f.capex_yuan_per_W}元/W`, `${Model.PARAMETERS.pv.capex.p50}元/W`, (Model.PARAMETERS.pv.capex.p50 / f.capex_yuan_per_W - 1) * 100, "仅同口径方向比较"]);
    if (!unknown(f.capex_yuan_per_Wh)) rows.push(["储能投资强度", `${f.capex_yuan_per_Wh}元/Wh`, `${Model.PARAMETERS.bess.capex.p50}元/Wh`, (Model.PARAMETERS.bess.capex.p50 / f.capex_yuan_per_Wh - 1) * 100, "低样本方向比较"]);
    return rows;
  }

  function auditCaseEquivalentHours(record, caseItem) {
    const capacity = Number(record?.normalized?.capacity_dc_MWp);
    const actualGeneration = Number(record?.normalized?.annual_generation_actual_kWh);
    const designGeneration = Number(record?.normalized?.annual_generation_design_kWh);
    const generation = actualGeneration > 0 ? actualGeneration : designGeneration > 0 ? designGeneration : null;
    const generationField = actualGeneration > 0 ? "annual_generation_actual_kWh" : designGeneration > 0 ? "annual_generation_design_kWh" : null;
    const capacityEvidence = record?.raw?.capacity_dc_MWp || {};
    const generationEvidence = generationField ? record?.raw?.[generationField] || {} : {};
    const capacityBasis = `${record?.normalized?.capacity_basis || ""} ${capacityEvidence.raw_unit || ""} ${capacityEvidence.definition || ""}`;
    const generationYear = record?.normalized?.annual_generation_year;
    const explicitDC = /DC|直流/i.test(capacityBasis) && capacityEvidence.mapping_status !== "DEFINITION_UNCERTAIN";
    const sameYear = String(generationYear || "") === String(caseItem?.year || "");
    const sourceIds = [...new Set([capacityEvidence.source, generationEvidence.source].filter(Boolean).flatMap((item) => String(item).split(/[;；]/).map((part) => part.trim()).filter(Boolean)))];
    const sources = (caseItem?.sources || []).filter((source) => sourceIds.includes(source.source_id));
    if (capacity > 0 && generation > 0 && explicitDC && sameYear && sourceIds.length) {
      const hours = generation / (capacity * 1000);
      if (Number.isFinite(hours) && hours >= 300 && hours <= 2500) {
        const evidence = {
          status: "DERIVED", value: hours, generation_kWh: generation, capacity_dc_MWp: capacity,
          generation_field: generationField, generation_year: generationYear,
          formula: "年等效利用小时 = 同一统计年度年发电量(kWh) ÷ 直流装机容量(kWp)",
          source_ids: sourceIds, sources
        };
        record.normalized.equivalent_hours = hours;
        record.raw.equivalent_hours = {
          raw_text_fragment: `${generation}kWh ÷ ${capacity}MWp`, raw_value: `${generation}/${capacity * 1000}`,
          raw_unit: "kWh/kWp", standard_value: hours, standard_unit: "h/year",
          definition: "同一统计年度年发电量与明确直流装机容量推导", source: sourceIds.join(";"),
          conversion_rule: evidence.formula, mapping_status: "CONVERTED", value_basis: "DERIVED"
        };
        record.conversion_log = [...(record.conversion_log || []), { field: "equivalent_hours", status: "CONVERTED", rule: evidence.formula, definition: "可追溯推导值" }];
        record.unknown_fields = (record.unknown_fields || []).filter((field) => field !== "equivalent_hours");
        return evidence;
      }
    }
    const reasons = [];
    if (!(capacity > 0)) reasons.push("冻结案例未披露可核验的光伏直流装机容量");
    else if (!explicitDC) reasons.push("装机容量DC/AC口径不足");
    if (!(generation > 0)) reasons.push("冻结案例未披露可核验的年发电量");
    if (generation > 0 && !sameYear) reasons.push("年发电量统计年度与案例年度不一致或未确认");
    if (!sourceIds.length) reasons.push("装机与发电量缺少共同可追溯来源");
    record.normalized.equivalent_hours = "Unknown";
    record.raw.equivalent_hours = {
      raw_text_fragment: "年等效利用小时：Unknown", raw_value: "Unknown", raw_unit: "h/year",
      standard_value: "Unknown", standard_unit: "h/year", definition: reasons.join("；") || "公开证据不足",
      source: (caseItem?.sources || []).map((source) => source.source_id).join(";") || "CASE_LIBRARY_V1",
      conversion_rule: "NO_DERIVATION_WITHOUT_MATCHED_GENERATION_AND_DC_CAPACITY", mapping_status: "UNKNOWN"
    };
    record.unknown_fields = Array.isArray(record.unknown_fields) ? record.unknown_fields : [];
    if (!record.unknown_fields.includes("equivalent_hours")) record.unknown_fields.push("equivalent_hours");
    return { status: "UNKNOWN", reason: reasons.join("；") || "公开证据不足，不能合法推导", sources: caseItem?.sources || [] };
  }

  function loadCase(caseId) {
    const caseItem = caseById(caseId);
    if (!caseItem) return;
    loadedCaseId = caseId;
    resetAssumptionState();
    const strictMode = form.querySelector('input[name="assumptionMode"][value="STRICT"]');
    if (strictMode) strictMode.checked = true;
    currentCanonicalRecord = CaseCanonical.cases[caseId] ? JSON.parse(JSON.stringify(CaseCanonical.cases[caseId])) : Canonical.normalizeCase(caseItem);
    currentPVHoursAudit = auditCaseEquivalentHours(currentCanonicalRecord, caseItem);
    currentDerivedPVHoursEvidence = currentPVHoursAudit.status === "DERIVED" ? currentPVHoursAudit : null;
    intakeEvidence = currentCanonicalRecord.raw;
    setRawForm(caseItem.load_to_project, { replace: true, defer: true });
    if (form.elements.projectName?.value) form.elements.projectName.value = localizeUserText(form.elements.projectName.value);
    applyCanonicalToStorage(currentCanonicalRecord);
    if (currentDerivedPVHoursEvidence) form.elements.pvEquivalentHours.value = currentDerivedPVHoursEvidence.value;
    calculate();
    activate("input");
    showToast(caseItem.tags.includes("DEMO") ? "已加载湖北宜昌审计演示案例；经济性字段均为显式假设" : "仅加载公开确认字段；缺失数据保持空白并标记待获取");
  }

  function renderCaseLibrary() {
    const provinces = [...new Set(CaseLibrary.cases.map((entry) => entry.province))].sort((a, b) => a === "湖北" ? -1 : b === "湖北" ? 1 : String(a).localeCompare(String(b), "zh-CN"));
    if (!provinces.includes(caseFilters.province)) caseFilters.province = provinces[0] || "";
    const cities = [...new Set(CaseLibrary.cases.filter((entry) => entry.province === caseFilters.province).map((entry) => entry.city))].sort((a, b) => a === "宜昌" ? -1 : b === "宜昌" ? 1 : String(a).localeCompare(String(b), "zh-CN"));
    if (!cities.includes(caseFilters.city)) caseFilters.city = cities[0] || "";
    const filtered = CaseLibrary.cases.filter((entry) => entry.province === caseFilters.province && entry.city === caseFilters.city);
    if (!filtered.some((entry) => entry.case_id === caseFilters.selectedCaseId)) caseFilters.selectedCaseId = filtered[0]?.case_id || "";
    const selected = caseById(caseFilters.selectedCaseId);
    const weighted = selected ? Confidence.completeness(rawToModelInput(selected.load_to_project)) : null;
    const compatibility = selected ? compatibilityFor(selected.case_id) : null;
    const compatibilityPanel = compatibility ? `<section class="compatibility-panel"><h4>案例兼容性｜不是模型准确率</h4><div class="compatibility-counts"><div><small>直接识别</small><strong>${compatibility.direct_mapping}</strong></div><div><small>已换算</small><strong>${compatibility.convertible}</strong></div><div><small>数据缺失</small><strong>${compatibility.unknown}</strong></div><div><small>当前不支持</small><strong>${compatibility.unsupported}</strong></div><div><small>定义冲突</small><strong>${compatibility.definition_conflict}</strong></div></div><div class="compatibility-boundary"><div><b>可以验证</b><span>${escapeHTML(localizeUserText(localizeFieldText(compatibility.verifiable_metrics || "无公开可验证指标")))}</span></div><div><b>不能验证</b><span>${escapeHTML(localizeUserText(localizeFieldText(compatibility.non_verifiable_metrics || "以公开字段为准")))}</span></div></div><p class="model-note">${escapeHTML(localizeUserText(compatibility.score_warning || "兼容性分数只衡量字段可表达性，不代表模型准确率。"))}</p></section>` : "";
    const sources = selected?.sources?.map((source) => unknown(source.url) ? `<span>${escapeHTML(source.source_id)} · ${escapeHTML(source.organization)} · ${escapeHTML(source.title)}</span>` : `<a href="${safeUrl(source.url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(source.source_id)} · ${escapeHTML(source.organization)} · ${escapeHTML(source.title)} ↗</a>`).join("") || "无来源";
    const rows = selected ? Object.entries(selected.fields).map(([key, val]) => `<div><dt>${escapeHTML(fieldLabel(key))}</dt><dd class="${unknown(val) ? "unknown-value" : ""}">${escapeHTML(unknown(val) ? "数据缺失·待获取" : localizeUserText(val))}</dd></div>`).join("") : "";
    const backtest = selected ? backtestRows(selected) : [];
    const cards = filtered.map((entry) => `<button class="case-card ${entry.case_id === caseFilters.selectedCaseId ? "selected" : ""}" data-case-id="${escapeHTML(entry.case_id)}"><span>${entry.tags.map((tag) => `<b class="case-tag">${escapeHTML(tagLabel(tag))}</b>`).join("")}</span><strong>${escapeHTML(localizeUserText(entry.case_name))}</strong><small>${escapeHTML(technologyLabel(entry.technology))} · ${escapeHTML(entry.data_type)} · 证据${escapeHTML(tagLabel(entry.evidence_grade))}</small></button>`).join("");
    byId("benchmarkRoot").innerHTML = `<div class="benchmark-head"><div><p class="eyebrow">真实案例库V1</p><h2>案例库</h2><p>省份 → 城市 → 案例；先看来源和数据完整度，再加载到项目。缺失数据不会自动填补。</p></div><div class="benchmark-count"><strong>${CaseLibrary.case_count}</strong><span>个案例</span></div></div><div class="case-cascade"><label>省份<select id="caseProvince">${provinces.map((value) => `<option value="${escapeHTML(value)}" ${value === caseFilters.province ? "selected" : ""}>${escapeHTML(value)}</option>`).join("")}</select></label><label>城市<select id="caseCity">${cities.map((value) => `<option value="${escapeHTML(value)}" ${value === caseFilters.city ? "selected" : ""}>${escapeHTML(value)}</option>`).join("")}</select></label></div><div class="case-library-layout"><div class="case-list">${cards || `<div class="empty-inline">该城市暂无真实案例。</div>`}</div>${selected ? `<article class="case-detail"><div class="case-detail-head"><div><p>${selected.tags.map((tag) => `<span class="case-tag">${escapeHTML(tagLabel(tag))}</span>`).join("")}</p><h3>${escapeHTML(localizeUserText(selected.case_name))}</h3><span>${escapeHTML(selected.province)} · ${escapeHTML(selected.city)} · ${escapeHTML(selected.year)} · ${escapeHTML(technologyLabel(selected.technology))}</span></div><span class="grade grade-${escapeHTML(selected.evidence_grade)}">证据 ${escapeHTML(tagLabel(selected.evidence_grade))}</span></div><section class="source-first"><h4>来源与证据</h4><div class="source-links">${sources}</div><p>${escapeHTML(selected.data_type)}；${escapeHTML(localizeUserText(selected.notes))}</p></section><section><h4>加权数据完整度</h4><div class="completeness-grid"><div><small>光伏</small><strong>${weighted.pv}%</strong></div><div><small>储能</small><strong>${weighted.bess}%</strong></div><div><small>财务</small><strong>${weighted.finance}%</strong></div><div><small>总体</small><strong>${weighted.overall}%</strong></div></div><p>数据缺失 ${selected.unknown_fields.length}项：${escapeHTML(selected.unknown_fields.slice(0, 8).map(fieldLabel).join("、"))}${selected.unknown_fields.length > 8 ? "…" : ""}</p></section><section><h4>${selected.tags.includes("REAL") ? "公开字段" : "演示假设字段"}</h4><dl class="case-fields">${rows}</dl></section><section><h4>${selected.tags.includes("REAL") ? "真实公开值与模型预测对比" : "演示案例回归边界"}</h4>${backtest.length ? `<div class="table-wrap"><table><thead><tr><th>可验证指标</th><th>真实公开值</th><th>模型预测值</th><th>偏差</th><th>原因/口径</th></tr></thead><tbody>${backtest.map((row) => `<tr><td>${escapeHTML(row[0])}</td><td>${escapeHTML(row[1])}</td><td>${escapeHTML(row[2])}</td><td>${formatNumber(row[3], 1)}%</td><td>${escapeHTML(row[4])}</td></tr>`).join("")}</tbody></table></div>` : `<div class="empty-inline">${selected.tags.includes("REAL") ? "该案例没有足够公开字段可回测；不会生成虚构内部收益率或收益。" : "演示案例使用独立回归报告验证，不把演示假设表述为真实公开值。"}</div>`}<p class="model-note">不可验证指标：${escapeHTML(selected.unknown_fields.filter((key) => ["irr", "npv_yuan", "payback_years", "self_use_ratio", "opex"].includes(key)).map(fieldLabel).join("、") || "以公开字段为准")}。</p></section><button id="loadSelectedCaseBtn" class="primary large">加载到项目</button></article>` : ""}</div>`;
    if (current?.v11?.hubeiBenchmark) byId("benchmarkRoot").querySelector(".benchmark-head")?.insertAdjacentHTML("afterend", hubeiPublicComparisonHTML());
    if (compatibilityPanel) byId("benchmarkRoot").querySelector(".source-first")?.insertAdjacentHTML("afterend", compatibilityPanel);
    byId("caseProvince").addEventListener("change", (event) => { caseFilters.province = event.target.value; caseFilters.city = ""; caseFilters.selectedCaseId = ""; renderCaseLibrary(); });
    byId("caseCity").addEventListener("change", (event) => { caseFilters.city = event.target.value; caseFilters.selectedCaseId = ""; renderCaseLibrary(); });
    document.querySelectorAll(".case-card").forEach((button) => button.addEventListener("click", () => { caseFilters.selectedCaseId = button.dataset.caseId; renderCaseLibrary(); }));
    byId("loadSelectedCaseBtn")?.addEventListener("click", () => loadCase(selected.case_id));
  }

  function v11ReportHTML() {
    const strict = current.v11.strict;
    const diagnostic = current.v11.diagnostic;
    const strictFinance = strict.readiness.finance;
    return `<section class="v11-report-boundary"><h3>储能模型V1.1｜Mode A固定方案复算</h3><p><strong>${escapeHTML(MODE_A_BOUNDARY)}</strong></p><div class="v11-split"><div class="v11-pane strict"><span class="pane-kicker">严格证据结果</span><p>首年充电量：${strict.metrics.year1_charge_MWh === null ? "数据不足·暂无法计算" : `${formatNumber(strict.metrics.year1_charge_MWh, 3)}MWh`}；首年放电量：${strict.metrics.year1_discharge_MWh === null ? "数据不足·暂无法计算" : `${formatNumber(strict.metrics.year1_discharge_MWh, 3)}MWh`}。</p><p>项目内部收益率：${strictFinance ? formatPercent2(strict.metrics.project_pre_tax_irr) : "数据不足·暂无法计算"}；股权内部收益率：${strict.readiness.equity ? formatPercent2(strict.metrics.equity_pre_tax_irr) : "数据不足·暂无法计算"}；净现值与动态回收期：${strict.readiness.npv ? `${formatMoney(strict.metrics.project_npv_yuan)} / ${formatYears2(strict.metrics.project_dynamic_payback_years)}` : "数据不足·暂无法计算"}。</p></div>${diagnostic ? `<div class="v11-pane diagnostic"><span class="pane-kicker">诊断场景｜税前诊断值</span><p><strong>不是税后结果，不是同口径精度验证。</strong></p><p>新增假设：50%EFC谷充峰放；50%EFC平充尖放；0.027元/Wh按年度OPEX解释。</p><p>首年套利毛收益 ${formatMoney(diagnostic.metrics.year1_gross_arbitrage_yuan)}；项目税前内部收益率 ${formatPercent2(diagnostic.metrics.project_pre_tax_irr)}；股权税前内部收益率 ${formatPercent2(diagnostic.metrics.equity_pre_tax_irr)}；项目静态回收期 ${formatYears2(diagnostic.metrics.project_static_payback_years)}。</p><p>${escapeHTML(PUBLIC_COMPARISON_WARNING)}</p></div>` : `<div class="v11-pane diagnostic"><span class="pane-kicker">诊断场景</span><p>未启用湖北回测诊断假设。</p></div>`}</div><p>没有连续12个月15分钟负荷曲线和完整分时电价日历时，最优容量、最优调度、需量管理收益均为“数据不足·暂无法计算”。</p></section>`;
  }

  function renderReport() {
    const { input, pv, bess, combo } = current;
    const confidence = current.confidence;
    const hasPv = Number(pv.capacityMWp) > 0 || Number(input.roofAreaM2) > 0 || Number(input.pvCapacityOverrideMWp) > 0;
    const hasBess = Number(input.bessPowerMW) > 0 || Number(input.bessEnergyMWh) > 0;
    const pvOnly = hasPv && !hasBess;
    const bessOnly = !hasPv && hasBess;
    const v5Combo = hasPv && hasBess && !combo.economicsReady ? computeV5ComboSummary() : null;
    const activeCombo = v5Combo || combo;
    const hasBlockingValidation = Boolean(current.validation?.blockingErrors?.length);
    const pvPreTaxReady = !hasBlockingValidation && pv.generationKWh > 0 && Number(input.pvCapexYuanPerW) > 0 && Number(input.pvLifeYears) > 0 && input.pvDegradation !== "" && input.pvOpexYuanPerWYear !== "" && input.pvSelfUseRatio !== "" && (Number(input.pvSelfUseRatio) === 0 || input.retailTariff !== "") && (Number(input.pvSelfUseRatio) === 1 || input.exportTariff !== "");
    const reportStatus = hasBlockingValidation
      ? "BLOCKED"
      : pvOnly
        ? (pvPreTaxReady ? (pv.status === "BLOCKED" ? "REVIEW" : pv.status) : pv.status)
        : bessOnly
          ? (current.v11?.strict?.readiness?.finance ? "PASS" : bess.status)
          : activeCombo.status;
    const legacyCitOnlyMissing = pvPreTaxReady && !pv.economicsReady && (input.incomeTaxRate === "" || input.incomeTaxRate === null || input.incomeTaxRate === undefined);
    const mapLegacyPvAudit = (item) => (legacyCitOnlyMissing && item.status === "BLOCKED")
      ? { ...item, status: "REVIEW", detail: `${item.detail}（简化税后子模型待补所得税率；全投资税前独立复算已就绪）` }
      : item;
    const domainAudits = pvOnly
      ? (pv.audit || []).map(mapLegacyPvAudit)
      : bessOnly
        ? [...(current.v11?.strict?.audits || []).map((a) => ({ status: a.status === "PASS" ? "PASS" : a.status === "REVIEW" ? "REVIEW" : "BLOCKED", label: a.id, detail: a.detail }))]
        : [...(pv.audit || []).map(mapLegacyPvAudit), ...(activeCombo.audit || [])];
    const criticalAudits = domainAudits.filter((item) => item.status !== "PASS").slice(0, 8);
    const rawActions = Model.nextActions(activeCombo);
    const actions = (reportStatus !== "BLOCKED")
      ? rawActions.filter((a) => !/先处理审计中的阻断项|blocked audit/i.test(a))
      : rawActions;
    const directCapacity = Number(current.rawInput.pvCapacityOverrideMWp) > 0;
    const capacityVerified = confidence.metrics.pv_capacity.status === "VERIFIED" || directCapacity;
    const capacityLabel = directCapacity ? "光伏直流装机容量（真实输入）" : capacityVerified ? "光伏容量（公开值）" : "光伏容量 P50";
    const capacityBand = directCapacity ? "来源资料直接提供；单位MWp已通过映射审计" : capacityVerified ? `模型情景带 ${formatNumber(pv.capacityLowMWp, 2)}–${formatNumber(pv.capacityHighMWp, 2)} MWp，仅作偏差比较` : `${formatNumber(pv.capacityLowMWp, 2)}–${formatNumber(pv.capacityHighMWp, 2)} MWp情景带`;
    const kpi3 = pvOnly
      ? `<div><small>光伏静态初始投资</small><strong>${formatMoney(pv.investmentYuan)}</strong><span>模型采用静态投资；动态总投资${formatMoney(Number(current.canonicalRecord?.normalized?.pv_capex_dynamic_total_yuan))}独立保存</span></div>`
      : `<div><small>储能配置</small><strong>${formatNumber(Number(input.bessPowerMW), 2)} / ${formatNumber(Number(input.bessEnergyMWh), 2)}</strong><span>MW / MWh · ${formatNumber(bess.durationHours)}小时</span></div>`;
    const kpi4 = pvOnly
      ? `<div><small>首年售电毛收入</small><strong>${pv.year1GrossValue === null ? "数据不足·暂无法计算" : formatMoney(pv.year1GrossValue)}</strong><span>${escapeHTML(pv.partialEconomicsBasis || "未扣年度运营维护成本、税费和融资成本")}</span></div>`
      : `<div><small>组合投资</small><strong>${formatMoney(activeCombo.investmentYuan)}</strong><span>需同口径询价</span></div>`;
    byId("reportRoot").innerHTML = `<article class="report-sheet panel v5-legacy-report-sheet"><header><div><p>ENERGY BD COPILOT · 项目初筛报告</p><h2>${escapeHTML(localizeUserText(input.projectName || "未命名项目"))}</h2><span>${escapeHTML(input.region)} · ${escapeHTML(input.industry || "行业待补充")} · ${new Date().toLocaleDateString("zh-CN")}</span></div><div class="report-status ${statusClass(reportStatus)}"><small>结论</small><strong>${statusText(reportStatus)}</strong></div></header><section class="report-kpis"><div><small>${capacityLabel}</small><strong>${formatNumber(pv.capacityMWp, 5)} MWp</strong><span>${capacityBand}</span></div><div><small>${pv.generationBasis?.periodBasis === "AVERAGE_ANNUAL" ? "多年平均年发电量" : "参考年度发电量"}</small><strong>${pv.generationKWh === null ? "—" : `${formatNumber(pv.generationKWh / 10000, 2)}万 kWh`}</strong><span>${pv.generationBasis ? `${escapeHTML(pv.generationBasis.sourceLabel)} · ${pv.generationBasis.hoursType === "NET" ? "净等效利用小时，不重复扣损失" : "毛等效利用小时"}` : "利用小时证据不足"}</span></div>${kpi3}${kpi4}<div><small>项目内部收益率</small><strong>${formatPercent(pvOnly ? pv.irr : activeCombo.irr)}</strong><span>净现值 ${formatMoney(pvOnly ? pv.npv : activeCombo.npv)}</span></div><div><small>回收期</small><strong>${formatPaybackFor(pvOnly ? pv.staticPayback : activeCombo.staticPayback, pvOnly ? pv : activeCombo)}</strong><span>动态 ${formatPaybackFor(pvOnly ? pv.dynamicPayback : activeCombo.dynamicPayback, pvOnly ? pv : activeCombo)}</span></div></section><section class="report-columns"><div><h3>审计与边界</h3><ul>${criticalAudits.length ? criticalAudits.map((item) => `<li><strong>${statusText(item.status)}：</strong>${escapeHTML(localizeUserText(item.label))} — ${escapeHTML(localizeUserText(item.detail))}</li>`).join("") : "<li>当前未发现阻断或复核项。</li>"}</ul></div><div><h3>BD下一步</h3><ol>${actions.map((item) => `<li>${escapeHTML(localizeUserText(item))}</li>`).join("")}</ol></div></section><footer><p>核心经济模型 ${displayModelVersion(Model.MODEL_VERSION)} · 发电量模型 ${displayGenerationVersion()} · 参数冻结日 ${Model.FROZEN_ON}</p><p>P25–P75为参数组合情景带，并非统计置信区间。本报告用于BD早期初筛，不替代可研、设计、税务、法务或投资决策。</p></footer></article><div class="report-actions"><button class="ghost" id="copyReportBtn">复制摘要</button><button class="primary" id="printReportBtn">打印 / 保存PDF</button></div>`;
    const evidenceBoundary = `<section class="evidence-boundary"><h3>证据边界</h3><div class="report-confidence"><div><small>数据完整度</small><strong>${confidence.completeness.overall}%</strong><span>光伏 ${confidence.completeness.pv}% · 储能 ${confidence.completeness.bess}% · 财务 ${confidence.completeness.finance}%</span></div><div><small>自动降级</small><strong>${levelLabel(confidence.level.code)}</strong><span>${escapeHTML(localizeUserText(confidence.level.description))}</span></div><div><small>最大不确定项</small><strong>${escapeHTML(localizeUserText(confidence.maximum_uncertainty))}</strong></div></div><div class="report-evidence-grid"><div><h4>已验证结果</h4><ul>${confidence.verified.length ? confidence.verified.map((item) => `<li>${escapeHTML(localizeUserText(item))}</li>`).join("") : "<li>当前没有可直接作为真实结果的公开证据。</li>"}</ul></div><div><h4>模型估算结果</h4><ul>${confidence.estimated.length ? confidence.estimated.map((item) => `<li>${escapeHTML(localizeUserText(localizeMetricItem(item)))}</li>`).join("") : "<li>无。</li>"}</ul></div><div><h4>数据不足·暂无法计算的结果</h4><ul>${confidence.unavailable.length ? confidence.unavailable.map((item) => `<li>${escapeHTML(localizeUserText(localizeMetricItem(item)))}</li>`).join("") : "<li>无。</li>"}</ul></div><div><h4>数据缺失与关键缺失</h4><p>${escapeHTML(confidence.completeness.unknown.map(localizeUserText).join("、") || "无")}</p></div><div><h4>模型假设</h4><ul>${confidence.assumptions.length ? confidence.assumptions.map((item) => `<li>${escapeHTML(localizeUserText(item))}</li>`).join("") : "<li>未识别额外假设。</li>"}</ul></div><div><h4>真实案例回测依据</h4><ul>${confidence.benchmark_basis.map((item) => `<li>${escapeHTML(localizeUserText(item.replaceAll("Calibration", "校准集").replaceAll("Global", "全区域样本")))}</li>`).join("")}</ul></div><div><h4>需要客户补充的资料</h4><p>${escapeHTML(confidence.completeness.critical_missing.map(localizeUserText).join("、") || "进入专业复核阶段所需原始文件")}</p></div><div><h4>当前结果允许用途</h4><p>${escapeHTML(localizeUserText(confidence.allowed_use))}</p><h4>当前结果禁止用途</h4><p>${escapeHTML(localizeUserText(confidence.prohibited_use))}</p></div></div></section>`;
    byId("reportRoot").querySelector(".report-sheet footer")?.insertAdjacentHTML("beforebegin", evidenceBoundary);
    if (hasBess) byId("reportRoot").querySelector(".report-sheet footer")?.insertAdjacentHTML("beforebegin", v11ReportHTML());
    const activeEconKey = pvOnly ? "pv_economics" : bessOnly ? "bess_economics" : "combo_economics";
    if (hasBlockingValidation || confidenceMetric(activeEconKey).status === "UNAVAILABLE") {
      const kpis = byId("reportRoot").querySelectorAll(".report-kpis > div");
      const blockReason = hasBlockingValidation ? current.validation.blockingErrors[0] : confidenceMetric(activeEconKey).reason;
      (pvOnly ? [4, 5] : [3, 4, 5]).forEach((index) => { if (kpis[index]) { kpis[index].querySelector("strong").textContent = hasBlockingValidation ? "参数越界·已阻断" : "数据不足·暂无法计算"; kpis[index].querySelector("span").textContent = blockReason; } });
    } else if (bessOnly && current.v11?.strict?.readiness?.finance) {
      const kpis = byId("reportRoot").querySelectorAll(".report-kpis > div");
      const m = current.v11.strict.metrics;
      if (kpis[3]) { kpis[3].querySelector("small").textContent = "储能投资（CAPEX）"; kpis[3].querySelector("strong").textContent = formatMoney(current.v11.strictInput.capex_total_yuan); }
      if (kpis[4]) { kpis[4].querySelector("small").textContent = "储能项目税前IRR"; kpis[4].querySelector("strong").textContent = formatPercent2(m.project_pre_tax_irr); kpis[4].querySelector("span").textContent = `净现值 ${formatMoney(m.project_npv_yuan)}`; }
      if (kpis[5]) { kpis[5].querySelector("strong").textContent = formatYears2(m.project_static_payback_years); kpis[5].querySelector("span").textContent = `动态 ${formatYears2(m.project_dynamic_payback_years)}`; }
    }
    const reportKpis = byId("reportRoot").querySelectorAll(".report-kpis > div");
    if (confidenceMetric("pv_capacity").status === "UNAVAILABLE" && reportKpis[0]) reportKpis[0].querySelector("strong").textContent = "数据不足·暂无法计算";
    if (confidenceMetric("pv_generation").status === "UNAVAILABLE" && reportKpis[1]) reportKpis[1].querySelector("strong").textContent = "数据不足·暂无法计算";
    if (!pvOnly && confidenceMetric("bess_configuration").status === "UNAVAILABLE" && reportKpis[2]) {
      reportKpis[2].querySelector("strong").textContent = "数据不足·暂无法计算";
      reportKpis[2].querySelector("span").textContent = confidenceMetric("bess_configuration").reason;
    }
    byId("printReportBtn").addEventListener("click", () => window.print());
    byId("copyReportBtn").addEventListener("click", async () => {
      const finSnap = window.V3_FINANCE_SNAPSHOT?.result;
      const finIrrText = finSnap?.preTax?.irr != null ? `项目税前IRR ${formatPercent2(finSnap.preTax.irr)}${finSnap.afterTax?.irr != null ? ` / 税后IRR ${formatPercent2(finSnap.afterTax.irr)}` : ""}` : "";
      const summary = `${localizeUserText(input.projectName || "未命名项目")}\n测算层级：${current.confidence.level.name || levelLabel(current.confidence.level.code)}\n光伏容量：${gated("pv_capacity", `${formatNumber(pv.capacityMWp, 3)}MWp`)}；首年发电：${gated("pv_generation", `${formatNumber(pv.generationKWh, 0)}kWh`)}\n储能配置：${gated("bess_configuration", `${formatNumber(Number(input.bessPowerMW), 3)}MW/${formatNumber(Number(input.bessEnergyMWh), 3)}MWh`)}\n核心经济性：${finIrrText || (pvOnly ? `光伏投资${formatMoney(pv.investmentYuan)}；简化IRR ${formatPercent(pv.irr)}` : bessOnly ? `储能投资${formatMoney(current.v11?.strictInput?.capex_total_yuan ?? bess.investmentYuan)}；IRR ${formatPercent(current.v11?.strict?.metrics?.project_pre_tax_irr ?? bess.irr)}` : `组合投资${formatMoney(activeCombo.investmentYuan)}；IRR ${formatPercent(activeCombo.irr)}`)}\n允许用途：${current.confidence.allowed_use}\n禁止用途：${current.confidence.prohibited_use}`;
      try { await navigator.clipboard.writeText(summary); showToast("一页商业报告摘要已复制"); } catch { showToast("浏览器未允许复制，请使用打印功能"); }
    });
  }

  function saveProject() { currentCanonicalRecord = canonicalSnapshot(); syncAssumptionState(); localStorage.setItem(STORE_KEY, JSON.stringify({ appVersion: "5.0.0", modelVersion: Model.MODEL_VERSION, canonicalSchemaVersion: Canonical.VERSION, loadedCaseId, savedAt: new Date().toISOString(), values: rawForm(), canonicalRecord: currentCanonicalRecord, intakeEvidence, assumptionState: assumptionStateSnapshot() })); showToast("已保存在本机浏览器，不会上传到服务器"); }
  function downloadProject() {
    currentCanonicalRecord = canonicalSnapshot();
    syncAssumptionState();
    const blob = new Blob([JSON.stringify({ app: "Energy BD Copilot", appVersion: "5.0.0", modelVersion: Model.MODEL_VERSION, canonicalSchemaVersion: Canonical.VERSION, loadedCaseId, exportedAt: new Date().toISOString(), values: rawForm(), canonicalRecord: currentCanonicalRecord, intakeEvidence, assumptionState: assumptionStateSnapshot() }, null, 2)], { type: "application/json" });
    const anchor = document.createElement("a"); anchor.href = URL.createObjectURL(blob); anchor.download = `${(value("projectName") || "energy-project").replace(/[\\/:*?"<>|]/g, "-")}.json`; anchor.click(); URL.revokeObjectURL(anchor.href);
  }
  function loadSample() {
    loadCase("DEMO-HB-YC-001");
  }
  function loadHubeiV11Benchmark() {
    loadedCaseId = null;
    resetAssumptionState();
    const strictMode = form.querySelector('input[name="assumptionMode"][value="STRICT"]');
    if (strictMode) strictMode.checked = true;
    const normalized = Canonical.emptyNormalized();
    Object.assign(normalized, {
      project_name: "湖北1MW/2MWh工商业用户侧储能回测",
      province: "湖北", project_type: "用户侧储能",
      bess_power_MW: 1, bess_energy_nominal_MWh: 2, bess_dod: .95,
      bess_charge_efficiency: .9275, bess_discharge_efficiency: .9275,
      bess_efc_per_year: 600, bess_cycles_per_day: 2, bess_cycle_strategy: "两充两放",
      bess_degradation_first_year: .03, bess_degradation_later_year: .02,
      tariff_valley_yuan_kWh: .3564, tariff_flat_yuan_kWh: .6711,
      tariff_peak_yuan_kWh: .9675, tariff_sharp_yuan_kWh: 1.1551,
      bess_capex_total_yuan: 2800000, bess_capex_yuan_per_Wh: 1.4,
      bess_opex_original_basis: "0.027元/Wh（未明确是否按年）", bess_operating_years: 10,
      equity_share: .2, debt_share: .8, debt_interest_rate: .042, debt_tenor_years: 8,
      repayment_method: "等额本金", load_curve_15min: "Unknown"
    });
    currentCanonicalRecord = {
      schema_version: Canonical.VERSION,
      source: "BESS_V1_REAL_CASE_BASELINE_001",
      raw: {}, normalized,
      unknown_fields: Canonical.allFields.filter((field) => unknown(normalized[field])),
      conversion_log: []
    };
    intakeEvidence = {};
    setRawForm({
      projectName: "湖北1MW/2MWh工商业用户侧储能回测", region: "湖北", projectType: "用户侧储能",
      loadCurveAvailable: "No", bessPowerMW: 1, bessEnergyMWh: 2, bessCapexYuanPerWh: 1.4,
      valleyTariff: .3564, flatTariff: .6711, peakTariff: .9675, sharpTariff: 1.1551,
      bessDod: 95, bessLifeYears: 10, debtShare: 80, debtInterestRate: 4.2, debtTenorYears: 8,
      bessEfcPerYear: 600, bessCyclesPerDayRaw: 2, bessCycleStrategy: "两充两放",
      bessChargeEfficiency: 92.75, bessDischargeEfficiency: 92.75,
      bessFirstYearDegradation: 3, bessLaterYearDegradation: 2,
      capexOriginalValue: 2800000, capexOriginalUnit: "元", capexDomain: "BESS",
      bessOpexOriginalBasis: "0.027元/Wh（未明确是否按年）",
      bessChargeTariffPath: "", bessDischargeTariffPath: "", bessOpexYuanWhYear: "", bessOpexFixedYuanYear: "",
      discountRate: "", incomeTaxRate: ""
    }, { replace: true });
    activate("results");
    showToast("已加载湖北回测：严格证据与税前诊断场景分开展示");
  }
  function newProject() { loadedCaseId = null; currentCanonicalRecord = null; intakeEvidence = {}; intakeReport = null; resetAssumptionState(); clearFormFields(); localStorage.removeItem(STORE_KEY); byId("intakeResult").innerHTML = ""; calculate(); activate("input"); showToast("已新建空白项目；缺失字段保持待获取"); }
  function showToast(message) { const toast = byId("toast"); toast.textContent = message; toast.classList.add("show"); clearTimeout(showToast.timer); showToast.timer = setTimeout(() => toast.classList.remove("show"), 2800); }

  function clearRunBlocker() {
    form.querySelectorAll(".run-blocker-field").forEach((element) => element.classList.remove("run-blocker-field"));
    byId("runBlockerMessage")?.remove();
  }

  function firstRunBlocker() {
    const input = activeEffectiveInput || readInput();
    const projectType = String(value("projectType") || canonicalValue("project_type") || "");
    const hasPVIntent = /光伏|光储|农光|渔光/.test(projectType) || ["roofAreaM2", "pvCapacityOverrideMWp", "pvEquivalentHours", "pvCapexYuanPerW", "pvSelfUseRatio"].some((field) => value(field) !== "");
    const hasBESSIntent = /储能|光储/.test(projectType) || ["bessPowerMW", "bessEnergyMWh", "bessCapexYuanPerWh", "valleyTariff", "peakTariff"].some((field) => value(field) !== "");
    const hasLevel1Screening = Boolean(value("region")) && (Number(input.annualLoadKWh) > 0 || Number(input.roofAreaM2) > 0 || Number(input.pvCapacityOverrideMWp) > 0 || (Number(input.bessPowerMW) > 0 && Number(input.bessEnergyMWh) > 0));
    if (!value("region")) return { field: "region", message: "请选择项目地区；地区决定全国太阳能资源与同省案例参考。" };
    if (hasLevel1Screening) return null;
    if (hasPVIntent && !(Number(input.roofAreaM2) > 0 || Number(input.pvCapacityOverrideMWp) > 0)) return { field: "roofAreaM2", message: "请填写可安装屋顶面积、光伏装机容量或企业年用电量，以启动测算。" };
    if (hasBESSIntent && !(Number(input.bessPowerMW) > 0)) return { field: "bessPowerMW", message: "请填写储能额定功率（MW），才能进行固定方案复算。" };
    if (hasBESSIntent && !(Number(input.bessEnergyMWh) > 0)) return { field: "bessEnergyMWh", message: "请填写储能额定容量（MWh），才能进行固定方案复算。" };
    if (!hasPVIntent && !hasBESSIntent) return { field: "annualLoadKWh", message: "请至少填写企业年用电量、可利用屋顶面积、光伏容量或储能配置中的一项。" };
    return null;
  }

  function showRunBlocker(blocker) {
    clearRunBlocker();
    const target = form.elements[blocker.field];
    if (!target) { showToast(`无法运行：${blocker.message}`); return; }
    const details = target.closest("details");
    if (details) details.open = true;
    target.classList.add("run-blocker-field");
    const message = document.createElement("small");
    message.id = "runBlockerMessage";
    message.className = "run-blocker-message";
    message.setAttribute("role", "alert");
    message.textContent = blocker.message;
    target.insertAdjacentElement("afterend", message);
    target.scrollIntoView({ block: "center", behavior: "smooth" });
    target.focus({ preventScroll: true });
    showToast(`无法运行：${blocker.message}`);
  }

  document.querySelectorAll(".tab").forEach((tab) => tab.addEventListener("click", () => activate(tab.dataset.view)));
  form.addEventListener("input", (event) => {
    if (event.target?.classList?.contains("run-blocker-field")) clearRunBlocker();
    if (event.target?.name === "pvEquivalentHours") {
      pvHoursManuallyEdited = true;
      adoptedProvinceRef = null;
      confirmedAssumptions.delete("pv_equivalent_hours");
      retainedUnknownAssumptions.delete("pv_equivalent_hours");
      delete confirmedAssumptionEvidence.pv_equivalent_hours;
      syncAssumptionState();
    }
    if (event.target?.name === "equityShare" && form.elements.financeV3Equity) {
      form.elements.financeV3Equity.value = event.target.value;
    }
    if (event.target?.name === "debtInterestRate" && form.elements.financeV3Rate) {
      form.elements.financeV3Rate.value = event.target.value;
    }
    if (event.target?.name === "debtTenorYears" && form.elements.financeV3Tenor) {
      form.elements.financeV3Tenor.value = event.target.value;
    }
    if (event.target?.name === "repaymentMethod" && form.elements.financeV3Method) {
      const mMap = { "等额本金": "EQUAL_PRINCIPAL", "等额本息": "ANNUITY" };
      form.elements.financeV3Method.value = mMap[event.target.value] || "";
    }
    calculate();
  });
  document.querySelectorAll('input[name="assumptionMode"]').forEach((radio) => radio.addEventListener("change", calculate));
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    calculate();
    const blocker = firstRunBlocker();
    if (blocker) { showRunBlocker(blocker); return; }
    clearRunBlocker();
    saveProject();
    activate("results");
    showToast("测算已完成：可在上方切换查看商业报告与计算审计");
  });
  byId("saveBtn").addEventListener("click", saveProject);
  byId("exportBtn").addEventListener("click", downloadProject);
  byId("sampleBtn").addEventListener("click", loadSample);
  byId("inlineDemoBtn").addEventListener("click", loadSample);
  byId("hubeiV11Btn").addEventListener("click", loadHubeiV11Benchmark);
  byId("newProjectBtn").addEventListener("click", newProject);
  byId("clearBtn").addEventListener("click", newProject);
  byId("pasteIntakeBtn").addEventListener("click", () => { byId("smartIntakePanel").hidden = false; byId("intakeText").focus(); });
  byId("manualIntakeBtn").addEventListener("click", () => { byId("smartIntakePanel").hidden = true; form.elements.projectName.focus(); });
  byId("closeIntakeBtn").addEventListener("click", () => { byId("smartIntakePanel").hidden = true; });
  byId("clearIntakeBtn").addEventListener("click", () => { byId("intakeText").value = ""; byId("intakeResult").innerHTML = ""; intakeReport = null; });
  byId("parseIntakeBtn").addEventListener("click", () => {
    const text = byId("intakeText").value.trim();
    if (!text) { showToast("请先粘贴客户资料"); return; }
    renderIntakeReport(SmartIntake.parse(text));
  });
  ["caseLibraryBtn", "inlineLibraryBtn"].forEach((id) => byId(id).addEventListener("click", () => { renderCaseLibrary(); activate("benchmark"); }));
  byId("importInput").addEventListener("change", async (event) => {
    const file = event.target.files?.[0]; if (!file) return;
    try { const parsed = JSON.parse(await file.text()); if (!parsed.values || typeof parsed.values !== "object") throw new Error("bad file"); loadedCaseId = parsed.loadedCaseId || null; currentCanonicalRecord = parsed.canonicalRecord || null; intakeEvidence = parsed.intakeEvidence || {}; restoreAssumptionState(parsed.assumptionState || currentCanonicalRecord?.assumption_state); setRawForm(parsed.values, { replace: true, defer: true }); if (currentCanonicalRecord) applyCanonicalToStorage(currentCanonicalRecord); calculate(); showToast("项目文件已导入；统一参数证据与用户确认状态已恢复"); } catch { showToast("导入失败：请选择本产品导出的项目文件"); }
    event.target.value = "";
  });
  window.addEventListener("beforeinstallprompt", (event) => { event.preventDefault(); deferredInstall = event; byId("installBtn").hidden = false; });
  byId("installBtn").addEventListener("click", async () => { if (!deferredInstall) return; deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; byId("installBtn").hidden = true; });
  window.addEventListener("appinstalled", () => showToast("已安装到设备，可离线运行核心计算"));

  window.EnergyBDApp = {
    activate,
    calculate,
    getRawForm: rawForm,
    setRawForm,
    newProject,
    saveProject,
    loadSample,
    loadHubeiV11Benchmark,
    showToast,
    getCurrent: () => current,
    adoptProvinceRefHours: (province, hours, sourceLabel = "PV案例库V2 P50") => {
      adoptedProvinceRef = { province, hours: Number(hours), sourceLabel };
      pvHoursManuallyEdited = false;
      form.elements.pvEquivalentHours.value = String(hours);
      calculate();
    },
    getAdoptedProvinceRef: () => adoptedProvinceRef,
    parseAndRenderIntake: (text) => {
      byId("smartIntakePanel").hidden = false;
      byId("intakeText").value = text;
      renderIntakeReport(SmartIntake.parse(text));
    },
    confirmIntakeNow: () => confirmIntake()
  };

  const saved = localStorage.getItem(STORE_KEY) || localStorage.getItem(LEGACY_STORE_KEY);
  if (saved) { try { const parsed = JSON.parse(saved); loadedCaseId = parsed.loadedCaseId || null; currentCanonicalRecord = parsed.canonicalRecord || null; intakeEvidence = parsed.intakeEvidence || {}; restoreAssumptionState(parsed.assumptionState || currentCanonicalRecord?.assumption_state); setRawForm(parsed.values, { replace: true, defer: true }); if (currentCanonicalRecord) applyCanonicalToStorage(currentCanonicalRecord); calculate(); } catch { calculate(); } } else calculate();
  renderCaseLibrary();
  if ("serviceWorker" in navigator && location.protocol !== "file:") window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
})();
