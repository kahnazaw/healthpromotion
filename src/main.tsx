import { createRoot } from "react-dom/client";
import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import "./index.css";
import App from "./app/App";

const convexUrl = import.meta.env.VITE_CONVEX_URL;

if (!convexUrl) {
  createRoot(document.getElementById("root")!).render(
    <div dir="rtl" style={{ padding: "2rem", fontFamily: "system-ui", maxWidth: 600, margin: "0 auto" }}>
      <h1>الموقع غير مكتمل الإعداد</h1>
      <p>لم يُربط الموقع بقاعدة البيانات بعد (VITE_CONVEX_URL).</p>
    </div>
  );
} else {
  const convex = new ConvexReactClient(convexUrl);

  // Intercept Convex errors and show user-friendly messages
  const originalConsoleError = console.error;
  console.error = (...args: any[]) => {
    // Check if this is a Convex error
    const errorMessage = args.join(' ');
    if (errorMessage.includes('[CONVEX') && errorMessage.includes('Server Error')) {
      // Extract just the actual error message
      const match = errorMessage.match(/Uncaught Error: (.+?)(?:\n|at handler)/);
      if (match) {
        // Show simplified error
        console.warn('⚠️ Error:', match[1]);
        return; // Don't show the full technical error
      }
    }
    // For non-Convex errors, use original console.error
    originalConsoleError.apply(console, args);
  };

  createRoot(document.getElementById("root")!).render(
    <ConvexAuthProvider client={convex}>
      <App />
    </ConvexAuthProvider>,
  );
}
