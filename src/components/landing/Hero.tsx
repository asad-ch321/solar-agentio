import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { ArrowRight, Sun } from "lucide-react";

export const Hero = () => {
  return (
    <section className="relative overflow-hidden bg-gradient-subtle py-24 md:py-36">
      <div className="absolute inset-0 -z-10">
        <div className="absolute left-1/2 top-0 h-[600px] w-[1000px] -translate-x-1/2 rounded-full bg-primary-glow/10 blur-3xl" />
      </div>
      <div className="container relative">
        <div className="mx-auto max-w-4xl text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-background/60 px-4 py-1.5 text-sm font-medium text-primary backdrop-blur">
            <Sun className="h-4 w-4" />
            Built for Solar Businesses
          </div>
          <h1 className="font-display text-5xl font-bold leading-[1.05] tracking-tight text-foreground md:text-7xl">
            Turn Your Solar Website Into a
            <br />
            <span className="bg-gradient-hero bg-clip-text text-transparent">24/7 Lead Machine</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground md:text-xl">
            SolarChatbot AI crawls your solar business website and deploys an AI chatbot that answers pricing questions, qualifies leads, and books free consultations — automatically.
          </p>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Button size="lg" asChild className="shadow-elegant">
              <Link to="/auth?mode=signup">
                Add Your Solar Website Free <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <a href="#pricing">View pricing</a>
            </Button>
          </div>
          <p className="mt-6 text-sm text-muted-foreground">50 free messages/month · 1 chatbot included</p>
        </div>
      </div>
    </section>
  );
};
