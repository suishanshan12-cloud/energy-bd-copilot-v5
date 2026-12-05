(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.PVAnnualSeriesV1 = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const VERSION = "PV_ANNUAL_SERIES_V1";
  const HOURS_BASIS = Object.freeze({
    NET: "NET",
    GROSS_WITH_DEGRADATION: "GROSS_WITH_DEGRADATION",
    UNRESOLVED: "UNRESOLVED"
  });
  const number = (value) => value === "" || value === null || value === undefined || !Number.isFinite(Number(value)) ? null : Number(value);

  function normalizeSeries(series) {
    if (!series || typeof series !== "object" || Array.isArray(series)) return [];
    return Object.entries(series).map(([yearKey, source]) => ({
      ...source,
      year: Number(source?.year ?? yearKey)
    })).filter((row) => Number.isInteger(row.year)).sort((a, b) => a.year - b.year);
  }

  function calculate(input = {}) {
    const capacityMWp = number(input.capacityMWp);
    const auxiliaryConsumptionRate = number(input.auxiliaryConsumptionRate);
    const defaultHoursBasis = input.hoursBasis || HOURS_BASIS.UNRESOLVED;
    const rows = normalizeSeries(input.annualSeries);
    const audits = [];

    if (!(capacityMWp > 0)) {
      return { version: VERSION, available: false, rows: [], audits: [{ id: "capacity", status: "BLOCKED", detail: "缺少有效光伏直流装机容量。" }] };
    }
    if (!(auxiliaryConsumptionRate >= 0 && auxiliaryConsumptionRate < 1)) {
      return { version: VERSION, available: false, rows: [], audits: [{ id: "auxiliary_rate", status: "BLOCKED", detail: "厂用电率必须在0%（含）到100%（不含）之间。" }] };
    }
    if (!rows.length) {
      return { version: VERSION, available: false, rows: [], audits: [{ id: "annual_series", status: "BLOCKED", detail: "没有可计算的年度时间序列。" }] };
    }

    const calculated = rows.map((row) => {
      const equivalentHours = number(row.equivalent_hours);
      const degradationCoefficient = number(row.degradation_coefficient);
      const hoursBasis = row.hours_basis || defaultHoursBasis;
      const rowAudits = [];
      if (!(equivalentHours > 0)) {
        rowAudits.push({ id: "equivalent_hours", status: "BLOCKED", detail: `${row.year}年缺少年等效利用小时；不调用全国默认值。` });
        return { ...row, hours_basis: hoursBasis, generation_kWh: null, grid_generation_kWh: null, available: false, audits: rowAudits };
      }
      let degradationMultiplier = 1;
      if (hoursBasis === HOURS_BASIS.GROSS_WITH_DEGRADATION) {
        if (!(degradationCoefficient > 0 && degradationCoefficient <= 1)) {
          rowAudits.push({ id: "degradation", status: "BLOCKED", detail: `${row.year}年采用衰减前利用小时，但缺少有效衰减系数。` });
          return { ...row, hours_basis: hoursBasis, generation_kWh: null, grid_generation_kWh: null, available: false, audits: rowAudits };
        }
        degradationMultiplier = degradationCoefficient;
        rowAudits.push({ id: "degradation", status: "PASS", detail: `${row.year}年按已确认的衰减前利用小时口径，仅乘一次衰减系数${degradationCoefficient}。` });
      } else if (hoursBasis === HOURS_BASIS.NET) {
        rowAudits.push({ id: "degradation", status: "PASS", detail: `${row.year}年按净等效利用小时口径；保留衰减系数证据，但不重复扣减。` });
      } else {
        rowAudits.push({ id: "hours_basis", status: "BLOCKED", detail: `${row.year}年利用小时毛/净口径未确认。` });
        return { ...row, hours_basis: hoursBasis, generation_kWh: null, grid_generation_kWh: null, available: false, audits: rowAudits };
      }

      const generationKWh = capacityMWp * 1000 * equivalentHours * degradationMultiplier;
      const gridGenerationKWh = generationKWh * (1 - auxiliaryConsumptionRate);
      rowAudits.push({ id: "generation", status: "PASS", detail: `${capacityMWp}MWp × 1000 × ${equivalentHours}小时 × ${degradationMultiplier} = ${generationKWh}kWh。` });
      rowAudits.push({ id: "auxiliary", status: "PASS", detail: `上网电量仅在发电量后扣一次厂用电率${auxiliaryConsumptionRate}。` });
      return {
        ...row,
        hours_basis: hoursBasis,
        degradation_multiplier_applied: degradationMultiplier,
        auxiliary_consumption_rate: auxiliaryConsumptionRate,
        generation_kWh: generationKWh,
        grid_generation_kWh: gridGenerationKWh,
        available: true,
        audits: rowAudits
      };
    });

    const blocked = calculated.filter((row) => !row.available);
    audits.push({ id: "coverage", status: blocked.length ? "BLOCKED" : "PASS", detail: blocked.length ? `${blocked.length}个年度缺少可计算证据。` : `${calculated.length}个年度全部可计算。` });
    audits.push({ id: "tariff_independence", status: "PASS", detail: "标杆电价和补贴电价不参与发电量或上网电量计算。" });
    return {
      version: VERSION,
      available: blocked.length === 0,
      capacity_MWp: capacityMWp,
      hours_basis: defaultHoursBasis,
      auxiliary_consumption_rate: auxiliaryConsumptionRate,
      rows: calculated,
      audits
    };
  }

  return { VERSION, HOURS_BASIS, normalizeSeries, calculate };
});
