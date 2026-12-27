import { SignOutButton } from "@/features/auth/SignOutButton";
import Logo from "@/shared/components/Logo";
import { X } from "lucide-react";
import { NAV_ITEMS, canSee, type NavItem, type PageId } from "./navigation";

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
  role: string;
  userName?: string;
}

const ROLE_LABELS: Record<string, string> = {
  super_admin: "مدير افتراضي",
  admin: "مدير",
};

export default function Sidebar({ open, onClose, currentPage, onNavigate, role, userName }: SidebarProps) {
  const items = NAV_ITEMS.filter((item) => canSee(item, role));
  const adminItems = items.filter((item) => item.visibleTo === "admin");

  const renderItem = (item: NavItem) => (
    <button
      key={item.id}
      onClick={() => onNavigate(item.id)}
      aria-current={currentPage === item.id ? "page" : undefined}
      className={`w-full text-start px-4 py-3 rounded-xl font-medium transition-all flex items-center gap-3 ${
        currentPage === item.id
          ? "bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-lg"
          : "text-gray-700 hover:bg-gray-100"
      }`}
    >
      <span className="text-xl">{item.icon}</span>
      <span>{item.label}</span>
    </button>
  );

  return (
    <>
      {open && <div className="fixed inset-0 bg-black bg-opacity-50 z-40 md:hidden" onClick={onClose} />}
      <aside
        className={`fixed md:static inset-y-0 right-0 w-64 bg-white border-l border-gray-200 flex flex-col z-50 transform transition-transform duration-300 ease-in-out ${
          open ? "translate-x-0" : "translate-x-full md:translate-x-0"
        }`}
      >
        <div className="p-6 border-b border-gray-200 relative">
          <button
            onClick={onClose}
            className="md:hidden absolute top-2 left-2 p-2 rounded-lg hover:bg-gray-100 transition-colors z-10"
            aria-label="إغلاق القائمة"
          >
            <X className="w-5 h-5 text-gray-700" />
          </button>
          <div className="flex items-center gap-3 mb-2">
            <Logo className="w-10 h-10 object-contain" />
            <h1 className="flex-1 text-start text-lg font-bold text-gray-900">
              دائرة صحة كركوك - قطاع كركوك الأول
            </h1>
          </div>
          <p className="text-xs text-gray-500 text-center mt-2">نظام إدارة الحملات الصحية</p>
        </div>

        <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
          {items.filter((item) => item.visibleTo !== "admin").map(renderItem)}
          {adminItems.length > 0 && (
            <>
              <p className="pt-4 pb-2 px-4 text-xs font-semibold text-gray-500">إدارة النظام</p>
              {adminItems.map(renderItem)}
            </>
          )}
        </nav>

        <div className="p-4 border-t border-gray-200">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-bold">
              {userName?.charAt(0) || "م"}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-gray-900 truncate text-start">{userName || "مستخدم"}</p>
              <p className="text-xs text-gray-500 truncate text-start">{ROLE_LABELS[role] ?? "مستخدم"}</p>
            </div>
          </div>
          <SignOutButton />
        </div>
      </aside>
    </>
  );
}
