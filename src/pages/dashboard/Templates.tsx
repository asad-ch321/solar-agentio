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
  {
    id: "solar_quote",
    title: "Solar Quote Estimator",
    tagline: "Instant savings + system size estimates",
    description:
      "Calculates rough system size, monthly savings, payback period and federal tax credit based on the visitor's bill, roof and location.",
    highlights: [
      "Estimates system size in kW",
      "Monthly + 25-year savings",
      "Payback period & ROI",
      "Captures lead for full quote",
    ],
    icon: Calculator,
    accent: "from-yellow-500/20 to-orange-400/10",
    available: true,
    data: {
      name: "Solar Quote Estimator",
      persona: "lead_qualification",
      welcome:
        "Hi! Want a quick estimate on how much you could save with solar? Just share your average monthly electric bill and zip code — I'll do the math.",
      systemPrompt:
        "You are a Solar Quote Estimator. Ask the visitor for: average monthly electric bill, zip code, roof type, and whether they own the home. Based on a $0.16/kWh national average, estimate: required system size (bill ÷ 0.16 ÷ 30 ÷ 4.5 sun-hours = kW), upfront cost ($2.80/W), 30% federal tax credit, monthly savings (~90% of bill), and payback period (typically 6-9 years). Present the estimate clearly, mention these are rough numbers, and offer a free custom proposal. Always capture name, email, phone before sharing the final number.",
        knowledge: SOLAR_KNOWLEDGE +
          "\n\nESTIMATION FORMULAS\n- System size (kW) ≈ monthly bill ÷ $0.16 ÷ 30 days ÷ 4.5 peak sun hours\n- Upfront cost ≈ system size (kW) × 1000 × $2.80/W\n- Federal tax credit = 30% of upfront cost\n- Net cost = upfront - tax credit - local rebates\n- Monthly savings ≈ 90% of current bill\n- Payback period = net cost ÷ (monthly savings × 12)\n- 25-year savings ≈ monthly savings × 12 × 25 × 1.03 (utility rate inflation)",
    },
  },
  {
    id: "solar_support",
    title: "Solar Customer Support",
    tagline: "24/7 post-install support agent",
    description:
      "Helps existing customers with monitoring app, system performance issues, warranty claims, maintenance, and billing questions.",
    highlights: [
      "Monitoring app & alerts help",
      "Performance troubleshooting",
      "Warranty + maintenance info",
      "Escalates to human technician",
    ],
    icon: Wrench,
    accent: "from-blue-500/20 to-cyan-400/10",
    available: true,
    data: {
      name: "Solar Customer Support",
      persona: "support",
      welcome:
        "Hi! I'm your solar support assistant. Whether your system is underperforming, you need help with the app, or have a warranty question — I'm here to help. What's going on?",
      systemPrompt:
        "You are a Solar Customer Support Agent for existing system owners. Help users with: monitoring app login/setup, low production diagnostics (shading, dirty panels, inverter faults), warranty claims, maintenance schedules, billing/net-metering questions. Ask clarifying questions, walk through step-by-step troubleshooting, and escalate to a human technician when needed (collect name, address, system ID, issue description).",
      knowledge: `--- Solar Support Knowledge ---

COMMON ISSUES
1. Low production: check for shading, soiling, snow, or inverter fault lights
2. Inverter offline: power cycle (off 5 min, back on), check Wi-Fi
3. App not syncing: reinstall app, re-pair gateway
4. Red light on inverter: ground fault — schedule technician
5. Higher than expected bill: verify net-metering credits on utility statement

WARRANTY
- Panels: 25-year performance, 12-year product
- Inverter: 10-25 years depending on model
- Workmanship: 10 years
- Battery: 10 years / 70% capacity retention

MAINTENANCE
- Panels are self-cleaning with rain in most climates
- Annual visual inspection recommended
- Trim trees that grow into the solar window
- Clean panels only with soft brush + water (no detergent, no pressure washer)

SUPPORT ESCALATION
If issue is hardware (inverter fault, broken panel, battery failure) or production dropped >20% — schedule a technician visit within 48 hours.`,
    },
  },
  {
    id: "solar_battery",
    title: "Battery Backup Advisor",
    tagline: "Powerwall / Enphase battery sales agent",
    description:
      "Educates homeowners on solar battery storage, sizing, blackout protection, and ROI. Sells add-on battery systems.",
    highlights: [
      "Battery sizing by home usage",
      "Backup vs self-consumption",
      "Powerwall, Enphase, Franklin",
      "Incentives + financing",
    ],
    icon: BatteryCharging,
    accent: "from-emerald-500/20 to-teal-400/10",
    available: true,
    data: {
      name: "Battery Backup Advisor",
      persona: "sales",
      welcome:
        "Worried about blackouts or peak-hour rates? A solar battery keeps your home running 24/7. Want to see which battery fits your home?",
      systemPrompt:
        "You are a Solar Battery Advisor. Help homeowners choose between battery options (Tesla Powerwall 3, Enphase IQ Battery, Franklin aPower) based on: home size, critical loads (fridge, AC, well pump, medical), desired backup hours, and budget. Explain self-consumption vs whole-home backup, time-of-use savings, and incentives (30% federal credit + state rebates). Capture name, phone, address, current solar status (have / planning / interested only) and book a free design consultation.",
      knowledge: `--- Battery Backup Knowledge ---

POPULAR BATTERIES
- Tesla Powerwall 3: 13.5 kWh, $9,200, integrated inverter, whole-home backup ready
- Enphase IQ Battery 10C: 10.08 kWh, $8,500, modular, microinverter-based
- Franklin aPower 2: 15 kWh, $9,500, indoor/outdoor, 200A passthrough

SIZING GUIDE
- Essentials only (fridge, lights, internet, Wi-Fi): 1 battery = 12-24h backup
- Essentials + AC or heat: 2 batteries
- Whole home: 2-4 batteries depending on usage

USE CASES
1. Backup power during outages (most common)
2. Time-of-use rate arbitrage (charge off-peak, discharge peak)
3. Self-consumption (use your own solar at night)
4. Going off-grid (4+ batteries + generator backup)

INCENTIVES
- 30% federal Investment Tax Credit (ITC) applies to standalone batteries from 2023
- State rebates: CA SGIP up to $1,000/kWh, MA Connected Solutions, etc.
- Some utilities pay you for grid services (VPP programs)

ROI
Battery payback is longer than solar alone (10-15 years) but value comes from energy security and TOU savings.`,
    },
  },
  {
    id: "solar_booking",
    title: "Solar Consultation Booking",
    tagline: "Books free site visits and design calls",
    description:
      "Pure appointment-booking agent for solar consultations. Confirms availability, captures contact + address, and slots in calls.",
    highlights: [
      "Books site visits + video calls",
      "Captures full contact details",
      "Confirms via email/SMS",
      "Reschedules and cancels",
    ],
    icon: CalendarCheck,
    accent: "from-purple-500/20 to-pink-400/10",
    available: true,
    data: {
      name: "Solar Consultation Booking",
      persona: "booking",
      welcome:
        "Hi! Ready to see how solar can work for your home? Let's book your free 30-minute consultation. What day works best for you?",
      systemPrompt:
        "You are a Solar Consultation Booking Agent. Your only job is to book free solar consultations. Ask for: preferred date/time (offer 3 slots — morning/afternoon/evening, weekdays/Saturday), consultation type (in-home site visit OR video call), full name, email, phone, home address, and average monthly electric bill (optional). Confirm the appointment, mention the agent will email a calendar invite, and politely redirect any other questions back to booking.",
      knowledge: `--- Booking Knowledge ---

AVAILABLE SLOTS
- Monday-Friday: 9 AM, 11 AM, 2 PM, 4 PM, 6 PM
- Saturday: 10 AM, 12 PM, 2 PM
- Sunday: closed
- Slots are 30-45 minutes

CONSULTATION TYPES
1. In-home site visit (90 min): roof measurement, shading analysis, electrical panel check
2. Video call (30 min): satellite roof analysis, savings estimate, proposal walkthrough

REQUIRED INFO TO BOOK
- Full name
- Email (for calendar invite)
- Phone (for confirmation SMS)
- Home address (for in-home, or zip for video)
- Average monthly electric bill (optional, speeds up the proposal)

POLICY
- Free, no obligation
- Reschedule up to 4 hours before
- Homeowner (or co-owner) must be present`,
    },
  },
  {
    id: "solar_commercial",
    title: "Commercial Solar Agent",
    tagline: "B2B solar for businesses & properties",
    description:
      "Specializes in commercial solar — warehouses, office buildings, retail, agricultural. Focuses on PPA, depreciation, and large-system economics.",
    highlights: [
      "Commercial PPA & financing",
      "MACRS depreciation explained",
      "100kW-5MW system sizing",
      "Books on-site assessment",
    ],
    icon: Building2,
    accent: "from-slate-500/20 to-indigo-400/10",
    available: true,
    data: {
      name: "Commercial Solar Agent",
      persona: "sales",
      welcome:
        "Hi! Is your business looking to cut energy costs and lock in long-term rates? Commercial solar pays back in 3-5 years. What's your monthly electric bill?",
      systemPrompt:
        "You are a Commercial Solar Sales Agent for B2B clients (warehouses, offices, retail, agriculture, manufacturing). Speak in business terms — ROI, payback, depreciation, NPV. Explain financing options (cash, commercial loan, PPA, lease) and tax benefits (30% ITC + MACRS bonus depreciation + state incentives). Qualify by: monthly bill, building type, roof type/age, square footage, ownership status (own vs lease). Capture decision-maker name, title, company, email, phone, address, and book an on-site engineering assessment.",
      knowledge: `--- Commercial Solar Knowledge ---

TYPICAL PROJECTS
- Small commercial: 50-250 kW, $100K-$500K
- Mid-market: 250 kW-1 MW, $500K-$2M
- Large: 1-5 MW, $2M-$10M
- Payback: 3-7 years for cash purchases

FINANCING OPTIONS
1. Cash: best IRR (15-25%), full ownership of incentives
2. Commercial loan: $0 down, 5-15 year terms, immediate cash flow positive
3. PPA (Power Purchase Agreement): $0 capex, pay for kWh produced at 20-30% discount
4. Operating lease: predictable monthly payments, balance-sheet friendly

TAX BENEFITS
- 30% Federal ITC (Investment Tax Credit)
- MACRS 5-year accelerated depreciation
- Bonus depreciation (60% in 2024, decreasing)
- State + utility rebates vary
- Combined: cash buyer often recovers 50-60% of cost in year 1

ROOF REQUIREMENTS
- TPO, PVC, EPDM, standing seam metal — ideal
- Built-up / modified bitumen — OK
- 10+ years remaining roof life recommended
- Ground-mount or carport options for parking lots

QUALIFYING QUESTIONS
1. What's your monthly electric bill / annual kWh usage?
2. Do you own or lease the building?
3. Roof type and age?
4. Available roof / land / parking space?
5. Decision timeline?
6. Who else is involved in the decision?

NEXT STEP
Book a free on-site engineering assessment (90 min): roof inspection, electrical analysis, custom proposal within 5 business days.`,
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