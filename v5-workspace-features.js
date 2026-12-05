(function () {
  "use strict";

  const HISTORY_KEY = "energy-bd-v5-project-history";
  const MAX_HISTORY = 30;
  const form = document.getElementById("projectForm");
  const escape = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (x, d = 2) => x === null || x === undefined || !Number.isFinite(Number(x)) ? "—" : Number(x).toLocaleString("zh-CN", { maximumFractionDigits: d });
  const fmtMoney = (x) => x === null || x === undefined || !Number.isFinite(Number(x)) ? "—" : Math.abs(x) >= 1e8 ? `¥${fmt(x / 1e8, 2)}亿` : Math.abs(x) >= 1e4 ? `¥${fmt(x / 1e4, 1)}万` : `¥${fmt(x, 0)}`;
  const fmtPct = (x) => x === null || x === undefined || !Number.isFinite(Number(x)) ? "—" : `${fmt(x * 100, 2)}%`;

  // =========================================================================
  // 1. Client-Side CSV / TSV / TXT / MD File Importer (V5.0 Ch. 6)
  // =========================================================================
  function parseDelimitedLine(line, delimiter) {
    const out = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
        else inQuotes = !inQuotes;
      } else if (ch === delimiter && !inQuotes) {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  }

  function normalizeImportedText(fileName, rawContent) {
    const clean = String(rawContent || "").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").trim();
    if (!clean) return { text: "", rows: 0, mode: "empty" };
    const ext = (fileName.split(".").pop() || "").toLowerCase();
    if (ext !== "csv" && ext !== "tsv") {
      return { text: clean, rows: clean.split("\n").filter(Boolean).length, mode: "text" };
    }
    const delimiter = ext === "tsv" ? "\t" : ",";
    const lines = clean.split("\n").map((l) => l.trim()).filter(Boolean);
    const outLines = [];
    lines.forEach((line, idx) => {
      const cols = parseDelimitedLine(line, delimiter).filter((c, i) => i < 3 || c !== "");
      if (!cols.length) return;
      // Skip pure header rows like "参数,数值,单位" or "Field,Value,Unit"
      if (idx === 0 && /^(?:参数|字段|指标|名称|项目参数|field|parameter|key|item)$/i.test(cols[0])) return;
      const key = cols[0] || "";
      const val = cols[1] || "";
      const unit = cols[2] || "";
      if (!key) return;
      if (!val) { outLines.push(key); return; }
      const combinedVal = unit && !val.includes(unit) ? `${val}${unit}` : val;
      outLines.push(`${key}：${combinedVal}`);
    });
    return { text: outLines.join("\n"), rows: outLines.length, mode: ext };
  }

  function bindFileImporter() {
    const input = document.getElementById("intakeFileInput");
    if (!input || input.dataset.v5Bound) return;
    input.dataset.v5Bound = "1";
    input.addEventListener("change", async (ev) => {
      const file = ev.target.files?.[0];
      if (!file) return;
      try {
        const raw = await file.text();
        const normalized = normalizeImportedText(file.name, raw);
        if (!normalized.text) {
          window.EnergyBDApp?.showToast("导入失败：文件内容为空");
          return;
        }
        const box = document.getElementById("intakeText");
        const panel = document.getElementById("smartIntakePanel");
        if (panel) panel.hidden = false;
        if (box) box.value = normalized.text;
        document.getElementById("parseIntakeBtn")?.click();
        window.EnergyBDApp?.showToast(`已本地导入 ${file.name}（提取 ${normalized.rows} 行）并完成智能解析`);
      } catch (err) {
        window.EnergyBDApp?.showToast(`文件读取失败：${err?.message || "请确认为UTF-8编码的文本或CSV表格"}`);
      } finally {
        input.value = "";
      }
    });
  }

  // =========================================================================
  // 2. Multi-Project History Manager & Side-by-Side Comparison (V5.0 Ch. 19)
  // =========================================================================
  function loadHistory() {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }

  function saveHistory(list) {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, MAX_HISTORY)));
    } catch {
      window.EnergyBDApp?.showToast("浏览器本地存储空间不足，请先导出备份并清理旧方案");
    }
  }

  function captureCurrentScheme(customName) {
    const s = window.CATL_E2E_SNAPSHOT || window.EnergyBDApp?.getCurrent?.();
    const finBundle = window.V3_FINANCE_SNAPSHOT;
    const rawForm = window.EnergyBDApp?.getRawForm ? window.EnergyBDApp.getRawForm() : {};
    if (!s && !Object.keys(rawForm).length) return null;

    const i = s?.effective_model_input || {};
    const pv = s?.pv_result || {};
    const bessStrict = s?.v11_strict_result || {};
    const fin = finBundle?.result;
    const hasPv = Number(pv.capacityMWp) > 0;
    const hasBess = Number(i.bessPowerMW) > 0 && Number(i.bessEnergyMWh) > 0;
    const domain = hasPv && hasBess ? "光储联合" : hasBess ? "工商业储能" : hasPv ? "工商业光伏" : "初筛草稿";
    const scaleParts = [];
    if (hasPv) scaleParts.push(`光伏 ${fmt(pv.capacityMWp, 2)} MWp`);
    if (hasBess) scaleParts.push(`储能 ${fmt(i.bessPowerMW, 2)}MW/${fmt(i.bessEnergyMWh, 2)}MWh`);

    const hasHardBlock = Boolean(s?.validation?.blockingErrors?.length);
    const hasFinConflict = Boolean(s?.validation?.financingErrors?.length);
    const totalInv = hasHardBlock ? null : (fin?.available
      ? finBundle.input.capexYuan
      : hasPv && hasBess
        ? s.combo_result?.investmentYuan
        : hasPv
          ? pv.investmentYuan
          : bessStrict?.readiness?.finance
            ? s.v11_strict_input?.capex_total_yuan
            : null);
    const y1Rev = hasHardBlock ? null : (fin?.rows?.[0]?.revenueExVATYuan
      ?? (hasPv ? pv.year1GrossValue : bessStrict?.metrics?.year1_gross_arbitrage_yuan ?? null));
    const irrPre = hasHardBlock ? null : (fin?.preTax?.irr ?? (bessStrict?.readiness?.finance ? bessStrict.metrics.project_pre_tax_irr : null));
    const irrEq = (hasHardBlock || hasFinConflict) ? null : (fin?.equityAfterTax?.irr ?? fin?.equityPreTax?.irr ?? bessStrict?.metrics?.equity_pre_tax_irr ?? null);
    const npvPre = hasHardBlock ? null : (fin?.preTax?.npv ?? (bessStrict?.readiness?.finance ? bessStrict.metrics.project_npv_yuan : null));
    const payback = hasHardBlock ? null : (fin?.preTax?.staticPayback
      ?? (bessStrict?.readiness?.finance ? bessStrict.metrics.project_static_payback_years : hasPv ? pv.staticPayback : null));

    const baseName = customName || rawForm.projectName || `${rawForm.region || "未命名"}${domain}方案`;
    const now = new Date();
    const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")} ${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

    const finiteOrNull = (v) => (v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v))) ? Number(v) : null;
    return {
      id: `sch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: baseName,
      savedAt: stamp,
      region: rawForm.region || i.region || "—",
      domain,
      scale: scaleParts.join(" + ") || "待定规模",
      investmentYuan: finiteOrNull(totalInv),
      y1RevYuan: finiteOrNull(y1Rev),
      irrPreTax: finiteOrNull(irrPre),
      irrEquity: finiteOrNull(irrEq),
      npvPreTax: finiteOrNull(npvPre),
      staticPayback: finiteOrNull(payback),
      financeYears: finBundle?.periodAudit?.financeYears || finBundle?.input?.years || null,
      formValues: rawForm,
      selected: true
    };
  }

  function saveCurrentToHistory(customName) {
    const snap = captureCurrentScheme(customName);
    if (!snap) {
      window.EnergyBDApp?.showToast("当前没有可保存的项目数据");
      return null;
    }
    const list = loadHistory();
    // Auto-select up to 4 most recent items for side-by-side comparison
    const selectedCount = list.filter((x) => x.selected).length;
    if (selectedCount >= 4) snap.selected = false;
    list.unshift(snap);
    saveHistory(list);
    renderCompareView();
    window.EnergyBDApp?.showToast(`已保存对比方案「${snap.name}」（共 ${list.length} 个本地方案）`);
    return snap;
  }

  function mountCompareTabAndButtons() {
    // 1. Add "方案对比" tab & view section
    const tabs = document.querySelector(".tabs");
    if (tabs && !tabs.querySelector('[data-view="compare"]')) {
      const btn = document.createElement("button");
      btn.className = "tab";
      btn.dataset.view = "compare";
      btn.textContent = "历史与方案对比";
      const reportTab = tabs.querySelector('[data-view="report"]');
      if (reportTab) reportTab.insertAdjacentElement("afterend", btn);
      else tabs.appendChild(btn);
      btn.addEventListener("click", () => {
        window.EnergyBDApp?.activate("compare");
        renderCompareView();
      });
    }
    const main = document.querySelector("main");
    if (main && !document.getElementById("compare")) {
      const sec = document.createElement("section");
      sec.id = "compare";
      sec.className = "view";
      sec.innerHTML = `<div id="compareRoot"></div>`;
      main.appendChild(sec);
    }

    // 2. Add quick "存为对比方案" button to top header actions
    const actions = document.querySelector(".header-actions");
    if (actions && !document.getElementById("v5SaveSchemeBtn")) {
      const saveSchemeBtn = document.createElement("button");
      saveSchemeBtn.type = "button";
      saveSchemeBtn.id = "v5SaveSchemeBtn";
      saveSchemeBtn.className = "ghost";
      saveSchemeBtn.textContent = "存为对比方案";
      saveSchemeBtn.addEventListener("click", () => saveCurrentToHistory());
      const saveBtn = document.getElementById("saveBtn");
      if (saveBtn) saveBtn.insertAdjacentElement("afterend", saveSchemeBtn);
      else actions.appendChild(saveSchemeBtn);
    }

    // 3. Add Compare shortcut to mobile bottom nav if present
    const mnav = document.getElementById("v5MobileNav");
    if (mnav && !mnav.querySelector('[data-mnav="compare"]')) {
      const cbtn = document.createElement("button");
      cbtn.type = "button";
      cbtn.dataset.mnav = "compare";
      cbtn.textContent = "对比";
      cbtn.addEventListener("click", () => {
        window.EnergyBDApp?.activate("compare");
        mnav.querySelectorAll("[data-mnav]").forEach((b) => b.classList.toggle("active", b.dataset.mnav === "compare"));
        renderCompareView();
      });
      const benchBtn = mnav.querySelector('[data-mnav="benchmark"]');
      if (benchBtn) benchBtn.insertAdjacentElement("beforebegin", cbtn);
    }
  }

  function renderCompareView() {
    const root = document.getElementById("compareRoot");
    if (!root) return;
    const list = loadHistory();
    const selected = list.filter((x) => x.selected).slice(0, 4);

    // Compute highlights across selected schemes
    const maxIrr = selected.reduce((m, x) => x.irrPreTax !== null && (m === null || x.irrPreTax > m) ? x.irrPreTax : m, null);
    const maxNpv = selected.reduce((m, x) => x.npvPreTax !== null && (m === null || x.npvPreTax > m) ? x.npvPreTax : m, null);
    const minPayback = selected.reduce((m, x) => x.staticPayback !== null && (m === null || x.staticPayback < m) ? x.staticPayback : m, null);

    const compareMatrixHtml = selected.length >= 2 ? `
      <section class="panel v5-compare-matrix" id="v5CompareMatrix">
        <div class="v5-compare-head">
          <div><span class="v5-tag live">横向方案对比（已选 ${selected.length} 个方案）</span><h3>多方案核心经济性对比表</h3></div>
          <small>绿色高亮代表所选方案中的最优经济指标（基于各自当前保存口径）</small>
        </div>
        <div class="v3-scroll">
          <table id="v5CompareTable">
            <thead>
              <tr>
                <th>对比指标</th>
                ${selected.map((x) => `<th>${escape(x.name)}<br><small>${escape(x.region)} · ${escape(x.domain)}</small></th>`).join("")}
              </tr>
            </thead>
            <tbody>
              <tr><td>建设规模</td>${selected.map((x) => `<td>${escape(x.scale)}</td>`).join("")}</tr>
              <tr><td>财务测算周期</td>${selected.map((x) => `<td>${x.financeYears ? `${x.financeYears} 年` : "—"}</td>`).join("")}</tr>
              <tr><td>项目总投资（CAPEX）</td>${selected.map((x) => `<td>${fmtMoney(x.investmentYuan)}</td>`).join("")}</tr>
              <tr><td>首年节电/套利收入</td>${selected.map((x) => `<td>${fmtMoney(x.y1RevYuan)}</td>`).join("")}</tr>
              <tr><td>项目税前 IRR（内部收益率）</td>${selected.map((x) => `<td class="${maxIrr !== null && x.irrPreTax === maxIrr ? "v5-best-cell" : ""}"><strong>${fmtPct(x.irrPreTax)}</strong>${maxIrr !== null && x.irrPreTax === maxIrr ? ' <span class="v5-best-badge">最高</span>' : ""}</td>`).join("")}</tr>
              <tr><td>资本金 IRR</td>${selected.map((x) => `<td>${fmtPct(x.irrEquity)}</td>`).join("")}</tr>
              <tr><td>税前 NPV（净现值）</td>${selected.map((x) => `<td class="${maxNpv !== null && x.npvPreTax === maxNpv ? "v5-best-cell" : ""}"><strong>${fmtMoney(x.npvPreTax)}</strong>${maxNpv !== null && x.npvPreTax === maxNpv ? ' <span class="v5-best-badge">最高</span>' : ""}</td>`).join("")}</tr>
              <tr><td>静态回收期</td>${selected.map((x) => `<td class="${minPayback !== null && x.staticPayback === minPayback ? "v5-best-cell" : ""}"><strong>${x.staticPayback !== null ? `${fmt(x.staticPayback, 2)} 年` : "—"}</strong>${minPayback !== null && x.staticPayback === minPayback ? ' <span class="v5-best-badge">最快</span>' : ""}</td>`).join("")}</tr>
              <tr><td>保存时间</td>${selected.map((x) => `<td>${escape(x.savedAt)}</td>`).join("")}</tr>
            </tbody>
          </table>
        </div>
      </section>` : `
      <section class="panel v5-compare-empty">
        <h3>多方案横向对比</h3>
        <p>${list.length === 0 ? "暂无已保存的项目方案。请先完成一次测算并点击下方「将当前项目存为对比方案」。" : "请在下方的历史项目列表中勾选至少 2 个方案（最多 4 个）即可生成横向对比表。"}</p>
      </section>`;

    const historyRowsHtml = list.length ? list.map((item) => `
      <tr data-scheme-id="${escape(item.id)}">
        <td><input type="checkbox" data-toggle-compare="${escape(item.id)}" ${item.selected ? "checked" : ""} aria-label="选中对比 ${escape(item.name)}"></td>
        <td><strong>${escape(item.name)}</strong><br><small>${escape(item.savedAt)}</small></td>
        <td>${escape(item.region)} · ${escape(item.domain)}</td>
        <td>${escape(item.scale)}</td>
        <td>${fmtMoney(item.investmentYuan)}</td>
        <td>${fmtPct(item.irrPreTax)}</td>
        <td>${item.staticPayback !== null ? `${fmt(item.staticPayback, 2)} 年` : "—"}</td>
        <td class="v5-hist-actions">
          <button type="button" class="ghost" data-load-scheme="${escape(item.id)}">加载</button>
          <button type="button" class="ghost danger" data-del-scheme="${escape(item.id)}">删除</button>
        </td>
      </tr>`).join("") : `<tr><td colspan="8">尚无本地历史项目记录。</td></tr>`;

    root.innerHTML = `
      <section class="panel v5-history-bar">
        <div class="v5-compare-head">
          <div>
            <span class="v5-tag ref">本机浏览器持久化（localStorage）· 支持 JSON 备份</span>
            <h2>历史项目管理与多方案横向对比</h2>
          </div>
          <div class="v5-hist-toolbar">
            <button type="button" class="primary" id="v5SaveNowCompareBtn">+ 将当前项目存为对比方案</button>
            <button type="button" class="ghost" id="v5ExportHistoryBtn">导出全部方案(JSON)</button>
            <label class="ghost file-button">导入方案库(JSON)<input type="file" id="v5ImportHistoryInput" accept="application/json" hidden></label>
            ${list.length ? `<button type="button" class="ghost danger" id="v5ClearHistoryBtn">清空历史</button>` : ""}
          </div>
        </div>
        <p class="v5-storage-boundary">数据隐私与边界说明：本工作台为纯前端本地计算架构，所有历史项目仅保存在您当前设备的浏览器本地存储中，支持导出 JSON 文件用于跨设备备份或团队共享，不会向外部云端服务器上传客户敏感资料。</p>
      </section>
      ${compareMatrixHtml}
      <section class="panel v5-history-list">
        <h3>已保存的历史项目与方案列表（共 ${list.length} 个，勾选 2–4 个即可横向对比）</h3>
        <div class="v3-scroll">
          <table>
            <thead>
              <tr><th>对比</th><th>方案名称</th><th>地区/路线</th><th>配置规模</th><th>总投资</th><th>税前IRR</th><th>静态回收期</th><th>操作</th></tr>
            </thead>
            <tbody>${historyRowsHtml}</tbody>
          </table>
        </div>
      </section>`;

    document.getElementById("v5SaveNowCompareBtn")?.addEventListener("click", () => saveCurrentToHistory());
    document.getElementById("v5ExportHistoryBtn")?.addEventListener("click", () => {
      const data = JSON.stringify({ exportedAt: new Date().toISOString(), app: "Energy BD Copilot V5.0", schemes: loadHistory() }, null, 2);
      const blob = new Blob([data], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `energy-bd-schemes-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
      window.EnergyBDApp?.showToast("已导出全部历史方案 JSON 文件");
    });
    document.getElementById("v5ImportHistoryInput")?.addEventListener("change", async (ev) => {
      const f = ev.target.files?.[0];
      if (!f) return;
      try {
        const parsed = JSON.parse(await f.text());
        const incoming = Array.isArray(parsed.schemes) ? parsed.schemes : Array.isArray(parsed) ? parsed : null;
        if (!incoming) throw new Error("格式不正确");
        const merged = [...incoming, ...loadHistory()].slice(0, MAX_HISTORY);
        saveHistory(merged);
        renderCompareView();
        window.EnergyBDApp?.showToast(`已导入 ${incoming.length} 个方案`);
      } catch {
        window.EnergyBDApp?.showToast("导入失败：请选择本软件导出的方案库 JSON 文件");
      }
      ev.target.value = "";
    });
    document.getElementById("v5ClearHistoryBtn")?.addEventListener("click", () => {
      saveHistory([]);
      renderCompareView();
      window.EnergyBDApp?.showToast("已清空本地历史方案列表");
    });

    root.querySelectorAll("[data-toggle-compare]").forEach((cb) => {
      cb.addEventListener("change", () => {
        const items = loadHistory();
        const target = items.find((x) => x.id === cb.dataset.toggleCompare);
        if (!target) return;
        if (cb.checked && items.filter((x) => x.selected).length >= 4) {
          cb.checked = false;
          window.EnergyBDApp?.showToast("最多同时横向对比 4 个方案，请先取消勾选其他方案");
          return;
        }
        target.selected = cb.checked;
        saveHistory(items);
        renderCompareView();
      });
    });

    root.querySelectorAll("[data-load-scheme]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = loadHistory().find((x) => x.id === btn.dataset.loadScheme);
        if (!item || !item.formValues) return;
        window.EnergyBDApp?.setRawForm(item.formValues, { replace: true });
        window.EnergyBDApp?.activate("results");
        window.EnergyBDApp?.showToast(`已加载方案「${item.name}」并重新运行测算`);
      });
    });

    root.querySelectorAll("[data-del-scheme]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const remaining = loadHistory().filter((x) => x.id !== btn.dataset.delScheme);
        saveHistory(remaining);
        renderCompareView();
        window.EnergyBDApp?.showToast("已删除该历史方案");
      });
    });
  }

  // Mount everything on load
  bindFileImporter();
  mountCompareTabAndButtons();
  renderCompareView();

  window.V5WorkspaceFeatures = {
    normalizeImportedText,
    loadHistory,
    saveCurrentToHistory,
    renderCompareView
  };
})();
