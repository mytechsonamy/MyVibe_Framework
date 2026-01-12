'use client';

import { useState, useMemo, useCallback } from 'react';
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragEndEvent,
  DragOverEvent,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates, arrayMove } from '@dnd-kit/sortable';
import { KanbanColumn } from './KanbanColumn';
import { KanbanCard, KanbanTask } from './KanbanCard';
import { Clock, Play, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';

type TaskStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'BLOCKED';

interface KanbanBoardProps {
  tasks: KanbanTask[];
  onTaskMove?: (taskId: string, newStatus: TaskStatus) => void;
  onTaskClick?: (task: KanbanTask) => void;
}

interface ColumnConfig {
  id: TaskStatus;
  title: string;
  color: string;
  icon: React.ReactNode;
}

const COLUMNS: ColumnConfig[] = [
  {
    id: 'PENDING',
    title: 'Pending',
    color: 'border-gray-400',
    icon: <Clock className="w-4 h-4 text-gray-500" />,
  },
  {
    id: 'IN_PROGRESS',
    title: 'In Progress',
    color: 'border-blue-500',
    icon: <Play className="w-4 h-4 text-blue-500" />,
  },
  {
    id: 'COMPLETED',
    title: 'Completed',
    color: 'border-green-500',
    icon: <CheckCircle2 className="w-4 h-4 text-green-500" />,
  },
  {
    id: 'BLOCKED',
    title: 'Blocked',
    color: 'border-orange-500',
    icon: <AlertTriangle className="w-4 h-4 text-orange-500" />,
  },
  {
    id: 'FAILED',
    title: 'Failed',
    color: 'border-red-500',
    icon: <XCircle className="w-4 h-4 text-red-500" />,
  },
];

export function KanbanBoard({ tasks: initialTasks, onTaskMove, onTaskClick }: KanbanBoardProps) {
  const [tasks, setTasks] = useState<KanbanTask[]>(initialTasks);
  const [activeTask, setActiveTask] = useState<KanbanTask | null>(null);

  // Update tasks when props change
  useMemo(() => {
    setTasks(initialTasks);
  }, [initialTasks]);

  // Group tasks by status
  const tasksByStatus = useMemo(() => {
    const grouped: Record<TaskStatus, KanbanTask[]> = {
      PENDING: [],
      IN_PROGRESS: [],
      COMPLETED: [],
      FAILED: [],
      BLOCKED: [],
    };

    tasks.forEach((task) => {
      if (grouped[task.status]) {
        grouped[task.status].push(task);
      }
    });

    return grouped;
  }, [tasks]);

  // Sensors for drag detection
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8, // 8px movement before drag starts
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Find which column a task belongs to
  const findContainer = (id: string): TaskStatus | null => {
    // Check if id is a column id
    if (COLUMNS.some((col) => col.id === id)) {
      return id as TaskStatus;
    }

    // Find which column contains this task
    for (const status of Object.keys(tasksByStatus) as TaskStatus[]) {
      if (tasksByStatus[status].some((task) => task.id === id)) {
        return status;
      }
    }

    return null;
  };

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const { active } = event;
    const task = tasks.find((t) => t.id === active.id);
    if (task) {
      setActiveTask(task);
    }
  }, [tasks]);

  const handleDragOver = useCallback((event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    const activeContainer = findContainer(activeId);
    const overContainer = findContainer(overId);

    if (!activeContainer || !overContainer || activeContainer === overContainer) {
      return;
    }

    // Move task to new column
    setTasks((prev) => {
      const activeIndex = prev.findIndex((t) => t.id === activeId);
      if (activeIndex === -1) return prev;

      const updated = [...prev];
      updated[activeIndex] = {
        ...updated[activeIndex],
        status: overContainer,
      };

      return updated;
    });
  }, []);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    setActiveTask(null);

    if (!over) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    const activeContainer = findContainer(activeId);
    const overContainer = findContainer(overId);

    if (!activeContainer || !overContainer) return;

    // If moved to a different column, notify parent
    const task = tasks.find((t) => t.id === activeId);
    if (task && task.status !== overContainer) {
      onTaskMove?.(activeId, overContainer);
    }

    // Handle reordering within the same column
    if (activeContainer === overContainer && activeId !== overId) {
      const activeIndex = tasksByStatus[activeContainer].findIndex((t) => t.id === activeId);
      const overIndex = tasksByStatus[overContainer].findIndex((t) => t.id === overId);

      if (activeIndex !== -1 && overIndex !== -1) {
        setTasks((prev) => {
          const columnTasks = prev.filter((t) => t.status === activeContainer);
          const otherTasks = prev.filter((t) => t.status !== activeContainer);
          const reordered = arrayMove(columnTasks, activeIndex, overIndex);
          return [...otherTasks, ...reordered];
        });
      }
    }
  }, [tasks, tasksByStatus, onTaskMove]);

  // Filter columns to only show those with tasks or essential ones
  const visibleColumns = useMemo(() => {
    return COLUMNS.filter((col) => {
      // Always show Pending, In Progress, and Completed
      if (['PENDING', 'IN_PROGRESS', 'COMPLETED'].includes(col.id)) {
        return true;
      }
      // Only show Blocked/Failed if there are tasks in those columns
      return tasksByStatus[col.id].length > 0;
    });
  }, [tasksByStatus]);

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-4 overflow-x-auto pb-4">
        {visibleColumns.map((column) => (
          <div key={column.id} className="flex-1 min-w-[280px] max-w-[350px]">
            <KanbanColumn
              id={column.id}
              title={column.title}
              tasks={tasksByStatus[column.id]}
              color={column.color}
              icon={column.icon}
              onTaskClick={onTaskClick}
            />
          </div>
        ))}
      </div>

      {/* Drag Overlay */}
      <DragOverlay>
        {activeTask ? (
          <div className="rotate-2 scale-105">
            <KanbanCard task={activeTask} isDragging />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

// Export column config for use elsewhere
export { COLUMNS };
export type { TaskStatus };
