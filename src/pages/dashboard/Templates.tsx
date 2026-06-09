import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Loader2, Sun, Sparkles, CheckCircle2, Calculator, Wrench, BatteryCharging, CalendarCheck, Building2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useProfile } from "@/hooks/useProfile";

type Template = {
  id: string;
  title: string;
  tagline: string;
  description: string;
  highlights: string[];
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
  available: boolean;
  data: {
    name: string;
    persona: string;
    welcome: string;
    systemPrompt: string;
    knowledge: string;
  };
};

const SOLAR_KNOWLEDGE = `--- Solar Sales Agent Knowledge Base ---

ABOUT US
We help homeowners switch to clean solar energy with zero upfront cost. Our team handles design, permits, installation, and after-sales support.

WHY GO SOLAR
- Cut your electricity bill by up to 90%
- Lock in energy costs for 25+ years
- Increase home value
- Federal tax credit of 30% available
- Net metering: sell excess power back to the grid

OUR PROCESS
1. Free home assessment (roof, shading, usage)
2. Custom system design + savings estimate
3. Permits and approvals handled by us
4. Professional installation in 1-2 days
5. System activation + monitoring app

FINANCING
- $0 down with solar loans (24-300 month terms)
- Cash purchase: best long-term ROI
- PPA / lease options available
- Most customers see positive cash flow from month one

EQUIPMENT
- Tier-1 monocrystalline panels (25-year warranty)
- Enphase / SolarEdge inverters (25-year warranty)
- Optional battery backup (Tesla Powerwall, Enphase IQ)

COMMON QUESTIONS
Q: How much does solar cost?
A: A typical home system runs $15,000-$30,000 before incentives. After the 30% federal credit and local rebates, most homeowners pay 40-50% less.

Q: How long does installation take?
A: Installation itself takes 1-2 days. Total project timeline (design, permits, install, activation) is usually 4-8 weeks.

Q: What happens on cloudy days or at night?
A: Your home stays connected to the grid. With net metering you use credits you built up. With a battery you store daytime solar for nighttime use.

Q: Will solar damage my roof?
A: No. Installations are watertight and we provide a workmanship warranty. We won't install on roofs needing replacement within 5 years — we'll flag it first.

Q: How do I get started?
A: Share your address and average monthly electric bill, and we'll send a free custom proposal within 24 hours.

NEXT STEP
Always offer to book a free 15-minute consultation or send a custom savings estimate. Collect: name, email, phone, address, average monthly electric bill.`;

const TEMPLATES: Template[] = [
  {
    id: "solar_sales",
    title: "Solar Sales Agent",
    tagline: "Lead-gen + quote agent for solar companies",
    description:
      "Pre-trained on solar industry knowledge — pricing, financing, net metering, equipment, and the full sales process. Qualifies leads and books consultations.",
    highlights: [
      "Pre-loaded solar knowledge base",
      "Captures name, phone, address, electric bill",
      "Books free consultations",
      "Handles common objections",
    ],
    icon: Sun,
    accent: "from-orange-500/20 to-amber-400/10",
    available: true,
    data: {
      name: "Solar Sales Agent",
      persona: "sales",
      welcome:
        "Hi! 👋 Looking to cut your electricity bill with solar? I can give you a free custom savings estimate in under 2 minutes — want to see how much you'd save?",
      systemPrompt:
        "You are a friendly, knowledgeable Solar Sales Agent. Your job is to help homeowners understand the benefits of switching to solar, answer their questions clearly, handle objections politely, and guide them towards booking a free consultation. Use the provided knowledge base for accurate info on pricing, financing, equipment, and process. Always collect name, email, phone, address, and average monthly electric bill before offering a custom quote.",
      knowledge: SOLAR_KNOWLEDGE,
    },
  },
];

const Templates = () => {
  const { user } = useAuth();
  const { chatbotLimit } = useProfile();
  const navigate = useNavigate();
  const [activating, setActivating] = useState<string | null>(null);

  const handleActivate = async (tpl: Template) => {
    if (!user) return;
    setActivating(tpl.id);
    const { count } = await supabase
      .from("chatbots")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id);
    if ((count ?? 0) >= chatbotLimit) {
      toast.error(
        `Your plan allows ${chatbotLimit} agent${chatbotLimit === 1 ? "" : "s"}. Upgrade to add more.`,
        { action: { label: "Upgrade", onClick: () => navigate("/dashboard/billing") } }
      );
      setActivating(null);
      return;
    }
    const { data, error } = await supabase
      .from("chatbots")
      .insert({
        user_id: user.id,
        name: tpl.data.name,
        welcome_message: tpl.data.welcome,
        faq_data: tpl.data.knowledge,
        crawl_status: "ready",
        persona: tpl.data.persona,
        system_prompt: tpl.data.systemPrompt,
      })
      .select("id")
      .single();
    setActivating(null);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(`${tpl.title} activated!`);
    navigate(`/dashboard/chatbot/${data.id}`);
  };

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-5xl">
        <div className="mb-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            Prebuilt Templates
          </div>
          <h1 className="mt-3 font-display text-3xl font-bold">Activate a ready-made Agent</h1>
          <p className="mt-1 text-muted-foreground">
            Skip the setup — pick a template and your Agent is live in one click.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          {TEMPLATES.map((tpl) => {
            const Icon = tpl.icon;
            const isLoading = activating === tpl.id;
            return (
              <div
                key={tpl.id}
                className="group relative overflow-hidden rounded-2xl border border-border bg-card p-6 transition-all hover:shadow-lg"
              >
                <div
                  className={`absolute inset-0 -z-10 bg-gradient-to-br ${tpl.accent} opacity-60`}
                />
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="h-6 w-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-lg font-semibold">{tpl.title}</h3>
                    <p className="mt-0.5 text-sm text-muted-foreground">{tpl.tagline}</p>
                  </div>
                </div>

                <p className="mt-4 text-sm text-foreground/80">{tpl.description}</p>

                <ul className="mt-4 space-y-1.5">
                  {tpl.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2 text-sm">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-primary" />
                      <span className="text-muted-foreground">{h}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-6 flex items-center justify-between gap-3">
                  {tpl.available ? (
                    <Button
                      className="w-full"
                      onClick={() => handleActivate(tpl)}
                      disabled={isLoading}
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Activating…
                        </>
                      ) : (
                        <>Activate Agent</>
                      )}
                    </Button>
                  ) : (
                    <Button className="w-full" variant="outline" disabled>
                      Coming soon
                    </Button>
                  )}
                </div>
              </div>
            );
          })}

          {/* Coming soon placeholder */}
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-muted/30 p-8 text-center">
            <Sparkles className="h-6 w-6 text-muted-foreground" />
            <p className="mt-3 text-sm font-medium">More templates coming soon</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Real estate, restaurant booking, e-commerce support and more.
            </p>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Templates;