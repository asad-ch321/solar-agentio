import { Link } from "react-router-dom";
import logo from "@/assets/logo.png";

export const Footer = () => (
  <footer className="border-t border-border bg-background py-12">
    <div className="container flex flex-col items-center justify-between gap-4 md:flex-row">
      <div className="flex items-center gap-2">
        <img src={logo} alt="SolarChatbot AI logo" className="h-10 w-10 object-contain" />
        <span className="font-display font-semibold">SolarChatbot AI</span>
      </div>
      <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
        <Link to="/privacy" className="transition-colors hover:text-foreground">Privacy Policy</Link>
        <Link to="/terms" className="transition-colors hover:text-foreground">Terms of Service</Link>
        <Link to="/refund" className="transition-colors hover:text-foreground">Refund Policy</Link>
        <Link to="/contact" className="transition-colors hover:text-foreground">Contact</Link>
        <a href="mailto:support@solarchatbotai.com" className="transition-colors hover:text-foreground">support@solarchatbotai.com</a>
      </nav>
      <p className="text-sm text-muted-foreground">© 2026 SolarChatbot AI. All rights reserved.</p>
    </div>
  </footer>
);
