import { Navbar } from "@/components/landing/Navbar";
import { Hero } from "@/components/landing/Hero";
import { Features } from "@/components/landing/Features";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { Pricing } from "@/components/landing/Pricing";
import { Testimonials } from "@/components/landing/Testimonials";
import { Footer } from "@/components/landing/Footer";
import { EmbedGuide } from "@/components/landing/EmbedGuide";

const Index = () => (
  <div className="min-h-screen bg-background">
    <Navbar />
    <main>
      <Hero />
      <Features />
      <HowItWorks />
      <EmbedGuide />
      <Testimonials />
      <Pricing />
    </main>
    <Footer />
  </div>
);

export default Index;
