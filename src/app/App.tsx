import { Menu } from "lucide-react";
import { Suspense, useState } from "react";
import { Toaster } from "sonner";
import UserRegistration from "@/features/admin/UserRegistration";
import ResetPassword from "@/features/auth/ResetPassword";
import { SignInForm } from "@/features/auth/SignInForm";
import { api, useAuth, useQuery } from "@/lib/api";
import Logo from "@/shared/components/Logo";
import NotificationBell from "@/shared/components/NotificationBell";
import { pageTitle, type PageId } from "./navigation";
import { PAGES } from "./pages";
import Sidebar from "./Sidebar";

function Loading({ fullScreen = false }: { fullScreen?: boolean }) {
  return (
    <div className={`flex items-center justify-center ${fullScreen ? "min-h-screen" : "py-24"}`}>
      <div className="text-center">
        <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-gray-600">جاري التحميل...</p>
      </div>
    </div>
  );
}

function Workspace({ userName }: { userName: string }) {
  // Checked again regularly, so that an approval shows without reloading the page
  const profile = useQuery(api.userManagement.getCurrentUserProfile, {}, { refetchInterval: 30_000 });
  const [currentPage, setCurrentPage] = useState<PageId>("landing");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (profile === undefined) return <Loading fullScreen />;
  if (!profile || profile.status !== "approved") return <UserRegistration />;

  const navigate = (page: PageId) => {
    setCurrentPage(page);
    setSidebarOpen(false);
  };
  const Page = PAGES[currentPage];

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        currentPage={currentPage}
        onNavigate={navigate}
        role={profile.role}
        userName={userName}
      />
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        <header className="bg-white border-b border-gray-200 px-4 sm:px-6 md:px-8 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="md:hidden p-2 rounded-lg hover:bg-gray-100 transition-colors"
              aria-label="فتح القائمة"
            >
              <Menu className="w-6 h-6 text-gray-700" />
            </button>
            <Logo className="w-8 h-8 object-contain md:hidden" />
            <h2 className="text-lg md:text-2xl font-bold text-gray-900 text-start">{pageTitle(currentPage)}</h2>
          </div>
          <NotificationBell />
        </header>
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8">
          <Suspense fallback={<Loading />}>
            <Page onNavigate={navigate} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const { user, isLoading } = useAuth();
  // The token sits after "#", so it never reaches server logs
  const [resetToken, setResetToken] = useState(() => new URLSearchParams(location.hash.slice(1)).get("reset"));
  const leaveReset = () => {
    history.replaceState(null, "", location.pathname);
    setResetToken(null);
  };
  return (
    <main className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      <Toaster position="top-center" richColors />
      {resetToken ? <ResetPassword token={resetToken} onDone={leaveReset} /> : isLoading ? <Loading fullScreen /> : user ? <Workspace userName={user.name} /> : <SignInForm />}
    </main>
  );
}
