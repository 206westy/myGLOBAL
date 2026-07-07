'use client';

import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { Plus } from 'lucide-react';
import { Responsive, WidthProvider, type Layout } from 'react-grid-layout';
import { useReworkCards } from '../hooks/use-rework-cards';
import { METRIC_INDICES, DIMENSION_INDICES } from '../constants/indices';
import { type DimensionKey, type MetricKey, type IndexDef } from '../lib/types';
import { IndexPalette } from './index-palette';
import { ChartCard } from './chart-card';

// FCST(workload-page) 패턴 미러 — 팔레트 드래그 → 차트 카드 드롭, 그리드 배치.

const ResponsiveGridLayout = WidthProvider(Responsive);

const METRIC_KEYS = METRIC_INDICES.map((m) => m.key as MetricKey);
const DIMENSION_KEYS = DIMENSION_INDICES.map((d) => d.key as DimensionKey);

const isMetricKey = (k: string): k is MetricKey => (METRIC_KEYS as string[]).includes(k);
const isDimensionKey = (k: string): k is DimensionKey => (DIMENSION_KEYS as string[]).includes(k);

const COLS = { lg: 12, md: 12, sm: 12, xs: 12, xxs: 12 };
const BREAKPOINTS = { lg: 1200, md: 996, sm: 768, xs: 480, xxs: 0 };

export function ExplorerTab() {
  const cards = useReworkCards((s) => s.cards);
  const addCard = useReworkCards((s) => s.addCard);
  const toggleMetric = useReworkCards((s) => s.toggleMetric);
  const addFilter = useReworkCards((s) => s.addFilter);
  const setLayouts = useReworkCards((s) => s.setLayouts);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
  );

  const handleDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    if (!over) return;
    const indexDef = active.data.current?.index as IndexDef | undefined;
    const zone = over.data.current?.zone as 'chart' | undefined;
    const cardId = over.data.current?.cardId as string | undefined;
    if (zone !== 'chart' || !cardId || !indexDef) return;

    if (indexDef.kind === 'metric' && isMetricKey(indexDef.key)) {
      const card = cards.find((c) => c.id === cardId);
      if (card && !card.metrics.includes(indexDef.key)) {
        toggleMetric(cardId, indexDef.key);
      }
    } else if (indexDef.kind === 'dimension' && isDimensionKey(indexDef.key)) {
      addFilter(cardId, indexDef.key);
    }
  };

  const layouts = {
    lg: cards.map((c) => ({ i: c.id, ...c.layout, minW: 4, minH: 8 })),
  };

  const handleLayoutChange = (current: Layout[]) => {
    setLayouts(
      current.map((l) => ({
        id: l.i,
        layout: { x: l.x, y: l.y, w: l.w, h: l.h },
      })),
    );
  };

  return (
    <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
      <div className="flex">
        <aside className="sticky top-0 z-10 h-screen w-64 shrink-0 overflow-y-auto border-r border-outline-variant/30 bg-card">
          <IndexPalette />
        </aside>

        <div className="min-w-0 flex-1 p-6">
          <ResponsiveGridLayout
            className="layout"
            layouts={layouts}
            breakpoints={BREAKPOINTS}
            cols={COLS}
            rowHeight={30}
            margin={[16, 16]}
            containerPadding={[0, 0]}
            draggableHandle=".rgl-card-handle"
            draggableCancel="button, .rgl-no-drag"
            resizeHandles={['s', 'e', 'se']}
            onLayoutChange={handleLayoutChange}
            useCSSTransforms
          >
            {cards.map((card) => (
              <div key={card.id}>
                <ChartCard card={card} removable={cards.length > 1} />
              </div>
            ))}
          </ResponsiveGridLayout>

          <button
            onClick={addCard}
            className="mt-4 flex h-10 w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-outline-variant/50 bg-card text-[0.78rem] font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary-fixed/30 hover:text-primary"
          >
            <Plus className="h-4 w-4" />
            Add Comparison Chart
          </button>
        </div>
      </div>
    </DndContext>
  );
}
