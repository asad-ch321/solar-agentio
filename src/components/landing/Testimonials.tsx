import { Quote } from "lucide-react";

const testimonials = [
  {
    quote: "This tool saved us 10 hours per week.",
    name: "Sarah K.",
    role: "E-commerce Owner",
  },
  {
    quote: "Set up in 5 minutes, leads doubled.",
    name: "Ahmed R.",
    role: "Agency Owner",
  },
  {
    quote: "Best investment for our small business.",
    name: "Maria L.",
    role: "Restaurant Owner",
  },
];

export const Testimonials = () => (
  <section className="py-24">
    <div className="container">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-display text-4xl font-bold tracking-tight md:text-5xl">
          Loved by support teams
        </h2>
        <p className="mt-4 text-lg text-muted-foreground">
          Real feedback from teams shipping AI chatbots in production.
        </p>
      </div>
      <div className="mt-16 grid gap-6 md:grid-cols-3">
        {testimonials.map((t) => (
          <figure
            key={t.name}
            className="relative rounded-2xl border border-border bg-card p-6 transition-all hover:border-primary/30 hover:shadow-elegant"
          >
            <Quote className="h-6 w-6 text-primary/40" />
            <blockquote className="mt-4 text-sm leading-relaxed text-foreground">
              "{t.quote}"
            </blockquote>
            <figcaption className="mt-6 border-t border-border pt-4">
              <div className="font-display font-semibold">{t.name}</div>
              <div className="text-xs text-muted-foreground">{t.role}</div>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  </section>
);