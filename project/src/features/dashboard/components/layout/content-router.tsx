'use client';

import { useDashboardStore } from '../../hooks/use-dashboard-store';
import { SIDEBAR_LABELS } from '../../constants/nav';
import { OverviewPage }      from '../overview/overview-page';
import { MaintQualityPage }  from '@/features/maint-quality/components/maint-quality-page';
import { PlaceholderPage }   from '../placeholder/placeholder-page';
import { WorkloadPage }      from '@/features/workload-dashboard/components/workload-page';
import { BusinessTripsDashboard } from '@/features/business-trips/components/dashboard/business-trips-dashboard';

export function ContentRouter() {
  const { activeSubTab, activeSidebarItem } = useDashboardStore();

  if (activeSubTab === 'live') {
    return <PlaceholderPage name="Live Monitoring" />;
  }
  if (activeSubTab === 'forecast') {
    return <PlaceholderPage name="Forecast" />;
  }

  if (activeSidebarItem === 'overview') {
    return <OverviewPage />;
  }
  if (activeSidebarItem === 'maint-quality') {
    return <MaintQualityPage />;
  }
  if (activeSidebarItem === 'workload') {
    return <WorkloadPage />;
  }
  if (activeSidebarItem === 'business-trips') {
    return <BusinessTripsDashboard />;
  }

  return <PlaceholderPage name={SIDEBAR_LABELS[activeSidebarItem]} />;
}
