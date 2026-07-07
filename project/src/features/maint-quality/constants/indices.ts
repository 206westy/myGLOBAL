import { type IndexDef } from '../lib/types';

export const METRIC_INDICES: IndexDef[] = [
  { key: 'rework_rate',     kind: 'metric', label: 'Rework Rate %'   },
  { key: 'rework_cnt',      kind: 'metric', label: 'Rework Count'    },
  { key: 'order_cnt',       kind: 'metric', label: 'Order Count'     },
  { key: 'rework_hours',    kind: 'metric', label: 'Rework Hours'    },
  { key: 'escalation_rate', kind: 'metric', label: 'Escalation %'    },
];

export const DIMENSION_INDICES: IndexDef[] = [
  { key: 'country_code',       kind: 'dimension', label: 'Country'       },
  { key: 'customer_code',      kind: 'dimension', label: 'Customer'      },
  { key: 'customer_line_code', kind: 'dimension', label: 'Customer Line' },
  { key: 'branch',             kind: 'dimension', label: 'Branch'        },
  { key: 'model_code',         kind: 'dimension', label: 'Model'         },
  { key: 'business_type_code', kind: 'dimension', label: 'Business Type' },
  { key: 'act_type_code',      kind: 'dimension', label: 'Activity Type' },
  { key: 'warranty_code',      kind: 'dimension', label: 'Warranty'      },
  { key: 'cost_type_code',     kind: 'dimension', label: 'Cost Type'     },
  { key: 'defect_code',        kind: 'dimension', label: 'Defect'        },
  { key: 'cause_code',         kind: 'dimension', label: 'Cause'         },
  { key: 'module',             kind: 'dimension', label: 'Module'        },
  { key: 'chamber',            kind: 'dimension', label: 'Chamber'       },
  { key: 'part_group_code',    kind: 'dimension', label: 'Part Group'    },
];

// primary(보라) = 핵심 지표 rework_rate. spot color 는 데이터 의미가 있을 때만
// (escalation = 심각도 → red, order 볼륨 = 중립 amber 등).
export const METRIC_COLORS: Record<string, string> = {
  rework_rate:     '#5F3ADD',
  rework_cnt:      '#3B82F6',
  order_cnt:       '#F59E0B',
  rework_hours:    '#10B981',
  escalation_rate: '#EF4444',
};

// 리워크 차수 시각화 공통 팔레트 (1st → 3rd 로 갈수록 진한 경고)
export const DEGREE_COLORS = ['#A78BFA', '#7C5CE8', '#4C1D95'];

// 비교 모드(디멘전 값 여러 개 선택) 시리즈 팔레트 — primary 보라 시작
export const COMPARE_COLORS = [
  '#5F3ADD', '#3B82F6', '#10B981', '#F59E0B', '#EF4444',
  '#14B8A6', '#8B5CF6', '#F97316', '#64748B', '#EC4899',
];
