'use client';

import { useDraggable } from '@dnd-kit/core';
import { Circle, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { type IndexDef } from './types';

// 드래그 팔레트 — feature 가 메트릭/디멘전 정의와 아이콘 맵을 주입한다.
// 드롭 페이로드는 { source: 'palette', index: IndexDef } (DragEnd 핸들러 계약).

export interface PaletteSectionDef {
  title: string;
  items: IndexDef[];
}

interface IndexPaletteProps {
  sections: PaletteSectionDef[];
  icons: Record<string, LucideIcon>;
  idPrefix?: string;
}

function PaletteChip({ index, icons, idPrefix }: { index: IndexDef; icons: Record<string, LucideIcon>; idPrefix: string }) {
  const Icon = icons[index.key] ?? Circle;
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `${idPrefix}-${index.key}`,
    data: { source: 'palette', index },
  });

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={cn(
        'flex h-9 w-full cursor-grab items-center justify-start gap-2 rounded-full border px-3 text-[0.75rem] font-medium transition-colors select-none',
        index.kind === 'metric'
          ? 'border-primary/30 bg-primary-fixed text-primary hover:bg-primary/10'
          : 'border-outline-variant/40 bg-surface-container-low text-foreground hover:bg-surface-container',
        isDragging && 'opacity-40',
      )}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate">{index.label}</span>
    </div>
  );
}

export function IndexPalette({ sections, icons, idPrefix = 'palette' }: IndexPaletteProps) {
  return (
    <div className="flex flex-col gap-6 p-4">
      {sections.map((section, i) => (
        <div key={section.title} className="contents">
          {i > 0 && <div className="h-px bg-outline-variant/30" />}
          <section className="flex flex-col gap-2">
            <span className="text-[0.62rem] font-semibold uppercase tracking-wider text-muted-foreground">
              {section.title}
            </span>
            <div className="flex flex-col gap-1.5">
              {section.items.map((idx) => (
                <PaletteChip key={idx.key} index={idx} icons={icons} idPrefix={idPrefix} />
              ))}
            </div>
          </section>
        </div>
      ))}
    </div>
  );
}
