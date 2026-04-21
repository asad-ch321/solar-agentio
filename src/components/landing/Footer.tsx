import { Bot } from "lucide-react";

export const Footer = () => (
  <footer className="border-t border-border bg-background py-12">
    <div className="container flex flex-col items-center justify-between gap-4 md:flex-row">
      <div className="flex items-center gap-2">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-gradient-hero">
          <Bot className="h-4 w-4 text-primary-foreground" />
        </div>
        <span className="font-display font-semibold">BotBuilder AI</span>
      </div>
      <p className="text-sm text-muted-foreground">© {new Date().getFullYear()} BotBuilder AI. All rights reserved.</p>
    </div>
  </footer>
);