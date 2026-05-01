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

const Privacy = () => (
  <div className="min-h-screen bg-background">
    <Navbar />
    <main className="container max-w-3xl py-16">
      <h1 className="font-display text-4xl font-bold tracking-tight">Privacy Policy</h1>
      <p className="mt-2 text-sm text-muted-foreground">Effective date: January 1, 2026</p>

      <Section title="1. Introduction">
        <p>
          SolarChatbot AI ("we", "us") is the data controller responsible for personal
          data processed in connection with your SolarChatbot AI account and use of our
          service. SolarChatbot AI is a platform that turns your website into a 24/7 lead
          generation assistant — we crawl your site, train an AI chatbot on the
          content, and capture visitor leads on your behalf.
        </p>
        <p>
          This Privacy Policy explains what data we collect, how we use it, and the
          rights you have. Questions? Email{" "}
          <a className="text-primary underline" href="mailto:support@solarchatbotai.com">
            support@solarchatbotai.com
          </a>
          .
        </p>
      </Section>

      <Section title="2. Information We Collect">
        <Bullets
          items={[
            <><strong className="text-foreground">Account info:</strong> name, email, phone, job title.</>,
            <><strong className="text-foreground">Business info:</strong> company name, industry, website URL, team size.</>,
            <><strong className="text-foreground">Payment info:</strong> processed by Paddle. We do not store your card details.</>,
            <><strong className="text-foreground">Usage data:</strong> credits used, messages exchanged, chatbot activity.</>,
            <><strong className="text-foreground">Visitor leads:</strong> name, email, and phone captured by your chatbot.</>,
            <><strong className="text-foreground">Website crawl data:</strong> content from URLs you provide for training.</>,
            <><strong className="text-foreground">Cookies and analytics:</strong> minimal data needed to keep the service running.</>,
          ]}
        />
      </Section>

      <Section title="3. How We Use Information">
        <Bullets
          items={[
            "Provide and improve our service.",
            "Train your chatbot on your website content.",
            "Process payments via Paddle.",
            "Send important account notifications.",
            "Display analytics in your dashboard.",
            "Provide customer support.",
          ]}
        />
      </Section>

      <Section title="4. Lead Data Policy">
        <Bullets
          items={[
            "Visitor leads captured by your chatbot belong to you, the business owner.",
            "We store these leads securely on your behalf.",
            "We never use visitor leads for our own marketing.",
            "You are responsible for complying with privacy laws applicable to your visitors (e.g., GDPR, CCPA).",
          ]}
        />
      </Section>

      <Section title="5. Website Crawling Policy">
        <Bullets
          items={[
            "We only crawl URLs that you explicitly provide.",
            "Crawled content is used only to train your chatbot.",
            "Data is stored securely in our encrypted database.",
            "You can delete crawled data at any time from the dashboard.",
          ]}
        />
      </Section>

      <Section title="6. Data Sharing">
        <p>We never sell your data. We use the following third-party services to operate SolarChatbot AI:</p>
        <Bullets
          items={[
            <><strong className="text-foreground">Supabase</strong> — database and infrastructure hosting.</>,
            <><strong className="text-foreground">Paddle</strong> — our Merchant of Record. Paddle handles the sale of our subscriptions, payment processing, subscription management, tax compliance, invoicing, and refunds. See Paddle's <a className="text-primary underline" href="https://www.paddle.com/legal/privacy" target="_blank" rel="noreferrer">privacy notice</a>.</>,
            <><strong className="text-foreground">Google</strong> — authentication (sign-in).</>,
            <><strong className="text-foreground">Gemini AI</strong> — generates chatbot responses.</>,
            <>We may also share data with professional advisers (legal, accounting) and authorities where required by law.</>,
          ]}
        />
      </Section>

      <Section title="7. Data Security">
        <Bullets
          items={[
            "SSL encryption for all data in transit.",
            "Secure, access-controlled database storage.",
            "Regular security updates and monitoring.",
          ]}
        />
      </Section>

      <Section title="8. User Rights">
        <Bullets
          items={[
            "Access your data anytime from the dashboard.",
            "Export your leads as CSV.",
            "Delete chatbots and leads anytime.",
            <>
              Delete your account by contacting{" "}
              <a className="text-primary underline" href="mailto:support@solarchatbotai.com">
                support@solarchatbotai.com
              </a>
              .
            </>,
            "All your data is permanently deleted within 30 days of account deletion.",
          ]}
        />
      </Section>

      <Section title="9. Cookies Policy">
        <Bullets
          items={[
            "We use essential cookies only (e.g., to keep you signed in).",
            "No tracking or advertising cookies.",
          ]}
        />
      </Section>

      <Section title="10. Children's Privacy">
        <Bullets
          items={[
            "SolarChatbot AI is not intended for users under 18.",
            "We do not knowingly collect data from children.",
          ]}
        />
      </Section>

      <Section title="11. Changes to This Privacy Policy">
        <p>
          We may update this policy from time to time. If we make material changes, we
          will notify users by email before they take effect.
        </p>
      </Section>

      <Section title="12. Contact Us">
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

export default Privacy;
