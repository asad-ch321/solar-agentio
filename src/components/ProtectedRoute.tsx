import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useProfile } from "@/hooks/useProfile";
import { Loader2 } from "lucide-react";

export const ProtectedRoute = ({
  children,
  requireOnboarding = true,
}: {
  children: React.ReactNode;
  requireOnboarding?: boolean;
}) => {
  const { user, loading } = useAuth();
  const { profile, loading: profileLoading } = useProfile();
  const location = useLocation();
  const localFlag = user
    ? typeof window !== "undefined" &&
      window.localStorage.getItem(`onboarding_completed_${user.id}`) === "true"
    : false;
  const onboardingCompleted =
    Boolean(profile?.onboarding_completed || profile?.onboarded_at) || localFlag;

  // Persist DB truth into localStorage so subsequent loads never flash onboarding
  if (user && (profile?.onboarding_completed || profile?.onboarded_at) && !localFlag) {
    try {
      window.localStorage.setItem(`onboarding_completed_${user.id}`, "true");
    } catch {
      // ignore
    }
  }

  // Block render until we know auth + profile status (prevents onboarding flash)
  if (loading || (user && profileLoading && !localFlag)) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) return <Navigate to="/auth" replace />;

  // If user already completed onboarding, skip welcome/onboarding pages
  if (
    !requireOnboarding &&
    onboardingCompleted &&
    (location.pathname === "/onboarding" || location.pathname === "/welcome")
  ) {
    return <Navigate to="/dashboard" replace />;
  }

  if (
    requireOnboarding &&
    !onboardingCompleted &&
    profile &&
    location.pathname !== "/onboarding" &&
    location.pathname !== "/welcome"
  ) {
    return <Navigate to="/welcome" replace />;
  }

  return <>{children}</>;
};