'use client';

import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { KanbanCard, KanbanTask } from './KanbanCard';
import { cn } from '@/lib/utils';

interface KanbanColumnProps {
  id: string;
  title: string;
  tasks: KanbanTask[];
  color: string;
  icon?: React.ReactNode;
  onTaskClick?: (task: KanbanTask) => void;
}

export function KanbanColumn({
  id,
  title,
  tasks,
  color,
  icon,
  onTaskClick,
}: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <Card
      ref={setNodeRef}
      className={cn(
        'flex flex-col h-full min-h-[500px] transition-colors',
        isOver && 'bg-gray-50 ring-2 ring-blue-300'
      )}
    >
      <CardHeader className={cn('py-3 px-4 border-b-2', color)}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {icon}
            <CardTitle className="text-sm font-semibold">{title}</CardTitle>
          </div>
          <Badge variant="secondary" className="rounded-full">
            {tasks.length}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="flex-1 p-2 overflow-y-auto">
        <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-2">
            {tasks.map((task) => (
              <KanbanCard
                key={task.id}
                task={task}
                onClick={onTaskClick}
              />
            ))}
            {tasks.length === 0 && (
              <div className="py-8 text-center text-gray-400 text-sm">
                No tasks
              </div>
            )}
          </div>
        </SortableContext>
      </CardContent>
    </Card>
  );
}
