import { useAuth } from "@/lib/api";
import { toast } from "sonner";

export function SignOutButton() {
  const { signOut } = useAuth();
  return (
    <button
      className="px-4 py-2 rounded-lg font-medium text-red-600 bg-red-50 border border-red-200 hover:bg-red-100 transition"
      onClick={() => void signOut().catch((error: Error) => toast.error(error.message))}
    >
      تسجيل الخروج
    </button>
  );
}
