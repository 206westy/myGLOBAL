import { LayoutDashboard, Workflow, Target } from 'lucide-react';
import { type LucideIcon } from 'lucide-react';

export interface LandingCardData {
  id: string;
  title: string;
  subtitle: string;
  tags: string[];
  icon: LucideIcon;
  href: string;
}

export const LANDING_CARDS: LandingCardData[] = [
  {
    id: 'dashboard',
    title: 'Dashboard',
    subtitle: 'Real-time KPI, equipment status, and predictive analytics',
    tags: ['mySITE', 'mySERVICE', 'mySUPPORT'],
    icon: LayoutDashboard,
    href: '/dashboard',
  },
  {
    id: 'workspace',
    title: 'Workspace',
    subtitle: 'Automation agents that handle routine operational tasks',
    tags: ['Agents', 'myJOBS', 'myVOC', 'myWORKS'],
    icon: Workflow,
    href: '/workspace',
  },
  {
    id: 'strategy',
    title: 'Strategy',
    subtitle: 'CIP planning, kanban boards, and project timelines',
    tags: ['myATHENA'],
    icon: Target,
    href: '/strategy',
  },
];
