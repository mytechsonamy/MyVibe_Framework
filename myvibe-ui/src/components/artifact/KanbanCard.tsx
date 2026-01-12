'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { GripVertical, Clock, User } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface KanbanTask {
  id: string;
  title: string;
  description?: string;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'FAILED' | 'BLOCKED';
  priority?: 'high' | 'medium' | 'low';
  estimatedHours?: number;
  actualHours?: number;
  assignedAgent?: string;
  epic?: string;
  dependencies?: string[];
}

interface KanbanCardProps {
  task: KanbanTask;
  onClick?: (task: KanbanTask) => void;
  isDragging?: boolean;
}

export function KanbanCard({ task, onClick, isDragging }: KanbanCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
  } = useSortable({ id: task.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const priorityConfig = {
    high: { color: 'bg-red-100 text-red-700 border-red-200', label: 'High' },
    medium: { color: 'bg-yellow-100 text-yellow-700 border-yellow-200', label: 'Medium' },
    low: { color: 'bg-green-100 text-green-700 border-green-200', label: 'Low' },
  };

  const statusConfig = {
    PENDING: { color: 'bg-gray-100 text-gray-700', label: 'Pending' },
    IN_PROGRESS: { color: 'bg-blue-100 text-blue-700', label: 'In Progress' },
    COMPLETED: { color: 'bg-green-100 text-green-700', label: 'Completed' },
    FAILED: { color: 'bg-red-100 text-red-700', label: 'Failed' },
    BLOCKED: { color: 'bg-orange-100 text-orange-700', label: 'Blocked' },
  };

  return (
    <div ref={setNodeRef} style={style}>
      <Card
        className={cn(
          'cursor-pointer hover:shadow-md transition-shadow',
          isDragging && 'opacity-50 shadow-lg'
        )}
        onClick={() => onClick?.(task)}
      >
        <CardContent className="p-3">
          <div className="flex items-start gap-2">
            {/* Drag Handle */}
            <button
              {...attributes}
              {...listeners}
              className="mt-1 text-gray-400 hover:text-gray-600 cursor-grab active:cursor-grabbing"
              onClick={(e) => e.stopPropagation()}
            >
              <GripVertical className="w-4 h-4" />
            </button>

            <div className="flex-1 min-w-0">
              {/* Title */}
              <h4 className="font-medium text-sm text-gray-900 truncate">{task.title}</h4>

              {/* Description */}
              {task.description && (
                <p className="text-xs text-gray-500 mt-1 line-clamp-2">{task.description}</p>
              )}

              {/* Badges */}
              <div className="flex flex-wrap gap-1 mt-2">
                {task.priority && (
                  <Badge variant="outline" className={cn('text-xs', priorityConfig[task.priority].color)}>
                    {priorityConfig[task.priority].label}
                  </Badge>
                )}
                {task.epic && (
                  <Badge variant="outline" className="text-xs bg-purple-50 text-purple-700">
                    {task.epic}
                  </Badge>
                )}
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between mt-2 text-xs text-gray-500">
                <div className="flex items-center gap-3">
                  {task.estimatedHours && (
                    <div className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {task.estimatedHours}h
                    </div>
                  )}
                  {task.assignedAgent && (
                    <div className="flex items-center gap-1">
                      <User className="w-3 h-3" />
                      {task.assignedAgent.replace('_', ' ')}
                    </div>
                  )}
                </div>
                {task.dependencies && task.dependencies.length > 0 && (
                  <span className="text-orange-500">
                    {task.dependencies.length} dep{task.dependencies.length > 1 ? 's' : ''}
                  </span>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// Placeholder card shown during drag
export function KanbanCardPlaceholder() {
  return (
    <Card className="border-dashed border-2 border-gray-300 bg-gray-50">
      <CardContent className="p-3 h-20 flex items-center justify-center">
        <span className="text-gray-400 text-sm">Drop here</span>
      </CardContent>
    </Card>
  );
}
