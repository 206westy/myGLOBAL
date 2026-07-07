'use client';

import {
  Percent, Repeat2, Hash, Timer, TrendingUp,
  Globe2, Building2, Factory, Cpu, Briefcase, Wrench, ShieldCheck,
  CreditCard, AlertTriangle, HelpCircle, Boxes, Layers, Package, MapPin,
} from 'lucide-react';
import { IndexPalette as KitIndexPalette } from '@/components/chart-kit/index-palette';
import { METRIC_INDICES, DIMENSION_INDICES } from '../constants/indices';

// 공용 chart-kit 팔레트에 이 feature 의 메트릭/디멘전 정의와 아이콘을 주입.

const ICONS = {
  rework_rate:        Percent,
  rework_cnt:         Repeat2,
  order_cnt:          Hash,
  rework_hours:       Timer,
  escalation_rate:    TrendingUp,
  country_code:       Globe2,
  customer_code:      Building2,
  customer_line_code: Factory,
  branch:             MapPin,
  model_code:         Cpu,
  business_type_code: Briefcase,
  act_type_code:      Wrench,
  warranty_code:      ShieldCheck,
  cost_type_code:     CreditCard,
  defect_code:        AlertTriangle,
  cause_code:         HelpCircle,
  module:             Boxes,
  chamber:            Layers,
  part_group_code:    Package,
};

export function IndexPalette() {
  return (
    <KitIndexPalette
      idPrefix="mq-palette"
      icons={ICONS}
      sections={[
        { title: 'Metrics',    items: METRIC_INDICES },
        { title: 'Dimensions', items: DIMENSION_INDICES },
      ]}
    />
  );
}
