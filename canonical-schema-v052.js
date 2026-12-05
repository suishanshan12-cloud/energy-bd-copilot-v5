(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.CanonicalSchemaV052 = api;
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  const VERSION = "CANONICAL_SCHEMA_V0.5.2";
  const UNKNOWN = "Unknown";
  const known = (value) => value !== undefined && value !== null && value !== "" && value !== UNKNOWN;

  const fields = {
    project: [
      "project_name", "province", "city", "project_location_detail", "industry", "project_type", "grid_connection_date", "annual_load_kWh", "data_year", "data_type", "evidence_grade"
    ],
    pv: [
      "roof_area_gross_m2", "roof_area_m2", "roof_area_usable_m2", "roof_area_basis", "roof_type",
      "capacity_dc_MWp", "capacity_ac_MW", "dc_ac_ratio", "capacity_basis",
      "annual_generation_actual_kWh", "annual_generation_design_kWh", "annual_generation_year", "generation_data_type", "equivalent_hours", "annual_series", "pv_auxiliary_consumption_rate",
      "self_use_ratio", "grid_export_mode", "retail_tariff_yuan_kWh", "export_tariff_yuan_kWh",
      "pv_capex_total_yuan", "pv_capex_dynamic_total_yuan", "pv_capex_yuan_per_W", "capex_scope", "epc_scope", "pv_opex_fixed_yuan_year", "pv_opex_yuan_W_year",
      "pv_degradation_constant_annual", "pv_operating_years"
    ],
    bess: [
      "business_model", "bess_power_MW", "charge_power_MW", "discharge_power_MW", "bess_energy_nominal_MWh", "bess_energy_usable_MWh", "bess_duration_hours",
      "battery_chemistry", "footprint_m2", "fire_protection", "bess_connection_voltage_kV", "bess_connection_position", "bess_system_count", "bess_unit_spec",
      "bess_c_rate", "bess_dod", "bess_soc_min", "bess_soc_max",
      "bess_charge_efficiency", "bess_discharge_efficiency", "bess_round_trip_efficiency", "bess_auxiliary_loss",
      "bess_degradation_constant_annual", "bess_degradation_first_year", "bess_degradation_later_year", "bess_soh_curve",
      "bess_annual_charge_energy_MWh", "bess_annual_discharge_energy_MWh", "bess_energy_metering_boundary",
      "bess_efc_per_year", "bess_cycles_per_day", "bess_cycle_strategy", "bess_operating_days",
      "bess_charge_tariff_path", "bess_discharge_tariff_path",
      "tariff_sharp_yuan_kWh", "tariff_peak_yuan_kWh", "tariff_flat_yuan_kWh", "tariff_valley_yuan_kWh",
      "bess_capex_total_yuan", "bess_capex_yuan_per_Wh", "bess_opex_fixed_yuan_year",
      "bess_opex_yuan_Wh_year", "bess_opex_capex_ratio", "bess_opex_original_basis", "bess_operating_years",
      "annual_revenue_yuan", "project_irr", "equity_irr", "npv_yuan", "static_payback_years", "dynamic_payback_years"
    ],
    capex: [
      "capex_original_value", "capex_original_unit", "capex_domain", "capex_total_yuan", "capex_scope",
      "capex_equipment_yuan", "capex_epc_yuan", "capex_civil_yuan", "capex_grid_yuan"
    ],
    evidence: [
      "source_type", "source_reference", "raw_text", "calculation_basis", "definition_status", "mapping_status"
    ],
    future_only: [
      "load_curve_15min", "demand_charge_rule", "demand_management_revenue", "ancillary_service_revenue",
      "spot_market_revenue", "replacement_schedule", "salvage_value", "repayment_method", "vat_rate",
      "depreciation_schedule", "joint_dispatch_configuration"
    ]
  };

  const allFields = [...new Set(Object.values(fields).flat())];
  const v1CalculationFields = new Set([
    "province", "industry", "roof_area_usable_m2", "capacity_dc_MWp", "equivalent_hours", "self_use_ratio",
    "retail_tariff_yuan_kWh", "export_tariff_yuan_kWh", "pv_capex_yuan_per_W", "pv_opex_yuan_W_year",
    "pv_degradation_constant_annual", "pv_operating_years", "bess_power_MW", "bess_energy_nominal_MWh",
    "bess_dod", "bess_round_trip_efficiency", "bess_degradation_constant_annual", "bess_cycles_per_day",
    "bess_operating_days", "tariff_sharp_yuan_kWh", "tariff_peak_yuan_kWh", "tariff_flat_yuan_kWh",
    "tariff_valley_yuan_kWh", "bess_capex_yuan_per_Wh", "bess_opex_capex_ratio", "bess_operating_years"
  ]);

  const futureModelFields = new Set([
    "bess_charge_efficiency", "bess_discharge_efficiency", "bess_auxiliary_loss",
    "bess_degradation_first_year", "bess_degradation_later_year", "bess_soh_curve",
    "replacement_schedule", "salvage_value", "repayment_method", "vat_rate", "depreciation_schedule",
    "load_curve_15min", "demand_charge_rule", "joint_dispatch_configuration"
  ]);

  const emptyNormalized = () => Object.fromEntries(allFields.map((key) => [key, UNKNOWN]));

  function evidence(value, unit, definition, sourceReference, mappingStatus, conversionRule = "DIRECT", rawText = "") {
    return {
      raw_text_fragment: rawText || String(value ?? ""),
      raw_value: value,
      raw_unit: unit || UNKNOWN,
      standard_value: value,
      standard_unit: unit || UNKNOWN,
      definition: definition || UNKNOWN,
      source: sourceReference || UNKNOWN,
      conversion_rule: conversionRule,
      mapping_status: mappingStatus || "DIRECT"
    };
  }

  function set(record, field, value, meta = {}) {
    if (!known(value)) return;
    record.normalized[field] = value;
    record.raw[field] = evidence(
      meta.raw_value ?? value,
      meta.raw_unit,
      meta.definition,
      meta.source,
      meta.mapping_status || "DIRECT",
      meta.conversion_rule || "DIRECT",
      meta.raw_text
    );
  }

  function normalizeCase(caseItem) {
    const record = {
      schema_version: VERSION,
      case_id: caseItem.case_id,
      raw: {},
      normalized: emptyNormalized(),
      unknown_fields: [],
      conversion_log: [],
      model_boundary: "Storage/mapping/audit only for fields outside PV_Model_V1 and BESS_Model_V1"
    };
    const f = caseItem.fields || {};
    const source = (caseItem.sources || []).map((item) => item.source_id).join(";") || "CASE_LIBRARY_V1";
    set(record, "project_name", caseItem.case_name, { raw_unit: "text", definition: "案例名称", source });
    set(record, "province", caseItem.province, { raw_unit: "text", definition: "省份", source });
    set(record, "city", caseItem.city, { raw_unit: "text", definition: "城市", source });
    set(record, "industry", caseItem.industry, { raw_unit: "text", definition: "行业", source });
    set(record, "project_type", caseItem.project_type, { raw_unit: "text", definition: "项目类型", source });
    set(record, "data_year", caseItem.year, { raw_unit: "year", definition: "披露或项目年份", source });
    set(record, "data_type", caseItem.data_type, { raw_unit: "enum", definition: "真实运行/设计招标/第三方测算", source });
    set(record, "evidence_grade", caseItem.evidence_grade, { raw_unit: "enum", definition: "证据等级", source });
    set(record, "roof_type", f.roof_type, { raw_unit: "text", definition: "屋顶类型", source });
    set(record, "roof_area_m2", f.roof_area_m2, { raw_unit: "m2", definition: "来源披露屋顶/场地面积，具体可利用口径需核对", source, mapping_status: "DEFINITION_UNCERTAIN" });
    if (known(f.pv_capacity_MWp)) {
      const basis = String(f.capacity_basis || "");
      if (/^AC$/.test(basis)) set(record, "capacity_ac_MW", f.pv_capacity_MWp, { raw_unit: "MW AC", definition: "交流侧容量", source });
      else if (/DC/.test(basis)) set(record, "capacity_dc_MWp", f.pv_capacity_MWp, { raw_unit: "MWp DC", definition: "直流侧容量", source });
      else set(record, "capacity_dc_MWp", f.pv_capacity_MWp, { raw_unit: "MW", definition: "来源未明确DC/AC", source, mapping_status: "DEFINITION_UNCERTAIN" });
      set(record, "capacity_basis", f.capacity_basis, { raw_unit: "enum", definition: "DC/AC/未注明", source });
    }
    if (known(f.annual_generation_kWh)) {
      const target = /真实运行/.test(caseItem.data_type || "") ? "annual_generation_actual_kWh" : "annual_generation_design_kWh";
      set(record, target, f.annual_generation_kWh, { raw_unit: "kWh/year", definition: caseItem.data_type, source });
      set(record, "annual_generation_year", caseItem.year, { raw_unit: "year", definition: "发电量对应披露年份", source });
      set(record, "generation_data_type", caseItem.data_type, { raw_unit: "enum", definition: "发电量证据口径", source });
    }
    set(record, "self_use_ratio", f.self_use_ratio, { raw_unit: "ratio", definition: "自发自用率", source });
    set(record, "grid_export_mode", f.grid_mode, { raw_unit: "text", definition: "并网/余电模式", source });
    set(record, "pv_capex_yuan_per_W", f.capex_yuan_per_W, { raw_unit: "yuan/W", definition: "光伏投资强度", source, mapping_status: "CONVERTED", conversion_rule: "published/derived project investment ÷ disclosed PV capacity" });
    set(record, "bess_power_MW", f.bess_power_MW, { raw_unit: "MW", definition: "储能额定功率", source });
    set(record, "bess_energy_nominal_MWh", f.bess_energy_MWh, { raw_unit: "MWh", definition: "储能额定能量", source });
    set(record, "business_model", f.business_model, { raw_unit: "text", definition: "商业/应用模式", source });
    if (known(f.bess_power_MW) && known(f.bess_energy_MWh) && Number(f.bess_power_MW) > 0) {
      set(record, "bess_duration_hours", Number(f.bess_energy_MWh) / Number(f.bess_power_MW), { raw_value: `${f.bess_energy_MWh}/${f.bess_power_MW}`, raw_unit: "MWh/MW", definition: "额定时长", source, mapping_status: "CONVERTED", conversion_rule: "MWh ÷ MW" });
    }
    set(record, "bess_dod", f.dod, { raw_unit: "ratio", definition: "放电深度", source });
    set(record, "bess_round_trip_efficiency", f.round_trip_efficiency, { raw_unit: "ratio", definition: "往返效率", source });
    set(record, "bess_degradation_constant_annual", f.degradation_rate, { raw_unit: "ratio/year", definition: "单一年度衰减率", source });
    set(record, "bess_cycles_per_day", f.cycles_per_day, { raw_unit: "cycles/day", definition: "每日循环次数", source });
    set(record, "bess_efc_per_year", f.cycles_per_year, { raw_unit: "cycles/year", definition: "来源披露年循环次数；EFC定义需核对", source, mapping_status: "DEFINITION_UNCERTAIN" });
    set(record, "bess_capex_yuan_per_Wh", f.capex_yuan_per_Wh, { raw_unit: "yuan/Wh", definition: "储能投资强度", source, mapping_status: "CONVERTED", conversion_rule: "published/derived project investment ÷ disclosed nominal energy" });
    set(record, "tariff_peak_yuan_kWh", f.peak_tariff_yuan_kWh, { raw_unit: "yuan/kWh", definition: "峰电价", source });
    set(record, "tariff_flat_yuan_kWh", f.flat_tariff_yuan_kWh, { raw_unit: "yuan/kWh", definition: "平电价", source });
    set(record, "tariff_valley_yuan_kWh", f.valley_tariff_yuan_kWh, { raw_unit: "yuan/kWh", definition: "谷电价", source });
    set(record, "tariff_sharp_yuan_kWh", f.sharp_tariff_yuan_kWh, { raw_unit: "yuan/kWh", definition: "尖峰电价", source });
    set(record, "project_irr", f.irr, { raw_unit: "ratio", definition: "公开项目IRR", source });
    set(record, "npv_yuan", f.npv_yuan, { raw_unit: "yuan", definition: "公开NPV", source });
    set(record, "static_payback_years", f.payback_years, { raw_unit: "year", definition: "公开回收期，静态/动态口径未明确时需保留定义不确定", source, mapping_status: "DEFINITION_UNCERTAIN" });
    set(record, "calculation_basis", caseItem.notes, { raw_unit: "text", definition: "案例口径与异常说明", source });
    record.unknown_fields = allFields.filter((field) => !known(record.normalized[field]));
    record.conversion_log = Object.entries(record.raw).filter(([, item]) => item.mapping_status === "CONVERTED" || item.mapping_status === "DEFINITION_UNCERTAIN").map(([field, item]) => ({ field, status: item.mapping_status, rule: item.conversion_rule, definition: item.definition }));
    return record;
  }

  const FORM_MAPPING = {
    project_name: "projectName", province: "region", industry: "industry", annual_load_kWh: "annualLoadKWh",
    roof_area_usable_m2: "roofAreaM2", capacity_dc_MWp: "pvCapacityOverrideMWp", capacity_ac_MW: "pvCapacityAcMW", equivalent_hours: "pvEquivalentHours", pv_capex_yuan_per_W: "pvCapexYuanPerW",
    self_use_ratio_percent: "pvSelfUseRatio", grid_export_mode: "pvGridExportMode", retail_tariff_yuan_kWh: "retailTariff", export_tariff_yuan_kWh: "exportTariff",
    pv_opex_yuan_W_year: "pvOpexYuanPerWYear", pv_degradation_percent: "pvDegradation", pv_operating_years: "pvLifeYears",
    bess_power_MW: "bessPowerMW", bess_energy_nominal_MWh: "bessEnergyMWh", bess_capex_yuan_per_Wh: "bessCapexYuanPerWh",
    tariff_valley_yuan_kWh: "valleyTariff", tariff_flat_yuan_kWh: "flatTariff", tariff_peak_yuan_kWh: "peakTariff", tariff_sharp_yuan_kWh: "sharpTariff",
    cycle1_days: "cycle1Days", cycle2_days: "cycle2Days", bess_dod_percent: "bessDod", bess_round_trip_efficiency_percent: "bessRoundTripEfficiency",
    bess_degradation_percent: "bessDegradation", bess_opex_capex_percent: "bessOpexRatio", bess_operating_years: "bessLifeYears"
  };

  return { VERSION, UNKNOWN, fields, allFields, v1CalculationFields, futureModelFields, FORM_MAPPING, known, emptyNormalized, evidence, normalizeCase };
});
