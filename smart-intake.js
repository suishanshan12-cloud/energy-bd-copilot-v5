(function (root, factory) {
  const api = factory(root && root.CanonicalSchemaV052, root && root.NATIONAL_RESOURCE_V5);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.SmartIntake = api;
})(typeof window !== "undefined" ? window : globalThis, function (Canonical, NationalResource) {
  "use strict";

  const VERSION = "SMART_INTAKE_V5.0_UNIFIED_BILINGUAL";
  const SOURCE = "USER_PASTED";
  const UNKNOWN = "Unknown";
  const STATUS = {
    DIRECT: "DIRECT",
    CONVERTED: "CONVERTED",
    AMBIGUOUS: "AMBIGUOUS",
    UNKNOWN: "UNKNOWN",
    UNSUPPORTED: "UNSUPPORTED"
  };

  const provinceNames = [
    "北京", "天津", "河北", "山西", "内蒙古", "辽宁", "吉林", "黑龙江",
    "上海", "江苏", "浙江", "安徽", "福建", "江西", "山东", "河南",
    "湖北", "湖南", "广东", "广西", "海南", "重庆", "四川", "贵州",
    "云南", "西藏", "陕西", "甘肃", "青海", "宁夏", "新疆"
  ];

  const provinceEnglishMap = {
    beijing: "北京", tianjin: "天津", hebei: "河北", shanxi: "山西",
    "inner mongolia": "内蒙古", neimenggu: "内蒙古", liaoning: "辽宁",
    jilin: "吉林", heilongjiang: "黑龙江", shanghai: "上海", jiangsu: "江苏",
    zhejiang: "浙江", anhui: "安徽", fujian: "福建", jiangxi: "江西",
    shandong: "山东", henan: "河南", hubei: "湖北", hunan: "湖南",
    guangdong: "广东", guangxi: "广西", hainan: "海南", chongqing: "重庆",
    sichuan: "四川", guizhou: "贵州", yunnan: "云南", tibet: "西藏", xizang: "西藏",
    shaanxi: "陕西", gansu: "甘肃", qinghai: "青海", ningxia: "宁夏", xinjiang: "新疆"
  };

  const knownCities = (() => {
    const set = new Set([
      "武汉", "宜昌", "襄阳", "黄冈", "孝感", "黄石", "荆州", "荆门", "十堰", "鄂州", "随州", "恩施",
      "中山", "广州", "深圳", "佛山", "东莞", "惠州", "珠海", "江门", "肇庆", "湛江", "汕头",
      "南京", "苏州", "无锡", "常州", "南通", "徐州", "盐城", "扬州", "镇江", "泰州", "连云港",
      "杭州", "宁波", "温州", "嘉兴", "湖州", "绍兴", "金华", "衢州", "台州", "宁海",
      "合肥", "芜湖", "马鞍山", "滁州", "阜阳", "宣城", "宁德", "福州", "厦门", "泉州",
      "济南", "青岛", "烟台", "潍坊", "临沂", "淄博", "威海", "成都", "宜宾", "绵阳",
      "郑州", "洛阳", "舞钢", "长沙", "株洲", "湘潭", "南昌", "西安", "兰州", "武威", "凉州",
      "乌鲁木齐", "喀什", "疏附", "察布查尔", "伊犁", "哈密", "石家庄", "唐山", "保定",
      "沈阳", "大连", "长春", "哈尔滨", "太原", "呼和浩特", "包头", "鄂尔多斯", "昆明", "贵阳", "南宁", "海口", "银川", "西宁", "拉萨"
    ]);
    if (NationalResource?.provinces) {
      Object.values(NationalResource.provinces).forEach((p) => {
        Object.keys(p.cities || {}).forEach((c) => { if (c && c.length >= 2) set.add(c); });
      });
    }
    return [...set].sort((a, b) => b.length - a.length);
  })();

  const cityToProvince = (() => {
    const map = {};
    if (NationalResource?.provinces) {
      Object.entries(NationalResource.provinces).forEach(([prov, data]) => {
        Object.keys(data.cities || {}).forEach((c) => { if (c && !map[c]) map[c] = prov; });
      });
    }
    Object.assign(map, {
      宜昌: "湖北", 武汉: "湖北", 襄阳: "湖北", 宁德: "福建", 深圳: "广东", 广州: "广东", 中山: "广东",
      佛山: "广东", 东莞: "广东", 苏州: "江苏", 无锡: "江苏", 南京: "江苏", 盐城: "江苏",
      杭州: "浙江", 宁波: "浙江", 宁海: "浙江", 衢州: "浙江", 合肥: "安徽", 芜湖: "安徽",
      济南: "山东", 青岛: "山东", 成都: "四川", 宜宾: "四川", 舞钢: "河南", 喀什: "新疆", 疏附: "新疆", 察布查尔: "新疆", 武威: "甘肃", 凉州: "甘肃"
    });
    return map;
  })();

  const criticalFields = [
    "province", "annual_load_kWh", "roof_area_usable_m2", "capacity_dc_MWp",
    "bess_power_MW", "bess_energy_nominal_MWh", "tariff_peak_yuan_kWh",
    "tariff_valley_yuan_kWh", "bess_dod", "bess_round_trip_efficiency", "capex_domain"
  ];
  const formMapping = Canonical?.FORM_MAPPING || {};

  const number = (value) => Number(String(value).replace(/,/g, "").trim());
  const round = (value, digits = 8) => Number(Number(value).toFixed(digits));
  const parseColloquialYuan = (yuanNum, mao, fenDigit, onlyFen) => {
    if (yuanNum !== undefined && yuanNum !== "") return number(yuanNum);
    if (mao !== undefined && mao !== "") {
      return round(number(mao) * 0.1 + (fenDigit !== undefined && fenDigit !== "" ? number(fenDigit) * 0.01 : 0), 6);
    }
    if (onlyFen !== undefined && onlyFen !== "") return round(number(onlyFen) * 0.01, 6);
    return NaN;
  };
  const TRAD_TO_SIMP = {
    "項": "项", "稱": "称", "類": "类", "業": "业", "頂": "顶", "網": "网", "裝": "装", "機": "机",
    "儲": "储", "電": "电", "發": "发", "時": "时", "間": "间", "總": "总", "單": "单", "價": "价",
    "運": "运", "維": "维", "護": "护", "費": "费", "減": "减", "營": "营", "壽": "寿", "資": "资",
    "銀": "银", "貸": "贷", "還": "还", "現": "现", "貼": "贴", "稅": "税", "後": "后", "餘": "余",
    "補": "补", "億": "亿", "萬": "万", "塊": "块", "點": "点", "換": "换", "賣": "卖", "處": "处",
    "殘": "残", "構": "构", "組": "组", "變": "变", "壓": "压", "線": "线", "併": "并", "損": "损",
    "計": "计", "測": "测", "數": "数", "據": "据", "顯": "显", "確": "确", "認": "认", "參": "参",
    "標": "标", "桿": "杆", "環": "环", "階": "阶", "實": "实", "際": "际", "設": "设", "備": "备",
    "廠": "厂", "車": "车", "農": "农", "漁": "渔", "灘": "滩", "塗": "涂", "陸": "陆", "風": "风",
    "氫": "氢", "綠": "绿", "證": "证", "場": "场", "內": "内", "與": "与", "為": "为", "約": "约",
    "個": "个", "無": "无", "暫": "暂", "滿": "满", "畝": "亩", "頃": "顷", "積": "积", "淨": "净",
    "對": "对", "帳": "账", "開": "开", "關": "关", "連": "连", "徑": "径", "範": "范", "圍": "围",
    "額": "额", "潤": "润", "舊": "旧", "終": "终", "強": "强", "報": "报", "兩": "两", "雙": "双",
    "並": "并", "從": "从", "於": "于", "係": "系", "將": "将", "給": "给", "讓": "让", "經": "经",
    "過": "过", "擋": "挡", "鋪": "铺", "擬": "拟", "劃": "划", "準": "准", "預": "预", "買": "买",
    "負": "负", "債": "债", "權": "权", "專": "专", "審": "审", "結": "结", "論": "论", "險": "险",
    "議": "议", "溝": "沟", "戶": "户", "園": "园", "區": "区", "醫": "医", "學": "学", "產": "产",
    "製": "制", "鏈": "链", "鋼": "钢", "鐵": "铁", "紡": "纺", "織": "织", "廣": "广", "東": "东",
    "蘇": "苏", "陝": "陕", "遼": "辽", "寧": "宁", "華": "华", "臺": "台", "灣": "湾", "縣": "县",
    "鄉": "乡", "鎮": "镇", "動": "动", "靜": "静", "態": "态", "體": "体", "氣": "气", "陽": "阳",
    "熱": "热", "節": "节", "優": "优", "進": "进", "銷": "销", "繳": "缴", "納": "纳", "異": "异",
    "衝": "冲", "誤": "误", "離": "离", "歷": "历", "錄": "录", "導": "导", "檔": "档",
    "雲": "云", "貴": "贵", "滬": "沪", "閩": "闽", "贛": "赣", "魯": "鲁", "瓊": "琼", "龍": "龙",
    "晉": "晋", "廈": "厦", "門": "门", "揚": "扬", "興": "兴", "紹": "绍", "馬": "马", "蕪": "芜",
    "煙": "烟", "濰": "潍", "臨": "临", "長": "长", "爾": "尔", "濱": "滨", "瀋": "沈", "鄭": "郑",
    "蘭": "兰", "烏": "乌", "齊": "齐", "錫": "锡", "鹽": "盐", "慶": "庆", "頭": "头", "賓": "宾",
    "綿": "绵", "達": "达", "薩": "萨", "鋰": "锂", "鈉": "钠", "購": "购", "輻": "辐", "傾": "倾",
    "緯": "纬", "溫": "温", "濕": "湿", "虧": "亏", "轉": "转", "鐘": "钟", "償": "偿", "義": "义",
    "獲": "获", "礙": "碍", "陰": "阴", "館": "馆", "試": "试", "驗": "验", "規": "规", "條": "条",
    "則": "则", "僅": "仅", "財": "财", "這": "这", "裡": "里", "裏": "里", "調": "调", "擇": "择",
    "選": "选", "採": "采", "應": "应", "該": "该", "當": "当", "豐": "丰", "庫": "库", "統": "统",
    "綜": "综", "評": "评", "篩": "筛", "簡": "简", "複": "复", "獨": "独", "聯": "联", "協": "协",
    "詳": "详", "細": "细", "說": "说", "話": "话", "請": "请", "詢": "询", "貨": "货", "質": "质",
    "種": "种", "層": "层", "級": "级", "圖": "图", "頁": "页", "雜": "杂", "難": "难", "題": "题",
    "問": "问", "寫": "写", "讀": "读", "執": "执", "錯": "错", "敗": "败", "勝": "胜", "極": "极",
    "邊": "边", "嚴": "严", "許": "许", "責": "责", "號": "号", "碼": "码", "簽": "签", "書": "书",
    "紙": "纸", "張": "张", "筆": "笔", "較": "较", "廳": "厅", "樓": "楼", "橋": "桥", "倉": "仓",
    "辦": "办", "棟": "栋", "寬": "宽", "輕": "轻", "霧": "雾", "矽": "硅", "迴": "回", "匯": "汇",
    "纜": "缆", "櫃": "柜", "艙": "舱", "賃": "赁", "獎": "奖", "勵": "励", "頻": "频", "啟": "启",
    "檢": "检", "歸": "归", "屬": "属", "國": "国", "來": "来", "會": "会", "樣": "样", "錢": "钱",
    "幣": "币", "圓": "圆", "續": "续", "穩": "稳", "適": "适", "遞": "递", "擴": "扩", "縮": "缩",
    "緩": "缓", "沖": "冲", "疊": "叠", "蓋": "盖", "築": "筑", "歲": "岁", "響": "响",
    // Geography / place names (provinces, cities, islands, counties)
    "島": "岛", "嶼": "屿", "側": "侧", "澤": "泽", "濟": "济", "莊": "庄", "嶺": "岭", "灤": "滦",
    "滄": "沧", "衛": "卫", "隴": "陇", "寶": "宝", "撫": "抚", "錦": "锦", "黃": "黄", "漢": "汉",
    "嶽": "岳", "雞": "鸡", "鄲": "郸", "棗": "枣", "瀘": "泸", "閬": "阆", "樂": "乐", "綏": "绥",
    "畢": "毕", "貢": "贡", "盤": "盘", "鶴": "鹤", "鵬": "鹏", "潯": "浔", "蕭": "萧", "諸": "诸",
    "閔": "闵", "鞏": "巩", "懷": "怀", "湯": "汤", "荊": "荆", "岡": "冈", "隨": "随", "鄖": "郧",
    "嶗": "崂", "崑": "昆", "灃": "沣", "壩": "坝", "塢": "坞", "橫": "横", "駐": "驻", "粵": "粤",
    "邁": "迈", "韋": "韦", "鳳": "凤", "麗": "丽", "羅": "罗", "葉": "叶", "鄒": "邹", "盧": "卢",
    "劉": "刘", "陳": "陈", "楊": "杨", "趙": "赵", "吳": "吴", "孫": "孙", "鄧": "邓", "韓": "韩",
    "馮": "冯", "譚": "谭", "賀": "贺", "顧": "顾", "龔": "龚", "蔣": "蒋", "閻": "阎", "閆": "闫",
    // Industry / equipment / energy / finance terms
    "銅": "铜", "鎢": "钨", "鎳": "镍", "鈷": "钴", "鋁": "铝", "鈦": "钛", "鎂": "镁", "礦": "矿",
    "儀": "仪", "錶": "表", "監": "监", "遠": "远", "夠": "够", "鄰": "邻", "蘊": "蕴", "爐": "炉",
    "鍋": "锅", "閥": "阀", "輸": "输", "樞": "枢", "紐": "纽", "軟": "软", "載": "载", "峯": "峰",
    "鍊": "炼", "煉": "炼", "團": "团", "隊": "队", "閘": "闸", "墾": "垦", "漲": "涨", "勢": "势",
    "趨": "趋", "觀": "观", "視": "视", "覽": "览", "賺": "赚", "賠": "赔", "賦": "赋", "驅": "驱",
    "齒": "齿", "輪": "轮", "軸": "轴", "鑄": "铸", "鍛": "锻", "膠": "胶", "纖": "纤", "絲": "丝",
    "噸": "吨", "磚": "砖", "窯": "窑", "釀": "酿", "飲": "饮", "飼": "饲", "藥": "药", "凍": "冻",
    "廢": "废", "潔": "洁", "汙": "污", "濾": "滤", "滲": "渗", "漿": "浆", "職": "职", "員": "员",
    "務": "务", "擔": "担", "攤": "摊", "貿": "贸", "訂": "订", "記": "记", "訪": "访", "譯": "译",
    "競": "竞", "戰": "战", "賬": "账", "贈": "赠", "屆": "届", "齡": "龄", "糧": "粮", "紀": "纪",
    "紅": "红", "純": "纯", "聲": "声", "藝": "艺", "覺": "觉", "軌": "轨", "跡": "迹", "遷": "迁",
    "遺": "遗", "郵": "邮", "針": "针", "鉛": "铅", "鋒": "锋", "鍵": "键", "鎖": "锁", "鏡": "镜",
    "閉": "闭", "閣": "阁", "陣": "阵", "隱": "隐", "雖": "虽", "靈": "灵", "領": "领", "顏": "颜",
    "颱": "台", "檯": "台", "駕": "驾", "鬥": "斗", "魚": "鱼", "鮮": "鲜", "鳥": "鸟", "決": "决",
    "況": "况", "濃": "浓", "災": "灾", "燈": "灯", "燒": "烧", "爭": "争", "牆": "墙", "狀": "状",
    "畫": "画", "療": "疗", "礎": "础", "禮": "礼", "窮": "穷", "糾": "纠", "罷": "罢", "聽": "听",
    "腦": "脑", "艱": "艰", "蘋": "苹", "蟲": "虫", "歐": "欧", "歡": "欢", "斷": "断", "擊": "击",
    "擠": "挤", "攜": "携", "彎": "弯", "徹": "彻", "懸": "悬", "巖": "岩", "曆": "历", "們": "们",
    "沒": "没", "麼": "么", "嗎": "吗", "頓": "顿", "顆": "颗", "願": "愿", "飛": "飞", "養": "养",
    "麥": "麦", "黨": "党", "親": "亲", "愛": "爱", "貝": "贝", "鍾": "钟", "鐳": "镭", "鉀": "钾"
  };
  const tradToSimp = (s) => String(s || "").replace(/[^\x00-\x7F]/g, (ch) => TRAD_TO_SIMP[ch] || ch);
  const normalizeText = (text) => tradToSimp(String(text || ""))
    .replace(/\r\n/g, "\n")
    .replace(/，/g, ",")
    .replace(/；/g, ";")
    .replace(/。/g, ".")
    .replace(/：/g, ":")
    .replace(/％/g, "%")
    .replace(/（/g, "(")
    .replace(/）/g, ")")
    .replace(/平方米|平米|m²|sq\.?\s*m/gi, "㎡")
    .replace(/千瓦时/g, "kWh")
    .replace(/兆瓦时/g, "MWh")
    .replace(/吉瓦时/g, "GWh")
    .replace(/吉瓦峰/g, "GWp")
    .replace(/兆瓦峰/g, "MWp")
    .replace(/千瓦峰/g, "kWp")
    .replace(/兆瓦/g, "MW")
    .replace(/千瓦/g, "kW");

  function convert(value, unit, kind) {
    const n = number(value);
    if (!Number.isFinite(n)) return null;
    if (kind === "energy_kWh") {
      if (/GWh/i.test(unit)) return { value: n * 1e6, unit: "kWh", rule: "GWh × 1,000,000 → kWh" };
      if (/亿(?:度|kWh)/i.test(unit)) return { value: n * 1e8, unit: "kWh", rule: `${unit} × 100,000,000 → kWh` };
      if (/万(?:度|kWh)/i.test(unit)) return { value: n * 10000, unit: "kWh", rule: `${unit} × 10,000 → kWh` };
      if (/MWh/i.test(unit)) return { value: n * 1000, unit: "kWh", rule: "MWh × 1,000 → kWh" };
      return { value: n, unit: "kWh", rule: "unit already kWh" };
    }
    if (kind === "power_MW") {
      if (/GW/i.test(unit)) return { value: n * 1000, unit: "MW", rule: "GW × 1,000 → MW" };
      if (/kW/i.test(unit) && !/MW/i.test(unit)) return { value: n / 1000, unit: "MW", rule: "kW ÷ 1,000 → MW" };
      return { value: n, unit: "MW", rule: "unit already MW" };
    }
    if (kind === "capacity_MWh") {
      if (/GWh/i.test(unit)) return { value: n * 1000, unit: "MWh", rule: "GWh × 1,000 → MWh" };
      if (/kWh/i.test(unit) && !/MWh/i.test(unit)) return { value: n / 1000, unit: "MWh", rule: "kWh ÷ 1,000 → MWh" };
      return { value: n, unit: "MWh", rule: "unit already MWh" };
    }
    if (kind === "money_yuan") {
      if (/亿元|亿人民币/.test(unit)) return { value: n * 1e8, unit: "yuan", rule: "亿元 × 100,000,000 → 元" };
      if (/万元|万人民币|万/.test(unit)) return { value: n * 10000, unit: "yuan", rule: "万元 × 10,000 → 元" };
      if (/M\s*(?:RMB|CNY)|million\s*(?:RMB|CNY)/i.test(unit)) return { value: n * 1e6, unit: "yuan", rule: "million CNY × 1,000,000 → 元" };
      return { value: n, unit: "yuan", rule: "unit already yuan" };
    }
    if (kind === "voltage_kV") {
      if (/kV/i.test(unit)) return { value: n, unit: "kV", rule: "unit already kV" };
      return { value: n / 1000, unit: "kV", rule: "V ÷ 1,000 → kV" };
    }
    return { value: n, unit, rule: "DIRECT" };
  }

  function parse(text) {
    const rawText = String(text || "").trim();
    const input = normalizeText(rawText);
    const fields = [];
    const errors = [];
    const matchedFragments = [];

    const add = (field, match, rawValue, rawUnit, standardValue, standardUnit, status, conversionRule, definition, options = {}) => {
      const structuredValue = standardValue !== null && typeof standardValue === "object";
      if (!match || (!Number.isFinite(Number(standardValue)) && typeof standardValue !== "string" && !structuredValue)) return;
      const existing = fields.find((item) => item.field === field);
      if (existing) {
        const sameNum = Number.isFinite(Number(existing.standard_value)) && Number.isFinite(Number(standardValue)) && Math.abs(Number(existing.standard_value) - Number(standardValue)) < 1e-6;
        if (existing.status !== STATUS.AMBIGUOUS && (String(existing.standard_value) === String(standardValue) || sameNum)) {
          matchedFragments.push(normalizeText(match[0]));
          return;
        }
        existing.status = STATUS.AMBIGUOUS;
        existing.candidates = [...new Set([...(existing.candidates || []), String(existing.standard_value), String(standardValue)])];
        existing.reason = `同一字段识别出多个冲突值（${existing.candidates.join(" vs ")}），请人工确认采用哪一个`;
        if (!existing.raw_text_fragment.includes(match[0])) {
          existing.raw_text_fragment = `${existing.raw_text_fragment}；${match[0]}`;
        }
        matchedFragments.push(normalizeText(match[0]));
        return;
      }
      matchedFragments.push(normalizeText(match[0]));
      fields.push({
        id: `${field}-${fields.length + 1}`,
        field,
        label: options.label || field,
        raw_text_fragment: match[0],
        raw_value: rawValue,
        raw_unit: rawUnit || UNKNOWN,
        standard_value: standardValue,
        standard_unit: standardUnit || UNKNOWN,
        conversion_rule: conversionRule || "DIRECT",
        definition: definition || UNKNOWN,
        source: SOURCE,
        status,
        form_field: options.form_field === undefined ? formMapping[field] || null : options.form_field,
        candidates: options.candidates || [],
        reason: options.reason || ""
      });
    };

    const first = (regex) => input.match(regex);
    const allMatches = (regex) => {
      const flags = regex.flags.includes("g") ? regex.flags : `${regex.flags}g`;
      return [...input.matchAll(new RegExp(regex.source, flags))];
    };
    const hasField = (name) => fields.some((item) => item.field === name);

    // 1. Location: Province (CN + EN) & City (366 indexed cities)
    let province = provinceNames.find((name) => input.includes(name));
    let provinceMatch = province ? [province] : null;
    if (!province) {
      const lower = input.toLowerCase();
      for (const [en, cn] of Object.entries(provinceEnglishMap)) {
        const re = new RegExp(`\\b${en}\\b`, "i");
        const em = lower.match(re);
        if (em) { province = cn; provinceMatch = [em[0]]; break; }
      }
    }
    let cityMatch = first(/(?:所在)?城市\s*[:：]\s*([^\n，,；;]+)/i);
    if (cityMatch) {
      const cClean = cityMatch[1].trim().replace(/(?:市|县|区)$/, "");
      cityMatch = [cityMatch[0], cClean];
    } else {
      for (const c of knownCities) {
        const re = new RegExp(`(${c})(?:市|县|区)?`);
        const cm = input.match(re);
        if (cm) { cityMatch = cm; break; }
      }
    }
    if (!province && cityMatch && cityToProvince[cityMatch[1]]) {
      province = cityToProvince[cityMatch[1]];
      provinceMatch = [cityMatch[0]];
    }
    if (province) {
      const isDirect = provinceNames.includes(provinceMatch[0]);
      add("province", provinceMatch, provinceMatch[0], "text", province, "text", isDirect ? STATUS.DIRECT : STATUS.CONVERTED, isDirect ? "DIRECT" : `${provinceMatch[0]} → ${province}`, "项目所在省份", { label: "省份", form_field: "region" });
    }
    if (cityMatch) {
      add("city", cityMatch, cityMatch[1], "text", cityMatch[1], "text", STATUS.DIRECT, "DIRECT", "项目所在城市", { label: "城市", form_field: "city" });
    }

    // 2. Project Type & Domain Context (supports PV-only, BESS-only, PV+BESS, Agrivoltaics, English)
    const projectType = first(/(?:项目类型|Project\s*Type)\s*[:：]\s*([^\n；;]{2,45})/i)
      || first(/(光储充一体|光储充|光储联合|分布式光储|工商业光储|光储一体|源网荷储|农光互补|渔光互补|林光互补|工商业屋顶分布式光伏|工商业分布式光伏|屋顶分布式光伏|地面分布式光伏|集中式光伏|并网光伏发电|光伏电站|滩涂光伏|工商业屋顶(?:分布式)?|公共建筑分布式|BIPV|工商业用户侧储能|用户侧储能|独立储能|PV\s*\+\s*BESS|Commercial\s*(?:Rooftop\s*)?PV|Industrial\s*PV|C&I\s*BESS|Agrivoltaics)/i);
    if (projectType) {
      const rawType = projectType[1].trim();
      const normType = /PV\s*\+\s*BESS/i.test(rawType) ? "光储联合"
        : /Commercial|Industrial\s*PV/i.test(rawType) ? "工商业屋顶分布式光伏"
        : /C&I\s*BESS/i.test(rawType) ? "工商业用户侧储能"
        : /Agrivoltaics/i.test(rawType) ? "农光互补"
        : rawType;
      add("project_type", projectType, rawType, "text", normType, "text", normType === rawType ? STATUS.DIRECT : STATUS.CONVERTED, normType === rawType ? "DIRECT" : `${rawType} → ${normType}`, "项目类型", { label: "项目类型", form_field: "projectType" });
    }

    const hasPVSignal = /(?:光伏|PV|屋顶|农光|渔光|BIPV|MWp|kWp|Solar|Photovoltaic|Agrivoltaic)/i.test(input);
    const hasBESSSignal = /(?:储能|电池|BESS|Storage|MWh|DOD|放电深度|峰谷套利|两充两放|一充一放|EFC)/i.test(input);
    const pvOnlyContext = hasPVSignal && !hasBESSSignal;
    const bessOnlyContext = hasBESSSignal && !hasPVSignal;

    const statusMatch = first(/建设状态\s*[:：]\s*([^\n，,；;]{1,20})/i);
    if (statusMatch) add("project_construction_status", statusMatch, statusMatch[1].trim(), "text", statusMatch[1].trim(), "text", STATUS.DIRECT, "DIRECT", "项目建设状态", { label: "建设状态", form_field: null });

    const industryMatch = first(/(?:所属行业|行业|Industry)\s*[:：]?\s*([^,;\n.]{2,30})/i);
    if (industryMatch) add("industry", industryMatch, industryMatch[1].trim(), "text", industryMatch[1].trim(), "text", STATUS.DIRECT, "DIRECT", "客户所属行业", { label: "行业", form_field: "industry" });

    const nameMatch = first(/(?:项目名称|Project\s*Name|客户名称|客户|企业名称|企业)\s*[:：]?\s*([^,;\n.]{2,80})/i)
      || first(/(?:省|市)?([^,;\n.]{2,40}(?:工厂|园区|公司|医院|学校|基地|电站))/);
    if (nameMatch) add("project_name", nameMatch, nameMatch[1].trim(), "text", nameMatch[1].trim(), "text", STATUS.DIRECT, "DIRECT", "项目或客户名称", { label: "项目名称", form_field: "projectName" });

    const locationMatch = first(/(?:项目所在地|项目地址|所在地|地区|Location)\s*[:：]?\s*([^,;\n.]{2,100})/i);
    if (locationMatch) {
      const detailedLocation = locationMatch[1].trim();
      const remainderAfterProvince = province ? detailedLocation.replace(province, "").replace(/(?:省|市|自治区|维吾尔自治区|壮族自治区|回族自治区)$/g, "").trim() : detailedLocation;
      const remainderBeyondKnownCity = cityMatch ? remainderAfterProvince.replace(new RegExp(`^${cityMatch[1]}(?:市|县|区)?$`), "").trim() : remainderAfterProvince;
      if (!province || remainderBeyondKnownCity.length >= 2) {
        add("project_location_detail", locationMatch, detailedLocation, "text", detailedLocation, "text", STATUS.DIRECT, "DIRECT", "项目完整行政区位置；与省份字段分开保存", { label: "详细地区", form_field: null });
      }
    }

    const gridDateMatch = first(/并网(?:时间|日期)\s*[:：]?\s*(\d{4})年(\d{1,2})月(\d{1,2})日/i);
    if (gridDateMatch) {
      const dateValue = `${gridDateMatch[1]}-${String(gridDateMatch[2]).padStart(2, "0")}-${String(gridDateMatch[3]).padStart(2, "0")}`;
      add("grid_connection_date", gridDateMatch, gridDateMatch[0], "date", dateValue, "yyyy-mm-dd", STATUS.CONVERTED, "中文日期 → ISO日期", "项目并网日期", { label: "并网时间", form_field: null });
    }

    // 3. Load, Peak Demand, Roof Area & Load Curve
    const loadMatches = allMatches(/(?:(?:企业)?(?:年用电量|年度用电量|年用电|年耗电(?:量)?|Annual\s*(?:Electricity\s*)?(?:Load|Consumption))|(?:去年|全年|每年)?电表走了)\s*[:约为]*\s*([\d,.]+)\s*(亿度|亿kWh|万度|万kWh|GWh|MWh|kWh|度)/i);
    loadMatches.forEach((lm) => {
      const v = convert(lm[1], lm[2], "energy_kWh");
      add("annual_load_kWh", lm, lm[1], lm[2], v.value, v.unit, v.rule === "unit already kWh" ? STATUS.DIRECT : STATUS.CONVERTED, v.rule, "企业年度用电量", { label: "企业年用电量", form_field: "annualLoadKWh" });
    });
    let m = first(/(?:最大用电负荷|最高负荷|最大需量|Peak\s*Demand)\s*[:约为]*\s*([\d,.]+)\s*(GW|MW|kW)/i);
    if (m) {
      const v = convert(m[1], m[2], "power_MW");
      add("max_load_MW", m, m[1], m[2], v.value, "MW", /kW|GW/i.test(m[2]) ? STATUS.CONVERTED : STATUS.DIRECT, v.rule, "企业最大用电负荷", { label: "最大用电负荷", form_field: null });
    }
    if (/(?:具备|已有|提供|有)[^,;\n]{0,8}15分钟负荷曲线|15分钟负荷曲线\s*[:：]?\s*(?:有|已有|具备|Yes)/i.test(input)) {
      const lm = first(/(?:(?:具备|已有|提供|有)[^,;\n]{0,8}15分钟负荷曲线|15分钟负荷曲线\s*[:：]?\s*(?:有|已有|具备|Yes))/i);
      if (lm) add("load_curve_15min", lm, "Yes", "enum", "Yes", "enum", STATUS.DIRECT, "DIRECT", "已提供15分钟负荷曲线", { label: "15分钟负荷曲线", form_field: "loadCurveAvailable" });
    } else if (/(?:确认暂无|暂无|无|缺少|没有)[^,;\n]{0,8}15分钟负荷曲线|15分钟负荷曲线\s*[:：]?\s*(?:确认暂无|无|暂无|没有|No)/i.test(input)) {
      const lm = first(/(?:(?:确认暂无|暂无|无|缺少|没有)[^,;\n]{0,8}15分钟负荷曲线|15分钟负荷曲线\s*[:：]?\s*(?:确认暂无|无|暂无|没有|No))/i);
      if (lm) add("load_curve_15min", lm, "No", "enum", "No", "enum", STATUS.DIRECT, "DIRECT", "确认暂无15分钟负荷曲线", { label: "15分钟负荷曲线", form_field: "loadCurveAvailable" });
    }

    // Prioritize "实际可利用屋顶面积" over "可安装屋顶面积" when both exist!
    const actualUsableRoof = first(/(?:实际可利用|净可利用)(?:屋顶)?面积\s*[:约为]*\s*([\d,.]+)\s*(㎡|m2)/i)
      || first(/屋顶(?:扣除[^,;\n.]{0,12})?(?:还剩|剩余|净剩|可用(?:面积)?)\s*[:约为]*\s*([\d,.]+)\s*(㎡|m2)/i);
    const installableRoof = first(/(?:可安装|可利用|有效)(?:屋顶)?面积\s*[:约为]*\s*([\d,.]+)\s*(㎡|m2)/i)
      || first(/(?:Usable\s*Roof\s*Area|Installable\s*Roof\s*Area)\s*[:~approx.]*\s*([\d,.]+)\s*(㎡|m2)/i);
    if (actualUsableRoof) {
      add("roof_area_usable_m2", actualUsableRoof, actualUsableRoof[1], actualUsableRoof[2], number(actualUsableRoof[1]), "m2", STATUS.DIRECT, "㎡/m2 → m2", "实际可利用屋顶净面积", { label: "实际可利用屋顶面积", form_field: "roofAreaM2" });
      if (installableRoof && installableRoof[0] !== actualUsableRoof[0]) {
        add("roof_area_disclosed_m2", installableRoof, installableRoof[1], installableRoof[2], number(installableRoof[1]), "m2", STATUS.DIRECT, "㎡/m2 → m2", "来源披露可安装屋顶面积（辅助参考）", { label: "可安装屋顶面积", form_field: "roofAreaDisclosedM2" });
      }
    } else if (installableRoof) {
      add("roof_area_usable_m2", installableRoof, installableRoof[1], installableRoof[2], number(installableRoof[1]), "m2", STATUS.DIRECT, "㎡/m2 → m2", "已明确为可安装或可利用面积", { label: "可利用屋顶面积", form_field: "roofAreaM2" });
    }

    m = first(/建筑(?:总)?面积\s*[:约为]*\s*([\d,.]+)\s*(㎡|m2)/i);
    if (m) add("roof_area_gross_m2", m, m[1], m[2], number(m[1]), "m2", STATUS.DIRECT, "㎡/m2 → m2", "建筑总面积，不等于可利用屋顶面积", { label: "建筑总面积", form_field: "roofAreaGrossM2" });

    if (!hasField("roof_area_usable_m2")) {
      m = first(/(?:屋顶面积|Roof\s*Area)\s*[:约为]*\s*([\d,.]+)\s*(㎡|m2)/i);
      if (m) add("roof_area_m2", m, m[1], m[2], number(m[1]), "m2", STATUS.AMBIGUOUS, "NONE", "屋顶面积口径未说明是否为可利用面积", { label: "屋顶面积", form_field: null, candidates: ["roof_area_usable_m2", "roof_area_m2"], reason: "请确认是否已扣除障碍、消防、阴影及结构限制" });
    }

    // 4. PV Capacity (AC, DC & DC/AC Ratio, CN + EN + colloquial)
    m = first(/(?:光伏)?(?:交流侧|AC侧)(?:光伏)?(?:装机(?:容量)?|容量)\s*[:约为]*\s*([\d,.]+)\s*(GW|MW|kW)/i)
      || first(/(?:PV\s*)?AC\s*Capacity\s*[:~]*\s*([\d,.]+)\s*(GW|MW|kW)/i);
    if (m) {
      const v = convert(m[1], m[2], "power_MW");
      add("capacity_ac_MW", m, m[1], m[2], v.value, "MW", /kW|GW/i.test(m[2]) ? STATUS.CONVERTED : STATUS.DIRECT, v.rule, "光伏交流侧逆变器或并网额定容量", { label: "光伏交流侧容量", form_field: "pvCapacityAcMW" });
    }

    const pvCapMatches = allMatches(/(?:(?:直流侧|DC侧)(?:光伏)?(?:装机(?:容量)?|容量)|(?:光伏|PV|Solar)(?:直流侧|项目|拟建|设计|计划)?\s*(?:装机(?:容量|规模)?|容量|规模|Capacity)?|(?:装机容量|装机规模)|(?:先铺|拟铺|铺设|拟装|计划装|装机))\s*[:约为]*\s*([\d,.]+)\s*(GWp|MWp|kWp|MW|kW)/i)
      .filter((cm) => /p$/i.test(cm[2]) || /(?:光伏|PV|Solar|直流侧|DC侧)/i.test(cm[0]));
    pvCapMatches.forEach((cm) => {
      const v = convert(cm[1], cm[2], "power_MW");
      add("capacity_dc_MWp", cm, cm[1], cm[2], v.value, "MWp", /kW|GW/i.test(cm[2]) ? STATUS.CONVERTED : STATUS.DIRECT, v.rule.replace("MW", "MWp"), "光伏直流侧装机；若来源仅写MW需确认DC/AC", { label: "光伏装机容量", form_field: "pvCapacityOverrideMWp" });
    });

    m = first(/(?:直流\/交流)?(?:容配比|DC\/AC\s*Ratio)\s*[:约为]*\s*([\d.]+)/i);
    if (m) add("dc_ac_ratio", m, m[1], "ratio", number(m[1]), "ratio", STATUS.DIRECT, "DIRECT", "光伏直流与交流侧容配比", { label: "容配比", form_field: "pvDcAcRatio" });

    // 5. BESS Power, Energy, Duration, Chemistry, System Count, Unit Spec (CN + EN)
    m = first(/(?:储能|电池|BESS|Storage)(?:规模|配置|系统|容量)?\s*[:约为]*\s*([\d,.]+)\s*(GW|MW|kW)\s*[\/／、]\s*([\d,.]+)\s*(GWh|MWh|kWh)/i);
    if (m) {
      const p = convert(m[1], m[2], "power_MW"), e = convert(m[3], m[4], "capacity_MWh");
      add("bess_power_MW", m, m[1], m[2], p.value, p.unit, /kW|GW/i.test(m[2]) ? STATUS.CONVERTED : STATUS.DIRECT, p.rule, "储能额定功率", { label: "储能功率", form_field: "bessPowerMW" });
      add("bess_energy_nominal_MWh", m, m[3], m[4], e.value, e.unit, (/kWh|GWh/i.test(m[4]) && !/MWh/i.test(m[4])) ? STATUS.CONVERTED : STATUS.DIRECT, e.rule, "储能额定能量", { label: "储能容量", form_field: "bessEnergyMWh" });
    } else {
      m = first(/(?:储能|电池|BESS)(?:额定)?(?:功率|Power)\s*[:约为]*\s*([\d,.]+)\s*(GW|MW|kW)/i);
      if (m) { const v = convert(m[1], m[2], "power_MW"); add("bess_power_MW", m, m[1], m[2], v.value, v.unit, /kW|GW/i.test(m[2]) ? STATUS.CONVERTED : STATUS.DIRECT, v.rule, "储能额定功率", { label: "储能功率", form_field: "bessPowerMW" }); }
      m = first(/(?:储能(?:额定)?(?:容量|能量)|电池(?:额定)?容量|BESS\s*(?:Nominal\s*)?(?:Energy|Capacity))\s*[:约为]*\s*([\d,.]+)\s*(GWh|MWh|kWh)/i);
      if (m) { const v = convert(m[1], m[2], "capacity_MWh"); add("bess_energy_nominal_MWh", m, m[1], m[2], v.value, v.unit, (/kWh|GWh/i.test(m[2]) && !/MWh/i.test(m[2])) ? STATUS.CONVERTED : STATUS.DIRECT, v.rule, "储能额定能量", { label: "储能容量", form_field: "bessEnergyMWh" }); }
    }
    m = first(/(?:储能(?:额定)?时长|充放电时长|BESS\s*Duration)\s*[:约为]*\s*([\d.]+)\s*(?:小时|h|hours?)/i);
    if (m) {
      add("bess_duration_hours", m, m[1], "hours", number(m[1]), "hours", STATUS.DIRECT, "DIRECT", "储能额定时长", { label: "储能时长", form_field: null });
      const pField = fields.find((f) => f.field === "bess_power_MW");
      if (pField && !hasField("bess_energy_nominal_MWh")) {
        const derivedMWh = round(Number(pField.standard_value) * number(m[1]), 6);
        add("bess_energy_nominal_MWh", m, `${pField.standard_value}MW×${m[1]}h`, "MW×h", derivedMWh, "MWh", STATUS.CONVERTED, "bess_power_MW × bess_duration_hours → MWh", "由额定功率与充放电时长推导的储能额定容量", { label: "储能容量（时长推导）", form_field: "bessEnergyMWh" });
      }
    }
    const chemMatch = first(/(?:电池类型|电芯类型|Battery\s*Chemistry)\s*[:：]?\s*(磷酸铁锂|LFP|三元锂|NMC|液流电池|钠离子)/i) || first(/(磷酸铁锂|LFP)/i);
    if (chemMatch) add("battery_chemistry", chemMatch, chemMatch[1], "text", chemMatch[1], "text", STATUS.DIRECT, "DIRECT", "电池化学体系", { label: "电池类型", form_field: null });

    // 6. Tariffs (TOU 4-tier + Retail + Export + Spread, CN + EN + colloquial)
    [
      ["tariff_sharp_yuan_kWh", "(?:尖峰|尖段|(?<!高)尖)(?:时段|时)?(?:购)?电价|Sharp\\s*Tariff", "尖峰", "sharpTariff"],
      ["tariff_peak_yuan_kWh", "(?:高峰|(?<!尖)峰)(?:时段|时)?(?:购)?电价|Peak\\s*Tariff", "峰", "peakTariff"],
      ["tariff_flat_yuan_kWh", "(?:平时|平段|平)(?:时段|时)?(?:购)?电价|Flat\\s*Tariff", "平", "flatTariff"],
      ["tariff_valley_yuan_kWh", "(?:低谷|(?<!深)谷)(?:时段|时)?(?:购)?电价|(?:Valley|Off-?peak)\\s*Tariff", "谷", "valleyTariff"]
    ].forEach(([field, pattern, label, formField]) => {
      allMatches(new RegExp(`(?:${pattern})\\s*(?:每度|每kWh)?\\s*[:约为]*\\s*(?:(\\d+)\\s*[毛角]\\s*(\\d)?|([\\d.]+)\\s*分|(-?[\\d.]+)(?!\\s*[%毛角分])\\s*(?:(?:元|RMB|CNY)\\s*[\\/／]\\s*(?:kWh|度))?)`, "i")).forEach((match) => {
        const val = parseColloquialYuan(match[4], match[1], match[2], match[3]);
        const isColloq = match[4] === undefined;
        add(field, match, isColloq ? match[0] : match[4], isColloq ? "毛/分" : "yuan/kWh", val, "yuan/kWh", isColloq ? STATUS.CONVERTED : STATUS.DIRECT, isColloq ? "中文口语电价 → 元/kWh" : "DIRECT", `${label}时段购电价`, { label: `${label}电价`, form_field: formField });
      });
    });

    m = first(/峰谷价差\s*[:约为]*\s*([\d.]+)\s*(?:(?:元|RMB|CNY)\s*[\/／]\s*(?:kWh|度))?/i);
    if (m) add("tariff_peak_valley_spread_yuan_kWh", m, m[1], "yuan/kWh", number(m[1]), "yuan/kWh", STATUS.DIRECT, "DIRECT", "披露峰谷价差（校核参考）", { label: "峰谷价差", form_field: null });

    allMatches(/(?:自发自用|综合自发消纳|自用|Self-?(?:use|consumption))(?:\s*(?:比例|率|Ratio|占比|占))?\s*[:约为]*\s*(-?[\d.]+)\s*(?:%|个点)/i).forEach((sm) => {
      add("self_use_ratio", sm, sm[1], "%", number(sm[1]) / 100, "ratio", STATUS.CONVERTED, "% ÷ 100 → ratio", "光伏自发自用比例", { label: "自发自用比例", form_field: "pvSelfUseRatio" });
    });

    m = first(/(?:(?:余电上网|上网)(?:比例|率)|(?:Grid\s*)?Export\s*(?:Ratio|Share|Percentage))\s*[:约为]*\s*([\d.]+)\s*%/i);
    if (m) {
      add("export_ratio", m, m[1], "%", number(m[1]) / 100, "ratio", STATUS.CONVERTED, "% ÷ 100 → ratio", "光伏余电上网比例", { label: "余电上网比例", form_field: null });
      if (!hasField("self_use_ratio")) {
        add("self_use_ratio", m, `100-${m[1]}`, "%", round(1 - number(m[1]) / 100, 6), "ratio", STATUS.CONVERTED, "1 - export_ratio → self_use_ratio", "由余电上网比例推导的自发自用比例", { label: "自发自用比例(推导)", form_field: "pvSelfUseRatio" });
      }
    }

    allMatches(/(?:(?:企业|工商业|大工业|厂里|工厂|综合|平均)?购电(?:综合|平均)?(?:电)?价(?:格)?|(?:厂里|工厂)购电|用户消纳电价|企业电价|用电电价|Retail\s*(?:Electricity\s*)?Tariff)\s*(?:每度|每kWh)?\s*[:约为]*\s*(?:(\d+)\s*[毛角]\s*(\d)?|([\d.]+)\s*分|(-?[\d.]+)(?!\s*[%毛角分])\s*(?:(?:元|RMB|CNY)\s*[\/／]\s*(?:kWh|度))?)/i).forEach((rm) => {
      const val = parseColloquialYuan(rm[4], rm[1], rm[2], rm[3]);
      const isColloq = rm[4] === undefined;
      add("retail_tariff_yuan_kWh", rm, isColloq ? rm[0] : rm[4], isColloq ? "毛/分" : "yuan/kWh", val, "yuan/kWh", isColloq ? STATUS.CONVERTED : STATUS.DIRECT, isColloq ? "中文口语电价 → 元/kWh" : "DIRECT", "企业购电电价", { label: "购电电价", form_field: "retailTariff" });
    });

    allMatches(/(?:(?:余电)?上网电价|余电(?:收购价|电价)?|脱硫煤(?:标杆)?电价|燃煤基准(?:电)?价|Export\s*Tariff|Feed-?in\s*Tariff)\s*(?:每度|每kWh)?\s*[:约为]*\s*(?:(\d+)\s*[毛角]\s*(\d)?|([\d.]+)\s*分|(-?[\d.]+)(?!\s*[%毛角分])\s*(?:(?:元|RMB|CNY)\s*[\/／]\s*(?:kWh|度))?)/i).forEach((em) => {
      if (/比例|率|电量/.test(em[0])) return;
      const val = parseColloquialYuan(em[4], em[1], em[2], em[3]);
      const isColloq = em[4] === undefined;
      add("export_tariff_yuan_kWh", em, isColloq ? em[0] : em[4], isColloq ? "毛/分" : "yuan/kWh", val, "yuan/kWh", isColloq ? STATUS.CONVERTED : STATUS.DIRECT, isColloq ? "中文口语电价 → 元/kWh" : "DIRECT", "余电上网电价", { label: "余电上网电价", form_field: "exportTariff" });
    });

    m = first(/加权电价\s*[:约为]*\s*([\d.]+)\s*(?:元\s*[\/／]\s*(?:kWh|度))?/i);
    if (m) add("weighted_tariff_yuan_kWh", m, m[1], "yuan/kWh", number(m[1]), "yuan/kWh", STATUS.DIRECT, "DIRECT", "来源披露的自用与上网加权电价；保存用于口径审计", { label: "加权电价", form_field: null });

    // 7. Generation, Revenue, Schedules, Annual Series
    m = first(/首年(?:光伏)?发电量\s*[:约为]*\s*([\d,.]+)\s*(亿度|亿kWh|万度|万kWh|GWh|MWh|kWh|度)/i);
    if (m) { const v = convert(m[1], m[2], "energy_kWh"); add("pv_first_year_generation_kWh", m, m[1], m[2], v.value, v.unit, v.rule === "unit already kWh" ? STATUS.DIRECT : STATUS.CONVERTED, v.rule, "披露首年光伏发电量（用于校核，不重复扣减效率）", { label: "首年发电量", form_field: "pvDesignGenerationKWh" }); }
    m = first(/首年(?:光伏)?自发自用电量\s*[:约为]*\s*([\d,.]+)\s*(亿度|亿kWh|万度|万kWh|GWh|MWh|kWh|度)/i);
    if (m) { const v = convert(m[1], m[2], "energy_kWh"); add("pv_first_year_self_use_kWh", m, m[1], m[2], v.value, v.unit, STATUS.CONVERTED, v.rule, "披露首年光伏自发自用电量", { label: "首年自用电量", form_field: null }); }
    m = first(/首年(?:光伏)?余电上网电量\s*[:约为]*\s*([\d,.]+)\s*(亿度|亿kWh|万度|万kWh|GWh|MWh|kWh|度)/i);
    if (m) { const v = convert(m[1], m[2], "energy_kWh"); add("pv_first_year_export_kWh", m, m[1], m[2], v.value, v.unit, STATUS.CONVERTED, v.rule, "披露首年光伏余电上网电量", { label: "首年上网电量", form_field: null }); }

    m = first(/(?:(?:\d+年|多年|经营期)\s*)?平均(?:上网电量|发电量)\s*[:约为]*\s*([\d,.]+)\s*(亿度|亿kWh|万度|万kWh|GWh|MWh|kWh|度)/i);
    if (m) { const v = convert(m[1], m[2], "energy_kWh"); add("annual_generation_design_kWh", m, m[1], m[2], v.value, v.unit, v.rule === "unit already kWh" ? STATUS.DIRECT : STATUS.CONVERTED, v.rule, "可研披露的平均预测发电量；用于复算与对照", { label: "年平均发电量", form_field: "pvDesignGenerationKWh" }); }
    m = first(/(?:[\d.]+\s*年)?总发电量\s*[:约为]*\s*([\d,.]+)\s*(亿度|亿kWh|万度|万kWh|GWh|MWh|kWh|度)/i);
    if (m) { const v = convert(m[1], m[2], "energy_kWh"); add("pv_generation_total_kWh", m, m[1], m[2], v.value, v.unit, v.rule === "unit already kWh" ? STATUS.DIRECT : STATUS.CONVERTED, v.rule, "全运营期总发电量证据", { label: "运营期总发电量", form_field: null }); }
    m = first(/年平均(?:售电实现)?营业收入\s*[:约为]*\s*([\d,.]+)\s*(亿元|万元|元)/i);
    if (m) { const v = convert(m[1], m[2], "money_yuan"); add("annual_revenue_yuan", m, m[1], m[2], v.value, v.unit, STATUS.CONVERTED, v.rule, "来源披露年平均销售收入", { label: "年平均销售收入", form_field: null }); }
    m = first(/年平均利润总额\s*[:约为]*\s*([\d,.]+)\s*(亿元|万元|元)/i);
    if (m) { const v = convert(m[1], m[2], "money_yuan"); add("annual_profit_total_yuan", m, m[1], m[2], v.value, v.unit, STATUS.CONVERTED, v.rule, "来源披露年平均利润总额", { label: "年平均利润总额", form_field: null }); }

    const generationSchedule = [...input.matchAll(/第\s*(\d+)\s*年(?:上网电量)?\s*[:约为]*\s*([\d,.]+)\s*(万度|万kWh|MWh|kWh|度)/gi)].map((match) => {
      const converted = convert(match[2], match[3], "energy_kWh");
      return { year: number(match[1]), generation_kWh: converted.value, raw_value: number(match[2]), raw_unit: match[3] };
    }).filter((row) => Number.isFinite(row.year) && row.year > 0 && Number.isFinite(row.generation_kWh));
    if (generationSchedule.length) {
      const fragments = generationSchedule.map((row) => `第${row.year}年:${row.raw_value}${row.raw_unit}`).join(";");
      add("pv_generation_schedule_kWh", [fragments], fragments, "year,value", JSON.stringify(generationSchedule.map(({ year, generation_kWh }) => ({ year, generation_kWh }))), "json", STATUS.CONVERTED, "逐年电量统一换算为kWh并按年度保存", "来源披露的逐年上网电量序列", { label: "逐年上网电量", form_field: null });
    }

    // Annual calendar-year evidence series (preserving V3 conflict protection!)
    const annualSeries = {};
    const ensureAnnualYear = (year) => {
      const key = String(year);
      if (!annualSeries[key]) annualSeries[key] = { year: Number(year), source: SOURCE, evidence: {} };
      return annualSeries[key];
    };
    const annualFragments = [];
    const saveAnnualEvidence = (row, key, val, evidence) => {
      if (row.conflicts?.some((c) => c.field === key)) {
        row.conflicts.find((c) => c.field === key).candidates.push({ value: val, ...evidence });
        return;
      }
      if (row[key] !== undefined && row[key] !== val) {
        row.conflicts ||= [];
        row.conflicts.push({ field: key, status: "DEFINITION_CONFLICT", candidates: [{ value: row[key], ...row.evidence[key] }, { value: val, ...evidence }] });
        delete row[key];
        row.evidence[key] = { mapping_status: STATUS.AMBIGUOUS, raw_text_fragment: row.conflicts.at(-1).candidates.map((c) => c.raw_text_fragment).join("；"), reason: "同一年同字段有冲突值，不能静默覆盖" };
        return;
      }
      row[key] = val;
      row.evidence[key] = evidence;
    };
    for (const match of input.matchAll(/(\d{4})年(?:实际|年)?(?:等效)?利用小时\s*[:：约为]*\s*([\d,.]+)\s*(?:小时(?:\/年|每年)?|h\s*\/\s*(?:年|year))?/gi)) {
      const row = ensureAnnualYear(match[1]);
      saveAnnualEvidence(row, "equivalent_hours", number(match[2]), { raw_text_fragment: match[0], raw_value: number(match[2]), raw_unit: "hour/year", mapping_status: STATUS.DIRECT });
      row.equivalent_hours_unit = "hour/year";
      row.equivalent_hours_definition = /实际/.test(match[0]) ? "来源标注为实际利用小时；是否已含衰减需复核" : "年度利用小时；毛/净口径待复核";
      annualFragments.push(match[0]);
      matchedFragments.push(normalizeText(match[0]));
    }
    for (const match of input.matchAll(/(\d{4})年光伏衰减系数\s*[:：约为]*\s*([\d,.]+)\s*%/gi)) {
      const row = ensureAnnualYear(match[1]);
      saveAnnualEvidence(row, "degradation_coefficient", number(match[2]) / 100, { raw_text_fragment: match[0], raw_value: number(match[2]), raw_unit: "%", standard_unit: "ratio", mapping_status: STATUS.CONVERTED });
      annualFragments.push(match[0]);
      matchedFragments.push(normalizeText(match[0]));
    }
    for (const match of input.matchAll(/(\d{4})年标杆电价\s*[:：约为]*\s*([\d,.]+)\s*元\s*[\/／]\s*(?:kWh|度)/gi)) {
      const row = ensureAnnualYear(match[1]);
      saveAnnualEvidence(row, "benchmark_tariff_yuan_kWh", number(match[2]), { raw_text_fragment: match[0], raw_value: number(match[2]), raw_unit: "yuan/kWh", mapping_status: STATUS.DIRECT });
      annualFragments.push(match[0]);
      matchedFragments.push(normalizeText(match[0]));
    }
    for (const match of input.matchAll(/(\d{4})年(?:国家)?补贴电价\s*[:：约为]*\s*([\d,.]+)\s*元\s*[\/／]\s*(?:kWh|度)/gi)) {
      const row = ensureAnnualYear(match[1]);
      saveAnnualEvidence(row, "subsidy_tariff_yuan_kWh", number(match[2]), { raw_text_fragment: match[0], raw_value: number(match[2]), raw_unit: "yuan/kWh", mapping_status: STATUS.DIRECT });
      annualFragments.push(match[0]);
      matchedFragments.push(normalizeText(match[0]));
    }
    const annualMoneyFields = [
      ["opex_yuan", "年度运营维护成本|运维(?:费|成本)"], ["repair_yuan", "修理费"],
      ["insurance_yuan", "保险费"], ["depreciation_yuan", "折旧(?:额)?"],
      ["loan_principal_yuan", "(?:偿还)?贷款本金|还本"], ["loan_interest_yuan", "贷款利息|利息"],
      ["tax_yuan", "税费|税金"], ["cashflow_yuan", "(?:净)?现金流"], ["revenue_yuan", "营业收入|收入"]
    ];
    for (const [key, labelPattern] of annualMoneyFields) {
      const regex = new RegExp(`(\\d{4})年(?:${labelPattern})\\s*[:：约为]*\\s*(-?[\\d,.]+)\\s*(亿元|万元|元)(?!\\s*[/／])`, "gi");
      for (const match of input.matchAll(regex)) {
        const row = ensureAnnualYear(match[1]), v = convert(match[2], match[3], "money_yuan");
        saveAnnualEvidence(row, key, v.value, { raw_text_fragment: match[0], raw_value: number(match[2]), raw_unit: match[3], standard_unit: "yuan", conversion_rule: v.rule, mapping_status: STATUS.CONVERTED });
        annualFragments.push(match[0]);
        matchedFragments.push(normalizeText(match[0]));
      }
    }
    for (const match of input.matchAll(/(\d{4})年(上网电量|(?:净|毛)?发电量)\s*[:：约为]*\s*([\d,.]+)\s*(万kWh|万度|MWh|kWh|度)/gi)) {
      const row = ensureAnnualYear(match[1]), key = match[2] === "上网电量" ? "grid_generation_kWh" : "generation_kWh", v = convert(match[3], match[4], "energy_kWh");
      saveAnnualEvidence(row, key, v.value, { raw_text_fragment: match[0], raw_value: number(match[3]), raw_unit: match[4], standard_unit: "kWh", conversion_rule: v.rule, mapping_status: STATUS.CONVERTED });
      annualFragments.push(match[0]);
      matchedFragments.push(normalizeText(match[0]));
    }
    for (const match of input.matchAll(/(\d{4})年厂用电率\s*[:：约为]*\s*([\d,.]+)\s*%/gi)) {
      const row = ensureAnnualYear(match[1]);
      saveAnnualEvidence(row, "auxiliary_consumption_rate", number(match[2]) / 100, { raw_text_fragment: match[0], raw_value: number(match[2]), raw_unit: "%", standard_unit: "ratio", mapping_status: STATUS.CONVERTED });
      annualFragments.push(match[0]);
      matchedFragments.push(normalizeText(match[0]));
    }
    if (Object.keys(annualSeries).length) {
      add("annual_series", [annualFragments.join(";")], annualFragments, "annual_series", annualSeries, "annual_series", STATUS.CONVERTED, "年份键归并 → annual_series[year]", "光伏项目年度时间序列证据", { label: "年度时间序列", form_field: null });
    }

    // 8. PV Operating Parameters (NO LONGER DROPPED IN PV+BESS!)
    m = first(/(?:光伏|PV)(?:系统)?(?:综合效率|性能比|PR)\s*[:：约为]*\s*([\d,.]+)\s*%/i);
    if (m) add("pv_system_pr", m, m[1], "%", number(m[1]) / 100, "ratio", STATUS.CONVERTED, "% ÷ 100 → ratio", "光伏系统综合效率(PR)；若已提供净利用小时则不重复扣减", { label: "光伏系统综合效率", form_field: null });

    m = first(/(?:综合)?厂用电率\s*[:：约为]*\s*([\d,.]+)\s*%/i);
    if (m) add("pv_auxiliary_consumption_rate", m, m[1], "%", number(m[1]) / 100, "ratio", STATUS.CONVERTED, "% ÷ 100 → ratio", "电站综合厂用电率", { label: "综合厂用电率", form_field: "annualAuxRate" });

    m = first(/建设期\s*[:约为]*\s*([\d.]+)\s*(个月|月|年)/i);
    if (m) add("construction_period_months", m, m[1], m[2], /年/.test(m[2]) ? number(m[1]) * 12 : number(m[1]), "month", STATUS.CONVERTED, /年/.test(m[2]) ? "年 × 12 → month" : `${m[2]} → month`, "项目建设期", { label: "建设期", form_field: null });

    m = first(/(?:项目)?计算期\s*[:约为]*\s*([\d.]+)\s*(?:年|years?|yr)/i);
    if (m) add("project_calculation_years", m, m[1], "year", number(m[1]), "year", STATUS.DIRECT, "DIRECT", "项目财务计算期", { label: "项目计算期", form_field: null });

    // PV OPEX: yuan/W/year, yuan/kW/year, colloquial 每年每瓦X分/毛/元, or fixed yuan/year
    const pvOpexFormal = allMatches(/(?:光伏|PV)\s*(?:年运维|运维(?:成本|费用)?|OPEX)\s*[:约为]*\s*(-?[\d.]+)\s*(?:元|RMB|CNY)\s*[\/／]\s*(kWp?|Wp?)\s*(?:[·.\/／]\s*年|\/yr|\/year|每年)?/i);
    const pvOpexGeneric = (!pvOpexFormal.length && pvOnlyContext)
      ? allMatches(/(?:年运维|运维(?:成本|费用)?|OPEX)\s*[:约为]*\s*(-?[\d.]+)\s*(?:元|RMB|CNY)\s*[\/／]\s*(kWp?|Wp?)\s*(?:[·.\/／]\s*年|\/yr|\/year|每年)?/i)
      : [];
    [...pvOpexFormal, ...pvOpexGeneric].forEach((om) => {
      const isKW = /kW/i.test(om[2]);
      const val = isKW ? round(number(om[1]) / 1000, 6) : number(om[1]);
      add("pv_opex_yuan_W_year", om, om[1], `yuan/${om[2]}/year`, val, "yuan/W/year", isKW ? STATUS.CONVERTED : STATUS.DIRECT, isKW ? "元/kW·年 ÷ 1,000 → 元/W·年" : "DIRECT", "光伏单位装机年度运维费用", { label: "光伏年运维", form_field: "pvOpexYuanPerWYear" });
    });
    if (!hasField("pv_opex_yuan_W_year")) {
      allMatches(/(?:每年每瓦|每瓦每年|光伏每瓦(?:每年)?)(?:运维|维护|OPEX)?\s*[:约为]*\s*(?:(-?[\d.]+)\s*元|(\d+)\s*[毛角]\s*(\d)?|([\d.]+)\s*分)/i).forEach((cm) => {
        const val = parseColloquialYuan(cm[1], cm[2], cm[3], cm[4]);
        add("pv_opex_yuan_W_year", cm, cm[0], "yuan/W/year", val, "yuan/W/year", STATUS.CONVERTED, "中文口语单瓦年运维 → 元/W·年", "光伏单位装机年度运维费用", { label: "光伏年运维", form_field: "pvOpexYuanPerWYear" });
      });
    }
    m = first(/(?:光伏|PV)\s*(?:固定)?(?:年)?(?:运维|OPEX)(?:成本|费用)?\s*[:约为]*\s*([\d,.]+)\s*(亿元|万元|元)\s*[\/／]?\s*(?:年|yr|year)/i);
    if (m) {
      const v = convert(m[1], m[2], "money_yuan");
      add("pv_opex_fixed_yuan_year", m, m[1], `${m[2]}/year`, v.value, "yuan/year", STATUS.CONVERTED, v.rule, "光伏固定年度运维费用", { label: "光伏固定年运维", form_field: null });
    }

    const hasExplicitBessTwoStage = /(?:储能|电池|BESS)首年(?:容量)?衰减|首年容量衰减|(?:BESS|Battery|Storage)\s*(?:First|1st|Initial)[\s-]*(?:Year\s*)?(?:Capacity\s*)?Degradation/i.test(input);

    // Two-stage PV degradation patterns (CN + EN). EN patterns are line-anchored so "BESS/Battery First Year Degradation" never leaks into PV.
    const PV_DEG_FIRST_CN = /(?<!储能|电池|BESS)(?:光伏|PV)?首年衰减(?:率)?\s*[:约为]*\s*([\d.]+)\s*%/i;
    const PV_DEG_LATER_CN = /(?<!储能|电池|BESS)(?:光伏|PV)?(?:第二年及以后|后续(?:年度|年)?|次年起)年?衰减(?:率)?\s*[:约为]*\s*([\d.]+)\s*%(?:\s*[\/／]\s*年)?/i;
    const PV_DEG_FIRST_EN = /^[ \t]*(?:(?:PV|Solar|Module)\s*)?(?:First|1st|Initial)[\s-]*(?:Year\s*)?(?:(?:PV|Solar|Module)\s*)?Degradation(?:\s*Rate)?\s*[:约为]*\s*([\d.]+)\s*%/im;
    const PV_DEG_LATER_EN = /^[ \t]*(?:(?:PV|Solar|Module)\s*)?(?:Later|Subsequent|Following)[\s-]*(?:Years?\s*)?(?:(?:PV|Solar|Module)\s*)?(?:Annual\s*)?Degradation(?:\s*Rate)?\s*[:约为]*\s*([\d.]+)\s*%(?:\s*[\/／]\s*(?:年|year|yr))?/im;
    const tsFirstMatches = [...allMatches(PV_DEG_FIRST_CN).filter((x) => !/容量/.test(x[0])), ...allMatches(PV_DEG_FIRST_EN)];
    const tsLaterMatches = [...allMatches(PV_DEG_LATER_CN).filter((x) => !/容量/.test(x[0])), ...allMatches(PV_DEG_LATER_EN)];
    const twoStageSpans = [...tsFirstMatches, ...tsLaterMatches].map((x) => [x.index, x.index + x[0].length]);
    // Genuine two-stage = both stages present with DIFFERENT values; then those lines are NOT a conflicting constant rate.
    const genuineTwoStage = tsFirstMatches.length > 0 && tsLaterMatches.length > 0
      && Math.abs(number(tsFirstMatches[0][1]) - number(tsLaterMatches[0][1])) > 1e-12;
    const outsideTwoStage = (dm) => !genuineTwoStage || !twoStageSpans.some(([s, e]) => dm.index >= s && dm.index < e);

    // PV Degradation: explicit PV prefix, colloquial 组件每年掉X%, two-stage, or generic in pvOnlyContext
    const pvDegMatches = allMatches(/(?:光伏|PV)\s*(?:年衰减|衰减率|Degradation)\s*[:约为]*\s*(-?[\d.]+)\s*(?:%|个点)/i).filter(outsideTwoStage);
    const pvDegColloq = allMatches(/(?:组件|光伏|电站)每年(?:掉|衰减|降低?)\s*(-?[\d.]+)\s*(?:%|个点)/i);
    const pvDegGen = (!pvDegMatches.length && !pvDegColloq.length && pvOnlyContext)
      ? allMatches(/(?:年衰减|衰减率|Degradation)\s*[:约为]*\s*(-?[\d.]+)\s*(?:%|个点)/i).filter(outsideTwoStage)
      : [];
    [...pvDegMatches, ...pvDegColloq, ...pvDegGen].forEach((dm) => {
      add("pv_degradation_constant_annual", dm, dm[1], "%/year", number(dm[1]) / 100, "ratio/year", STATUS.CONVERTED, "% ÷ 100 → ratio", "光伏年度发电衰减率", { label: "光伏年衰减", form_field: "pvDegradation" });
    });

    // Two-stage PV degradation (explicit PV prefix, or bare lines when BESS has its own explicit capacity degradation!)
    // Convention (same as Golden-57): year-1 generation = capacity × equivalent hours (first-year degradation already embedded,
    // kept as evidence field); years 2..N decay at the later-year rate → pvDegradation.
    if (!hasField("pv_degradation_constant_annual") && (hasExplicitBessTwoStage || pvOnlyContext)) {
      m = tsFirstMatches[0] || null;
      if (m) {
        add("pv_degradation_first_year", m, m[1], "%", number(m[1]) / 100, "ratio", STATUS.CONVERTED, "% ÷ 100 → ratio", "光伏首年衰减率（首年发电量口径已含，作为证据保留）", { label: "光伏首年衰减", form_field: null });
      }
      m = tsLaterMatches[0] || null;
      if (m) {
        add("pv_degradation_later_year", m, m[1], "%/year", number(m[1]) / 100, "ratio/year", STATUS.CONVERTED, "% ÷ 100 → ratio", "光伏第二年及以后年度衰减率", { label: "光伏后续年衰减", form_field: "pvDegradation" });
      }
    }

    // EN operating-period labels: line-anchored; optional domain prefix; unit optional only when the value ends the line
    const EN_LIFE_TERMS = "(?:Project\\s*(?:Life(?:time|span)?|Period|Term|Duration)|Operating\\s*(?:Life(?:time|span)?|Period|Years?|Term)|Operation(?:al)?\\s*(?:Period|Life)|(?:Economic|Design|Service)\\s*Life(?:time)?|Life(?:time|span))";
    const enLifeLine = (prefix) => new RegExp(`^[ \\t]*${prefix}${EN_LIFE_TERMS}\\s*(?:\\(\\s*(?:years?|yrs?)\\s*\\))?\\s*[:=]?\\s*([\\d.]+)\\s*(?:年|years?|yrs?)?[ \\t]*$`, "im");
    const EN_LIFE_GENERIC = enLifeLine("(?:(?:System|Plant|Station)\\s*)?");

    // PV Operating Years: explicit PV prefix, 系统设计寿命, or colloquial 准备做X年 in pvOnlyContext
    m = first(/(?:光伏|PV)\s*(?:运营|运行|计算|设计|寿命|Project\s*Life|Operating\s*Life)(?:年限|期限|期|Years?)?\s*[:约为]*\s*([\d.]+)\s*(?:年|years?|yr)/i)
      || first(/系统设计寿命\s*[:约为]*\s*([\d.]+)\s*(?:年|years?|yr)/i)
      || first(enLifeLine("(?:PV|Solar)\\s*"))
      || (pvOnlyContext ? first(/(?:(?:项目)?(?:运营|运行|生产经营|设计寿命|Operating\s*Life|Project\s*Life)(?:年限|期限|期)?|(?:准备|计划|打算|预计)(?:做|运行|运营|使用))\s*[:约为]*\s*([\d.]+)\s*(?:年|years?|yr)/i) || first(EN_LIFE_GENERIC) : null);
    if (m) add("pv_operating_years", m, m[1], "year", number(m[1]), "year", STATUS.DIRECT, "DIRECT", "光伏项目运营年限", { label: "光伏运营年限", form_field: "pvLifeYears" });

    // PV Equivalent Hours (CN + EN + colloquial + multi-occurrence conflict detection)
    const hoursMatches = [
      ...allMatches(/(?:平均年|年平均|年)?(?:等效(?:利用|发电)?小时(?:数)?|满发小时(?:数)?|利用小时(?:数)?|Equivalent\s*(?:Utilization\s*)?Hours|Specific\s*Yield)\s*[:：约为]*\s*(-?[\d,.]+)\s*(?:小时(?:\/年|每年)?|h\s*\/\s*(?:年|year|yr)|kWh\/kWp|h)?/i),
      ...allMatches(/(?:投产首年|首年|每年)?按\s*(-?[\d,.]+)\s*(?:个)?(?:等效(?:利用|发电)?小时|满发小时|利用小时)/i)
    ].filter((hm) => !/^\d{4}年/.test(hm[0]));
    if (hoursMatches.length) {
      hoursMatches.forEach((hm) => {
        add("equivalent_hours", hm, hm[1], "hour/year", number(hm[1]), "hour/year", STATUS.DIRECT, "DIRECT", "客户直接提供的年等效利用小时", { label: "年等效利用小时", form_field: "pvEquivalentHours" });
      });
    } else {
      m = first(/(?:平均年|年平均|年)?等效(?:利用|发电)?小时\s*[:：]?\s*(未知|待获取|Unknown)/i);
      if (m) add("equivalent_hours", m, m[1], "hour/year", UNKNOWN, "hour/year", STATUS.UNKNOWN, "NONE", "客户资料未提供年等效利用小时；保持Unknown并交由受限建议流程", { label: "年等效利用小时", form_field: "pvEquivalentHours" });
    }

    // 9. BESS Technical Parameters (DOD, SOC, Efficiency, Cycles, Tariff Paths, Degradation, Operating Years)
    m = first(/(?:DOD|放电深度|Depth\s*of\s*Discharge)\s*[:约为]*\s*([\d.]+)\s*%/i);
    if (m) add("bess_dod", m, m[1], "%", number(m[1]) / 100, "ratio", STATUS.CONVERTED, "% ÷ 100 → ratio", "储能放电深度", { label: "放电深度(DOD)", form_field: "bessDod" });
    const socRange = first(/SOC(?:范围|区间)?\s*[:：]?\s*([\d.]+)\s*%?\s*[-–—~至]\s*([\d.]+)\s*%/i);
    if (socRange) {
      const sMin = number(socRange[1]) / 100, sMax = number(socRange[2]) / 100;
      add("bess_soc_min", socRange, socRange[1], "%", sMin, "ratio", STATUS.CONVERTED, "% ÷ 100 → ratio", "最低荷电状态(SOC下限)", { label: "SOC下限", form_field: null });
      add("bess_soc_max", socRange, socRange[2], "%", sMax, "ratio", STATUS.CONVERTED, "% ÷ 100 → ratio", "最高荷电状态(SOC上限)", { label: "SOC上限", form_field: null });
      if (!hasField("bess_dod") && sMax > sMin && sMax <= 1 && sMin >= 0) {
        add("bess_dod", socRange, `${socRange[2]}-${socRange[1]}`, "%", round(sMax - sMin, 6), "ratio", STATUS.CONVERTED, "SOC_max - SOC_min → DOD", "由SOC上下限推导的放电深度", { label: "放电深度(SOC推导)", form_field: "bessDod" });
      }
    }

    // Efficiency: explicit charge / discharge / round-trip (NEVER match 光伏系统综合效率 as BESS RTE!)
    [
      ["bess_charge_efficiency", "(?:充电效率|Charge\\s*Efficiency)", "充电效率", "bessChargeEfficiency"],
      ["bess_discharge_efficiency", "(?:(?<!充)放电效率|Discharge\\s*Efficiency)", "放电效率", "bessDischargeEfficiency"],
      ["bess_round_trip_efficiency", bessOnlyContext ? "(?:往返效率|综合往返效率|系统往返效率|综合效率|系统效率|Round-?Trip\\s*Efficiency|RTE)" : "(?:(?:储能|电池|系统)?往返效率|综合往返效率|储能综合效率|Round-?Trip\\s*Efficiency|RTE)", "往返效率", "bessRoundTripEfficiency"]
    ].forEach(([field, pattern, label, formField]) => {
      const match = first(new RegExp(`${pattern}\\s*[:约为]*\\s*([\\d.]+)\\s*%`, "i"));
      if (match) add(field, match, match[1], "%", number(match[1]) / 100, "ratio", STATUS.CONVERTED, "% ÷ 100 → ratio", label, { label, form_field: formField });
    });
    if (!hasField("bess_round_trip_efficiency") && !hasField("bess_charge_efficiency") && !hasField("bess_discharge_efficiency")) {
      m = first(/充放电效率\s*[:约为]*\s*([\d.]+)\s*%/i);
      if (m) add("efficiency_unspecified", m, m[1], "%", number(m[1]) / 100, "ratio", STATUS.AMBIGUOUS, "NONE", "充放电效率计量边界未说明", { label: "充放电效率", candidates: ["bess_round_trip_efficiency", "bess_charge_efficiency", "bess_discharge_efficiency"], reason: "请确认该数值是往返效率(RTE)还是单向充电/放电效率" });
    }
    // Derive RTE automatically when BOTH charge & discharge efficiencies are explicitly given!
    const ceField = fields.find((f) => f.field === "bess_charge_efficiency");
    const deField = fields.find((f) => f.field === "bess_discharge_efficiency");
    if (ceField && deField && !hasField("bess_round_trip_efficiency")) {
      const rte = round(Number(ceField.standard_value) * Number(deField.standard_value), 6);
      add("bess_round_trip_efficiency", [ceField.raw_text_fragment + "×" + deField.raw_text_fragment], `${ceField.raw_value}%×${deField.raw_value}%`, "ratio", rte, "ratio", STATUS.CONVERTED, "charge_efficiency × discharge_efficiency → RTE", "由明确充电与放电效率相乘推导的往返效率", { label: "往返效率(推导)", form_field: "bessRoundTripEfficiency" });
    }

    // Cycles, EFC, Operating Days, Tariff Paths
    m = first(/(?:年(?:等效)?(?:满充满放|满|完整)?(?:循环(?:次数)?|次数)|年循环次数|EFC|Annual\s*(?:EFC|Cycles))\s*[:约为]*\s*([\d.]+)\s*(?:次(?:\/年|每年)?|cycles?\/yr)?/i);
    if (m) add("bess_efc_per_year", m, m[1], "EFC/year", number(m[1]), "EFC/year", STATUS.DIRECT, "DIRECT", "年度等效完整循环次数", { label: "年循环次数(EFC)", form_field: "bessEfcPerYear" });

    m = first(/(?:每天|每日|日)(?:充放电|循环)?(?:次数)?\s*[:约为]*\s*([\d.]+)\s*(?:充\s*[\d.]+\s*放|次(?:循环)?)/i)
      || first(/([\d.]+)\s*cycles?\/day/i);
    if (m) add("bess_cycles_per_day", m, m[1], "cycles/day", number(m[1]), "cycles/day", STATUS.DIRECT, "DIRECT", "每日循环次数（不直接等同于年EFC）", { label: "每日循环次数", form_field: "bessCyclesPerDayRaw" });

    m = first(/(一充一放|两充两放|二充二放)/);
    if (m) {
      const strat = m[1] === "二充二放" ? "两充两放" : m[1];
      add("bess_cycle_strategy", m, m[1], "enum", strat, "enum", strat === m[1] ? STATUS.DIRECT : STATUS.CONVERTED, strat === m[1] ? "DIRECT" : "二充二放 → 两充两放", "每日充放电策略", { label: "循环策略", form_field: "bessCycleStrategy" });
      if (!hasField("bess_cycles_per_day")) {
        add("bess_cycles_per_day", m, strat, "cycles/day", strat === "两充两放" ? 2 : 1, "cycles/day", STATUS.CONVERTED, `${strat} → 每日循环次数`, "由循环策略映射的每日循环次数", { label: "每日循环次数", form_field: "bessCyclesPerDayRaw" });
      }
    }

    m = first(/(?:循环1|第一循环|谷充峰放)(?:运行)?天数\s*[:约为]*\s*([\d.]+)\s*天(?:\/年|每年)?/i);
    if (m) add("cycle1_days", m, m[1], "day/year", number(m[1]), "day/year", STATUS.DIRECT, "DIRECT", "第一循环（谷充峰放）年运行天数", { label: "循环1运行天数", form_field: "cycle1Days" });
    m = first(/(?:循环2|第二循环|平充尖放)(?:运行)?天数\s*[:约为]*\s*([\d.]+)\s*天(?:\/年|每年)?/i);
    if (m) add("cycle2_days", m, m[1], "day/year", number(m[1]), "day/year", STATUS.DIRECT, "DIRECT", "第二循环（平充尖放）年运行天数", { label: "循环2运行天数", form_field: "cycle2Days" });

    m = first(/(?:年|年度|储能)?运行天数\s*[:约为]*\s*([\d.]+)\s*天(?:\/年|每年)?/i)
      || first(/(?:Operating\s*Days)\s*[:~]*\s*([\d.]+)\s*(?:days?(?:\/yr|\/year)?)?/i);
    if (m) add("bess_operating_days", m, m[1], "day/year", number(m[1]), "day/year", STATUS.DIRECT, "DIRECT", "储能年度运行天数", { label: "年度运行天数", form_field: "bessOperatingDaysRaw" });

    // Explicit BESS charge/discharge tariff paths!
    m = first(/充电(?:价段)?路径\s*[:：]?\s*([^\n;；]+)/i);
    if (m) add("bess_charge_tariff_path", m, m[1].trim(), "text", m[1].trim(), "text", STATUS.DIRECT, "DIRECT", "明确充电价段路径", { label: "充电价段路径", form_field: "bessChargeTariffPath" });
    m = first(/放电(?:价段)?路径\s*[:：]?\s*([^\n;；]+)/i);
    if (m) add("bess_discharge_tariff_path", m, m[1].trim(), "text", m[1].trim(), "text", STATUS.DIRECT, "DIRECT", "明确放电价段路径", { label: "放电价段路径", form_field: "bessDischargeTariffPath" });
    if (!hasField("bess_charge_tariff_path") && !hasField("bess_discharge_tariff_path")) {
      // Match combined expressions like "谷充峰放50%+平充尖放50%" or "谷时充电、峰时放电"
      const pairMatches = [...input.matchAll(/([谷平])充([峰尖])放(?:\s*(?:占比|份额)?\s*([\d.]+)\s*%)?/g)];
      const stratLine = first(/(?:储能)?(?:运行|充放电|调度)策略\s*[:：]?\s*([^\n;；]+)/i);
      if (pairMatches.length) {
        const hasExplicitShares = pairMatches.every((pm) => pm[3] !== undefined);
        const shareEach = round(100 / pairMatches.length, 4);
        const chgPath = pairMatches.map((pm) => `${pm[1]}${hasExplicitShares ? pm[3] : shareEach}%`).join(",");
        const disPath = pairMatches.map((pm) => `${pm[2]}${hasExplicitShares ? pm[3] : shareEach}%`).join(",");
        const frag = pairMatches.map((pm) => pm[0]).join("+");
        add("bess_charge_tariff_path", [frag], frag, "text", chgPath, "text", STATUS.CONVERTED, "充放电对解析 → 充电价段路径", "由文本充放电价段描述解析的充电路径", { label: "充电价段路径", form_field: "bessChargeTariffPath" });
        add("bess_discharge_tariff_path", [frag], frag, "text", disPath, "text", STATUS.CONVERTED, "充放电对解析 → 放电价段路径", "由文本充放电价段描述解析的放电路径", { label: "放电价段路径", form_field: "bessDischargeTariffPath" });
      } else if (stratLine) {
        const chgTiers = [...stratLine[1].matchAll(/([谷平])(?:时|段)?充电/g)].map((x) => x[1]);
        const disTiers = [...stratLine[1].matchAll(/([峰尖])(?:时|段)?放电/g)].map((x) => x[1]);
        if (chgTiers.length && disTiers.length) {
          const shareC = round(100 / chgTiers.length, 4);
          const shareD = round(100 / disTiers.length, 4);
          const chgPath = chgTiers.length === 1 ? `${chgTiers[0]}100%` : chgTiers.map((t) => `${t}${shareC}%`).join(",");
          const disPath = disTiers.length === 1 ? `${disTiers[0]}100%` : disTiers.map((t) => `${t}${shareD}%`).join(",");
          add("bess_charge_tariff_path", stratLine, stratLine[1].trim(), "text", chgPath, "text", STATUS.CONVERTED, "运行策略 → 充电价段路径", "由储能运行策略解析的充电价段", { label: "充电价段路径", form_field: "bessChargeTariffPath" });
          add("bess_discharge_tariff_path", stratLine, stratLine[1].trim(), "text", disPath, "text", STATUS.CONVERTED, "运行策略 → 放电价段路径", "由储能运行策略解析的放电价段", { label: "放电价段路径", form_field: "bessDischargeTariffPath" });
        }
      }
    }

    m = first(/(?:倍率|C-rate)\s*[:约为]*\s*([\d.]+)\s*C/i) || first(/([\d.]+)\s*C(?:储能|充放电|系统)/i);
    if (m) add("bess_c_rate", m, m[1], "C", number(m[1]), "C", STATUS.DIRECT, "DIRECT", "充放电倍率", { label: "充放电倍率", form_field: "bessCRate" });
    m = first(/(?:接入电压|并网电压)\s*[:约为]*\s*([\d.]+)\s*(kV|V)/i) || first(/([\d.]+)\s*(kV|V)\s*(?:接入|并网)/i);
    if (m) { const v = convert(m[1], m[2], "voltage_kV"); add("bess_connection_voltage_kV", m, m[1], m[2], v.value, v.unit, /kV/i.test(m[2]) ? STATUS.DIRECT : STATUS.CONVERTED, v.rule, "储能接入电压", { label: "接入电压", form_field: "bessConnectionVoltageKV" }); }
    m = first(/(用户侧|变压器低压侧|低压侧|高压侧)(?:接入|并网)?/);
    if (m) add("bess_connection_position", m, m[1], "text", m[1], "text", STATUS.DIRECT, "DIRECT", "储能接入位置", { label: "接入位置", form_field: "bessConnectionPosition" });

    // BESS Degradation (First/Later AND Constant Annual — strictly separated from PV degradation!)
    m = first(/(?:储能|电池|BESS)首年(?:容量)?衰减(?:率)?\s*[:约为]*\s*([\d.]+)\s*%/i)
      || first(/首年容量衰减(?:率)?\s*[:约为]*\s*([\d.]+)\s*%/i)
      || (!hasField("pv_degradation_first_year") && hasBESSSignal ? first(/首年衰减(?:率)?\s*[:约为]*\s*([\d.]+)\s*%/i) : null);
    if (m) add("bess_degradation_first_year", m, m[1], "%", number(m[1]) / 100, "ratio", STATUS.CONVERTED, "% ÷ 100 → ratio", "储能首年容量衰减率", { label: "储能首年衰减", form_field: "bessFirstYearDegradation" });

    m = first(/(?:储能|电池|BESS)?(?:第二年及以后|后续(?:年度|年|每年)?|第二年起|次年起)(?:每年)?容量衰减(?:率)?\s*[:约为]*\s*([\d.]+)\s*%(?:\s*[\/／]\s*年)?/i)
      || (!hasField("pv_degradation_later_year") && hasBESSSignal ? first(/(?:第二年及以后|后续(?:年度|年|每年)?|第二年起|次年起)(?:每年|年)?衰减(?:率)?\s*[:约为]*\s*([\d.]+)\s*%(?:\s*[\/／]\s*年)?/i) : null);
    if (m) add("bess_degradation_later_year", m, m[1], "%/year", number(m[1]) / 100, "ratio/year", STATUS.CONVERTED, "% ÷ 100 → ratio", "储能后续年度容量衰减率", { label: "储能后续年衰减", form_field: "bessLaterYearDegradation" });

    m = first(/(?:储能|电池|BESS)\s*(?:年衰减|衰减率|Degradation)\s*[:约为]*\s*([\d.]+)\s*%/i)
      || (bessOnlyContext && !hasField("bess_degradation_first_year") ? first(/(?:年衰减|衰减率|Degradation)\s*[:约为]*\s*([\d.]+)\s*%/i) : null);
    if (m) add("bess_degradation_constant_annual", m, m[1], "%/year", number(m[1]) / 100, "ratio/year", STATUS.CONVERTED, "% ÷ 100 → ratio", "储能单一年度衰减率", { label: "储能年衰减", form_field: "bessDegradation" });

    // 10. Generation actual/design
    [["annual_generation_actual_kWh", "(?:实际|实测|运行)年发电量", "实际运行", "pvActualGenerationKWh"],
     ["annual_generation_design_kWh", "(?:设计|预计|预测)年发电量", "设计预测", "pvDesignGenerationKWh"]].forEach(([field, label, definition, formField]) => {
      if (hasField(field)) return;
      const match = first(new RegExp(`${label}\\s*[:约为]*\\s*([\\d,.]+)\\s*(亿度|亿kWh|万度|万kWh|GWh|MWh|kWh|度)`, "i"));
      if (match) { const v = convert(match[1], match[2], "energy_kWh"); add(field, match, match[1], match[2], v.value, v.unit, v.rule === "unit already kWh" ? STATUS.DIRECT : STATUS.CONVERTED, v.rule, `${definition}发电量`, { label: definition + "发电量", form_field: formField }); }
    });

    // 11. CAPEX (PV, BESS, Static, Dynamic, Construction Interest, Total + colloquial 每瓦X元)
    const pvCapexFormal = allMatches(/(?:光伏|PV)\s*(?:CAPEX|投资强度|单位(?:造价|投资)|单瓦(?:造价|投资))\s*[:约为]*\s*(-?[\d.]+)\s*(?:元|RMB|CNY)\s*[\/／]\s*(kWp?|Wp?)(?!h)/i);
    const pvCapexGeneric = (!pvCapexFormal.length && pvOnlyContext)
      ? allMatches(/(?:CAPEX|投资强度|单位(?:造价|投资)|单瓦(?:造价|投资))\s*[:约为]*\s*(-?[\d.]+)\s*(?:元|RMB|CNY)\s*[\/／]\s*(kWp?|Wp?)(?!h)/i)
      : [];
    [...pvCapexFormal, ...pvCapexGeneric].forEach((cm) => {
      const isKW = /kW/i.test(cm[2]);
      const val = isKW ? round(number(cm[1]) / 1000, 6) : number(cm[1]);
      add("pv_capex_yuan_per_W", cm, cm[1], `yuan/${cm[2]}`, val, "yuan/W", isKW ? STATUS.CONVERTED : STATUS.DIRECT, isKW ? "元/kW ÷ 1,000 → 元/W" : "DIRECT", "光伏单位投资强度", { label: "光伏投资强度", form_field: "pvCapexYuanPerW" });
    });
    if (!hasField("pv_capex_yuan_per_W")) {
      allMatches(/(?:EPC|光伏|PV)?(?:报价|造价|单价|成本|投资)?\s*每瓦\s*(-?[\d.]+)\s*(?:元|块)/i).forEach((cm) => {
        add("pv_capex_yuan_per_W", cm, cm[1], "元/瓦", number(cm[1]), "yuan/W", STATUS.CONVERTED, "每瓦X元 → 元/W", "光伏单位投资强度", { label: "光伏投资强度", form_field: "pvCapexYuanPerW" });
      });
    }
    m = first(/(?:储能|电池|BESS)\s*(?:CAPEX|投资强度|单位(?:容量)?(?:造价|投资)|投资)\s*[:约为]*\s*(-?[\d.]+)\s*(?:元|RMB|CNY)\s*[\/／]\s*(kWh|Wh)/i)
      || (!pvOnlyContext ? first(/(?:CAPEX|投资强度|单位(?:容量)?(?:造价|投资)|投资)\s*[:约为]*\s*(-?[\d.]+)\s*(?:元|RMB|CNY)\s*[\/／]\s*(kWh|Wh)/i) : null);
    if (m) {
      const isKWh = /kWh/i.test(m[2]);
      const val = isKWh ? round(number(m[1]) / 1000, 6) : number(m[1]);
      add("bess_capex_yuan_per_Wh", m, m[1], `yuan/${m[2]}`, val, "yuan/Wh", isKWh ? STATUS.CONVERTED : STATUS.DIRECT, isKWh ? "元/kWh ÷ 1,000 → 元/Wh" : "DIRECT", "储能单位投资强度", { label: "储能投资强度", form_field: "bessCapexYuanPerWh" });
    }

    m = first(/(?:光伏)?静态(?:总)?投资\s*[:约为]*\s*([\d,.]+)\s*(亿元|万元|元)/i);
    if (m) { const v = convert(m[1], m[2], "money_yuan"); add("pv_capex_total_yuan", m, m[1], m[2], v.value, v.unit, STATUS.CONVERTED, v.rule, "光伏静态投资", { label: "光伏静态投资", form_field: null }); }
    m = first(/建设投资\s*[:约为]*\s*([\d,.]+)\s*(亿元|万元|元)/i);
    if (m && pvOnlyContext && !hasField("pv_capex_total_yuan")) {
      const v = convert(m[1], m[2], "money_yuan");
      add("pv_capex_total_yuan", m, m[1], m[2], v.value, v.unit, STATUS.CONVERTED, v.rule, "光伏项目建设投资", { label: "光伏建设投资", form_field: null });
    }
    m = first(/建设期利息计入(?:项目)?总投资\s*[:：]?\s*(是|否)/i);
    if (m) {
      const inc = m[1] === "是";
      add("construction_interest_included_flag", m, m[1], "enum", inc ? "Yes" : "No", "enum", STATUS.DIRECT, "DIRECT", "建设期利息是否计入项目总投资", { label: "建设期利息计入总投资", form_field: null });
      if (!inc) add("construction_interest_yuan", m, "0", "yuan", 0, "yuan", STATUS.CONVERTED, "建设期利息计入总投资=否 → 0元", "建设期利息(不计入总投资)", { label: "建设期利息", form_field: "financeV3ConstructionInterest" });
    }
    if (!hasField("construction_interest_yuan")) {
      m = first(/建设期利息\s*[:约为]*\s*([\d,.]+)\s*(亿元|万元|元)/i);
      if (m) { const v = convert(m[1], m[2], "money_yuan"); add("construction_interest_yuan", m, m[1], m[2], v.value, v.unit, STATUS.CONVERTED, v.rule, "建设期利息", { label: "建设期利息", form_field: "financeV3ConstructionInterest" }); }
    }
    m = first(/(?:光储)?项目总投资\s*[:约为]*\s*([\d,.]+)\s*(亿元|万元|元)/i);
    if (m) { const v = convert(m[1], m[2], "money_yuan"); add("pv_project_total_investment_yuan", m, m[1], m[2], v.value, v.unit, STATUS.CONVERTED, v.rule, "项目总投资", { label: "项目总投资", form_field: null }); }
    m = first(/(?:光伏)?动态(?:总)?投资\s*[:约为]*\s*([\d,.]+)\s*(亿元|万元|元)/i);
    if (m) { const v = convert(m[1], m[2], "money_yuan"); add("pv_capex_dynamic_total_yuan", m, m[1], m[2], v.value, v.unit, STATUS.CONVERTED, v.rule, "光伏动态总投资", { label: "光伏动态总投资", form_field: null }); }

    [["pv_capex_total_yuan", "(?:光伏|PV)"], ["bess_capex_total_yuan", "(?:储能|BESS)"]].forEach(([field, domain]) => {
      if (hasField(field)) return;
      const match = first(new RegExp(`${domain}[^,;\\n.]{0,10}(?:总投资|初始投资|投资额?|CAPEX)\\s*[:约为]*\\s*([\\d,.]+)\\s*(亿元|万元|元|million\\s*(?:RMB|CNY))(?!\\s*[\\/／])`, "i"));
      if (match) { const v = convert(match[1], match[2], "money_yuan"); add(field, match, match[1], match[2], v.value, v.unit, STATUS.CONVERTED, v.rule, `${field.startsWith("pv") ? "光伏" : "储能"}总投资`, { label: field.startsWith("pv") ? "光伏总投资" : "储能总投资", form_field: null }); }
    });
    if (!hasField("bess_capex_total_yuan") && hasField("bess_capex_yuan_per_Wh")) {
      m = first(/(?:即|合计|总计)\s*([\d,.]+)\s*(亿元|万元|元)(?!\s*[\/／])/i);
      if (m) { const v = convert(m[1], m[2], "money_yuan"); add("bess_capex_total_yuan", m, m[1], m[2], v.value, v.unit, STATUS.CONVERTED, v.rule, "与储能元/Wh同句披露的储能总投资", { label: "储能总投资", form_field: null }); }
    }
    if (!hasField("pv_capex_total_yuan") && !hasField("bess_capex_total_yuan")) {
      m = first(/(?<!更换|更新|残值|回收)(?:初始投资|总投资|投资预算|投资|CAPEX)\s*[:约为]*\s*([\d,.]+)\s*(亿元|万元|元|million\s*(?:RMB|CNY))(?!\s*[\/／])/i);
      if (m) {
        const v = convert(m[1], m[2], "money_yuan");
        if (pvOnlyContext) add("pv_capex_total_yuan", m, m[1], m[2], v.value, v.unit, STATUS.CONVERTED, `${v.rule}; 上下文=光伏`, "单一光伏项目总投资", { label: "光伏总投资", form_field: null });
        else if (bessOnlyContext) add("bess_capex_total_yuan", m, m[1], m[2], v.value, v.unit, STATUS.CONVERTED, `${v.rule}; 上下文=储能`, "单一储能项目总投资", { label: "储能总投资", form_field: null });
        else add("capex_total_unspecified", m, m[1], m[2], v.value, v.unit, STATUS.AMBIGUOUS, v.rule, "投资归属未明确", { label: "总投资归属", candidates: ["pv_capex_total_yuan", "bess_capex_total_yuan"], reason: "光储并存时请确认该投资属于光伏还是储能（或分别录入）" });
      }
    }

    // 12. BESS OPEX (strictly require BESS prefix in PV+BESS so PV OPEX NEVER hijacks BESS OPEX!) & Other Annual OPEX
    m = first(/(?:储能|电池|BESS)(?:系统)?(?:固定)?(?:年)?(?:OPEX|运维(?:成本|费用)?)\s*[:约为]*\s*([\d,.]+)\s*(亿元|万元|元)\s*[\/／]\s*(?:年|yr|year)/i)
      || (bessOnlyContext ? first(/(?:固定)?(?:年)?(?:OPEX|运维(?:成本|费用)?)\s*[:约为]*\s*([\d,.]+)\s*(亿元|万元|元)\s*[\/／]\s*(?:年|yr|year)/i) : null);
    if (m) {
      const v = convert(m[1], m[2], "money_yuan");
      add("bess_opex_fixed_yuan_year", m, m[1], `${m[2]}/year`, v.value, "yuan/year", STATUS.CONVERTED, v.rule, "储能固定年度运维费用", { label: "储能固定年运维", form_field: "bessOpexFixedYuanYear" });
    }
    m = first(/(?:储能|电池|BESS)?(?:年)?(?:OPEX|运维(?:成本|费用)?)\s*[:约为]*\s*([\d.]+)\s*(?:元|RMB|CNY)\s*[\/／]\s*Wh\s*[·.\/／]?\s*(?:年|yr|year)/i);
    if (m) add("bess_opex_yuan_Wh_year", m, m[1], "yuan/Wh/year", number(m[1]), "yuan/Wh/year", STATUS.DIRECT, "DIRECT", "储能单位能量年度运维费用", { label: "储能年运维(元/Wh·年)", form_field: "bessOpexYuanWhYear" });
    m = first(/(?:储能|电池|BESS)?(?:年)?(?:OPEX|运维(?:费率|成本|费用|率)?)\s*[:约为]*\s*(?:(?:初始投资|CAPEX)(?:的)?\s*)?([\d.]+)\s*%\s*(?:[\/／]?\s*(?:年|yr|year)|of\s*CAPEX)?/i);
    if (m && (/储能|BESS|OPEX|运维费率|运维率|CAPEX/.test(m[0]) || bessOnlyContext)) {
      add("bess_opex_capex_ratio", m, m[1], "% of CAPEX/year", number(m[1]) / 100, "ratio/year", STATUS.CONVERTED, "% ÷ 100 → ratio", "按CAPEX比例计提的储能年度运维费率", { label: "储能年运维率", form_field: "bessOpexRatio" });
    }
    if (!hasField("bess_opex_yuan_Wh_year")) {
      m = first(/(?:综合)?运维(?:成本|费用)?\s*[:约为]*\s*([\d.]+)\s*(元\s*[\/／]\s*Wh)(?!\s*[·.\/／]?\s*年)/i);
      if (m) add("bess_opex_original_basis", m, m[1], "yuan/Wh", `${m[1]}元/Wh（未明确是否按年）`, "text", STATUS.DIRECT, "保留来源原值与单位；不自动年化", "运维成本原始口径；缺少按年定义", { label: "储能运维原始口径", form_field: "bessOpexOriginalBasis" });
    }
    m = first(/其他(?:年度)?(?:运营|运维|管理)(?:费用|成本)\s*[:约为]*\s*([\d,.]+)\s*(亿元|万元|元)\s*[\/／]?\s*(?:年|yr|year)/i);
    if (m) {
      const v = convert(m[1], m[2], "money_yuan");
      add("other_annual_opex_yuan", m, m[1], `${m[2]}/year`, v.value, "yuan/year", STATUS.CONVERTED, v.rule, "项目其他年度运营费用", { label: "其他年度运营费用", form_field: "otherAnnualOpexWanYuan" });
    }

    // BESS Operating Years (works in BESS-only AND PV+BESS!)
    m = first(/(?:储能|电池|BESS)\s*(?:运营|运行|计算|设计|寿命|Operating\s*Life)(?:年限|期限|寿命|期|Years?)?\s*[:约为]*\s*([\d.]+)\s*(?:年|years?|yr)/i)
      || first(enLifeLine("(?:BESS|Battery|Storage|ESS)\\s*"))
      || (bessOnlyContext ? first(/(?:项目)?(?:运营|运行|Operating\s*Life|Project\s*Life)(?:年限|期限|期)?\s*[:约为]*\s*([\d.]+)\s*(?:年|years?|yr)/i) || first(EN_LIFE_GENERIC) : null);
    if (m) add("bess_operating_years", m, m[1], "year", number(m[1]), "year", STATUS.DIRECT, "DIRECT", "储能运营年限", { label: "储能运营年限", form_field: "bessLifeYears" });

    // Shared generic operating years in PV+BESS if neither domain had explicit years
    if (!hasField("pv_operating_years") && !hasField("bess_operating_years")) {
      m = first(/(?:项目)?(?:运营|运行|经营|Project\s*Life)(?:年限|期限|期)?\s*[:约为]*\s*([\d.]+)\s*(?:年|years?|yr)/i) || first(EN_LIFE_GENERIC);
      if (m) {
        if (hasPVSignal) add("pv_operating_years", m, m[1], "year", number(m[1]), "year", STATUS.DIRECT, "DIRECT", "项目运营年限（应用于光伏）", { label: "光伏运营年限", form_field: "pvLifeYears" });
        if (hasBESSSignal && !hasPVSignal) add("bess_operating_years", m, m[1], "year", number(m[1]), "year", STATUS.DIRECT, "DIRECT", "项目运营年限（应用于储能）", { label: "储能运营年限", form_field: "bessLifeYears" });
      }
    }

    // 13. Financing, Tax, Discount Rate, Depreciation (COMPLETE MAPPING + colloquial 个点)
    allMatches(/(?:折现率|基准收益率|贴现率|资金成本|WACC|Discount\s*Rate)\s*(?:按)?\s*[:约为]*\s*(-?[\d.]+)\s*(?:%|个点)/i).forEach((dm) => {
      add("discount_rate", dm, dm[1], "%", number(dm[1]) / 100, "ratio", STATUS.CONVERTED, "% ÷ 100 → ratio", "项目财务折现率", { label: "折现率", form_field: "discountRate" });
    });

    allMatches(/(?:资本金比例|自有资金比例|Equity\s*Share|Equity\s*Ratio)\s*[:约为]*\s*(-?[\d.]+)\s*(?:%|个点)/i).forEach((em) => {
      add("equity_share", em, em[1], "%", number(em[1]) / 100, "ratio", STATUS.CONVERTED, "% ÷ 100 → ratio", "资本金占总投资比例", { label: "资本金比例", form_field: "equityShare" });
    });

    allMatches(/(?:(?:银行|长期)?贷款比例|融资比例|负债比例|Debt\s*Share|Debt\s*Ratio)\s*[:约为]*\s*(-?[\d.]+)\s*(?:%|个点)/i).forEach((dm) => {
      add("debt_share", dm, dm[1], "%", number(dm[1]) / 100, "ratio", STATUS.CONVERTED, "% ÷ 100 → ratio", "贷款占总投资比例", { label: "贷款比例", form_field: "debtShare" });
    });

    // Derive complementary share if only one of equity/debt share is given; flag conflict if sum != 100%
    const eqF = fields.find((f) => f.field === "equity_share");
    const dtF = fields.find((f) => f.field === "debt_share");
    if (eqF && !dtF) {
      add("debt_share", [eqF.raw_text_fragment], `100-${eqF.raw_value}`, "%", round(1 - Number(eqF.standard_value), 6), "ratio", STATUS.CONVERTED, "1 - equity_share → debt_share", "由资本金比例推导的贷款比例", { label: "贷款比例(推导)", form_field: "debtShare" });
    } else if (dtF && !eqF) {
      add("equity_share", [dtF.raw_text_fragment], `100-${dtF.raw_value}`, "%", round(1 - Number(dtF.standard_value), 6), "ratio", STATUS.CONVERTED, "1 - debt_share → equity_share", "由贷款比例推导的资本金比例", { label: "资本金比例(推导)", form_field: "equityShare" });
    } else if (eqF && dtF && Math.abs(Number(eqF.standard_value) + Number(dtF.standard_value) - 1) > 1e-4) {
      errors.push({ code: "SHARE_CONFLICT", field: "debt_share", message: `资本金比例(${round(eqF.standard_value * 100, 2)}%)与贷款比例(${round(dtF.standard_value * 100, 2)}%)之和不等于100%，请核对。` });
    }

    m = first(/(?:长期|银行)?(?:贷款|融资|借款)(?:年)?利率\s*[:约为]*\s*([\d.]+)\s*%/i) || first(/(?:Loan|Debt)?\s*Interest\s*Rate\s*[:~]*\s*([\d.]+)\s*%/i);
    if (m) add("debt_interest_rate", m, m[1], "%", number(m[1]) / 100, "ratio", STATUS.CONVERTED, "% ÷ 100 → ratio", "贷款年利率", { label: "贷款利率", form_field: "debtInterestRate" });

    m = first(/(?:长期|银行)?(?:贷款|还款|融资)(?:期限|偿还期|年限)\s*[:约为]*\s*([\d.]+)\s*(?:年|years?|yr)/i) || first(/(?:Loan|Debt)\s*Tenor\s*[:~]*\s*([\d.]+)\s*(?:years?|yr)/i);
    if (m) add("debt_tenor_years", m, m[1], "year", number(m[1]), "year", STATUS.DIRECT, "DIRECT", "贷款期限", { label: "贷款期限", form_field: "debtTenorYears" });

    m = first(/(?:还款方式|Repayment\s*Method)\s*[:：]?\s*(等额本金|等额本息|到期还本付息|先息后本|Equal\s*Principal|Annuity)/i);
    if (m) {
      const rm = /Equal\s*Principal/i.test(m[1]) ? "等额本金" : /Annuity/i.test(m[1]) ? "等额本息" : m[1];
      add("repayment_method", m, m[1], "enum", rm, "enum", rm === m[1] ? STATUS.DIRECT : STATUS.CONVERTED, rm === m[1] ? "DIRECT" : `${m[1]} → ${rm}`, "贷款还款方式", { label: "还款方式", form_field: "repaymentMethod" });
    }

    m = first(/(?:企业)?所得(?:税(?:标准)?税率|税率)\s*[:约为]*\s*([\d.]+)\s*%/i) || first(/(?:Corporate\s*)?Income\s*Tax\s*(?:Rate)?\s*[:~]*\s*([\d.]+)\s*%/i) || first(/CIT\s*[:~]*\s*([\d.]+)\s*%/i);
    if (m) add("income_tax_rate", m, m[1], "%", number(m[1]) / 100, "ratio", STATUS.CONVERTED, "% ÷ 100 → ratio", "企业所得税率", { label: "企业所得税率", form_field: "incomeTaxRate" });

    m = first(/(?:所得税优惠|企业所得税(?!标准税率|税率))\s*[:：]?\s*([^\n;；]+)/i);
    if (m && /三免三减半|免|减半|优惠/.test(m[1])) {
      add("income_tax_incentive_schedule", m, m[1].trim(), "text", m[1].trim(), "text", STATUS.DIRECT, "DIRECT", "企业所得税优惠时序", { label: "所得税优惠", form_field: null });
    }

    m = first(/(?:销项|销售)?增值税(?:标准)?(?:税)?率\s*[:约为]*\s*([\d.]+)\s*%/i) || first(/VAT\s*(?:Output\s*)?Rate\s*[:~]*\s*([\d.]+)\s*%/i);
    if (m) add("vat_rate", m, m[1], "%", number(m[1]) / 100, "ratio", STATUS.CONVERTED, "% ÷ 100 → ratio", "销售增值税率", { label: "销项增值税率", form_field: "financeV3VATOut" });

    m = first(/(?:运维)?进项(?:增值)?税(?:税)?率\s*[:约为]*\s*([\d.]+)\s*%/i);
    if (m) add("vat_opex_rate", m, m[1], "%", number(m[1]) / 100, "ratio", STATUS.CONVERTED, "% ÷ 100 → ratio", "运维进项增值税率", { label: "运维进项税率", form_field: "financeV3VATIn" });

    m = first(/(?:初始)?可抵扣(?:进项)?增值税\s*[:约为]*\s*([\d,.]+)\s*(亿元|万元|元)/i);
    if (m) { const v = convert(m[1], m[2], "money_yuan"); add("deductible_vat_yuan", m, m[1], m[2], v.value, v.unit, STATUS.CONVERTED, v.rule, "初始可抵扣进项增值税", { label: "可抵扣增值税", form_field: "financeV3Credit" }); }

    m = first(/城(?:市维护)?建(?:设)?税(?:税)?率\s*[:约为]*\s*([\d.]+)\s*%/i);
    if (m) add("urban_maintenance_tax_rate", m, m[1], "% of VAT payable", number(m[1]) / 100, "ratio", STATUS.CONVERTED, "% ÷ 100 → ratio", "城建税率", { label: "城建税率", form_field: "financeV3Urban" });

    m = first(/教育费及地方教育附加(?:合计)?\s*[:约为]*\s*([\d.]+)\s*%/i);
    if (m) add("education_surcharge_rate", m, m[1], "% of VAT payable", number(m[1]) / 100, "ratio", STATUS.CONVERTED, "% ÷ 100 → ratio", "教育费及地方教育附加合计税率", { label: "教育费及地方教育附加", form_field: "financeV3Education" });
    else {
      const edu = first(/教育费附加(?:率)?\s*[:约为]*\s*([\d.]+)\s*%/i);
      if (edu) add("education_surcharge_rate", edu, edu[1], "% of VAT payable", number(edu[1]) / 100, "ratio", STATUS.CONVERTED, "% ÷ 100 → ratio", "教育费附加税率", { label: "教育费附加", form_field: "financeV3Education" });
      const ledu = first(/地方教育附加(?:率)?\s*[:约为]*\s*([\d.]+)\s*%/i);
      if (ledu) add("local_education_surcharge_rate", ledu, ledu[1], "% of VAT payable", number(ledu[1]) / 100, "ratio", STATUS.CONVERTED, "% ÷ 100 → ratio", "地方教育附加税率", { label: "地方教育附加", form_field: "financeV3LocalEducation" });
    }

    m = first(/(?:固定资产)?(?:折旧年限|Depreciation\s*(?:Period|Years))\s*[:约为]*\s*([\d.]+)\s*(?:年|years?|yr)/i);
    if (m) {
      add("depreciation_schedule", m, m[1], "year", `直线折旧${number(m[1])}年`, "text", STATUS.CONVERTED, "年限 → 直线折旧计划", "折旧年限", { label: "折旧年限", form_field: null });
      add("depreciation_years", m, m[1], "year", number(m[1]), "year", STATUS.DIRECT, "DIRECT", "直线折旧年限", { label: "折旧年限(年)", form_field: "financeV3DepYears" });
    }
    m = first(/(?:固定资产)?(?:残值率|Salvage\s*(?:Rate|Value|Ratio)|Residual\s*(?:Rate|Value\s*Rate))\s*[:约为]*\s*([\d.]+)\s*%/i);
    if (m) add("salvage_value", m, m[1], "% of depreciable basis", number(m[1]) / 100, "ratio", STATUS.CONVERTED, "% ÷ 100 → ratio", "固定资产折旧残值率", { label: "残值率", form_field: "financeV3Salvage" });

    // Money units shared by CN + EN amount rules (CNY/RMB/yuan = 元; million CNY = ×1,000,000)
    const MONEY_UNIT = "(亿元|万元|万|元|million\\s*(?:CNY|RMB|yuan)|M\\s*(?:CNY|RMB)|CNY|RMB|yuan)";

    // Replacement CAPEX (year + cost, formal + colloquial) and Terminal Cash Recovery
    m = first(/第\s*(\d+)\s*年(?:电池|逆变器|设备)?(?:更换|更新)(?:投资|费用|成本)?\s*[:约为]*\s*([\d,.]+)\s*(亿元|万元|万|元)/i)
      || first(/(?:电池|逆变器|设备)?(?:更换|更新)(?:投资|费用)\s*[:约为]*\s*第\s*(\d+)\s*年\s*([\d,.]+)\s*(亿元|万元|万|元)/i)
      || first(/第\s*(\d+)\s*年(?:准备|计划|打算|预计)?(?:花|投入|支出|预算)\s*([\d,.]+)\s*(亿元|万元|万|元)(?:更换|更新)(?:逆变器|电池|设备)?/i);
    if (m) {
      const yr = number(m[1]);
      const v = convert(m[2], m[3], "money_yuan");
      add("replacement_year", m, m[1], "year", yr, "year", STATUS.DIRECT, "DIRECT", "设备更新/更换投资发生年份", { label: "设备更新年份", form_field: "replacementYear" });
      add("replacement_cost_yuan", m, m[2], m[3], v.value, "yuan", STATUS.CONVERTED, v.rule, "设备更新/更换投资金额", { label: "设备更新投资", form_field: "replacementCostWanYuan" });
    } else {
      // Separate-line forms: "更换年份：第12年" / "Replacement Year: 12" and "更换投资：60万元" / "Replacement CAPEX: 600,000 CNY"
      const ry = first(/(?:(?:电池|逆变器|设备)?(?:更换|更新)(?:年份|年度|时间|发生年)|(?:Equipment\s*|Inverter\s*|Battery\s*)?Replacement\s*Year)\s*[:约为=]*\s*(?:第|Year\s*)?\s*(\d+)\s*(?:年|th|st|nd|rd)?(?![\d.%])/i);
      if (ry) add("replacement_year", ry, ry[1], "year", number(ry[1]), "year", STATUS.DIRECT, "DIRECT", "设备更新/更换投资发生年份", { label: "设备更新年份", form_field: "replacementYear" });
      const rc = first(new RegExp(`(?:(?:电池|逆变器|设备)?(?:更换|更新)(?:投资|费用|成本|金额)|(?:Equipment\\s*|Inverter\\s*|Battery\\s*)?Replacement\\s*(?:CAPEX|Cost|Investment|Amount))\\s*[:约为=]*\\s*(?:CNY|RMB|¥)?\\s*([\\d,.]+)\\s*${MONEY_UNIT}`, "i"));
      if (rc) {
        const v = convert(rc[1], rc[2], "money_yuan");
        add("replacement_cost_yuan", rc, rc[1], rc[2], v.value, "yuan", STATUS.CONVERTED, v.rule, "设备更新/更换投资金额", { label: "设备更新投资", form_field: "replacementCostWanYuan" });
      }
    }
    m = first(/(?:期末(?:残值)?回收|终期(?:残值)?回收|残值现金回收|期末现金回收)\s*[:约为]*\s*([\d,.]+)\s*(亿元|万元|万|元)/i)
      || first(/(?:最后一年|期末|终期|寿命期末)(?:设备)?(?:卖|出售|处置|回收|残值(?:卖|变现)?)\s*[:约为]*\s*([\d,.]+)\s*(亿元|万元|万|元)/i)
      || first(new RegExp(`(?:Salvage\\s*Value|Residual\\s*Value|Terminal\\s*(?:Value|Recovery)|End[-\\s]*of[-\\s]*(?:Life|Project)\\s*(?:Value|Recovery))\\s*[:约为=]*\\s*(?:CNY|RMB|¥)?\\s*([\\d,.]+)\\s*${MONEY_UNIT}`, "i"));
    if (m) {
      const v = convert(m[1], m[2], "money_yuan");
      add("terminal_recovery_yuan", m, m[1], m[2], v.value, "yuan", STATUS.CONVERTED, v.rule, "项目运营期末现金回收额", { label: "期末现金回收", form_field: "terminalRecoveryWanYuan" });
    }

    // Other extended financial/audit fields preserved from V3
    m = first(/流动资金\s*[:约为]*\s*([\d.]+)\s*元\s*[\/／]\s*kW/i);
    if (m) add("working_capital_yuan_per_kW", m, m[1], "yuan/kW", number(m[1]), "yuan/kW", STATUS.DIRECT, "DIRECT", "单位装机流动资金", { label: "流动资金", form_field: null });
    m = first(/流动资金\s*[:约为]*\s*([\d,.]+)\s*(亿元|万元|元)(?!\s*[\/／]\s*kW)/i);
    if (m) { const v = convert(m[1], m[2], "money_yuan"); add("working_capital_total_yuan", m, m[1], m[2], v.value, v.unit, STATUS.CONVERTED, v.rule, "流动资金总额", { label: "流动资金总额", form_field: null }); }
    m = first(/流动资金贷款\s*[:约为]*\s*([\d,.]+)\s*(亿元|万元|元)(?!\s*利率)/i);
    if (m) { const v = convert(m[1], m[2], "money_yuan"); add("working_capital_debt_yuan", m, m[1], m[2], v.value, v.unit, STATUS.CONVERTED, v.rule, "流动资金贷款金额", { label: "流动资金贷款", form_field: "financeV3WorkingLoan" }); }
    m = first(/资本金(?:金额)?\s*[:约为]*\s*([\d,.]+)\s*(亿元|万元|元)(?!\s*比例)/i);
    if (m) { const v = convert(m[1], m[2], "money_yuan"); add("equity_amount_yuan", m, m[1], m[2], v.value, v.unit, STATUS.CONVERTED, v.rule, "项目资本金金额", { label: "资本金金额", form_field: null }); }
    m = first(/(?:银行|长期)贷款(?:本金|金额)?\s*[:约为]*\s*([\d,.]+)\s*(亿元|万元|元)(?!\s*(?:利率|期限|比例))/i);
    if (m) { const v = convert(m[1], m[2], "money_yuan"); add("long_term_debt_yuan", m, m[1], m[2], v.value, v.unit, STATUS.CONVERTED, v.rule, "长期贷款金额", { label: "长期贷款金额", form_field: "financeV3Loan" }); }
    m = first(/流动资金贷款利率\s*[:约为]*\s*([\d.]+)\s*%/i);
    if (m) add("working_capital_interest_rate", m, m[1], "%/year", number(m[1]) / 100, "ratio/year", STATUS.CONVERTED, "% ÷ 100 → ratio", "流动资金贷款利率", { label: "流动资金贷款利率", form_field: "financeV3WorkingRate" });
    m = first(/屋顶租金\s*[:约为]*\s*([\d,.]+)\s*(?:万元|元)\s*[\/／]\s*年/i);
    if (m) {
      const unitM = m[0].includes("万元") ? "万元" : "元";
      const v = convert(m[1], unitM, "money_yuan");
      add("roof_rent_yuan_year", m, m[1], `${unitM}/year`, v.value, "yuan/year", STATUS.CONVERTED, v.rule, "年度屋顶租金", { label: "屋顶租金", form_field: null });
    }
    m = first(/补贴\s*[:约为]*\s*([\d.]+)(?:\s*元\s*[\/／]\s*(?:kWh|度))?/i);
    if (m) add("subsidy_yuan_kWh", m, m[1], "yuan/kWh", number(m[1]), "yuan/kWh", STATUS.DIRECT, "DIRECT", "光伏发电补贴", { label: "补贴", form_field: null });

    const roofType = first(/(彩钢瓦|混凝土屋顶|水泥屋顶|厂房屋顶|光伏车棚|BIPV屋顶)/);
    if (roofType) add("roof_type", roofType, roofType[1], "text", roofType[1], "text", STATUS.DIRECT, "DIRECT", "屋顶类型", { label: "屋顶类型", form_field: "roofType" });
    m = first(/(?:并网|消纳)模式\s*[:：]?\s*(全额上网|自发自用[、,，\s]*余电上网|自发自用余电上网|余电不上网)/i);
    if (m) add("grid_export_mode", m, m[1], "enum", m[1].replace(/[、,，\s]/g, ""), "enum", STATUS.CONVERTED, "去除分隔符并标准化消纳模式", "光伏并网与消纳方式", { label: "消纳模式", form_field: "pvGridExportMode" });

    // Validation & Range Checks (STRICT hard blocking on paste!)
    if (/(?:屋顶面积|建筑面积|可利用面积)\s*[\d,.]+\s*(亩|公顷)/i.test(input)) errors.push({ code: "UNSUPPORTED_UNIT", field: "roof_area", message: "面积单位亩/公顷不能在缺少土地口径时自动转换为屋顶可利用面积。" });
    if (/(?:电价)\s*[\d.]+\s*(?:元\/MWh|元每兆瓦时)/i.test(input)) errors.push({ code: "UNIT_REVIEW", field: "tariff", message: "电价使用元/MWh，请人工确认后换算为元/kWh。" });

    const extremeChecks = [
      ["roof_area_usable_m2", 10000000, "可利用屋顶面积超过1,000万㎡，请核对单位"],
      ["capacity_dc_MWp", 10000, "光伏容量超过10GWp，请核对单位"],
      ["bess_power_MW", 10000, "储能功率超过10GW，请核对单位"],
      ["bess_energy_nominal_MWh", 50000, "储能容量超过50GWh，请核对单位"],
      ["tariff_sharp_yuan_kWh", 10, "尖峰电价超过10元/kWh，请核对单位"],
      ["tariff_peak_yuan_kWh", 10, "峰电价超过10元/kWh，请核对单位"],
      ["tariff_flat_yuan_kWh", 10, "平电价超过10元/kWh，请核对单位"],
      ["tariff_valley_yuan_kWh", 10, "谷电价超过10元/kWh，请核对单位"]
    ];
    extremeChecks.forEach(([field, max, message]) => {
      const item = fields.find((entry) => entry.field === field);
      if (item && Number(item.standard_value) > max) errors.push({ code: "EXTREME_VALUE", field, message });
    });
    ["bess_dod", "bess_charge_efficiency", "bess_discharge_efficiency", "bess_round_trip_efficiency"].forEach((field) => {
      const item = fields.find((entry) => entry.field === field);
      if (item && (Number(item.standard_value) <= 0 || Number(item.standard_value) > 1)) {
        errors.push({ code: "OUT_OF_RANGE", field, message: `${item.label}必须在0–100%之间。` });
      }
    });
    ["self_use_ratio", "discount_rate", "equity_share", "debt_share"].forEach((field) => {
      const item = fields.find((entry) => entry.field === field);
      if (item && (Number(item.standard_value) < 0 || Number(item.standard_value) > 1)) {
        errors.push({ code: "OUT_OF_RANGE", field, message: `${item.label}（${round(Number(item.standard_value) * 100, 2)}%）越界，必须在0–100%之间。` });
      }
    });
    const hoursItem = fields.find((entry) => entry.field === "equivalent_hours" && entry.status !== STATUS.UNKNOWN);
    if (hoursItem && (Number(hoursItem.standard_value) <= 0 || Number(hoursItem.standard_value) > 3000)) {
      errors.push({ code: "OUT_OF_RANGE", field: "equivalent_hours", message: `年等效利用小时（${hoursItem.standard_value} h/年）越界，必须在0–3,000小时/年以内。` });
    }
    ["pv_capex_yuan_per_W", "bess_capex_yuan_per_Wh", "pv_opex_yuan_W_year", "retail_tariff_yuan_kWh", "export_tariff_yuan_kWh", "tariff_sharp_yuan_kWh", "tariff_peak_yuan_kWh", "tariff_flat_yuan_kWh", "tariff_valley_yuan_kWh"].forEach((field) => {
      const item = fields.find((entry) => entry.field === field);
      if (item && Number(item.standard_value) < 0) {
        errors.push({ code: "OUT_OF_RANGE", field, message: `${item.label}（${item.standard_value}）不得为负数。` });
      }
    });
    // Detect conflict between pv_capex_total_yuan and capacity_dc_MWp × pv_capex_yuan_per_W (>1% difference)
    const pvTotalF = fields.find((f) => f.field === "pv_capex_total_yuan");
    const pvUnitF = fields.find((f) => f.field === "pv_capex_yuan_per_W");
    const pvCapF = fields.find((f) => f.field === "capacity_dc_MWp");
    if (pvTotalF && pvUnitF && pvCapF && Number(pvTotalF.standard_value) > 0 && Number(pvUnitF.standard_value) > 0 && Number(pvCapF.standard_value) > 0) {
      const implied = Number(pvCapF.standard_value) * 1e6 * Number(pvUnitF.standard_value);
      const stated = Number(pvTotalF.standard_value);
      if (Math.abs(stated - implied) / Math.max(stated, implied) > 0.01) {
        errors.push({
          code: "CAPEX_CONFLICT",
          field: "pv_capex_total_yuan",
          message: `光伏静态总投资（${round(stated / 10000, 2)}万元）与「装机容量×投资强度」（${round(implied / 10000, 2)}万元）冲突，偏差超过1%，请核对采用哪一口径。`
        });
      }
    }

    // Clean Entity Audit: Every parsed field is a mapped/ambiguous entity; only truly unmatched numeric clauses are unmapped!
    const detectedEntities = fields.map((f) => ({
      label: f.label,
      raw_text_fragment: f.raw_text_fragment,
      target_fields: [f.field],
      mapping_status: f.status,
      mapped_field: f.field
    }));

    const normalizedMatched = [...new Set([...matchedFragments, ...fields.map((f) => normalizeText(f.raw_text_fragment))])].filter((s) => s.length >= 2);
    const isRedundantSameValue = (nc) => {
      const checks = [
        [/^(?:光伏|PV)(?:系统)?(?:总)?投资[:：]?([\d,.]+)(亿元|万元|元)$/, "pv_capex_total_yuan", "money_yuan"],
        [/^(?:储能|电池|BESS)(?:系统)?(?:总)?投资[:：]?([\d,.]+)(亿元|万元|元)$/, "bess_capex_total_yuan", "money_yuan"],
        [/^(?:系统设计寿命|光伏运营期|运营期|项目计算期|计算期)[:：]?([\d.]+)年$/, "pv_operating_years", "num"],
        [/^(?:储能|电池)(?:运营期|运行寿命|设计寿命)[:：]?([\d.]+)年$/, "bess_operating_years", "num"]
      ];
      for (const [re, fieldName, kind] of checks) {
        const hit = nc.match(re);
        if (!hit) continue;
        const existing = fields.find((f) => f.field === fieldName);
        if (!existing) continue;
        const val = kind === "money_yuan" ? convert(hit[1], hit[2], "money_yuan").value : number(hit[1]);
        if (Math.abs(Number(existing.standard_value) - Number(val)) < 1e-6) return true;
      }
      return false;
    };
    rawText.split(/[；;\n。]+/).map((item) => item.trim()).filter(Boolean).forEach((line) => {
      line.split(/(?:[，]|,(?!\d{3}\b))+/).map((c) => c.trim()).filter(Boolean).forEach((clause) => {
        const nc = normalizeText(clause);
        const hasCnOrSiUnit = /[\d.]+\s*(?:%|个点|MWp?|kWp?|MWh|kWh|GWh|千瓦峰?|兆瓦峰?|元\s*[\/／]\s*(?:Wh|W|kWh|kW)|每瓦|每度|万元|亿元|万度|亿度|万|元|毛|角|分|年|次(?:\/年)?|C|kV|㎡|m2|平方米|平米|小时|天)/i.test(nc);
        const hasEnUnit = /[\d.]+\s*(?:years?|yrs?|months?|days?|hours?|h\b|CNY|RMB|USD|yuan|pcs|units?|sets?|tons?|t\b|V\b|A\b)/i.test(nc);
        // Bare "Label: number" (e.g. "Replacement Year: 12", "Module Count: 1818") — value must be the whole remainder (not a time like 8:00-11:00)
        const isKeyNumber = /^[^:\d]{2,60}:\s*[-+]?(?:CNY|RMB|¥|\$)?\s*\d[\d,.]*\s*[A-Za-z%\/·]*\s*$/i.test(nc);
        if (!hasCnOrSiUnit && !hasEnUnit && !isKeyNumber) return;
        if (normalizedMatched.some((frag) => nc.includes(frag) || frag.includes(nc))) return;
        if (isRedundantSameValue(nc)) return;
        detectedEntities.push({
          label: "暂未映射参数",
          raw_text_fragment: clause,
          target_fields: [],
          mapping_status: "UNMAPPED",
          mapped_field: null
        });
      });
    });

    const unmappedEntities = detectedEntities.filter((item) => item.mapping_status === "UNMAPPED");
    const entityAudit = {
      detected: detectedEntities.length,
      mapped: detectedEntities.filter((item) => [STATUS.DIRECT, STATUS.CONVERTED].includes(item.mapping_status)).length,
      ambiguous: detectedEntities.filter((item) => item.mapping_status === STATUS.AMBIGUOUS).length,
      unmapped: unmappedEntities.length
    };

    const recognizedNames = new Set(fields.map((item) => item.field));
    const pvNeedsRoofArea = /(?:屋顶|分布式|BIPV)/.test(input) && !recognizedNames.has("capacity_dc_MWp");
    const criticalByContext = pvOnlyContext
      ? ["province", ...(pvNeedsRoofArea ? ["roof_area_usable_m2"] : []), ...(recognizedNames.has("roof_area_usable_m2") ? [] : ["capacity_dc_MWp"])]
      : bessOnlyContext
        ? ["province", "bess_power_MW", "bess_energy_nominal_MWh", "tariff_peak_yuan_kWh", "tariff_valley_yuan_kWh", "bess_dod", "bess_round_trip_efficiency", "capex_domain"]
        : criticalFields.filter((f) => !(f === "roof_area_usable_m2" && recognizedNames.has("capacity_dc_MWp")));
    const unknownCritical = criticalByContext.filter((field) => !recognizedNames.has(field) && !(field === "capex_domain" && fields.some((item) => /capex/.test(item.field))));

    return {
      version: VERSION,
      source: SOURCE,
      raw_text: rawText,
      fields,
      errors,
      unknown_critical_fields: unknownCritical,
      detected_entities: detectedEntities,
      unmapped_entities: unmappedEntities,
      entity_audit: entityAudit,
      summary: {
        recognized: fields.length,
        high_confidence: fields.filter((item) => [STATUS.DIRECT, STATUS.CONVERTED].includes(item.status)).length,
        ambiguous: fields.filter((item) => item.status === STATUS.AMBIGUOUS).length,
        entities_detected: entityAudit.detected,
        entities_mapped: entityAudit.mapped,
        entities_ambiguous: entityAudit.ambiguous,
        entities_unmapped: entityAudit.unmapped,
        unknown_critical: unknownCritical.length,
        blocked: errors.length > 0
      }
    };
  }

  function confirm(report, resolutions = {}) {
    if (!report || !Array.isArray(report.fields)) throw new Error("INVALID_REPORT");
    if (report.errors?.length) return { ok: false, reason: "BLOCKED_BY_VALIDATION", errors: report.errors };
    const unresolved = [];
    const accepted = [];
    report.fields.forEach((original) => {
      const item = { ...original };
      if (item.status === STATUS.AMBIGUOUS) {
        const target = resolutions[item.id];
        if (target === "IGNORE") return;
        if (!target) { unresolved.push(item); return; }
        if (item.candidates.length && !item.candidates.includes(target)) { unresolved.push(item); return; }
        // Handle conflicting numeric values for the same field vs candidate field selection
        if (Number.isFinite(Number(target)) && item.candidates.every((c) => Number.isFinite(Number(c)))) {
          item.standard_value = Number(target);
          item.status = STATUS.CONVERTED;
          item.conversion_rule = `冲突值由用户确认为 ${target}`;
          item.definition = `${original.definition}; USER_CONFIRMED`;
        } else {
          item.field = target;
          item.label = target;
          item.status = STATUS.CONVERTED;
          item.form_field = formMapping[target] || ({
            roof_area_usable_m2: "roofAreaM2",
            roof_area_m2: "roofAreaDisclosedM2",
            bess_round_trip_efficiency: "bessRoundTripEfficiency",
            bess_charge_efficiency: "bessChargeEfficiency",
            bess_discharge_efficiency: "bessDischargeEfficiency"
          }[target] || null);
          item.conversion_rule = `${original.field} confirmed by user → ${target}`;
          item.definition = `${original.definition}; USER_CONFIRMED`;
        }
      }
      accepted.push(item);
    });
    if (unresolved.length) return { ok: false, reason: "AMBIGUOUS_UNRESOLVED", unresolved };

    const canonical = {
      schema_version: Canonical?.VERSION || "CANONICAL_SCHEMA_V0.5.2",
      source: SOURCE,
      raw: {},
      normalized: Canonical?.emptyNormalized ? Canonical.emptyNormalized() : {},
      unknown_fields: [],
      conversion_log: []
    };
    const formValues = {};
    const PERCENT_FORM_FIELDS = new Set([
      "pvSelfUseRatio", "pvDegradation", "bessDod", "bessRoundTripEfficiency",
      "bessChargeEfficiency", "bessDischargeEfficiency", "bessFirstYearDegradation",
      "bessLaterYearDegradation", "bessDegradation", "bessOpexRatio",
      "discountRate", "incomeTaxRate", "debtShare", "equityShare", "debtInterestRate",
      "financeV3VATOut", "financeV3VATIn", "financeV3Urban", "financeV3Education",
      "financeV3LocalEducation", "financeV3Salvage", "financeV3WorkingRate", "annualAuxRate"
    ]);

    const WAN_YUAN_FORM_FIELDS = new Set(["replacementCostWanYuan", "terminalRecoveryWanYuan", "otherAnnualOpexWanYuan"]);

    accepted.forEach((item) => {
      canonical.normalized[item.field] = item.standard_value;
      canonical.raw[item.field] = {
        raw_text_fragment: item.raw_text_fragment,
        raw_value: item.raw_value,
        raw_unit: item.raw_unit,
        standard_value: item.standard_value,
        standard_unit: item.standard_unit,
        conversion_rule: item.conversion_rule,
        definition: item.definition,
        source: SOURCE,
        mapping_status: item.status
      };
      if (item.status === STATUS.CONVERTED) canonical.conversion_log.push({ field: item.field, rule: item.conversion_rule });
      if (item.form_field && item.status !== STATUS.UNKNOWN) {
        let output = item.standard_value;
        if (PERCENT_FORM_FIELDS.has(item.form_field)) output = round(Number(output) * 100, 6);
        if (WAN_YUAN_FORM_FIELDS.has(item.form_field)) output = round(Number(output) / 10000, 6);
        if (item.form_field === "region") output = String(output);
        formValues[item.form_field] = output;
      }
    });

    const get = (field) => accepted.find((item) => item.field === field)?.standard_value;
    const hasNum = (v) => v !== undefined && v !== null && v !== "" && Number.isFinite(Number(v));

    // Cross-derive unit CAPEX from total CAPEX + capacity when unit CAPEX wasn't directly provided
    if (hasNum(get("pv_capex_total_yuan")) && Number(get("capacity_dc_MWp")) > 0 && formValues.pvCapexYuanPerW === undefined) {
      const intensity = Number(get("pv_capex_total_yuan")) / (Number(get("capacity_dc_MWp")) * 1e6);
      formValues.pvCapexYuanPerW = round(intensity, 12);
      canonical.normalized.pv_capex_yuan_per_W = intensity;
      canonical.conversion_log.push({ field: "pv_capex_yuan_per_W", rule: "pv_capex_total_yuan ÷ capacity_dc_Wp" });
    }
    if (hasNum(get("bess_capex_total_yuan")) && Number(get("bess_energy_nominal_MWh")) > 0 && formValues.bessCapexYuanPerWh === undefined) {
      const intensity = Number(get("bess_capex_total_yuan")) / (Number(get("bess_energy_nominal_MWh")) * 1e6);
      formValues.bessCapexYuanPerWh = round(intensity, 6);
      canonical.normalized.bess_capex_yuan_per_Wh = intensity;
      canonical.conversion_log.push({ field: "bess_capex_yuan_per_Wh", rule: "bess_capex_total_yuan ÷ bess_energy_nominal_Wh" });
    }
    // Cross-derive PV OPEX yuan/W/year from fixed PV OPEX + capacity (explicit 0 万元/年 MUST NOT be treated as falsy!)
    if (hasNum(get("pv_opex_fixed_yuan_year")) && Number(get("capacity_dc_MWp")) > 0 && formValues.pvOpexYuanPerWYear === undefined) {
      const opexW = Number(get("pv_opex_fixed_yuan_year")) / (Number(get("capacity_dc_MWp")) * 1e6);
      formValues.pvOpexYuanPerWYear = round(opexW, 6);
      canonical.normalized.pv_opex_yuan_W_year = opexW;
      canonical.conversion_log.push({ field: "pv_opex_yuan_W_year", rule: "pv_opex_fixed_yuan_year ÷ capacity_dc_Wp" });
    }
    // Cross-derive BESS OPEX CAPEX ratio for V1 consistency when fixed or yuan/Wh/year OPEX is provided!
    const bessCapexTotal = Number(get("bess_capex_total_yuan")) || (Number(formValues.bessCapexYuanPerWh) > 0 && Number(formValues.bessEnergyMWh) > 0 ? Number(formValues.bessCapexYuanPerWh) * Number(formValues.bessEnergyMWh) * 1e6 : 0);
    if (bessCapexTotal > 0 && formValues.bessOpexRatio === undefined) {
      if (hasNum(get("bess_opex_fixed_yuan_year"))) {
        const r = Number(get("bess_opex_fixed_yuan_year")) / bessCapexTotal;
        formValues.bessOpexRatio = round(r * 100, 6);
        canonical.normalized.bess_opex_capex_ratio = r;
        canonical.conversion_log.push({ field: "bess_opex_capex_ratio", rule: "bess_opex_fixed_yuan_year ÷ bess_capex_total_yuan" });
      } else if (hasNum(get("bess_opex_yuan_Wh_year")) && Number(formValues.bessEnergyMWh) > 0) {
        const annualOpex = Number(get("bess_opex_yuan_Wh_year")) * Number(formValues.bessEnergyMWh) * 1e6;
        const r = annualOpex / bessCapexTotal;
        formValues.bessOpexRatio = round(r * 100, 6);
        canonical.normalized.bess_opex_capex_ratio = r;
        canonical.conversion_log.push({ field: "bess_opex_capex_ratio", rule: "bess_opex_yuan_Wh_year × MWh × 1e6 ÷ bess_capex_total_yuan" });
      }
    }
    // Bridge BESS constant degradation ↔ first/later year degradation so neither V1 nor V1.1 falsely blocks
    if (formValues.bessDegradation !== undefined && formValues.bessFirstYearDegradation === undefined && formValues.bessLaterYearDegradation === undefined) {
      formValues.bessFirstYearDegradation = formValues.bessDegradation;
      formValues.bessLaterYearDegradation = formValues.bessDegradation;
      canonical.normalized.bess_degradation_first_year = Number(formValues.bessDegradation) / 100;
      canonical.normalized.bess_degradation_later_year = Number(formValues.bessDegradation) / 100;
      canonical.conversion_log.push({ field: "bess_degradation_first_year", rule: "单一常值储能年衰减同步至V1.1首年/后续年" });
    } else if (formValues.bessLaterYearDegradation !== undefined && formValues.bessDegradation === undefined) {
      formValues.bessDegradation = formValues.bessLaterYearDegradation;
      canonical.normalized.bess_degradation_constant_annual = Number(formValues.bessLaterYearDegradation) / 100;
    }
    // Bridge BESS explicit EFC + explicit tariff paths → cycle1Days / cycle2Days (NOT guessing from plain daily cycles!)
    if (get("bess_efc_per_year") && formValues.cycle1Days === undefined && formValues.cycle2Days === undefined) {
      const efc = Number(get("bess_efc_per_year"));
      const chg = String(get("bess_charge_tariff_path") || "");
      const dis = String(get("bess_discharge_tariff_path") || "");
      if (chg && dis) {
        const cParts = chg.split(/[，,；;]/).map((s) => s.trim()).filter(Boolean);
        const dParts = dis.split(/[，,；;]/).map((s) => s.trim()).filter(Boolean);
        if (cParts.length && cParts.length === dParts.length) {
          let c1 = 0, c2 = 0;
          cParts.forEach((cp, idx) => {
            const dp = dParts[idx];
            const shM = `${cp} ${dp}`.match(/([\d.]+)\s*%/);
            const share = shM ? Number(shM[1]) / 100 : (1 / cParts.length);
            if (/谷/.test(cp) && /峰/.test(dp)) c1 += efc * share;
            else if (/平/.test(cp) && /尖/.test(dp)) c2 += efc * share;
            else if (idx === 0) c1 += efc * share;
            else c2 += efc * share;
          });
          if (c1 > 0 || c2 > 0) {
            formValues.cycle1Days = round(c1, 2);
            formValues.cycle2Days = round(c2, 2);
            canonical.conversion_log.push({ field: "cycle1Days/cycle2Days", rule: "明确年EFC × 明确充放电价段路径份额 → 循环1/循环2等效天数" });
          }
        }
      }
    }
    // Bridge BESS operating days + cycle strategy → cycle1Days / cycle2Days ONLY when strategy is explicit
    if (get("bess_operating_days") && formValues.cycle1Days === undefined && formValues.cycle2Days === undefined) {
      const days = Number(get("bess_operating_days"));
      const strat = get("bess_cycle_strategy");
      const cpd = Number(get("bess_cycles_per_day"));
      if (strat === "两充两放" || cpd === 2) {
        formValues.cycle1Days = days;
        formValues.cycle2Days = days;
        canonical.conversion_log.push({ field: "cycle1Days/cycle2Days", rule: "两充两放 × 年度运行天数 → 循环1/循环2天数（注：不直接等同于年EFC）" });
      } else if (strat === "一充一放" || cpd === 1) {
        formValues.cycle1Days = days;
        formValues.cycle2Days = 0;
        canonical.conversion_log.push({ field: "cycle1Days", rule: "一充一放 × 年度运行天数 → 循环1天数" });
      }
    }

    // Sync main financing/tax fields into Finance V3 inputs so parsed data ACTUALLY enters Finance V3!
    if (formValues.equityShare !== undefined && formValues.financeV3Equity === undefined) formValues.financeV3Equity = formValues.equityShare;
    if (formValues.debtInterestRate !== undefined && formValues.financeV3Rate === undefined) formValues.financeV3Rate = formValues.debtInterestRate;
    if (formValues.debtTenorYears !== undefined && formValues.financeV3Tenor === undefined) formValues.financeV3Tenor = formValues.debtTenorYears;
    if (formValues.repaymentMethod && formValues.financeV3Method === undefined) {
      const mMap = { "等额本金": "EQUAL_PRINCIPAL", "等额本息": "ANNUITY" };
      if (mMap[formValues.repaymentMethod]) formValues.financeV3Method = mMap[formValues.repaymentMethod];
    }

    canonical.unknown_fields = (Canonical?.allFields || []).filter((field) => canonical.normalized[field] === undefined || canonical.normalized[field] === UNKNOWN);
    return { ok: true, form_values: formValues, canonical_record: canonical, evidence_count: accepted.length };
  }

  return { VERSION, SOURCE, STATUS, parse, confirm, convert, normalizeText };
});
