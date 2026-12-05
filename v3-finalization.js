(function(){
  'use strict';
  const form=document.getElementById('projectForm'),F=window.EnergyFinanceV3,D=window.RealCaseValidationV3;
  const el=n=>form.elements[n],value=n=>el(n)?.value??'',n=n=>F.num(value(n));
  const rate=key=>n(key)===null?null:n(key)/100;
  const checked=n=>!!el(n)?.checked;
  const escape=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt=(x,d=2)=>x===null||x===undefined||!Number.isFinite(Number(x))?'数据不足/暂不可计算':Number(x).toLocaleString('zh-CN',{maximumFractionDigits:d});
  const pct=x=>x===null||x===undefined?'数据不足/暂不可计算':fmt(x*100,2)+'%';
  const money=x=>x===null||x===undefined?'数据不足/暂不可计算':fmt(x/10000,2)+'万元';
  const table=(headers,rows)=>`<p class="v3-table-hint">表格可左右滑动查看完整数据。</p><div class="v3-scroll"><table><thead><tr>${headers.map(x=>`<th>${escape(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(x=>`<td>${escape(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const annualData=s=>{const candidate=s.canonical?.normalized?.annual_series??s.smart_intake?.fields?.find(x=>x.field==='annual_series')?.standard_value;return candidate&&typeof candidate==='object'&&!Array.isArray(candidate)?candidate:{};};
  const links=urls=>`<div class="v3-sources">${urls.filter(u=>/^https:\/\//.test(u)).map(u=>`<a href="${escape(u)}" target="_blank" rel="noopener noreferrer">原始来源 ↗ ${escape(u)}</a>`).join('')}</div>`;
  let userPickedDomain=false;
  el('financeV3Domain')?.addEventListener('change',()=>{userPickedDomain=true;});

  function renderValidation(){
    if(!D)return;
    const cross=D.sections.find(s=>s.id==='known_hours_cross_project'),annual=D.sections.find(s=>s.id==='xinjiang_30mw_annual'),h=D.holdout,e=D.partial_economics;
    document.getElementById('validationRoot').innerHTML=`<h2>真实案例验证与能力边界</h2><p class="v3-warning">复算与独立预测严格分列统计。以下均为历史锁定后揭盲结果，不作为当前项目输入，也不参与参数估算或反向调参。</p>
      <section class="v3-panel"><h3>1. 已知利用小时跨项目复算</h3><p>独立项目 N=${cross.N}；平均绝对百分比误差（MAPE）${pct(cross.MAPE)}。使用项目公开利用小时，不是独立气象预测。</p>${table(['项目','模型发电量（万kWh）','公开值（万kWh）','绝对差（万kWh）','相对误差'],cross.cases.map(c=>[c.case_id,fmt(c.model_kWh/10000,4),fmt(c.public_kWh/10000,4),fmt((c.model_kWh-c.public_kWh)/10000,4),pct(c.relative_error)]))}${Object.entries(D.sources).map(([id,urls])=>`<details><summary>${escape(id)}来源｜原始可研证据</summary>${links(urls)}</details>`).join('')}</section>
      <section class="v3-panel"><h3>2. 新疆察布查尔30MW年度复算</h3><p>年度 N=${annual.N}，是1个项目的6个年度，不是6个独立项目。发电量 MAPE ${pct(annual.generation_MAPE)}；上网电量 ${pct(annual.grid_generation_MAPE)}。</p><p class="v3-warning">2019年来源存在毛/净利用小时口径疑点，原盲测残差保留，未揭盲后改写结果。</p>${table(['年份','模型发电量（万kWh）','公开值','误差','模型上网电量（万kWh）','公开值','误差'],annual.rows.map(r=>[r.year,fmt(r.model_generation_10000_kWh,4),fmt(r.public_generation_10000_kWh,4),pct(r.generation_relative_error),fmt(r.model_grid_generation_10000_kWh,4),fmt(r.public_grid_generation_10000_kWh,4),pct(r.grid_relative_error)]))}<p>证据等级：${escape(D.annual_source?.evidence_grade||'待复核')}。${escape(D.annual_source?.note||'来源链接待补证')}</p></section>
      <section class="v3-panel"><h3>3. 独立案例库留出验证｜广东PV-022</h3><p>留出项目 N=1。模型 ${fmt(h.model_kWh/10000,4)}万kWh；公开 ${fmt(h.public_kWh/10000,4)}万kWh；绝对差 ${fmt((h.model_kWh-h.public_kWh)/10000,4)}万kWh；相对误差 ${pct(h.relative_error)}。</p><p class="v3-warning">实验验证，样本不足，不得称为全国独立预测精度。</p>${links(h.sources.map(s=>s.url))}</section>
      <section class="v3-panel"><h3>4. ${escape(e.title)}</h3><p>${escape(e.status)}。无争议完整经济性真实验证样本 N=${e.uncontroversial_complete_economics_N}；软件财务测试通过不等于真实项目经济性精度验证。</p>${table(['指标','模型','公开','绝对差','相对差'],e.metrics.map(r=>[r.label,fmt(r.model,4),fmt(r.published,4),fmt(r.absolute_error,4)+' '+r.unit,pct(r.relative_error)]))}<details><summary>查看原报告口径冲突</summary><ul>${e.conflicts.map(x=>`<li>${escape(x)}</li>`).join('')}</ul></details>${links([e.source])}</section>
      <section class="v3-panel"><h3>5. 全国资源底库与能力边界</h3><p>全国太阳能资源底库 ${D.resource_boundary.points} 点，CAS ${D.resource_boundary.CAS}（${D.resource_boundary.CAS_years}）、NASA ${D.resource_boundary.NASA}（${D.resource_boundary.NASA_years}）分源独立入库；PV 案例库 V2 含 313 个合格项目覆盖 31 省，已接入前端实时查询与一级商业初筛参考。</p></section>`;
  }

  function renderAnnual(s){
    const series=annualData(s);
    const rows=Object.values(series).sort((a,b)=>a.year-b.year),panel=document.getElementById('annualSeriesPanel');
    panel.hidden=!rows.length;document.getElementById('annualSeriesSummary').textContent=`年度参数｜已识别${rows.length}年`;
    if(!rows.length){window.V3_ANNUAL_PROJECT_STATE={};window.V3_ANNUAL_MODEL_SNAPSHOT={available:false,input:{annualSeries:{}},results:[]};return;}
    const labels={equivalent_hours:'年等效利用小时（小时）',degradation_coefficient:'衰减系数',benchmark_tariff_yuan_kWh:'标杆电价（元/kWh）',subsidy_tariff_yuan_kWh:'补贴电价（元/kWh）',generation_kWh:'发电量（kWh）',auxiliary_consumption_rate:'厂用电率',grid_generation_kWh:'上网电量（kWh）',opex_yuan:'运维费用（元）',repair_yuan:'修理费（元）',insurance_yuan:'保险费（元）',depreciation_yuan:'折旧（元）',loan_principal_yuan:'贷款本金（元）',loan_interest_yuan:'利息（元）',tax_yuan:'税费（元）',cashflow_yuan:'现金流（元）',revenue_yuan:'收入（元）'};
    const keys=Object.keys(labels).filter(k=>rows.some(r=>r[k]!==undefined));
    const aux=n('annualAuxRate')===null?F.num(s.canonical?.normalized?.pv_auxiliary_consumption_rate):n('annualAuxRate')/100;
    const annualResult=rows.map(row=>window.PVAnnualSeriesV1.calculate({capacityMWp:F.num(s.effective_model_input?.pvCapacityOverrideMWp),auxiliaryConsumptionRate:row.auxiliary_consumption_rate??aux,hoursBasis:value('annualHoursBasis')||'UNRESOLVED',annualSeries:{[row.year]:row}}));
    const actual=annualResult.flatMap(r=>r.rows),status=annualResult.every(r=>r.available);
    document.getElementById('annualSeriesBody').innerHTML=`<p>【项目直接数据】以下原始年度值已保存至统一项目状态；缺失值不填0。</p>${rows.flatMap(r=>(r.conflicts||[]).map(c=>`<p class="v3-warning">${r.year}年${escape(labels[c.field]||'年度数据')}存在冲突·待确认：${escape(c.candidates.map(x=>x.raw_text_fragment).join('；'))}。未采用任何冲突值。</p>`)).join('')}${table(['年份',...keys.map(k=>labels[k])],rows.map(r=>[r.year,...keys.map(k=>r[k]===undefined?'数据缺失/待获取':fmt(r[k],6))]))}<p><b>年度发电量复算：</b>${status?'可计算（已确认利用小时口径，厂用电仅扣一次）':'口径或关键字段仍缺失；不使用全国默认小时'}</p>${table(['年份','模型发电量（kWh）','模型上网电量（kWh）'],rows.map(row=>{const r=actual.find(x=>x.year===row.year);return [row.year,fmt(r?.generation_kWh,4),fmt(r?.grid_generation_kWh,4)];}))}<details><summary>逐字段来源片段/单位换算</summary>${rows.map(r=>`<p><b>${r.year}年</b></p>${Object.entries(r.evidence||{}).map(([k,v])=>`<p>${escape(labels[k]||'年度数据')}：${escape(v.raw_text_fragment)}；原单位 ${escape(v.raw_unit||'多来源单位')}；${escape(v.reason||v.conversion_rule||'直接识别')}</p>`).join('')}`).join('')}</details>`;
    window.V3_ANNUAL_PROJECT_STATE=JSON.parse(JSON.stringify(series));
    window.V3_ANNUAL_MODEL_SNAPSHOT={available:status,input:{capacityMWp:F.num(s.effective_model_input?.pvCapacityOverrideMWp),hoursBasis:value('annualHoursBasis'),auxiliaryConsumptionRate:aux,annualSeries:series},results:annualResult};
  }

  function list(key,convert=Number){const text=value(key).trim();return text?text.split(/[,，;；\s]+/).map(convert):null;}

  function buildFinance(s){
    const i=s.effective_model_input||{},pv=s.pv_result||{},bess=s.v11_strict_result||{};
    const validation=s.validation||(window.EnergyBDValidateInputs?window.EnergyBDValidateInputs(s.raw_project_input||{},i,s.canonical):{pvErrors:[],bessErrors:[],generalErrors:[],financingErrors:[],allErrors:[]});
    const hasPv=F.num(pv.capacityMWp)>0||F.num(i.pvCapacityOverrideMWp)>0||F.num(i.roofAreaM2)>0;
    const hasBess=F.num(i.bessPowerMW)>0&&F.num(i.bessEnergyMWh)>0;
    let domain=userPickedDomain&&value('financeV3Domain')
      ? value('financeV3Domain')
      : hasPv&&hasBess ? 'COMBINED' : hasBess ? 'BESS' : 'PV';
    if(!userPickedDomain&&el('financeV3Domain')) el('financeV3Domain').value=domain;

    const domainHardErrors=[
      ...(validation.generalErrors||[]),
      ...(domain!=='BESS'?(validation.pvErrors||[]):[]),
      ...(domain!=='PV'?(validation.bessErrors||[]):[])
    ];
    if(domainHardErrors.length){
      return {
        domain,
        input:{years:0,capexYuan:null,annual:[],source:'输入参数越界或冲突，已硬阻断测算',cashflowBasis:'OPERATING_YEAR_END',vatBasis:''},
        result:{version:F.VERSION,available:false,errors:domainHardErrors,gaps:[],warnings:['检测到输入参数越界或内部冲突，系统已硬阻断财务计算，禁止输出误导性收益率。'],rows:[],preTax:null,afterTax:null,equityPreTax:null,equityAfterTax:null,loanSchedules:[],readiness:{preTax:false,afterTax:false,finance:false,depreciation:false}},
        periodAudit:{pvYears:F.num(i.pvLifeYears),bessYears:F.num(i.bessLifeYears),financeYears:0,mismatch:false,replacementYear:null,replacementCostYuan:0,terminalRecoveryYuan:0},
        autoPreTaxMode:false,
        containsConfirmedBenchmark:false,
        scenario:false
      };
    }

    const pYears=F.num(i.pvLifeYears),bYears=F.num(s.v11_strict_input?.operating_years)||F.num(i.bessLifeYears);
    const years=domain==='PV'?pYears:domain==='BESS'?bYears:Math.max(pYears||0,bYears||0);
    let annual=[],investment=null,block=[];
    const directCapex=F.num(i.pvCapexYuanPerW);
    const pvReady=pv.generationKWh>0 && directCapex>0 && pYears>0 && F.num(i.pvDegradation)!==null && F.num(i.pvOpexYuanPerWYear)!==null && F.num(i.pvSelfUseRatio)!==null && (Number(i.pvSelfUseRatio)===0||F.num(i.retailTariff)!==null) && (Number(i.pvSelfUseRatio)===1||F.num(i.exportTariff)!==null);
    const pAnnual=[];
    if(pvReady){
      if(pv.generationBasis?.periodBasis==='AVERAGE_ANNUAL')block.push('多年平均利用小时不能当首年值重复衰减；请提供完整逐年电量/财务表或明确情景');
      for(let y=0;y<pYears;y++){
        const generation=pv.generationKWh*(1-Number(i.pvDegradation))**y;
        const revenue=generation*(Number(i.pvSelfUseRatio)*Number(i.retailTariff||0)+(1-Number(i.pvSelfUseRatio))*Number(i.exportTariff||0));
        pAnnual.push({revenueExVATYuan:revenue,opexExVATYuan:pv.capacityMWp*1e6*Number(i.pvOpexYuanPerWYear)});
      }
    }
    const bReady=bess.readiness?.finance===true;
    const bAnnual=bReady?bess.energy_schedule.map(r=>({revenueExVATYuan:r.paths.reduce((a,p)=>a+p.discharge_revenue_yuan,0),opexExVATYuan:r.opex_yuan+r.paths.reduce((a,p)=>a+p.charge_cost_yuan,0)})):[];
    const bCapex=F.num(s.v11_strict_input?.capex_total_yuan);

    if(domain==='PV'){
      annual=pAnnual;
      investment=F.num(pv.capacityMWp)>0&&directCapex>0?Number(pv.capacityMWp)*1e6*directCapex:null;
    }else if(domain==='BESS'){
      annual=bAnnual;
      investment=bCapex;
    }else{
      const autoIndependent=!value('financeV3Basis');
      if(!checked('financeV3Independent')&&!autoIndependent)block.push('光储合计需确认独立电网充电且未重复计价；未经确认不合并收益');
      if(pvReady&&bReady){
        annual=Array.from({length:years},(_,j)=>({revenueExVATYuan:(pAnnual[j]?.revenueExVATYuan||0)+(bAnnual[j]?.revenueExVATYuan||0),opexExVATYuan:(pAnnual[j]?.opexExVATYuan||0)+(bAnnual[j]?.opexExVATYuan||0)}));
        investment=pv.capacityMWp*1e6*directCapex+bCapex;
      }
    }

    const raw=value('financeV3Annual').trim();
    if(n('financeV3TotalInvestment')!==null)investment=n('financeV3TotalInvestment');

    if(checked('financeV3UseSourceAnnual')&&!raw){
      const series=annualData(s);
      const sourceRows=Object.values(series).sort((a,b)=>a.year-b.year);
      const scope=value('financeV3OpexScope');
      if(sourceRows.length!==years||sourceRows.some((r,j)=>r.year!==sourceRows[0].year+j||F.num(r.revenue_yuan)===null||F.num(r.opex_yuan)===null||r.conflicts?.length||(scope==='COMPONENTS'&&(F.num(r.repair_yuan)===null||F.num(r.insurance_yuan)===null)))||!['TOTAL','COMPONENTS'].includes(scope))block.push('年度财务资料需年份连续、逐年收入/运维齐全且无字段冲突、费用范围明确；分项模式修理/保险缺失不能补0');
      else{
        annual=sourceRows.map(r=>({revenueExVATYuan:r.revenue_yuan,opexExVATYuan:r.opex_yuan+(scope==='COMPONENTS'?(r.repair_yuan??0)+(r.insurance_yuan??0):0),replacementYuan:checked('financeV3NoTerminal')?0:null,terminalYuan:checked('financeV3NoTerminal')?0:null}));
        block=block.filter(x=>!x.startsWith('多年平均'));
      }
    }

    const hasCoreCashflows=annual.length>0&&annual.length===years&&investment>0;
    const explicitBasis=value('financeV3Basis');
    const autoNoVatFallback=!explicitBasis&&hasCoreCashflows&&!checked('financeV3UseSourceAnnual')&&!raw;
    const effectiveBasis=explicitBasis||(autoNoVatFallback?'NO_VAT_CONFIRMED':'');
    const repYear=n('replacementYear');
    const repCostWan=n('replacementCostWanYuan');
    const termRecWan=n('terminalRecoveryWanYuan');
    const otherOpexWan=n('otherAnnualOpexWanYuan');
    const otherOpexYuan=otherOpexWan!==null&&otherOpexWan>0?otherOpexWan*10000:0;
    const hasSpecialFromForm=(repCostWan!==null&&repCostWan>0)||(termRecWan!==null&&termRecWan>0);
    const repCostYuan=repCostWan!==null&&repCostWan>0?repCostWan*10000:0;
    const termRecYuan=termRecWan!==null&&termRecWan>0?termRecWan*10000:0;
    if(repCostYuan>0&&(repYear===null||!Number.isInteger(repYear)||repYear<1||repYear>years)){
      block.push(`设备更新投资年份（当前为${repYear??'未填'}）必须在项目财务测算运营期 1–${years||'?'} 年范围内`);
    }
    const effectiveSource=value('financeV3Source').trim()||(autoNoVatFallback?`统一项目状态直接输入（全投资税前现金流；不含增值税及复杂税务假设${hasSpecialFromForm?'；含用户录入的设备更新投资/期末现金回收':''}${otherOpexYuan>0?`；含其他年度运营费用${otherOpexWan}万元/年`:''}）`:'');
    const effectiveNoTerminal=checked('financeV3NoTerminal')||autoNoVatFallback||hasSpecialFromForm;

    if(raw){
      const inputRows=raw.split(/\n+/).map(line=>line.split(/[,，]/).map(F.num));
      if(inputRows.length!==years||inputRows.some((r,j)=>r.length!==5||r[0]!==j+1||r.some(x=>x===null)))block.push('逐年财务表须按运营年1起完整填写5列，不能缺行、乱序或混单位');
      else {annual=inputRows.map(r=>({revenueExVATYuan:r[1],opexExVATYuan:r[2],replacementYuan:r[3],terminalYuan:r[4]}));block=block.filter(x=>!x.startsWith('多年平均'));}
    }else if(!checked('financeV3UseSourceAnnual')){
      annual=annual.map((r,idx)=>({
        ...r,
        opexExVATYuan:(Number(r.opexExVATYuan)||0)+otherOpexYuan,
        replacementYuan:effectiveNoTerminal?(repCostYuan>0&&idx+1===repYear?repCostYuan:0):null,
        terminalYuan:effectiveNoTerminal?(termRecYuan>0&&idx+1===years?termRecYuan:0):null
      }));
    }

    if(domain==='PV'&&pvReady&&Number(i.pvSelfUseRatio)>0&&F.num(i.annualLoadKWh)!==null&&pv.generationKWh*Number(i.pvSelfUseRatio)>Number(i.annualLoadKWh))block.push('光伏自用电量超过企业年用电量');

    // Financing cross-field consistency check (NEVER ignore main form debtShare when financeV3Equity/equityShare conflicts!)
    const financeErrors=[...(validation.financingErrors||[])];
    const mainDebtShare=F.num(i.debtShare);
    const mainEqInput=rate('equityShare');
    const v3EqInput=rate('financeV3Equity');
    if(!financeErrors.length&&mainEqInput!==null&&mainDebtShare!==null&&Math.abs(mainEqInput+mainDebtShare-1)>1e-4){
      financeErrors.push(`融资比例冲突：资本金比例（${fmt(mainEqInput*100,2)}%）与贷款比例（${fmt(mainDebtShare*100,2)}%）之和为 ${fmt((mainEqInput+mainDebtShare)*100,2)}%，不等于 100%，已阻断资本金测算。`);
    }
    if(!financeErrors.length&&v3EqInput!==null&&mainDebtShare!==null&&Math.abs(v3EqInput+mainDebtShare-1)>1e-4){
      financeErrors.push(`融资比例冲突：独立财务资本金比例（${fmt(v3EqInput*100,2)}%）与主表单贷款比例（${fmt(mainDebtShare*100,2)}%）之和不等于 100%，已阻断资本金测算。`);
    }
    const hasFinanceConflict=financeErrors.length>0;
    const effectiveEquityShare=hasFinanceConflict
      ? (mainEqInput??v3EqInput)
      : (mainEqInput!==null ? mainEqInput : (v3EqInput!==null ? v3EqInput : (mainDebtShare!==null ? 1-mainDebtShare : null)));
    const effectiveDebtShare=hasFinanceConflict
      ? mainDebtShare
      : (mainDebtShare!==null ? mainDebtShare : (effectiveEquityShare!==null ? 1-effectiveEquityShare : null));

    const explicitV3Loan=n('financeV3Loan');
    if(!hasFinanceConflict&&explicitV3Loan!==null&&effectiveDebtShare!==null&&investment>0&&Math.abs(explicitV3Loan-investment*effectiveDebtShare)>Math.max(100,investment*0.005)){
      financeErrors.push(`贷款本金（${fmt(explicitV3Loan/10000,2)}万元）与总投资×贷款比例（${fmt(investment*effectiveDebtShare/10000,2)}万元）不一致，已阻断资本金测算。`);
    }
    const longLoanPrincipal=explicitV3Loan!==null?explicitV3Loan:(effectiveDebtShare!==null&&investment>0?Math.round(investment*effectiveDebtShare*100)/100:null);
    const longLoanRate=rate('financeV3Rate')!==null?rate('financeV3Rate'):F.num(i.debtInterestRate);
    const longLoanTenor=n('financeV3Tenor')!==null?n('financeV3Tenor'):F.num(i.debtTenorYears);
    const mainRepayRaw=(value('financeV3Method')||value('repaymentMethod')||'').trim();
    // STRICT: Never silently default missing repayment method to EQUAL_PRINCIPAL when loan > 0!
    const longLoanMethod=mainRepayRaw==='等额本金'||mainRepayRaw==='EQUAL_PRINCIPAL'
      ? 'EQUAL_PRINCIPAL'
      : mainRepayRaw==='等额本息'||mainRepayRaw==='ANNUITY'
        ? 'ANNUITY'
        : mainRepayRaw==='CUSTOM'
          ? 'CUSTOM'
          : '';
    const workingLoanPrincipal=n('financeV3WorkingLoan')!==null?n('financeV3WorkingLoan'):0;
    const loans=[
      {principalYuan:longLoanPrincipal,rate:longLoanRate,tenorYears:longLoanTenor,method:longLoanMethod,customPrincipal:list('financeV3Custom')},
      {principalYuan:workingLoanPrincipal,rate:rate('financeV3WorkingRate')??0,tenorYears:n('financeV3WorkingTenor')??0,method:value('financeV3WorkingMethod')||'EQUAL_PRINCIPAL',customPrincipal:list('financeV3WorkingCustom')}
    ];
    const construction=n('financeV3ConstructionInterest')!==null?n('financeV3ConstructionInterest'):0;
    const capitalConfirmed=!financeErrors.length&&(checked('financeV3CapitalConfirmed')||(autoNoVatFallback&&effectiveEquityShare!==null&&longLoanPrincipal!==null));

    const explicitCitList=list('financeV3CIT',x=>F.num(x)===null?null:Number(x)/100);
    const mainCit=F.num(i.incomeTaxRate);
    const citRates=explicitCitList||(mainCit!==null&&years>0?Array.from({length:years},()=>mainCit):null);
    const depYears=n('financeV3DepYears');
    const depAsset=n('financeV3Asset')!==null?n('financeV3Asset'):(depYears>0&&investment>0?investment-(n('financeV3Credit')||0):null);
    const depSalvage=rate('financeV3Salvage')!==null?rate('financeV3Salvage'):(depYears>0?0.05:null);

    const input={
      years,capexYuan:investment,annual,source:effectiveSource,cashflowBasis:'OPERATING_YEAR_END',vatBasis:effectiveBasis,
      discountRate:F.num(i.discountRate),equityDiscountRate:F.num(i.discountRate),
      tax:{
        confirmed:checked('financeV3TaxConfirmed')&&effectiveBasis==='EX_VAT',
        vatOutputRate:rate('financeV3VATOut'),vatOpexRate:rate('financeV3VATIn'),
        initialInputCreditYuan:n('financeV3Credit'),urbanRate:rate('financeV3Urban'),
        educationRate:rate('financeV3Education'),localEducationRate:rate('financeV3LocalEducation'),
        vatRefundRate:rate('financeV3Refund'),vatRefundIncomeTreatment:value('financeV3RefundIncome'),
        citRates,lossTreatment:'NO_CARRY_FORWARD'
      },
      depreciation:{assetValueYuan:depAsset,years:depYears,salvageRate:depSalvage},
      finance:{
        equityShare:effectiveEquityShare,debtShare:effectiveDebtShare,loans,
        constructionInterestIncluded:capitalConfirmed&&construction!==null&&construction>=0&&investment>0&&construction<=investment
      }
    };
    const result=block.length?{version:F.VERSION,available:false,errors:[],gaps:block,warnings:[],rows:[],preTax:null,afterTax:null,equityPreTax:null,equityAfterTax:null,loanSchedules:[],readiness:{preTax:false,afterTax:false,finance:false,depreciation:false}}:F.calculate(input);
    if(financeErrors.length){
      result.errors=[...(result.errors||[]),...financeErrors];
      result.equityPreTax=null;
      result.equityAfterTax=null;
      if(result.readiness) result.readiness.finance=false;
    }
    if(longLoanPrincipal>0&&!longLoanMethod){
      const msg='还款方式未确认（有贷款时须明确选择等额本金/等额本息/自定义计划，不静默假设）';
      if(!(result.gaps||[]).includes(msg)) result.gaps=[...(result.gaps||[]),msg];
    }
    const periodAudit={
      pvYears:pYears,
      bessYears:bYears,
      financeYears:years,
      mismatch:domain==='COMBINED'&&pYears>0&&bYears>0&&pYears!==bYears,
      replacementYear:repCostYuan>0?repYear:null,
      replacementCostYuan:repCostYuan,
      terminalRecoveryYuan:termRecYuan
    };
    return {domain,input,result,periodAudit,autoPreTaxMode:autoNoVatFallback,containsConfirmedBenchmark:s.assumption?.applied?.some(x=>x.applicationStatus==='USER_CONFIRMED'),scenario:s.assumption?.mode==='SCENARIO'};
  }

  function formatStaticPayback(v){
    if(!v) return '待补参';
    if(v.staticPayback===null||v.staticPayback===undefined) return '期内未收回';
    const d=v.staticPaybackDetail||{};
    const notes=[];
    if(d.reversedAfterCrossing) notes.push(`首次穿越；第${(d.reversalYears||[]).join('/')}年累计转负`);
    if(d.terminalLumpSum) notes.push('末年一次性回收·线性插值');
    return `${fmt(v.staticPayback,2)}年${notes.length?`（${notes.join('；')}）`:''}`;
  }

  function formatDynamicPayback(v){
    if(!v) return '待补参';
    const d=v.dynamicPaybackDetail||{};
    if(d.reason==='MISSING_DISCOUNT_RATE') return '缺折现率';
    if(d.reason==='INVALID_DISCOUNT_RATE') return '折现率越界';
    if(v.dynamicPayback===null||v.dynamicPayback===undefined) return '期内未收回';
    const notes=[];
    if(d.reversedAfterCrossing) notes.push(`首次穿越；第${(d.reversalYears||[]).join('/')}年累计折现转负，期末NPV=${money(v.npv)}`);
    if(d.terminalLumpSum) notes.push('末年一次性回收·年度线性插值');
    return `${fmt(v.dynamicPayback,2)}年${notes.length?`（${notes.join('；')}）`:''}`;
  }

  function buildGapExplainerRows(s,bundle){
    const r=bundle.result, i=s.effective_model_input||{}, rows=[];
    const hasPv=F.num(s.pv_result?.capacityMWp)>0||F.num(i.roofAreaM2)>0;
    const hasBess=F.num(i.bessPowerMW)>0||F.num(i.bessEnergyMWh)>0;
    const hasPreTax=r.available&&r.preTax&&r.preTax.irr!==null;
    const hasEqPreTax=r.available&&r.equityPreTax&&r.equityPreTax.irr!==null;
    const hasAfterTax=r.available&&r.afterTax&&r.afterTax.irr!==null;
    if(r.errors?.length){
      rows.push(['受影响财务指标（已硬阻断）',r.errors.join('；'),'存在参数越界或融资/投资口径冲突，继续输出收益率将产生误导性结论','已阻断受影响经济指标，防止错误决策','按提示修正越界参数或统一融资比例（资本金比例 + 贷款比例 = 100%）']);
    }
    if(hasPv&&!(F.num(s.pv_result?.generationKWh)>0)){
      rows.push(['光伏年发电量与节电收益','年等效利用小时（h/年）','缺少单位装机发电效率无法计算真实年发电量，且水平面辐照度(GHI)不能直接等同于利用小时','不阻断一级商业初筛与储能独立测算','在录入页「全国资源与案例参考」卡片一键确认同省PV案例P50小时，或填入可研/PVsyst小时数']);
    }
    if(hasBess&&!s.v11_strict_result?.readiness?.finance){
      const miss=(s.v11_strict_result?.audits||[]).filter(a=>a.status==='BLOCKED').map(a=>a.field||a.message).slice(0,4).join('、')||'分时电价、充放电路径、年循环次数、DOD/效率或投资运维';
      rows.push(['储能固定方案收益（V1.1）',miss,'储能套利高度依赖真实充放电价差、往返效率、衰减与循环次数，缺失后无法得出可信套利现金流','不阻断光伏测算与一级商业初筛','补齐「储能参数」或通过智能识别粘贴完整储能方案参数']);
    }
    if(!hasPreTax&&r.gaps?.length){
      rows.push(['项目全投资税前 IRR / 回收期',r.gaps.slice(0,3).join('；'),'全投资税前现金流需要完整的初始投资、逐年收入与运营成本序列','不阻断一级快速商业初筛（提供情景估算范围）','补齐上述核心参数，或在结果页点击「一级初筛→升级二级标准测算」']);
    }
    if(hasPreTax&&F.num(i.discountRate)===null){
      rows.push(['净现值（NPV）与动态回收期','折现率（%）','NPV与动态回收期依赖资金时间价值基准折现率，系统不静默假设折现率','不阻断税前IRR（内部收益率）与静态回收期','在「财务、税费与融资参数」或结果页输入折现率（如 6% 或 8%）']);
    }
    if(hasPreTax&&!hasEqPreTax){
      rows.push(['资本金 IRR（税前）','贷款比例、贷款年利率、贷款期限及还款方式（不静默默认还款方式）','资本金现金流需精确扣除逐年还本付息，且资本金比例与贷款比例须严格合计100%','不阻断全投资税前 IRR、NPV 与静态回收期','在「财务、税费与融资参数」核对资本金/贷款比例并明确还款方式（全自有资金请填贷款比例 0%）']);
    }
    if(hasPreTax&&!hasAfterTax){
      const specialNote=bundle.periodAudit?.replacementCostYuan>0||bundle.periodAudit?.terminalRecoveryYuan>0?'（当前含设备更新/期末回收现金流，需额外税务折旧与处置损益依据）':'';
      rows.push(['项目与资本金税后 IRR / NPV',`完整增值税抵扣、附加税、折旧年限/残值率及逐年所得税证据${specialNote}`,'中国新能源项目存在进项税留抵、三免三减半等税务差异，未经确认直接扣税会导致误导性税后IRR','不阻断全投资税前与资本金税前指标','切换右上角「专业审计模式」→ 展开「独立财务复算｜税务与融资」勾选确认后计算']);
    }
    return rows;
  }

  function renderFinance(s){
    const bundle=buildFinance(s),r=bundle.result,pa=bundle.periodAudit||{};
    window.V3_FINANCE_SNAPSHOT=JSON.parse(JSON.stringify(bundle));
    for(const root of ['resultsRoot','reportRoot']){
      const id=root+'LegacyBoundary';document.getElementById(id)?.remove();
      document.getElementById(root)?.insertAdjacentHTML('afterbegin',`<p id="${id}" class="v3-warning pro-only">说明：上方子模型卡保留历史冻结简化口径；严格税前/税后/资本金 IRR（内部收益率）与 NPV（净现值）以“独立财务复算”模块为准。</p>`);
    }
    const name={PV:'光伏',BESS:'储能固定方案',COMBINED:'光储独立方案合计'}[bundle.domain];
    const metrics=[['项目全投资（税前）',r.preTax],['项目全投资（税后）',r.afterTax],['资本金（税前）',r.equityPreTax],['资本金（税后）',r.equityAfterTax]];
    const basisTag=r.errors?.length&&!r.available?'【参数越界或冲突 · 已硬阻断】':bundle.scenario?'【情景假设】':bundle.containsConfirmedBenchmark?'【含用户确认案例库估算】':bundle.autoPreTaxMode?'【项目直接数据 · 税前独立复算】':'【项目直接数据 · 严格税务/融资复算】';
    const periodNotes=[];
    if(pa.pvYears) periodNotes.push(`光伏运营期 ${pa.pvYears} 年`);
    if(pa.bessYears) periodNotes.push(`储能运营期 ${pa.bessYears} 年`);
    if(pa.financeYears) periodNotes.push(`财务现金流总周期 ${pa.financeYears} 年`);
    if(pa.replacementCostYuan>0) periodNotes.push(`含第 ${pa.replacementYear} 年设备更新投资 ${fmt(pa.replacementCostYuan/10000,2)} 万元`);
    if(pa.terminalRecoveryYuan>0) periodNotes.push(`含第 ${pa.financeYears} 年期末现金回收 ${fmt(pa.terminalRecoveryYuan/10000,2)} 万元`);
    const periodStrip=periodNotes.length?`<div class="v5-period-strip"><strong>测算周期与特殊现金流核验：</strong>${escape(periodNotes.join(' ｜ '))}${pa.mismatch?`<span class="v5-period-warn">（注意：光伏与储能运营年限不同，储能期满后剩余年份仅计入光伏现金流，未静默假设储能免费续期；如需电池更换请在财务参数填写“设备更新年份与投资”。）</span>`:''}</div>`:'';
    const paybackBasisNote='回收期口径：现金流时点按初始投资 t=0、运营现金流按各年末计；动态/静态回收期均采用年度线性插值口径与首次穿越（First Crossing）定义（若后续年份累计折现现金流再次转负，同步标注反转年份与期末NPV）。';
    const errorBanner=r.errors?.length?`<div class="intake-error"><strong>阻断与冲突告警：</strong><ul>${r.errors.map(x=>`<li>${escape(x)}</li>`).join('')}</ul></div>`:'';

    const html=`<section id="financeV3Result" class="v3-panel"><h2>${name}｜独立财务复算（IRR / NPV / 回收期）</h2><p class="v3-data-label">${basisTag}</p>${errorBanner}${periodStrip}<p class="v3-warning">${escape(paybackBasisNote)} 缺失折现率时明确标示「缺折现率」，与「期内未收回」分列显示，不阻断IRR与静态回收期。</p>${table(['现金流口径','IRR（内部收益率）','NPV（净现值）','静态回收期','动态回收期'],metrics.map(([title,v])=>[title,pct(v?.irr),money(v?.npv),formatStaticPayback(v),formatDynamicPayback(v)]))}<p><b>待补充项：</b>${escape([...(r.errors||[]),...(r.gaps||[])].join('；')||'当前口径核心财务参数齐全')}</p>${r.rows.length?`<details><summary>展开逐年收入、运维、更新/回收、折旧、税费、还本付息与现金流明细（共${r.rows.length}年）</summary>${table(['年','不含税收入（元）','运维成本（元）','更新投资（元）','期末回收（元）','折旧（元）','实缴增值税（元）','所得税（元）','利息（元）','还本（元）','项目税前现金流（元）','项目税后现金流（元）'],r.rows.map((x,idx)=>[x.year,fmt(x.revenueExVATYuan),fmt(x.opexExVATYuan),fmt(bundle.input.annual[idx]?.replacementYuan||0),fmt(bundle.input.annual[idx]?.terminalYuan||0),fmt(x.depreciationYuan),fmt(x.vatPaidYuan),fmt(x.projectIncomeTaxYuan),fmt(x.interestYuan),fmt(x.principalYuan),fmt(x.projectPreTaxYuan),fmt(x.projectAfterTaxYuan)]))}</details>`:''}<p class="pro-only">${(r.warnings||[]).map(escape).join('<br>')}</p><p class="v3-source-foot">口径依据：${escape(bundle.input.source||'待补充')}。本结果用于新能源商务早期筛选，不替代正式可研及投资终审。</p></section>`;
    const insert=(root,id,content)=>{document.getElementById(id)?.remove();document.getElementById(root)?.insertAdjacentHTML('beforeend',content);};
    insert('resultsRoot','financeV3Result',html);
    insert('reportRoot','financeV3Report',html.replace('id="financeV3Result"','id="financeV3Report"'));

    // Keep legacy .report-sheet KPIs & status badge synchronized with authoritative Finance V3 pre-tax metrics
    const legacySheet=document.querySelector('#reportRoot .report-sheet');
    if(legacySheet&&r.available&&r.preTax&&!r.errors?.length){
      const stBox=legacySheet.querySelector('.report-status');
      if(stBox){stBox.className='report-status pass';const strong=stBox.querySelector('strong');if(strong)strong.textContent='税前就绪';}
      const kpis=legacySheet.querySelectorAll('.report-kpis > div');
      if(kpis[4]){
        kpis[4].querySelector('small').textContent='项目税前IRR（独立复算）';
        kpis[4].querySelector('strong').textContent=pct(r.preTax.irr);
        kpis[4].querySelector('span').textContent=`净现值 ${money(r.preTax.npv)}`;
      }
      if(kpis[5]){
        kpis[5].querySelector('small').textContent='投资回收期（独立复算）';
        kpis[5].querySelector('strong').textContent=formatStaticPayback(r.preTax);
        kpis[5].querySelector('span').textContent=`动态 ${formatDynamicPayback(r.preTax)}`;
      }
    }

    const gapRows=buildGapExplainerRows(s,bundle);
    document.getElementById('v5GapExplainer')?.remove();
    if(gapRows.length){
      const gapHtml=`<section id="v5GapExplainer" class="v3-panel v5-gap-explainer"><h3>暂不可计算指标说明与补齐指引（不静默补值）</h3><p class="v5-gap-lead">以下指标因缺少关键输入或存在参数冲突暂未输出；系统坚持“逐项透明告知、不阻断其他可用结论”原则：</p>${table(['暂不可计算指标','缺少/待确认参数','为什么该参数必要','是否阻断其他指标 / 能否先看情景','如何解决'],gapRows)}</section>`;
      insert('resultsRoot','v5GapExplainer',gapHtml);
    }

    const revAlerts=metrics.filter(([,v])=>v?.dynamicPaybackDetail?.reversedAfterCrossing).map(([title,v])=>`${title}在首次穿越（${fmt(v.dynamicPayback,2)}年）后，于第${v.dynamicPaybackDetail.reversalYears.join('/')}年累计折现现金流再次转负，期末NPV=${money(v.npv)}`);
    insert('auditRoot','financeV3Audit',`<section id="financeV3Audit" class="v3-panel"><h3>独立财务复算审计</h3><p>${escape((r.errors||[]).join('；')||'未发现增值税抵扣、贷款清偿、参数越界或数值溢出异常')}。</p><p><strong>回收期与折现口径审计：</strong>${escape(paybackBasisNote)}${revAlerts.length?` 特别提示：${escape(revAlerts.join('；'))}。`:''}</p><p>当前待补证：${escape((r.gaps||[]).join('；')||'无')}。</p></section>`);
    document.getElementById('financeV3InputStatus').textContent=r.errors?.length?'存在阻断告警：'+r.errors.join('；'):r.available?'独立财务复算已就绪；结果已同步至初筛结果与一页报告。':'当前待补充：'+[...(r.errors||[]),...(r.gaps||[])].join('；');
    window.dispatchEvent(new CustomEvent('energybd:financeUpdated',{detail:bundle}));
  }

  function update(s){if(!s)return;renderAnnual(s);renderFinance(s);}
  window.addEventListener('energybd:calculated',event=>update(event.detail));
  document.getElementById('financeV3Run')?.addEventListener('click',()=>{update(window.CATL_E2E_SNAPSHOT);document.querySelector('[data-view="results"]').click();});
  renderValidation();
  update(window.CATL_E2E_SNAPSHOT);
})();
