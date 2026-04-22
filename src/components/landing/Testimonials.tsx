import { Quote } from "lucide-react";

const testimonials = [
  {
    quote:
      "Setup took less than 10 minutes. Our support tickets dropped by 40% in the first month — and the answers are actually accurate.",
    name: "Priya Shah",
    role: "Head of Support, Lumen SaaS",
  },
  {
    quote:
      "I love that it only answers from our docs. No hallucinations, no awkward off-topic replies. Exactly what a support bot should do.",
    name: "Marcus Lee",
    role: "Founder, Northwind Studios",
  },
  {
    quote:
      "The lead capture feature alone paid for the Pro plan in the first week. Game changer for our marketing site.",
    name: "Elena Rossi",
    role: "Growth Lead, Cobalt Labs",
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