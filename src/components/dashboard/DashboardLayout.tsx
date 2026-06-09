import { Link, useLocation } from "react-router-dom";
import { Bot, CreditCard, LayoutDashboard, Plus, Settings, ShieldCheck, Sparkles, Users } from "lucide-react";
import { useProfile } from "@/hooks/useProfile";
import { useAuth } from "@/contexts/AuthContext";

const ADMIN_EMAIL = "asad1230.co@gmail.com";

export const DashboardLayout = ({ children }: { children: React.ReactNode }) => {
  const { profile } = useProfile();
  const { user } = useAuth();
  const location = useLocation();
  const isAdmin = user?.email?.toLowerCase() === ADMIN_EMAIL;

  const navItem = (to: string, label: string, Icon: typeof LayoutDashboard) => {
    const active = location.pathname === to;
    return (
      <Link
        to={to}
        className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
          active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
        }`}
      >
        <Icon className="h-4 w-4" />
        {label}
      </Link>
    );
  };

  return (
    <div className="min-h-screen bg-secondary/30">
      <header className="border-b border-border bg-background">
        <div className="container flex h-16 items-center justify-between">
          <Link to="/dashboard" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-gradient-hero">
              <Bot className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="font-display font-bold">Solar Agentio</span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-muted-foreground md:inline">
              {profile?.full_name || "User"}
            </span>
          </div>
        </div>
      </header>
      <div className="container grid gap-8 py-8 md:grid-cols-[220px_1fr]">
        <aside className="space-y-1">
          {navItem("/dashboard/new", "New Agent", Plus)}
          {navItem("/dashboard/templates", "Templates", Sparkles)}
          {navItem("/dashboard", "My Agents", LayoutDashboard)}
          {navItem("/dashboard/leads", "Leads", Users)}
          {navItem("/dashboard/billing", "Billing", CreditCard)}
          {navItem("/dashboard/settings", "Settings", Settings)}
          {isAdmin && (
            <>
              <div className="my-3 border-t border-border" />
              {navItem("/dashboard/admin", "Admin Panel", ShieldCheck)}
            </>
          )}
        </aside>
        <main>{children}</main>
      </div>
    </div>
  );
};