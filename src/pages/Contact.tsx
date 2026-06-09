import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";
import { Mail } from "lucide-react";

const Contact = () => (
  <div className="min-h-screen bg-background">
    <Navbar />
    <main className="container max-w-2xl py-16">
      <h1 className="font-display text-4xl font-bold tracking-tight">Contact us</h1>
      <p className="mt-4 text-lg text-muted-foreground">
        Questions, feedback, or partnership ideas? We'd love to hear from you.
      </p>
      <div className="mt-8 rounded-xl border border-border bg-card p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Mail className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Email</p>
            <a href="mailto:hello@solaragentio.com" className="font-display text-lg font-semibold hover:text-primary">
              hello@solaragentio.com
            </a>
          </div>
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          We usually reply within one business day.
        </p>
      </div>
    </main>
    <Footer />
  </div>
);

export default Contact;
