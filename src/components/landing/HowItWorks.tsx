const steps = [
  { n: "01", title: "Paste your website URL", desc: "CrawlBot AI crawls your entire site — homepage, about, services, pricing, blog and more." },
  { n: "02", title: "Customize your bot", desc: "Set the name, welcome message, and brand colors so it feels like part of your site." },
  { n: "03", title: "Embed in 2 minutes", desc: "Drop one line of code on any website. The bot greets, captures leads, and answers — 24/7." },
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
