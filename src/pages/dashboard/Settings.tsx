import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, LogOut, Save, Trash2, KeyRound } from "lucide-react";
import { DashboardLayout } from "@/components/dashboard/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useProfile } from "@/hooks/useProfile";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const Settings = () => {
  const { user, signOut } = useAuth();
  const { profile, creditLimit } = useProfile();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [savingEmail, setSavingEmail] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");

  useEffect(() => {
    if (user?.email) setEmail(user.email);
  }, [user]);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name ?? "");
      setPhone(profile.phone ?? "");
      setLocation(profile.location ?? "");
    }
  }, [profile]);

  const updateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (fullName.length > 100 || phone.length > 30 || location.length > 100) {
      toast.error("Please keep fields within reasonable lengths.");
      return;
    }
    setSavingProfile(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: fullName.trim() || null,
        phone: phone.trim() || null,
        location: location.trim() || null,
      })
      .eq("id", user.id);
    setSavingProfile(false);
    if (error) toast.error(error.message);
    else toast.success("Profile updated.");
  };

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  const updateEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || email === user?.email) return;
    setSavingEmail(true);
    const { error } = await supabase.auth.updateUser({ email });
    setSavingEmail(false);
    if (error) toast.error(error.message);
    else toast.success("Confirmation sent to your new email address.");
  };

  const updatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error("Password must be at least 6 characters.");
      return;
    }
    setSavingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setSavingPassword(false);
    if (error) toast.error(error.message);
    else {
      setNewPassword("");
      toast.success("Password updated.");
    }
  };

  const deleteAccount = async () => {
    if (!user) return;
    setDeletingAccount(true);
    const { error } = await supabase.functions.invoke("delete-account");
    if (error) {
      setDeletingAccount(false);
      toast.error(error.message || "Failed to delete account");
      return;
    }
    await signOut();
    toast.success("Account permanently deleted. Sorry to see you go.");
    navigate("/");
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-bold">Settings</h1>
          <p className="text-muted-foreground">Manage your profile, security, and account.</p>
        </div>

        <form
          onSubmit={updateProfile}
          className="space-y-4 rounded-xl border border-border bg-card p-6"
        >
          <div>
            <h3 className="font-display text-lg font-semibold">Profile</h3>
            <p className="text-sm text-muted-foreground">Your personal contact details.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="fullName">Full name</Label>
              <Input
                id="fullName"
                value={fullName}
                maxLength={100}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Jane Doe"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                type="tel"
                value={phone}
                maxLength={30}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 555 123 4567"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="location">Location / City</Label>
              <Input
                id="location"
                value={location}
                maxLength={100}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="San Francisco, USA"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={savingProfile}>
              {savingProfile ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Save profile
            </Button>
          </div>
        </form>

        <form
          onSubmit={updateEmail}
          className="space-y-4 rounded-xl border border-border bg-card p-6"
        >
          <div>
            <h3 className="font-display text-lg font-semibold">Email address</h3>
            <p className="text-sm text-muted-foreground">We'll send a confirmation to your new email.</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={savingEmail || email === user?.email}>
              {savingEmail ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Save email
            </Button>
          </div>
        </form>

        <form
          onSubmit={updatePassword}
          className="space-y-4 rounded-xl border border-border bg-card p-6"
        >
          <div>
            <h3 className="font-display text-lg font-semibold">Change password</h3>
            <p className="text-sm text-muted-foreground">Use at least 6 characters.</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="pw">New password</Label>
            <Input
              id="pw"
              type="password"
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" disabled={savingPassword || !newPassword}>
              {savingPassword ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <KeyRound className="mr-2 h-4 w-4" />}
              Update password
            </Button>
          </div>
        </form>

        <div className="rounded-xl border border-border bg-card p-6">
          <h3 className="font-display text-lg font-semibold">Current plan</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            You are on the{" "}
            <span className="font-semibold capitalize text-foreground">{profile?.plan ?? "free"}</span>{" "}
            plan ({creditLimit.toLocaleString()} messages / month).
          </p>
          <Button asChild variant="outline" className="mt-4">
            <a href="/dashboard/billing">Manage billing</a>
          </Button>
        </div>

        <div className="rounded-xl border border-border bg-card p-6">
          <h3 className="font-display text-lg font-semibold">Session</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Sign out of your account on this device.
          </p>
          <Button variant="outline" className="mt-4" onClick={handleSignOut}>
            <LogOut className="mr-2 h-4 w-4" /> Sign out
          </Button>
        </div>

        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6">
          <h3 className="font-display text-lg font-semibold text-destructive">Danger zone</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Permanently delete your account and all of your data.
          </p>
          <AlertDialog onOpenChange={(open) => { if (!open) setDeleteConfirm(""); }}>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" className="mt-4">
                <Trash2 className="mr-2 h-4 w-4" /> Delete account
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Permanently delete your account?</AlertDialogTitle>
                <AlertDialogDescription asChild>
                  <div className="space-y-3">
                    <p>
                      This will permanently delete your account, all your AI Agents,
                      conversations, leads, appointments, knowledge sources and billing
                      records. <strong>This action cannot be undone.</strong>
                    </p>
                    <p>
                      Type <strong>DELETE</strong> below to confirm.
                    </p>
                    <Input
                      value={deleteConfirm}
                      onChange={(e) => setDeleteConfirm(e.target.value)}
                      placeholder="DELETE"
                      autoFocus
                    />
                  </div>
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={deletingAccount}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  disabled={deleteConfirm !== "DELETE" || deletingAccount}
                  onClick={(e) => { e.preventDefault(); deleteAccount(); }}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  {deletingAccount ? (
                    <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Deleting…</>
                  ) : (
                    "Yes, delete permanently"
                  )}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default Settings;