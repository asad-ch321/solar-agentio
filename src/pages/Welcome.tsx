import { useNavigate } from "react-router-dom";
import { ArrowRight, Sparkles, Bot, Zap, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useProfile } from "@/hooks/useProfile";
import logo from "@/assets/logo.png";

const Welcome = () => {
  const navigate = useNavigate();
  const { profile } = useProfile();
  const name = profile?.full_name?.split(" ")[0];

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-subtle p-4">
      <div className="absolute inset-0 -z-10 opacity-40">
        <div className="absolute -top-32 -left-32 h-96 w-96 rounded-full bg-primary/20 blur-3xl" />
        <div className="absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-accent/20 blur-3xl" />
      </div>

      <div className="w-full max-w-2xl rounded-3xl border border-border bg-card/80 p-10 shadow-elegant backdrop-blur">
        <div className="flex flex-col items-center text-center">
          <img
            src={logo}
            alt="Solar Agentio logo"
            className="h-20 w-20 object-contain"
          />
          <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-border bg-muted/40 px-3 py-1 text-xs font-medium text-muted-foreground">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            Welcome to Solar Agentio
          </div>
          <h1 className="mt-4 font-display text-3xl font-bold sm:text-4xl">
            {name ? `Hey ${name}, glad you're here!` : "Glad you're here!"}
          </h1>
          <p className="mt-3 max-w-lg text-sm text-muted-foreground sm:text-base">
            You're a few steps away from launching your own AI agent. Let's set up
            your workspace so it feels like home.
          </p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {[
            { Icon: Bot, title: "Build your agent", desc: "Train it on your business in minutes." },
            { Icon: Zap, title: "Capture leads", desc: "Turn every chat into an opportunity." },
            { Icon: ShieldCheck, title: "Stay in control", desc: "Your data, your rules, always." },
          ].map(({ Icon, title, desc }) => (
            <div key={title} className="rounded-xl border border-border bg-background/60 p-4">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10">
                <Icon className="h-4 w-4 text-primary" />
              </div>
              <p className="mt-3 text-sm font-semibold">{title}</p>
              <p className="mt-1 text-xs text-muted-foreground">{desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-col items-center gap-3">
          <Button size="lg" className="w-full sm:w-auto" onClick={() => navigate("/onboarding")}>
            Let's get started
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
          <p className="text-xs text-muted-foreground">Takes less than a minute.</p>
        </div>
      </div>
    </div>
  );
};

export default Welcome;