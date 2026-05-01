import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="mt-10">
    <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground">{title}</h2>
    <div className="mt-3 space-y-3 text-muted-foreground leading-relaxed">{children}</div>
  </section>
);

const Bullets = ({ items }: { items: React.ReactNode[] }) => (
  <ul className="list-disc space-y-1.5 pl-5">
    {items.map((it, i) => (
      <li key={i}>{it}</li>
    ))}
  </ul>
);

const Terms = () => (
  <div className="min-h-screen bg-background">
    <Navbar />
    <main className="container max-w-3xl py-16">
      <h1 className="font-display text-4xl font-bold tracking-tight">Terms of Service</h1>
      <p className="mt-2 text-sm text-muted-foreground">Effective date: January 1, 2026</p>

      <Section title="1. Acceptance of Terms">
        <p>
          By using SolarChatbot AI, you agree to these Terms of Service. If you do not agree,
          please do not use our service.
        </p>
      </Section>

      <Section title="2. Service Description">
        <p>
          SolarChatbot AI is a SaaS platform that allows businesses to create AI-powered
          chatbots trained on their website content to capture leads and answer customer
          questions.
        </p>
      </Section>

      <Section title="3. Account Terms">
        <Bullets
          items={[
            "You must be 18 or older to use this service.",
            "You must provide accurate information.",
            "You are responsible for your account security.",
            "One person per account.",
            "You are responsible for all activity under your account.",
          ]}
        />
      </Section>

      <Section title="4. Acceptable Use">
        <p>You may NOT use SolarChatbot AI to:</p>
        <Bullets
          items={[
            "Create chatbots for illegal activities.",
            "Send spam or misleading information.",
            "Crawl websites you do not own or have permission for.",
            "Violate any applicable laws or regulations.",
            "Resell the service without permission.",
            "Abuse the credits system.",
          ]}
        />
      </Section>

      <Section title="5. Website Crawling Policy">
        <Bullets
          items={[
            "You may only crawl websites you own or have permission to access.",
            "You are responsible for copyright compliance.",
            "We reserve the right to block crawling of harmful content.",
            "Crawled data is stored securely and used only for your chatbot.",
          ]}
        />
      </Section>

      <Section title="6. Lead Data Responsibility">
        <Bullets
          items={[
            "All visitor leads captured belong to you, the business owner.",
            "You are responsible for informing visitors that their data is collected.",
            "You are responsible for GDPR, CCPA, and other privacy law compliance.",
            "You must have a privacy policy on your website.",
            "SolarChatbot AI is not liable for your data collection practices.",
          ]}
        />
      </Section>

      <Section title="7. Payment Terms">
        <Bullets
          items={[
            "Subscriptions are billed monthly or annually.",
            "Subscriptions auto-renew unless cancelled.",
            <>
              Our order process, payments, billing, tax, and refunds are handled by
              our online reseller Paddle.com. Paddle.com is the Merchant of Record for
              all our orders. Paddle provides all customer service inquiries and
              handles returns. See Paddle's{" "}
              <a className="text-primary underline" href="https://www.paddle.com/legal/checkout-buyer-terms" target="_blank" rel="noreferrer">
                Buyer Terms
              </a>{" "}
              for full details.
            </>,
            <>
              Refunds: 30-day money-back guarantee. See our{" "}
              <a className="text-primary underline" href="/refund">Refund Policy</a>.
            </>,
            "Downgrades take effect at the next billing cycle.",
            "Upgrades take effect immediately.",
          ]}
        />
      </Section>

      <Section title="8. Credits Policy">
        <Bullets
          items={[
            "Credits reset every month on your billing date.",
            "Unused credits do not carry forward to the next month.",
            "Additional credits cannot be purchased separately.",
          ]}
        />
      </Section>

      <Section title="9. Service Availability">
        <Bullets
          items={[
            "We aim for 99% uptime.",
            "We are not liable for downtime caused by third parties.",
            "Scheduled maintenance will be announced in advance.",
            "We reserve the right to modify or discontinue features.",
          ]}
        />
      </Section>

      <Section title="10. Intellectual Property">
        <Bullets
          items={[
            "The SolarChatbot AI name, logo, and code are our property.",
            "Your website content and leads remain your property.",
            "You grant us a license to crawl your website for chatbot training.",
          ]}
        />
      </Section>

      <Section title="11. Termination">
        <Bullets
          items={[
            "You can cancel your account anytime from the dashboard.",
            "We reserve the right to terminate accounts that violate these terms.",
            "Upon termination, your data will be deleted within 30 days.",
          ]}
        />
      </Section>

      <Section title="12. Limitation of Liability">
        <Bullets
          items={[
            "SolarChatbot AI is not liable for the accuracy of chatbot responses.",
            "We are not liable for leads lost due to technical issues.",
            "Our maximum liability is limited to your last month's payment.",
            "We are not liable for any indirect or consequential damages.",
          ]}
        />
      </Section>

      <Section title="13. Changes to Terms">
        <Bullets
          items={[
            "We may update these terms at any time.",
            "Users will be notified via email of major changes.",
            "Continued use after changes means acceptance.",
          ]}
        />
      </Section>

      <Section title="14. Governing Law">
        <Bullets
          items={[
            "These terms are governed by applicable international law.",
            "Disputes will be resolved through arbitration.",
          ]}
        />
      </Section>

      <Section title="15. Contact Us">
        <Bullets
          items={[
            <>
              Email:{" "}
              <a className="text-primary underline" href="mailto:support@solarchatbotai.com">
                support@solarchatbotai.com
              </a>
            </>,
            <>
              Website:{" "}
              <a className="text-primary underline" href="https://solarchatbotai.com" target="_blank" rel="noreferrer">
                solarchatbotai.com
              </a>
            </>,
          ]}
        />
      </Section>
    </main>
    <Footer />
  </div>
);

export default Terms;
