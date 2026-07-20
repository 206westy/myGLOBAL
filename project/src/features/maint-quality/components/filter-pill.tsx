'use client';

import { FilterPill as KitFilterPill } from '@/components/chart-kit/filter-pill';
import { type DimensionKey } from '../lib/types';
import { DIMENSION_INDICES } from '../constants/indices';
import { useFilterOptions } from '../hooks/use-rework-queries';

// 공용 chart-kit pill 에 이 feature 의 옵션 소스를 주입하는 래퍼.
// contextFilters(자기 자신 제외한 활성 필터)를 넘기면 옵션이 캐스케이드로 좁혀진다.

interface FilterPillProps {
  dimension: DimensionKey;
  values: string[];
  onChange: (values: string[]) => void;
  onRemove: () => void;
  contextFilters?: Partial<Record<DimensionKey, string[]>>;
}

export function FilterPill({ dimension, values, onChange, onRemove, contextFilters }: FilterPillProps) {
  const def = DIMENSION_INDICES.find((d) => d.key === dimension)!;
  const { data: options } = useFilterOptions({ filters: contextFilters });

  return (
    <KitFilterPill
      label={def.label}
      values={values}
      onChange={onChange}
      onRemove={onRemove}
      options={(options?.[dimension] ?? []).map((o) => ({
        code: o.code,
        name: o.name,
        count: o.orderCnt,
      }))}
    />
  );
}
