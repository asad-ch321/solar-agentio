import { Brain, Code2, Gauge, MessageSquare, Shield, Zap } from "lucide-react";

const features = [
  { icon: Brain, title: "Trained on your FAQs", desc: "The bot answers strictly from data you provide. No hallucinations, no off-topic replies." },
  { icon: Code2, title: "One-line embed", desc: "Drop a single script tag on any website and the chat bubble appears automatically." },
  { icon: Zap, title: "Powered by Gemini", desc: "Fast, accurate responses using Google's Gemini 2.5 Flash model under the hood." },
  { icon: MessageSquare, title: "Custom welcome", desc: "Set the bot's name and greeting to match your brand voice." },
  { icon: Gauge, title: "Usage tracking", desc: "Monitor message volume and credit usage in your dashboard, in real time." },
  { icon: Shield, title: "Secure by default", desc: "Each chatbot is isolated, with row-level security on every conversation." },
];

export const Features = () => (
  <section id="features" className="py-24">
    <div className="container">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-display text-4xl font-bold tracking-tight md:text-5xl">Everything you need to ship</h2>
        <p className="mt-4 text-lg text-muted-foreground">A focused toolkit for building support bots that actually work.</p>
      </div>
      <div className="mt-16 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {features.map((f) => (
          <div key={f.title} className="group rounded-xl border border-border bg-card p-6 transition-all hover:border-primary/30 hover:shadow-elegant">
            <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
              <f.icon className="h-5 w-5" />
            </div>
            <h3 className="font-display text-lg font-semibold">{f.title}</h3>
            <p className="mt-2 text-sm text-muted-foreground">{f.desc}</p>
          </div>
        ))}
      </div>
    </div>
  </section>
);