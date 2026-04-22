import { useQuery, useQueryClient } from "@tanstack/react-query";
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
};

export const useProfile = () => {
  const { user, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const queryKey = ["profile", user?.id];

  const { data: profile, isLoading, refetch } = useQuery({
    queryKey,
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user!.id)
        .maybeSingle();

      if (error) {
        throw error;
      }

      return data as Profile | null;
    },
  });

  const setProfile = (next: Profile | null | ((current: Profile | null) => Profile | null)) => {
    queryClient.setQueryData<Profile | null>(queryKey, (current) =>
      typeof next === "function"
        ? (next as (current: Profile | null) => Profile | null)(current ?? null)
        : next,
    );
  };

  const creditLimit = profile?.plan === "pro" ? 5000 : 100;

  return {
    profile: profile ?? null,
    loading: authLoading || (Boolean(user) && isLoading),
    creditLimit,
    refreshProfile: refetch,
    setProfile,
  };
};