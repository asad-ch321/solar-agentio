import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

const NewChatbot = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [welcome, setWelcome] = useState("Hi! How can I help you today?");
  const [faq, setFaq] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("chatbots")
      .insert({ user_id: user.id, name, welcome_message: welcome, faq_data: faq })
      .select("id")
      .single();
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Chatbot created!");
    navigate(`/dashboard/chatbot/${data.id}`);
  };

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-2xl">
        <h1 className="font-display text-3xl font-bold">Create a chatbot</h1>
        <p className="mt-1 text-muted-foreground">Set the basics. You can update FAQs anytime.</p>
        <form onSubmit={handleSubmit} className="mt-8 space-y-6 rounded-xl border border-border bg-card p-6">
          <div className="space-y-2">
            <Label htmlFor="name">Chatbot name</Label>
            <Input id="name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Acme Support Bot" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="welcome">Welcome message</Label>
            <Input id="welcome" required value={welcome} onChange={(e) => setWelcome(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="faq">FAQ data</Label>
            <Textarea
              id="faq"
              rows={10}
              value={faq}
              onChange={(e) => setFaq(e.target.value)}
              placeholder={`Q: What are your hours?\nA: We're open Mon-Fri, 9am-6pm.\n\nQ: Do you ship internationally?\nA: Yes, to over 50 countries.`}
            />
            <p className="text-xs text-muted-foreground">The AI will only answer based on this content.</p>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => navigate("/dashboard")}>Cancel</Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create chatbot
            </Button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
};

export default NewChatbot;