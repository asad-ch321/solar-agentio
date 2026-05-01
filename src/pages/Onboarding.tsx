import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bot, Loader2, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import type { TablesUpdate } from "@/integrations/supabase/types";
import { useProfile } from "@/hooks/useProfile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";

const BUSINESS_TYPES = [
  "E-commerce",
  "Restaurant",
  "Healthcare",
  "Education",
  "Real Estate",
  "Agency",
  "Other",
];

const HEARD_FROM = ["Google", "Facebook", "Friend", "LinkedIn", "Other"];

const TEAM_SIZES = ["1-5", "6-20", "21-50", "50+"];

const COUNTRIES = [
  "United States",
  "United Kingdom",
  "Canada",
  "Australia",
  "Germany",
  "France",
  "Spain",
  "Italy",
  "Netherlands",
  "India",
  "Pakistan",
  "United Arab Emirates",
  "Saudi Arabia",
  "Singapore",
  "Japan",
  "Brazil",
  "Mexico",
  "South Africa",
  "Other",
];

const Onboarding = () => {
  const { user } = useAuth();
  const { profile, loading, refreshProfile, setProfile } = useProfile();
  const navigate = useNavigate();

  const [step, setStep] = useState<1 | 2>(1);

  // Step 1
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [country, setCountry] = useState("");
  const [heardFrom, setHeardFrom] = useState("");

  // Step 2
  const [businessName, setBusinessName] = useState("");
  const [businessType, setBusinessType] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [teamSize, setTeamSize] = useState("");

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && (profile?.onboarding_completed || profile?.onboarded_at)) {
      navigate("/dashboard", { replace: true });
    }
  }, [loading, profile, navigate]);

  const validateStep1 = () => {
    if (!fullName.trim()) return "Full name is required";
    if (!phone.trim()) return "Phone number is required";
    if (!jobTitle.trim()) return "Job title is required";
    if (!country) return "Please select your country";
    if (!heardFrom) return "Please tell us how you heard about us";
    return null;
  };

  const validateStep2 = () => {
    if (!businessName.trim()) return "Business name is required";
    if (!businessType) return "Please select a business type";
    if (!teamSize) return "Please select your team size";
    return null;
  };

  const handleNext = (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateStep1();
    if (err) {
      toast.error(err);
      return;
    }
    setStep(2);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const err = validateStep2();
    if (err) {
      toast.error(err);
      return;
    }
    setSubmitting(true);
    const completedAt = new Date().toISOString();
    const payload: TablesUpdate<"profiles"> & { onboarding_completed: boolean } = {
      full_name: fullName.trim(),
      phone: phone.trim(),
      job_title: jobTitle.trim(),
      country,
      heard_from: heardFrom,
      business_name: businessName.trim(),
      business_type: businessType,
      team_size: teamSize,
      onboarded_at: completedAt,
      onboarding_completed: true,
    };
    if (websiteUrl.trim()) payload.website_url = websiteUrl.trim();

    const { error } = await supabase
      .from("profiles")
      .update(payload as never)
      .eq("id", user.id);

    if (error) {
      setSubmitting(false);
      toast.error(error.message);
      return;
    }

    setProfile((current) => (current ? { ...current, ...payload } : current));
    try {
      window.localStorage.setItem(`onboarding_completed_${user.id}`, "true");
    } catch {
      // ignore
    }
    await refreshProfile();
    setSubmitting(false);
    toast.success("Welcome aboard!");
    navigate("/dashboard", { replace: true });
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-secondary/30 py-10">
      <div className="container max-w-2xl">
        <div className="mb-6 flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-gradient-hero">
            <Bot className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="font-display text-lg font-bold">SolarChatbot AI</span>
        </div>

        <div className="rounded-2xl border border-border bg-card p-8 shadow-sm">
          <div className="mb-6">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Step {step} of 2 — {step === 1 ? "Personal profile" : "Business info"}
            </p>
            <Progress value={step === 1 ? 50 : 100} className="mt-2 h-2" />
          </div>

          {step === 1 ? (
            <>
              <h1 className="font-display text-2xl font-bold">Tell us about you</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                We'll use this to personalize your experience.
              </p>

              <form onSubmit={handleNext} className="mt-6 grid gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="full_name">Full name *</Label>
                  <Input
                    id="full_name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Jane Doe"
                    maxLength={100}
                    required
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="phone">Phone number *</Label>
                  <Input
                    id="phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 555 000 1234"
                    maxLength={30}
                    required
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="job_title">Job title / Role *</Label>
                  <Input
                    id="job_title"
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="Founder, Marketing Manager, etc."
                    maxLength={100}
                    required
                  />
                </div>

                <div className="grid gap-2">
                  <Label>Country *</Label>
                  <Select value={country} onValueChange={setCountry}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select your country" />
                    </SelectTrigger>
                    <SelectContent>
                      {COUNTRIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid gap-2">
                  <Label>How did you hear about us? *</Label>
                  <Select value={heardFrom} onValueChange={setHeardFrom}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select an option" />
                    </SelectTrigger>
                    <SelectContent>
                      {HEARD_FROM.map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="mt-2 flex items-center justify-end gap-3">
                  <Button type="submit">Continue</Button>
                </div>
              </form>
            </>
          ) : (
            <>
              <h1 className="font-display text-2xl font-bold">About your business</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                A few details to help us tailor your workspace.
              </p>

              <form onSubmit={handleSubmit} className="mt-6 grid gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="business_name">Company / Business name *</Label>
                  <Input
                    id="business_name"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Acme Inc."
                    maxLength={100}
                    required
                  />
                </div>

                <div className="grid gap-2">
                  <Label>Business industry / Type *</Label>
                  <Select value={businessType} onValueChange={setBusinessType}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select an industry" />
                    </SelectTrigger>
                    <SelectContent>
                      {BUSINESS_TYPES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="website_url">Business website URL</Label>
                  <Input
                    id="website_url"
                    type="url"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="https://yourbusiness.com"
                    maxLength={255}
                  />
                </div>

                <div className="grid gap-2">
                  <Label>Team size *</Label>
                  <Select value={teamSize} onValueChange={setTeamSize}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select your team size" />
                    </SelectTrigger>
                    <SelectContent>
                      {TEAM_SIZES.map((t) => (
                        <SelectItem key={t} value={t}>
                          {t}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="mt-2 flex items-center justify-between gap-3">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setStep(1)}
                    disabled={submitting}
                  >
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Back
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Finish & go to dashboard
                  </Button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default Onboarding;
