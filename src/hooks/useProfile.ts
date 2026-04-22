import { useEffect, useState } from "react";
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
};

export const useProfile = () => {
  const { user } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let active = true;
    (async () => {
      const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
      if (active) {
        setProfile(data as Profile | null);
        setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [user]);

  const creditLimit = profile?.plan === "pro" ? 5000 : 100;
  return { profile, loading, creditLimit };
};