"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, rectSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Icon } from "@/components/Icon";
import { reorderCategoriesAction } from "@/app/admin/templates/actions";

export type SortableCategory = { id: number; name: string; colour: string; templateId: number; fieldCount: number; stepCount: number };

function Row({ c }: { c: SortableCategory }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: c.id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.6 : 1 }}
      className="group/item relative flex items-center gap-1 rounded-2xl border border-rule bg-paper-2 pe-3 transition-colors hover:border-accent/50 hover:bg-accent-soft/40"
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Move ${c.name}`}
        className="relative z-10 flex h-16 w-9 shrink-0 cursor-grab touch-none items-center justify-center text-muted/60 hover:text-ink active:cursor-grabbing"
      >
        <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden>
          <circle cx="7" cy="5" r="1.6" /><circle cx="13" cy="5" r="1.6" />
          <circle cx="7" cy="10" r="1.6" /><circle cx="13" cy="10" r="1.6" />
          <circle cx="7" cy="15" r="1.6" /><circle cx="13" cy="15" r="1.6" />
        </svg>
      </button>
      <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-base font-semibold text-white" style={{ background: c.colour }}>
        {c.name.trim().charAt(0).toUpperCase() || "?"}
      </span>
      <div className="min-w-0 flex-1 py-2.5 ps-2">
        <Link href={`/admin/templates/${c.templateId}`} className="block break-words text-base font-medium leading-tight after:absolute after:inset-0 after:rounded-2xl">
          {c.name}
        </Link>
        <p className="mt-0.5 text-sm text-muted">
          {c.fieldCount} field{c.fieldCount === 1 ? "" : "s"} · {c.stepCount === 0 ? <span className="text-bad">no steps</span> : `${c.stepCount} step${c.stepCount === 1 ? "" : "s"}`}
        </p>
      </div>
      <Icon name="arrow" className="h-4 w-4 shrink-0 text-muted transition-transform group-hover/item:translate-x-0.5" />
    </li>
  );
}

/** The categories of one group; drag the dots to change their order (saved at once). */
export function SortableCategories({ parentId, items }: { parentId: number; items: SortableCategory[] }) {
  const [list, setList] = useState(items);
  const [, start] = useTransition();
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = list.findIndex((c) => c.id === active.id);
    const to = list.findIndex((c) => c.id === over.id);
    const next = arrayMove(list, from, to);
    setList(next);
    start(() => {
      void reorderCategoriesAction(parentId, next.map((c) => c.id));
    });
  }

  return (
    <DndContext id={`cats-${parentId}`} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={list.map((c) => c.id)} strategy={rectSortingStrategy}>
        <ul className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
          {list.map((c) => (
            <Row key={c.id} c={c} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}
