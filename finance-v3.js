(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.EnergyFinanceV3 = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const VERSION = 'FINANCE_V3_EXPLICIT_INPUT_V1';
  const num = x => x === '' || x === null || x === undefined || typeof x === 'boolean' || !Number.isFinite(Number(x)) ? null : Number(x);
  const ratio = x => num(x) !== null && num(x) >= 0 && num(x) <= 1;
  const nonnegative = x => num(x) !== null && num(x) >= 0;
  const close = (a,b) => Math.abs(a-b) <= Math.max(.01,Math.abs(a)*1e-9);
  const zeroEps = (scale = 1) => Math.max(1e-7, Math.min(1e-4, Math.abs(scale) * 1e-12));
  function npv(cashflows, rate) {
    if (num(rate) === null || rate <= -1 || !cashflows.every(Number.isFinite)) return null;
    const sum = cashflows.reduce((v,c,i) => v+c/(1+rate)**i,0);
    const scale = Math.max(1, ...cashflows.map(c => Math.abs(c)));
    return Math.abs(sum) <= zeroEps(scale) ? 0 : sum;
  }
  function irr(cashflows) {
    if (!cashflows.every(Number.isFinite) || !cashflows.some(x=>x>0) || !cashflows.some(x=>x<0)) return null;
    const signs=cashflows.filter(x=>x!==0).map(Math.sign);
    // Non-conventional cashflows can have several roots. Do not advertise one arbitrary root.
    if (signs.slice(1).filter((x,i)=>x!==signs[i]).length!==1) return null;
    let lo=-.9999,hi=1;
    const sign0=Math.sign(npv(cashflows,lo));
    for(let i=0;i<20 && Math.sign(npv(cashflows,hi))===sign0;i++) hi=hi*2+1;
    if(Math.sign(npv(cashflows,hi))===sign0) return null;
    for(let i=0;i<180;i++){const mid=(lo+hi)/2;if(Math.sign(npv(cashflows,mid))===sign0)lo=mid;else hi=mid;}
    return (lo+hi)/2;
  }
  function paybackDetail(cashflows,rate=0){
    if(num(rate)===null)return {years:null,reason:'MISSING_DISCOUNT_RATE',reversedAfterCrossing:false,reversalYears:[],terminalLumpSum:false,exactAtPeriodEnd:false,terminalCumulative:null,basis:'OPERATING_YEAR_END_LINEAR_INTERPOLATION_FIRST_CROSSING'};
    if(rate<=-1||!cashflows.every(Number.isFinite))return {years:null,reason:'INVALID_DISCOUNT_RATE',reversedAfterCrossing:false,reversalYears:[],terminalLumpSum:false,exactAtPeriodEnd:false,terminalCumulative:null,basis:'OPERATING_YEAR_END_LINEAR_INTERPOLATION_FIRST_CROSSING'};
    const pv=cashflows.map((c,t)=>c/(1+rate)**t);
    const scale=Math.max(1,...pv.map(v=>Math.abs(v)));
    const eps=zeroEps(scale);
    let total=pv[0];
    let firstCrossing=total>=-eps?0:null;
    let exactAtPeriodEnd=false;
    let reversedAfterCrossing=false;
    const reversalYears=[];
    for(let t=1;t<pv.length;t++){
      const next=pv[t];
      const updated=total+next;
      if(firstCrossing===null&&total<-eps){
        if(Math.abs(updated)<=eps){firstCrossing=t;exactAtPeriodEnd=true;}
        else if(updated>eps&&next>0){firstCrossing=t-1-total/next;}
      }else if(firstCrossing!==null&&updated<-eps){
        reversedAfterCrossing=true;
        reversalYears.push(t);
      }
      total=updated;
    }
    const terminalLumpSum=firstCrossing!==null&&pv.length>2&&pv.slice(1,-1).every(v=>Math.abs(v)<=eps)&&pv[pv.length-1]>eps;
    const terminalCumulative=Math.abs(total)<=eps?0:total;
    return {
      years:firstCrossing,
      reason:firstCrossing!==null?'RECOVERED':'UNRECOVERED',
      exactAtPeriodEnd,
      reversedAfterCrossing,
      reversalYears,
      terminalLumpSum,
      terminalCumulative,
      basis:'OPERATING_YEAR_END_LINEAR_INTERPOLATION_FIRST_CROSSING'
    };
  }
  function payback(cashflows,rate=0){
    return paybackDetail(cashflows,rate).years;
  }
  function metrics(cf,rate){
    const r=num(rate);
    const rateValid=r!==null&&ratio(r);
    const staticDetail=paybackDetail(cf,0);
    const dynamicDetail=r===null
      ? {years:null,reason:'MISSING_DISCOUNT_RATE',reversedAfterCrossing:false,reversalYears:[],terminalLumpSum:false,exactAtPeriodEnd:false,terminalCumulative:null,basis:'OPERATING_YEAR_END_LINEAR_INTERPOLATION_FIRST_CROSSING'}
      : !rateValid
        ? {years:null,reason:'INVALID_DISCOUNT_RATE',reversedAfterCrossing:false,reversalYears:[],terminalLumpSum:false,exactAtPeriodEnd:false,terminalCumulative:null,basis:'OPERATING_YEAR_END_LINEAR_INTERPOLATION_FIRST_CROSSING'}
        : paybackDetail(cf,r);
    return {
      irr:irr(cf),
      npv:rateValid?npv(cf,r):null,
      staticPayback:staticDetail.years,
      dynamicPayback:dynamicDetail.years,
      staticPaybackDetail:staticDetail,
      dynamicPaybackDetail:dynamicDetail,
      cashflows:cf
    };
  }
  function debtSchedule(loan,years){
    const errors=[],rows=[];
    const principal=num(loan?.principalYuan);
    if(!nonnegative(principal))return {available:false,errors:['贷款本金缺失或无效'],rows:[]};
    if(principal===0)return {available:true,errors:[],rows:Array.from({length:years},(_,i)=>({year:i+1,openingYuan:0,interestYuan:0,principalYuan:0,closingYuan:0}))};
    const rate=num(loan.rate),tenor=num(loan.tenorYears),method=loan.method;
    if(!ratio(rate)||!Number.isInteger(tenor)||tenor<1||tenor>years)errors.push('贷款利率、期限必须明确，期限不得超过运营期');
    if(!['EQUAL_PRINCIPAL','ANNUITY','CUSTOM'].includes(method))errors.push('还款方式未确认');
    if(method==='CUSTOM'&&(!Array.isArray(loan.customPrincipal)||loan.customPrincipal.length!==years||!loan.customPrincipal.every(nonnegative)||!close(loan.customPrincipal.reduce((a,b)=>a+Number(b),0),principal)))errors.push('自定义还本序列必须逐年完整且合计等于贷款本金');
    if(method==='CUSTOM'&&Array.isArray(loan.customPrincipal)&&loan.customPrincipal.slice(tenor).some(x=>Number(x)!==0))errors.push('自定义计划不得超过已确认贷款期限还本');
    if(errors.length)return {available:false,errors,rows:[]};
    let balance=principal;
    const payment=rate===0?principal/tenor:principal*rate/(1-(1+rate)**(-tenor));
    for(let year=1;year<=years;year++){
      const opening=balance,interest=opening*rate;
      const repaid=method==='CUSTOM'?Number(loan.customPrincipal[year-1]):year>tenor?0:method==='EQUAL_PRINCIPAL'?principal/tenor:payment-interest;
      if(repaid>opening+.01 || repaid<-.01)errors.push(`${year}年还本超出贷款余额`);
      balance=Math.max(0,opening-repaid);
      rows.push({year,openingYuan:opening,interestYuan:interest,principalYuan:Math.min(opening,repaid),closingYuan:balance});
    }
    if(!close(balance,0))errors.push('期末贷款未清偿');
    return {available:!errors.length,errors,rows};
  }
  function calculate(input={}){
    const errors=[],gaps=[],warnings=[],years=num(input.years),capex=num(input.capexYuan);
    if(!Number.isInteger(years)||years<1||years>40)errors.push('运营期必须为1至40年');
    if(!(capex>0))gaps.push('有证据的初始投资');
    if(capex>1e15)errors.push('投资超过本层受控数值范围（10^15元），请核对单位');
    const annual=input.annual;
    if(!Array.isArray(annual)||annual.length!==years)gaps.push('完整逐年收入及运营成本序列');
    else for(const [i,r]of annual.entries()){
      if(!nonnegative(r.revenueExVATYuan)||!nonnegative(r.opexExVATYuan))gaps.push(`${i+1}年不含增值税收入/运营成本`);
      for(const field of ['replacementYuan','terminalYuan'])if(!nonnegative(r[field]))gaps.push(`${i+1}年更换投资/期末回收额（无此项须明确填0）`);
      if(['revenueExVATYuan','opexExVATYuan','replacementYuan','terminalYuan'].some(k=>Number(r[k])>1e15))errors.push(`${i+1}年金额超过受控数值范围，请核对元/万元单位`);
    }
    if(input.cashflowBasis!=='OPERATING_YEAR_END')gaps.push('现金流时点确认（初始投资t=0，各运营年年末）');
    if(!input.source?.trim())gaps.push('财务参数来源/用户确认说明');
    if(errors.length||gaps.length)return {version:VERSION,available:false,errors,gaps:[...new Set(gaps)],warnings,rows:[],preTax:null,afterTax:null,equityPreTax:null,equityAfterTax:null};
    const tax=input.tax, taxReady=tax?.confirmed===true && ratio(tax.vatOutputRate)&&ratio(tax.vatOpexRate)&&nonnegative(tax.initialInputCreditYuan)&&ratio(tax.urbanRate)&&ratio(tax.educationRate)&&ratio(tax.localEducationRate)&&ratio(tax.vatRefundRate)&&Array.isArray(tax.citRates)&&tax.citRates.length===years&&tax.citRates.every(ratio)&&tax.lossTreatment==='NO_CARRY_FORWARD';
    const depreciation=input.depreciation;
    const depReady=nonnegative(depreciation?.assetValueYuan)&&Number.isInteger(num(depreciation?.years))&&num(depreciation.years)>0&&ratio(depreciation.salvageRate);
    const vatBasis=input.vatBasis;
    const explicitNoVAT=vatBasis==='NO_VAT_CONFIRMED';
    if(taxReady&&vatBasis!=='EX_VAT')errors.push('税务确认时须明确收入成本不含税、初始投资实际税款口径');
    if(taxReady&&tax.initialInputCreditYuan>capex)errors.push('初始可抵扣进项税不得大于当前初始投资');
    const specialAssets=annual.some(r=>Number(r.replacementYuan)>0||Number(r.terminalYuan)>0);
    if(specialAssets&&taxReady)gaps.push('更换/处置投资的税基、额外折旧、增值税及处置损益尚未明确：税前增值税现金流及税后结果均暂停；可另行确认不含增值税的简化税前情景');
    if(!taxReady&&!explicitNoVAT)gaps.push('增值税收入/成本口径及税务配置（不得默认税率为0）');
    if(!taxReady)gaps.push('完整所得税/附加税/抵扣/优惠期证据');
    if(!depReady)gaps.push('固定资产原值、直线折旧年限及残值率');
    if(num(input.discountRate)===null)gaps.push('折现率：净现值及动态回收期不可计算');
    if(num(input.discountRate)!==null&&!ratio(input.discountRate))errors.push('折现率必须在0%到100%之间');
    const finance=input.finance;
    const capitalReady=ratio(finance?.equityShare)&&ratio(finance?.debtShare)&&close(Number(finance.equityShare)+Number(finance.debtShare),1);
    const loans=finance?.loans;
    const schedules=Array.isArray(loans)?loans.map(x=>debtSchedule(x,years)):[];
    const debtTotal=Array.isArray(loans)?loans.reduce((s,l)=>s+(num(l.principalYuan)??NaN),0):NaN;
    const financeReady=capitalReady&&Array.isArray(loans)&&loans.length>0&&schedules.every(x=>x.available)&&close(debtTotal,capex*finance.debtShare)&&finance.constructionInterestIncluded===true;
    if(!financeReady)gaps.push('融资比例、本金、利率、期限/还款计划及建设期利息口径确认');
    const canPreTax=((taxReady&&!specialAssets)||explicitNoVAT)&&!errors.length;
    const refundIncomeReady=taxReady&&(tax.vatRefundRate===0||['TAXABLE','EXEMPT_CONFIRMED'].includes(tax.vatRefundIncomeTreatment));
    if(taxReady&&!refundIncomeReady)gaps.push('增值税退税收入的所得税处理：须确认计入税基或有免税证据');
    const canAfterTax=taxReady&&refundIncomeReady&&depReady&&!specialAssets&&!errors.length;
    let credit=taxReady?Number(tax.initialInputCreditYuan):0;
    const pre=[-capex],after=[-capex],equityPre=[-capex*(1-(finance?.debtShare||0))],equityAfter=[...equityPre],rows=[];
    for(let i=0;i<years;i++){
      const row=annual[i],year=i+1,R=Number(row.revenueExVATYuan),O=Number(row.opexExVATYuan);
      const outputVAT=taxReady?R*tax.vatOutputRate:0,newInputVAT=taxReady?O*tax.vatOpexRate:0;
      const openingCredit=credit,vatPaid=taxReady?Math.max(0,outputVAT-openingCredit-newInputVAT):0;
      credit=taxReady?Math.max(0,openingCredit+newInputVAT-outputVAT):0;
      // Explicit same-year refund assumption; other refund timing must use an independently disclosed schedule.
      const vatRefund=taxReady?vatPaid*tax.vatRefundRate:0;
      const surcharge=taxReady?vatPaid*(tax.urbanRate+tax.educationRate+tax.localEducationRate):0;
      const dep=depReady&&year<=depreciation.years?depreciation.assetValueYuan*(1-depreciation.salvageRate)/depreciation.years:0;
      const debtRows=financeReady?schedules.map(s=>s.rows[i]):[];
      const principal=debtRows.reduce((s,r)=>s+r.principalYuan,0),interest=debtRows.reduce((s,r)=>s+r.interestYuan,0);
      const taxableRefund=tax?.vatRefundIncomeTreatment==='TAXABLE'?vatRefund:0;
      const projectTax=canAfterTax?Math.max(0,R-O-dep-surcharge+taxableRefund)*tax.citRates[i]:null;
      const equityTax=canAfterTax&&financeReady?Math.max(0,R-O-dep-surcharge-interest+taxableRefund)*tax.citRates[i]:null;
      const opCash=R+outputVAT-O-newInputVAT-vatPaid+vatRefund-surcharge;
      const projectPre=opCash-Number(row.replacementYuan)+Number(row.terminalYuan);
      const projectAfter=projectTax===null?null:projectPre-projectTax;
      const eqPre=financeReady?projectPre-interest-principal:null;
      const eqAfter=equityTax===null?null:projectPre-interest-principal-equityTax;
      pre.push(projectPre);after.push(projectAfter);equityPre.push(eqPre);equityAfter.push(eqAfter);
      rows.push({year,revenueExVATYuan:R,opexExVATYuan:O,outputVATYuan:taxReady?outputVAT:explicitNoVAT?0:null,inputVATYuan:taxReady?newInputVAT:explicitNoVAT?0:null,openingInputCreditYuan:taxReady?openingCredit:null,closingInputCreditYuan:taxReady?credit:null,vatPaidYuan:taxReady?vatPaid:explicitNoVAT?0:null,vatRefundYuan:taxReady?vatRefund:explicitNoVAT?0:null,surchargeYuan:taxReady?surcharge:null,depreciationYuan:depReady?dep:null,interestYuan:financeReady?interest:null,principalYuan:financeReady?principal:null,projectIncomeTaxYuan:projectTax,equityIncomeTaxYuan:equityTax,projectPreTaxYuan:canPreTax?projectPre:null,projectAfterTaxYuan:projectAfter,equityPreTaxYuan:canPreTax?eqPre:null,equityAfterTaxYuan:eqAfter,loanSchedules:debtRows});
      if(taxReady&&!close(openingCredit+newInputVAT-outputVAT+vatPaid,credit))errors.push(`${year}年增值税抵扣不守恒`);
    }
    if(rows.some(row=>Object.values(row).some(v=>typeof v==='number'&&!Number.isFinite(v))))errors.push('数值溢出，拒绝输出不合理结果');
    if(depReady)warnings.push('折旧非现金支出，只进入税基；残值率不自动等于现金残值收入，期末回收额须单独输入。');
    if(taxReady)warnings.push('税务按用户确认配置复算：不自动套用税法、不自动亏损结转；增值税退税按明确的同年比例。其他时序/复杂优惠需另行取证。');
    warnings.push('本层与冻结历史模型分开；年末等间隔现金流，不含日级建设拨款和复杂融资资本化。');
    const result={version:VERSION,available:canPreTax&&!errors.length,errors,gaps:[...new Set(gaps)],warnings,source:input.source,inputBasis:input.cashflowBasis,rows,
      preTax:canPreTax&&!errors.length?metrics(pre,input.discountRate):null,afterTax:canAfterTax&&!errors.length?metrics(after,input.discountRate):null,
      equityPreTax:canPreTax&&financeReady&&!errors.length?metrics(equityPre,input.equityDiscountRate):null,equityAfterTax:canAfterTax&&financeReady&&!errors.length?metrics(equityAfter,input.equityDiscountRate):null,
      loanSchedules:financeReady?schedules:[],readiness:{preTax:canPreTax,afterTax:canAfterTax,finance:financeReady,depreciation:depReady}};
    if(!result.preTax?.irr)warnings.push('内部收益率无有效唯一解或为0时，不强行制造收益率。');
    return result;
  }
  return {VERSION,num,npv,irr,payback,paybackDetail,metrics,debtSchedule,calculate};
});
