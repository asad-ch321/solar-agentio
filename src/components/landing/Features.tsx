import { Bot, Handshake, Brain, Users, BarChart3, Palette, ShieldCheck } from "lucide-react";

const features = [
  {
    icon: Bot,
    emoji: "🤖",
    title: "AI Agent Website Training",
    desc: "Just paste your URL — our AI Agent discovers and crawls up to 100 pages automatically. No manual work needed.",
  },
  {
    icon: Handshake,
    emoji: "🤝",
    title: "Lead Capture First",
    desc: "Every visitor greeted by name. Bot captures name, email & phone naturally before chatting.",
  },
  {
    icon: Brain,
    emoji: "🧠",
    title: "Smart AI Responses",
    desc: "Understands context from your entire website. Answers specific questions accurately.",
  },
  {
    icon: Users,
    emoji: "📊",
    title: "Leads Dashboard",
    desc: "All leads in one place. Filter, export XLS, see who needs follow up.",
  },
  {
    icon: BarChart3,
    emoji: "📈",
    title: "Analytics",
    desc: "Track messages, visitors, messages per chatbot.",
  },
  {
    icon: Palette,
    emoji: "🎨",
    title: "Full Customization",
    desc: "Custom colors, logo, bubble position. Match your brand perfectly.",
  },
  {
    icon: ShieldCheck,
    emoji: "🔒",
    title: "Secure & Private",
    desc: "Your data is encrypted. We never sell your information.",
  },
];

export const Features = () => (
  <section id="features" className="py-24">
    <div className="container">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-display text-4xl font-bold tracking-tight md:text-5xl">Everything you need to convert visitors</h2>
        <p className="mt-4 text-lg text-muted-foreground">A focused toolkit for turning website traffic into qualified leads.</p>
      </div>
      <div className="mt-16 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {features.map((f) => (
          <div key={f.title} className="group rounded-xl border border-border bg-card p-6 transition-all hover:border-primary/30 hover:shadow-elegant">
            <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
              <f.icon className="h-5 w-5" />
            </div>
            <h3 className="font-display text-lg font-semibold">
              <span className="mr-2" aria-hidden="true">{f.emoji}</span>
              {f.title}
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">{f.desc}</p>
          </div>
        ))}
      </div>
    </div>
  </section>
);
