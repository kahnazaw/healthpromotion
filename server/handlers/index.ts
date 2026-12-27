import { monthlyStats, weeklyStats } from "./periodStats";
import { posterFeatures, posterRatings, posters } from "./posters";
import { managerAnalytics, stats } from "./reports";
import { statCategories, statTopics } from "./topics";
import { notifications, userManagement } from "./users";
import { activities, campaigns, dashboard, healthCenters } from "./work";

export const handlers = {
  activities, campaigns, dashboard, healthCenters, managerAnalytics, monthlyStats, notifications, posterFeatures,
  posterRatings, posters, statCategories, statTopics, stats, userManagement, weeklyStats,
};
export type Handlers = typeof handlers;
