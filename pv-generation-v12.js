(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.PVGenerationV12 = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const VERSION = "PV_GENERATION_MODEL_V1.2";
  const HOURS_TYPES = Object.freeze({ NET: "NET", GROSS: "GROSS", UNRESOLVED: "UNRESOLVED" });
  const SOURCE_MODES = Object.freeze({
    PROJECT_DISCLOSED: "PROJECT_DISCLOSED",
    TRACEABLE_DERIVED: "TRACEABLE_DERIVED",
    BENCHMARK_CONFIRMED: "BENCHMARK_CONFIRMED",
    SCENARIO: "SCENARIO",
    MISSING: "MISSING"
  });
  const number = (value) => value === "" || value === null || value === undefined || !Number.isFinite(Number(value)) ? null : Number(value);

  function calculate(input = {}) {
    const capacityDCMWp = number(input.capacityDCMWp);
    const capacityACMW = number(input.capacityACMW);
    const equivalentHours = number(input.equivalentHours);
    const hoursType = input.hoursType || HOURS_TYPES.UNRESOLVED;
    const sourceMode = input.sourceMode || SOURCE_MODES.MISSING;
    const periodBasis = input.periodBasis || "REFERENCE_YEAR_UNSPECIFIED";
    const systemEfficiency = number(input.systemEfficiency);
    const audits = [];

    if (!(capacityDCMWp > 0)) {
      audits.push({ id: "capacity_dc", status: "BLOCKED", detail: "缺少明确的光伏直流装机容量，不能把交流侧容量静默当作直流侧容量。" });
      return { model: VERSION, available: false, generationKWh: null, audits, basis: null };
    }
    audits.push({ id: "capacity_dc", status: "PASS", detail: `采用直流侧装机容量${capacityDCMWp}MWp；交流侧容量${capacityACMW > 0 ? `${capacityACMW}MW` : "未提供"}仅保存，不混入发电公式。` });

    if (!(equivalentHours > 0) || sourceMode === SOURCE_MODES.MISSING) {
      audits.push({ id: "equivalent_hours", status: "BLOCKED", detail: "项目值和获准案例库建议均不可用；保持数据缺失，不使用全国统一默认值。" });
      return { model: VERSION, available: false, generationKWh: null, audits, basis: { capacityDCMWp, equivalentHours: null, sourceMode, hoursType } };
    }
    if (hoursType === HOURS_TYPES.UNRESOLVED) {
      audits.push({ id: "hours_definition", status: "BLOCKED", detail: "年等效利用小时的毛/净口径未确认；不能决定是否需要乘系统效率。" });
      return { model: VERSION, available: false, generationKWh: null, audits, basis: { capacityDCMWp, equivalentHours, sourceMode, hoursType } };
    }

    let lossMultiplier = 1;
    if (hoursType === HOURS_TYPES.GROSS) {
      if (!(systemEfficiency > 0 && systemEfficiency <= 1)) {
        audits.push({ id: "system_efficiency", status: "BLOCKED", detail: "毛等效利用小时需要同一边界的系统效率；当前未提供，不能计算净发电量。" });
        return { model: VERSION, available: false, generationKWh: null, audits, basis: { capacityDCMWp, equivalentHours, sourceMode, hoursType, systemEfficiency: null } };
      }
      lossMultiplier = systemEfficiency;
      audits.push({ id: "system_efficiency", status: "PASS", detail: `毛等效利用小时乘一次系统效率${systemEfficiency}；不重复扣减。` });
    } else {
      audits.push({ id: "system_efficiency", status: "PASS", detail: "采用净等效利用小时；系统、逆变、线路及可利用率损失已包含，不再重复乘效率。" });
    }

    const generationKWh = capacityDCMWp * 1000 * equivalentHours * lossMultiplier;
    audits.push({ id: "generation_formula", status: "PASS", detail: `${capacityDCMWp}MWp × 1000 × ${equivalentHours}小时 × ${lossMultiplier} = ${generationKWh}kWh。` });
    audits.push({ id: "degradation", status: "PASS", detail: `${periodBasis === "AVERAGE_ANNUAL" ? "该小时数代表多年平均年度" : "该小时数代表来源披露的参考年度"}；未再次扣首年或后续衰减。逐年现金流需另按已确认的年份口径生成。` });

    return {
      model: VERSION,
      available: true,
      generationKWh,
      audits,
      basis: {
        capacityDCMWp,
        capacityACMW,
        equivalentHours,
        hoursType,
        periodBasis,
        sourceMode,
        sourceLabel: input.sourceLabel || "来源待补充",
        evidenceGrade: input.evidenceGrade || "待复核",
        matchingTier: input.matchingTier || null,
        sampleN: number(input.sampleN),
        benchmarkVersion: input.benchmarkVersion || null,
        sourceCaseIds: Array.isArray(input.sourceCaseIds) ? input.sourceCaseIds : [],
        sourceUrls: Array.isArray(input.sourceUrls) ? input.sourceUrls : [],
        systemEfficiencyApplied: hoursType === HOURS_TYPES.GROSS ? systemEfficiency : null,
        lossMultiplier,
        formula: "直流装机容量(MWp) × 1000 × 年等效利用小时(h/年) × 损失系数",
        independentPrediction: sourceMode === SOURCE_MODES.BENCHMARK_CONFIRMED,
        usesProjectDisclosedHours: [SOURCE_MODES.PROJECT_DISCLOSED, SOURCE_MODES.TRACEABLE_DERIVED].includes(sourceMode)
      }
    };
  }

  return { VERSION, HOURS_TYPES, SOURCE_MODES, calculate };
});
