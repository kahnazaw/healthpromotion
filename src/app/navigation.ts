export type PageId =
  | "landing" | "dashboard" | "campaigns" | "activities" | "centers"
  | "posters" | "gallery" | "daily" | "weekly" | "stats"
  | "review" | "manager" | "users" | "topics" | "reports";

export interface NavItem {
  id: PageId;
  label: string;
  /** Header title, when it differs from the menu label. */
  title?: string;
  icon: string;
  visibleTo: "all" | "user" | "admin";
}

/** Single source for the side menu and the page titles. */
export const NAV_ITEMS: NavItem[] = [
  { id: "landing", label: "الصفحة الرئيسية", icon: "🏠", visibleTo: "all" },
  { id: "dashboard", label: "لوحة التحكم", icon: "📊", visibleTo: "all" },
  { id: "campaigns", label: "الحملات الصحية", icon: "📢", visibleTo: "all" },
  { id: "activities", label: "الأنشطة", icon: "🎯", visibleTo: "all" },
  { id: "centers", label: "المراكز الصحية", icon: "🏥", visibleTo: "all" },
  { id: "posters", label: "البوسترات التوعوية", icon: "🎨", visibleTo: "all" },
  { id: "gallery", label: "معرض البوسترات", title: "معرض البوسترات المميزة", icon: "⭐", visibleTo: "all" },
  { id: "daily", label: "الإحصائية اليومية", title: "الإحصائيات اليومية", icon: "📝", visibleTo: "user" },
  { id: "weekly", label: "الإحصائيات الأسبوعية", icon: "📅", visibleTo: "all" },
  { id: "stats", label: "الإحصائيات الشهرية", icon: "📋", visibleTo: "all" },
  { id: "reports", label: "التقارير", icon: "📈", visibleTo: "all" },
  { id: "review", label: "مراجعة الإحصائيات", icon: "✅", visibleTo: "admin" },
  { id: "manager", label: "لوحة تحكم المدير", icon: "👨‍💼", visibleTo: "admin" },
  { id: "users", label: "إدارة المستخدمين", icon: "👥", visibleTo: "admin" },
  { id: "topics", label: "إدارة التصنيفات والمواضيع", icon: "🗂️", visibleTo: "admin" },
];

export const isAdminRole = (role: string) => role === "admin" || role === "super_admin";

export function canSee(item: NavItem, role: string) {
  if (item.visibleTo === "all") return true;
  return item.visibleTo === "admin" ? isAdminRole(role) : role === "user";
}

export function pageTitle(page: PageId) {
  const item = NAV_ITEMS.find((i) => i.id === page);
  return item?.title ?? item?.label ?? "";
}
