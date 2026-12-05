// Historical locked validation display only. Never imported by a calculation engine.
window.RealCaseValidationV3 = {
  "version": "V3_REAL_CASE_VALIDATION_DISPLAY_ONLY",
  "generated_at": "2026-10-04T02:22:47.184Z",
  "not_a_model_input": true,
  "answer_isolation": "Only the display module reads this historical post-reveal data; calculation engines never consume it.",
  "sections": [
    {
      "id": "known_hours_cross_project",
      "title": "已知利用小时跨项目复算",
      "N": 3,
      "MAPE": 0.0012065240771250067,
      "cases": [
        {
          "case_id": "GC03",
          "model_kWh": 334590000,
          "public_kWh": 335767000,
          "relative_error": -0.003505407023322721
        },
        {
          "case_id": "GC05",
          "model_kWh": 24480000,
          "public_kWh": 24482700,
          "relative_error": -0.00011028195419622836
        },
        {
          "case_id": "GC06",
          "model_kWh": 12875850,
          "public_kWh": 12875800,
          "relative_error": 0.000003883253856071079
        }
      ],
      "boundary": "使用项目直接披露利用小时；不是独立气象预测"
    },
    {
      "id": "xinjiang_30mw_annual",
      "title": "新疆30MW六年年度验证",
      "N": 6,
      "generation_MAPE": 0.003933442648298693,
      "grid_generation_MAPE": 0.003933483983824047,
      "rows": [
        {
          "year": 2019,
          "equivalent_hours": 1519.36,
          "degradation_coefficient": 0.9764,
          "locked_hours_basis": "GROSS_WITH_DEGRADATION",
          "model_generation_10000_kWh": 4450.509312,
          "public_generation_10000_kWh": 4558.07,
          "generation_absolute_error_10000_kWh": -107.560688,
          "generation_relative_error": -0.023597857865280607,
          "model_grid_generation_10000_kWh": 4354.378311,
          "public_grid_generation_10000_kWh": 4459.62,
          "grid_absolute_error_10000_kWh": -105.241689,
          "grid_relative_error": -0.023598801947071608,
          "post_reveal_semantic_match": "NET_HOURS",
          "direct_net_candidate_10000_kWh": 4558.08,
          "gross_with_degradation_candidate_10000_kWh": 4450.509312
        },
        {
          "year": 2020,
          "equivalent_hours": 1504.36,
          "degradation_coefficient": 0.9672,
          "locked_hours_basis": "GROSS_WITH_DEGRADATION",
          "model_generation_10000_kWh": 4365.050976,
          "public_generation_10000_kWh": 4365.05,
          "generation_absolute_error_10000_kWh": 0.000976,
          "generation_relative_error": 2.2359423130429807e-7,
          "model_grid_generation_10000_kWh": 4270.765875,
          "public_grid_generation_10000_kWh": 4270.77,
          "grid_absolute_error_10000_kWh": -0.004125,
          "grid_relative_error": -9.658870883354216e-7,
          "post_reveal_semantic_match": "GROSS_HOURS_WITH_DEGRADATION",
          "direct_net_candidate_10000_kWh": 4513.08,
          "gross_with_degradation_candidate_10000_kWh": 4365.050976
        },
        {
          "year": 2021,
          "equivalent_hours": 1489.36,
          "degradation_coefficient": 0.9581000000000001,
          "locked_hours_basis": "GROSS_WITH_DEGRADATION",
          "model_generation_10000_kWh": 4280.867448,
          "public_generation_10000_kWh": 4280.87,
          "generation_absolute_error_10000_kWh": -0.002552,
          "generation_relative_error": -5.961405041319364e-7,
          "model_grid_generation_10000_kWh": 4188.400711,
          "public_grid_generation_10000_kWh": 4188.4,
          "grid_absolute_error_10000_kWh": 0.000711,
          "grid_relative_error": 1.6978397496529065e-7,
          "post_reveal_semantic_match": "GROSS_HOURS_WITH_DEGRADATION",
          "direct_net_candidate_10000_kWh": 4468.08,
          "gross_with_degradation_candidate_10000_kWh": 4280.867448
        },
        {
          "year": 2022,
          "equivalent_hours": 1474.36,
          "degradation_coefficient": 0.9490999999999999,
          "locked_hours_basis": "GROSS_WITH_DEGRADATION",
          "model_generation_10000_kWh": 4197.945228,
          "public_generation_10000_kWh": 4197.95,
          "generation_absolute_error_10000_kWh": -0.004772,
          "generation_relative_error": -0.0000011367453160043693,
          "model_grid_generation_10000_kWh": 4107.269611,
          "public_grid_generation_10000_kWh": 4107.27,
          "grid_absolute_error_10000_kWh": -0.000389,
          "grid_relative_error": -9.469180259959792e-8,
          "post_reveal_semantic_match": "GROSS_HOURS_WITH_DEGRADATION",
          "direct_net_candidate_10000_kWh": 4423.08,
          "gross_with_degradation_candidate_10000_kWh": 4197.945228
        },
        {
          "year": 2023,
          "equivalent_hours": 1459.36,
          "degradation_coefficient": 0.9401999999999999,
          "locked_hours_basis": "GROSS_WITH_DEGRADATION",
          "model_generation_10000_kWh": 4116.270816,
          "public_generation_10000_kWh": 4116.27,
          "generation_absolute_error_10000_kWh": 0.000816,
          "generation_relative_error": 1.9823772465102937e-7,
          "model_grid_generation_10000_kWh": 4027.359366,
          "public_grid_generation_10000_kWh": 4027.36,
          "grid_absolute_error_10000_kWh": -0.000634,
          "grid_relative_error": -1.573302611599706e-7,
          "post_reveal_semantic_match": "GROSS_HOURS_WITH_DEGRADATION",
          "direct_net_candidate_10000_kWh": 4378.08,
          "gross_with_degradation_candidate_10000_kWh": 4116.270816
        },
        {
          "year": 2024,
          "equivalent_hours": 1444.36,
          "degradation_coefficient": 0.9312999999999999,
          "locked_hours_basis": "GROSS_WITH_DEGRADATION",
          "model_generation_10000_kWh": 4035.397404,
          "public_generation_10000_kWh": 4035.4,
          "generation_absolute_error_10000_kWh": -0.002596,
          "generation_relative_error": -6.433067354579324e-7,
          "model_grid_generation_10000_kWh": 3948.23282,
          "public_grid_generation_10000_kWh": 3948.23,
          "grid_absolute_error_10000_kWh": 0.00282,
          "grid_relative_error": 7.14262745611423e-7,
          "post_reveal_semantic_match": "GROSS_HOURS_WITH_DEGRADATION",
          "direct_net_candidate_10000_kWh": 4333.08,
          "gross_with_degradation_candidate_10000_kWh": 4035.397404
        }
      ],
      "boundary": "已知利用小时和衰减系数条件下的时间序列复算"
    },
    {
      "id": "independent_benchmark_holdout",
      "title": "独立案例库留出验证",
      "N": 1,
      "case_id": "PV-022",
      "absolute_error": 0.08336175405405408,
      "warning": "样本量仍不足以代表全国独立预测精度"
    }
  ],
  "holdout": {
    "model_kWh": 2034936.906,
    "public_kWh": 2220000,
    "relative_error": -0.08336175405405408,
    "sources": [
      {
        "source_id": "S19",
        "organization": "中山市发展和改革局",
        "title": "2024年11月备案项目信息公告",
        "publication_date": "2024-11",
        "url": "https://www.zs.gov.cn/attachment/0/524/524726/2472253.pdf",
        "source_type": "政府备案批次",
        "evidence_grade": "A"
      }
    ]
  },
  "partial_economics": {
    "case_id": "GC04",
    "title": "新疆148团20MW：部分经济性验证",
    "status": "部分经济性验证｜原报告口径冲突",
    "source": "https://static.cninfo.com.cn/finalpage/2015-09-23/1201625573.PDF",
    "metrics": [
      {
        "label": "税前项目内部收益率",
        "model": 11.5578,
        "published": 11.33,
        "absolute_error": 0.22780000000000022,
        "relative_error": 0.020105913503971777,
        "unit": "百分点"
      },
      {
        "label": "税后项目内部收益率",
        "model": 10.212,
        "published": 9.97,
        "absolute_error": 0.2419999999999991,
        "relative_error": 0.024272818455366007,
        "unit": "百分点"
      },
      {
        "label": "资本金内部收益率",
        "model": 20.5186,
        "published": 19.64,
        "absolute_error": 0.8785999999999987,
        "relative_error": 0.04473523421588588,
        "unit": "百分点"
      },
      {
        "label": "税前静态回收期",
        "model": 8.475,
        "published": 8.48,
        "absolute_error": -0.005000000000000782,
        "relative_error": -0.0005896226415095261,
        "unit": "年"
      },
      {
        "label": "税后静态回收期",
        "model": 8.9154,
        "published": 9.01,
        "absolute_error": -0.0945999999999998,
        "relative_error": -0.010499445061043262,
        "unit": "年"
      }
    ],
    "conflicts": [
      "正文第162页称税后项目内部收益率8.14%，第164页汇总表称9.97%，敏感性表基准值为8.46%",
      "正文称资本金净现值3711万元，第164页汇总表称3597.8万元",
      "附表5/6现金流反算值与第164页汇总指标不一致",
      "正文税金附加率合计10%，附表按应缴增值税的8%计提"
    ],
    "uncontroversial_complete_economics_N": 0
  },
  "sources": {
    "GC03": [
      "https://static.cninfo.com.cn/finalpage/2022-05-26/1213498470.PDF"
    ],
    "GC05": [
      "https://static.cninfo.com.cn/finalpage/2013-07-11/62822494.PDF"
    ],
    "GC06": [
      "https://static.cninfo.com.cn/finalpage/2013-07-11/62822425.PDF"
    ]
  },
  "annual_source": {
    "status": "USER_PROVIDED_EXCERPT_ONLY",
    "evidence_grade": "C / 待复核",
    "url": null,
    "note": "来源为用户提供的公开数据摘录；历史归档未包含可核验原始文档URL。复算误差为历史锁定结果，不意味着已经独立核验全部原始数据真实性。"
  },
  "resource_boundary": {
    "points": 6288,
    "CAS": 5328,
    "NASA": 960,
    "provinces": 31,
    "monthly_records": 2194560,
    "annual_records": 182880,
    "CAS_years": "1981—2010",
    "NASA_years": "2001—2024",
    "direct_station_observations": 0,
    "interpolation_added": 0
  },
  "scope": "复算、年度序列与独立案例库留出分别统计；不是全国工程级独立预测。2019年度仍保留原盲测残差及口径疑点，不事后改成零误差。"
};
