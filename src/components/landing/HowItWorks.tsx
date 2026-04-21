const steps = [
  { n: "01", title: "Create a chatbot", desc: "Name it and write a friendly welcome message." },
  { n: "02", title: "Paste your FAQs", desc: "Drop in your knowledge base — the bot only answers from this." },
  { n: "03", title: "Embed anywhere", desc: "Copy a single script tag onto your site. Done." },
];

export const HowItWorks = () => (
  <section id="how" className="py-24">
    <div className="container">
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-display text-4xl font-bold tracking-tight md:text-5xl">Live in three steps</h2>
      </div>
      <div className="mx-auto mt-16 grid max-w-5xl gap-8 md:grid-cols-3">
        {steps.map((s) => (
          <div key={s.n} className="relative">
            <div className="font-display text-6xl font-bold text-primary/15">{s.n}</div>
            <h3 className="mt-2 font-display text-xl font-semibold">{s.title}</h3>
            <p className="mt-2 text-muted-foreground">{s.desc}</p>
          </div>
        ))}
      </div>
    </div>
  </section>
);