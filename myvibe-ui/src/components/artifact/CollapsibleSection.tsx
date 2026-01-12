'use client';

import { useState, ReactNode } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface CollapsibleSectionProps {
  title: string;
  icon?: ReactNode;
  badge?: {
    text: string;
    variant?: 'default' | 'secondary' | 'destructive' | 'outline';
    className?: string;
  };
  badges?: Array<{
    text: string;
    variant?: 'default' | 'secondary' | 'destructive' | 'outline';
    className?: string;
  }>;
  defaultOpen?: boolean;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  headerClassName?: string;
  level?: number;
  itemCount?: number;
}

export function CollapsibleSection({
  title,
  icon,
  badge,
  badges,
  defaultOpen = true,
  actions,
  children,
  className,
  headerClassName,
  level = 1,
  itemCount,
}: CollapsibleSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  const allBadges = badges || (badge ? [badge] : []);

  // Determine styling based on level
  const levelStyles = {
    1: 'border-l-4 border-l-blue-500',
    2: 'border-l-4 border-l-purple-400',
    3: 'border-l-2 border-l-gray-300',
  };

  return (
    <Card className={cn(levelStyles[level as keyof typeof levelStyles] || '', className)}>
      <CardHeader
        className={cn(
          'cursor-pointer hover:bg-gray-50 transition-colors py-3 px-4',
          headerClassName
        )}
        onClick={() => setIsOpen(!isOpen)}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {isOpen ? (
              <ChevronDown className="w-4 h-4 text-gray-500 flex-shrink-0" />
            ) : (
              <ChevronRight className="w-4 h-4 text-gray-500 flex-shrink-0" />
            )}
            {icon && <span className="flex-shrink-0">{icon}</span>}
            <CardTitle className="text-base font-medium truncate">{title}</CardTitle>
            {itemCount !== undefined && (
              <span className="text-sm text-gray-500">({itemCount})</span>
            )}
            <div className="flex gap-1 flex-shrink-0">
              {allBadges.map((b, i) => (
                <Badge
                  key={i}
                  variant={b.variant || 'secondary'}
                  className={cn('text-xs', b.className)}
                >
                  {b.text}
                </Badge>
              ))}
            </div>
          </div>
          {actions && (
            <div
              className="flex-shrink-0 ml-2"
              onClick={(e) => e.stopPropagation()}
            >
              {actions}
            </div>
          )}
        </div>
      </CardHeader>
      <div
        className={cn(
          'overflow-hidden transition-all duration-200',
          isOpen ? 'max-h-[5000px] opacity-100' : 'max-h-0 opacity-0'
        )}
      >
        <CardContent className="pt-0 pb-4 px-4">{children}</CardContent>
      </div>
    </Card>
  );
}

// Priority badge helper
export function getPriorityBadge(priority?: 'high' | 'medium' | 'low') {
  if (!priority) return null;

  const config = {
    high: { text: 'HIGH', className: 'bg-red-100 text-red-700 border-red-200' },
    medium: { text: 'MEDIUM', className: 'bg-yellow-100 text-yellow-700 border-yellow-200' },
    low: { text: 'LOW', className: 'bg-green-100 text-green-700 border-green-200' },
  };

  return config[priority];
}

// Status badge helper
export function getStatusBadge(status?: string) {
  if (!status) return null;

  const config: Record<string, { text: string; className: string }> = {
    PENDING: { text: 'Pending', className: 'bg-gray-100 text-gray-700' },
    IN_PROGRESS: { text: 'In Progress', className: 'bg-blue-100 text-blue-700' },
    COMPLETED: { text: 'Completed', className: 'bg-green-100 text-green-700' },
    DONE: { text: 'Done', className: 'bg-green-100 text-green-700' },
    TODO: { text: 'To Do', className: 'bg-gray-100 text-gray-700' },
    WIP: { text: 'WIP', className: 'bg-blue-100 text-blue-700' },
    BLOCKED: { text: 'Blocked', className: 'bg-red-100 text-red-700' },
  };

  return config[status.toUpperCase()] || { text: status, className: 'bg-gray-100 text-gray-700' };
}
