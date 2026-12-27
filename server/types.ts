export type Id<_Table extends string> = string;

interface Doc { _id: string; _creationTime: number }

export type Role = "super_admin" | "admin" | "user";
export interface User { _id: string; name: string; email: string }
export interface UserProfile extends Doc {
  userId: string; role: Role; healthCenterName: string; phone?: string;
  status: "pending" | "approved" | "rejected";
  approvedBy?: string; approvedAt?: number; rejectionReason?: string;
}
export interface HealthCenter extends Doc { name: string; location: string; phone: string; isActive: boolean }
export interface Campaign extends Doc {
  title: string; description: string; startDate: number; endDate: number; healthCenterId: string;
  targetAudience: string; status: "planned" | "active" | "completed"; createdBy: string;
}
export interface Activity extends Doc {
  campaignId?: string; activityType: string; date: number; location: string;
  attendees: number; notes?: string; createdBy: string;
}
export interface Poster extends Doc {
  title: string; description: string; prompt: string; campaignId?: string; createdBy: string;
  isPinned: boolean; rating?: number; ratingCount: number; imageUrl: string;
}
export interface Notification extends Doc {
  userId: string; title: string; message: string; type: string; isRead: boolean; link?: string;
}
export type StatsStatus = "draft" | "submitted" | "approved" | "rejected";
export interface PeriodStats extends Doc {
  year: number; healthCenterId: string; data: string; createdBy: string; status: StatsStatus;
  submittedAt?: number; reviewedBy?: string; reviewedAt?: number; reviewNotes?: string;
}
export interface MonthlyStats extends PeriodStats { month: number }
export interface WeeklyStats extends PeriodStats { week: number }
export interface StatCategory extends Doc {
  name: string; nameAr: string; order: number; isActive: boolean; description?: string; createdBy?: string;
}
export interface StatTopic extends StatCategory { categoryId: string }
export interface SubItem { individualMeetings: number; lectures: number; seminars: number; healthEvents: number }
export type DailyData = Record<string, SubItem>;
export interface DailyReport extends Doc {
  healthCenterId: string; submissionDate: number; createdBy: string;
  status: "draft" | "submitted"; submittedAt?: number; data: DailyData;
}
