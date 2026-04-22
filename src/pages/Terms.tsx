import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";

const Terms = () => (
  <div className="min-h-screen bg-background">
    <Navbar />
    <main className="container max-w-3xl py-16">
      <h1 className="font-display text-4xl font-bold tracking-tight">Terms of Service</h1>
      <p className="mt-2 text-sm text-muted-foreground">Last updated: April 2026</p>
      <div className="prose prose-sm mt-8 max-w-none text-foreground">
        <h2 className="font-display text-xl font-semibold">Using CrawlBot AI</h2>
        <p className="text-muted-foreground">
          By creating an account you agree to use CrawlBot AI responsibly. You
          are responsible for the content of the websites you crawl and the
          conversations your bot has with visitors.
        </p>
        <h2 className="mt-6 font-display text-xl font-semibold">Plans & credits</h2>
        <p className="text-muted-foreground">
          Free accounts include 100 credits per month. Pro accounts include
          5,000 credits per month. One credit equals one bot reply.
        </p>
        <h2 className="mt-6 font-display text-xl font-semibold">Termination</h2>
        <p className="text-muted-foreground">
          We may suspend accounts that abuse the service, send spam, or use the
          platform for illegal purposes.
        </p>
      </div>
    </main>
    <Footer />
  </div>
);

export default Terms;
