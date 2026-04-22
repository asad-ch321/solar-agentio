import { Link, useLocation, useNavigate } from "react-router-dom";
import { Bot, CreditCard, LayoutDashboard, LogOut, Plus, Settings, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";

export const DashboardLayout = ({ children }: { children: React.ReactNode }) => {
  const { signOut, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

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
            <span className="font-display font-bold">BotBuilder AI</span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-muted-foreground md:inline">{user?.email}</span>
            <Button variant="ghost" size="sm" onClick={handleSignOut}>
              <LogOut className="mr-2 h-4 w-4" /> Sign out
            </Button>
          </div>
        </div>
      </header>
      <div className="container grid gap-8 py-8 md:grid-cols-[220px_1fr]">
        <aside className="space-y-1">
          {navItem("/dashboard/new", "New Chatbot", Plus)}
          {navItem("/dashboard", "My Chatbots", LayoutDashboard)}
          {navItem("/dashboard/leads", "Leads", Users)}
          {navItem("/dashboard/billing", "Billing", CreditCard)}
          {navItem("/dashboard/settings", "Settings", Settings)}
        </aside>
        <main>{children}</main>
      </div>
    </div>
  );
};