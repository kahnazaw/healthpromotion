import { lazy, type ComponentType } from "react";
import type { PageId } from "./navigation";

export interface PageProps {
  onNavigate?: (page: PageId) => void;
}

/** Pages load on demand, so the first visit does not download Excel, PDF and charts. */
export const PAGES: Record<PageId, ComponentType<PageProps>> = {
  landing: lazy(() => import("@/shared/components/LandingPage")),
  dashboard: lazy(() => import("@/features/dashboard/Dashboard")),
  campaigns: lazy(() => import("@/features/campaigns/Campaigns")),
  activities: lazy(() => import("@/features/activities/Activities")),
  centers: lazy(() => import("@/features/health-centers/HealthCenters")),
  posters: lazy(() => import("@/features/posters/Posters")),
  gallery: lazy(() => import("@/features/posters/PosterGallery")),
  daily: lazy(() => import("@/features/statistics/DailyStatsForm")),
  weekly: lazy(() => import("@/features/statistics/WeeklyStats")),
  stats: lazy(() => import("@/features/statistics/MonthlyStats")),
  review: lazy(() => import("@/features/statistics/ManagerReview")),
  manager: lazy(() => import("@/features/dashboard/ManagerDashboard")),
  users: lazy(() => import("@/features/admin/UserManagement")),
  topics: lazy(() => import("@/features/statistics/ManageTopics")),
  reports: lazy(() => import("@/features/reports/Reports")),
};
