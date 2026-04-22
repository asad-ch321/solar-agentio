import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";

const Privacy = () => (
  <div className="min-h-screen bg-background">
    <Navbar />
    <main className="container max-w-3xl py-16">
      <h1 className="font-display text-4xl font-bold tracking-tight">Privacy Policy</h1>
      <p className="mt-2 text-sm text-muted-foreground">Last updated: April 2026</p>
      <div className="prose prose-sm mt-8 max-w-none text-foreground">
        <h2 className="font-display text-xl font-semibold">What we collect</h2>
        <p className="text-muted-foreground">
          When you sign up for CrawlBot AI, we collect your name, email, and the
          information you choose to provide during onboarding (business name,
          country, etc.). When your chatbot is used by visitors on your website,
          we store the conversation messages and any leads (name, email, phone)
          they share with the bot.
        </p>
        <h2 className="mt-6 font-display text-xl font-semibold">How we use it</h2>
        <p className="text-muted-foreground">
          We use this data to provide the service, train your bot on your
          website content, and show you analytics. We never sell your data.
        </p>
        <h2 className="mt-6 font-display text-xl font-semibold">Your rights</h2>
        <p className="text-muted-foreground">
          You can export or delete your leads and chatbots at any time from the
          dashboard. To delete your account entirely, contact us.
        </p>
      </div>
    </main>
    <Footer />
  </div>
);

export default Privacy;
