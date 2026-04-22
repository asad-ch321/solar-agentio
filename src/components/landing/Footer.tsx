import { Bot } from "lucide-react";
import { Link } from "react-router-dom";

export const Footer = () => (
  <footer className="border-t border-border bg-background py-12">
    <div className="container flex flex-col items-center justify-between gap-4 md:flex-row">
      <div className="flex items-center gap-2">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-hero">
          <Bot className="h-4 w-4 text-primary-foreground" />
        </div>
        <span className="font-display font-semibold">CrawlBot AI</span>
      </div>
      <nav className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
        <Link to="/privacy" className="transition-colors hover:text-foreground">Privacy Policy</Link>
        <Link to="/terms" className="transition-colors hover:text-foreground">Terms of Service</Link>
        <Link to="/contact" className="transition-colors hover:text-foreground">Contact</Link>
      </nav>
      <p className="text-sm text-muted-foreground">© 2026 CrawlBot AI. All rights reserved.</p>
    </div>
  </footer>
);
