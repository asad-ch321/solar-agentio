import { Wrench, Store, Briefcase } from "lucide-react";

const audiences = [
  {
    icon: Wrench,
    title: "Solar Installers",
    desc: "Qualify rooftop leads before you even pick up the phone.",
  },
  {
    icon: Store,
    title: "Solar Retailers",
    desc: "Answer panel pricing questions 24/7 without lifting a finger.",
  },
  {
    icon: Briefcase,
    title: "Solar Consultants",
    desc: "Book free consultations on autopilot.",
  },
];

export const BuiltForSolar = () => (
  <section id="audience" className="bg-muted/40 py-24">
    <div className="container">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-display text-4xl font-bold tracking-tight md:text-5xl">
          Built For{" "}
          <span className="bg-gradient-hero bg-clip-text text-transparent">Solar Businesses</span>
        </h2>
        <p className="mt-4 text-muted-foreground md:text-lg">
          Whether you install, sell, or consult — your chatbot is tuned for solar conversations.
        </p>
      </div>
      <div className="mx-auto mt-14 grid max-w-5xl gap-6 md:grid-cols-3">
        {audiences.map(({ icon: Icon, title, desc }) => (
          <div
            key={title}
            className="group rounded-2xl border border-border bg-background p-8 shadow-sm transition hover:-translate-y-1 hover:shadow-elegant"
          >
            <div className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-hero text-primary-foreground shadow-elegant">
              <Icon className="h-6 w-6" strokeWidth={2.25} />
            </div>
            <h3 className="font-display text-xl font-semibold">{title}</h3>
            <p className="mt-2 text-muted-foreground">{desc}</p>
          </div>
        ))}
      </div>
    </div>
  </section>
);