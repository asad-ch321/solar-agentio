import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="mt-10">
    <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground">{title}</h2>
    <div className="mt-3 space-y-3 text-muted-foreground leading-relaxed">{children}</div>
  </section>
);

const Refund = () => (
  <div className="min-h-screen bg-background">
    <Navbar />
    <main className="container max-w-3xl py-16">
      <h1 className="font-display text-4xl font-bold tracking-tight">Refund Policy</h1>
      <p className="mt-2 text-sm text-muted-foreground">Effective date: January 1, 2026</p>

      <Section title="1. Overview">
        <p>
          At CrawlBot AI we want you to be fully satisfied with your subscription. If
          something isn't working out, you may request a refund under the terms below.
        </p>
      </Section>

      <Section title="2. Eligibility">
        <p>
          You can request a refund within <strong>14 days</strong> of your initial paid
          subscription or renewal. To qualify, your account must not have exceeded
          reasonable usage limits (for example, more than 25% of monthly message
          credits consumed).
        </p>
      </Section>

      <Section title="3. How to request a refund">
        <p>
          Email{" "}
          <a className="text-primary underline" href="mailto:support@crawlbotai.com">
            support@crawlbotai.com
          </a>{" "}
          from the email address associated with your account, with the subject line
          "Refund Request" and a brief reason. Our team will review and respond within
          2 business days.
        </p>
      </Section>

      <Section title="4. Processing time">
        <p>
          Approved refunds are processed back to the original payment method within{" "}
          <strong>7–10 business days</strong>. Depending on your bank or card issuer,
          it may take a few extra days for the funds to appear on your statement.
        </p>
      </Section>

      <Section title="5. Non-refundable items">
        <p>
          One-time add-ons, custom integrations, and any usage beyond included monthly
          credits are non-refundable. Refunds are not issued for partial months after
          the 14-day window.
        </p>
      </Section>

      <Section title="6. Cancellations">
        <p>
          You can cancel your subscription anytime from the Billing page. Cancellation
          stops future renewals — you will keep access until the end of your current
          billing period.
        </p>
      </Section>

      <Section title="7. Contact">
        <p>
          For any refund or billing questions, reach us at{" "}
          <a className="text-primary underline" href="mailto:support@crawlbotai.com">
            support@crawlbotai.com
          </a>
          .
        </p>
      </Section>
    </main>
    <Footer />
  </div>
);

export default Refund;
