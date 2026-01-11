import { NavItem } from '@/types';

export const mainNavItems: NavItem[] = [
  {
    id: 'overview',
    label: 'Overview',
    icon: 'LayoutDashboard',
    href: '/dashboard',
  },
  {
    id: 'requirements',
    label: 'Requirements',
    icon: 'FileText',
    href: '/requirements',
  },
  {
    id: 'design',
    label: 'Design',
    icon: 'Palette',
    href: '/design',
  },
  {
    id: 'architecture',
    label: 'Architecture',
    icon: 'GitBranch',
    href: '/architecture',
  },
  {
    id: 'code',
    label: 'Code',
    icon: 'Code',
    href: '/code',
  },
  {
    id: 'decisions',
    label: 'Decisions',
    icon: 'CheckSquare',
    href: '/decisions',
  },
  {
    id: 'audit',
    label: 'Audit',
    icon: 'History',
    href: '/audit',
  },
];

export const phases = [
  { id: 'REQUIREMENTS', label: 'Requirements', color: 'blue' },
  { id: 'DESIGN', label: 'Design', color: 'purple' },
  { id: 'ARCHITECTURE', label: 'Architecture', color: 'orange' },
  { id: 'DEVELOPMENT', label: 'Development', color: 'green' },
  { id: 'TESTING', label: 'Testing', color: 'yellow' },
  { id: 'DEPLOYMENT', label: 'Deployment', color: 'red' },
] as const;
