import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export type Profile = {
  id: string;
  email: string;
  plan: string;
  credits_used: number;
  trial_start_date: string | null;
  created_at: string;
  full_name: string | null;
  phone: string | null;
  location: string | null;
  business_name: string | null;
  business_type: string | null;
  website_url: string | null;
  heard_from: string | null;
  onboarded_at: string | null;
  onboarding_completed: boolean;
  job_title: string | null;
  country: string | null;
  team_size: string | null;
};

export const useProfile = () => {
  const { user, loading: authLoading } = useAuth();
  const [profile, setProfileState] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    if (!user) {
      setProfileState(null);
      setLoading(false);
      return null;
    }

    setLoading(true);
    const { data, error } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();

    if (error) {
      console.error("Failed to load profile", error);
      setProfileState(null);
      setLoading(false);
      return null;
    }

    const nextProfile = data as Profile | null;
    setProfileState(nextProfile);
    setLoading(false);
    return nextProfile;
  }, [user]);

  useEffect(() => {
    if (authLoading) return;
    void refreshProfile();
  }, [authLoading, refreshProfile]);

  const setProfile = (next: Profile | null | ((current: Profile | null) => Profile | null)) => {
    setProfileState((current) =>
      typeof next === "function"
        ? (next as (current: Profile | null) => Profile | null)(current)
        : next,
    );
  };

  const creditLimit = profile?.plan === "pro" ? 5000 : 100;

  return {
    profile: profile ?? null,
    loading: authLoading || loading,
    creditLimit,
    refreshProfile,
    setProfile,
  };
};