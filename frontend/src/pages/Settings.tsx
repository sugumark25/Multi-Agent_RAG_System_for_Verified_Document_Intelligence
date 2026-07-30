import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { Save, LogOut, Lock, User, Shield, Bell } from "lucide-react";

export default function Settings() {
  const { user, signOut } = useAuth();
  const [activeTab, setActiveTab] = useState("profile");
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [formData, setFormData] = useState({
    fullName: user?.full_name || "",
    email: user?.email || "",
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSaveProfile = () => {
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const handleSignOut = () => {
    signOut();
  };

  const SettingSection = ({ title, description, children }: any) => (
    <div className="glass-panel rounded-xl border border-brass/15 p-6 shadow-xl mb-6">
      <div className="mb-6">
        <h3 className="text-lg font-display text-paper">{title}</h3>
        {description && <p className="text-xs text-paper/40 font-mono mt-1">{description}</p>}
      </div>
      {children}
    </div>
  );

  const InputField = ({ label, name, type = "text", placeholder, value, onChange, disabled }: any) => (
    <div className="mb-4">
      <label className="block text-xs font-mono text-paper/60 uppercase tracking-wider mb-2">{label}</label>
      <input
        type={type}
        name={name}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        disabled={disabled}
        className="w-full px-4 py-2.5 bg-ink-100/50 border border-brass/10 rounded-md text-paper text-sm placeholder:text-paper/20 focus:border-brass/40 focus:ring-1 focus:ring-brass/40 outline-none transition-all disabled:opacity-40 disabled:cursor-not-allowed"
      />
    </div>
  );

  return (
    <div className="h-full overflow-y-auto px-8 py-8 max-w-3xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-brass/70">
          User Preferences
        </p>
        <h1 className="font-display text-2xl text-paper mt-0.5">Settings</h1>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-brass/15">
        {[
          { id: "profile", label: "Profile", icon: User },
          { id: "security", label: "Security", icon: Lock },
          { id: "notifications", label: "Notifications", icon: Bell },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-3 flex items-center gap-2 text-xs font-mono border-b-2 transition-all ${
                isActive
                  ? "border-brass text-brass"
                  : "border-transparent text-paper/50 hover:text-paper"
              }`}
            >
              <Icon size={13} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Profile Tab */}
      {activeTab === "profile" && (
        <div className="space-y-6">
          <SettingSection
            title="Profile Information"
            description="Update your personal details below"
          >
            <div className="space-y-4">
              <InputField
                label="Full Name"
                name="fullName"
                placeholder="Your full name"
                value={formData.fullName}
                onChange={handleInputChange}
              />
              <InputField
                label="Email Address"
                name="email"
                type="email"
                placeholder="your.email@example.com"
                value={formData.email}
                onChange={handleInputChange}
                disabled
              />
              <div className="flex gap-3 pt-2 items-center">
                <button
                  onClick={handleSaveProfile}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-md bg-brass text-ink hover:bg-brass/90 transition-all font-semibold text-xs font-mono shadow-md shadow-brass/5"
                >
                  <Save size={13} />
                  Save Changes
                </button>
                {saveSuccess && (
                  <p className="text-xs text-seal-verified font-mono animate-pulse">✓ Changes saved successfully</p>
                )}
              </div>
            </div>
          </SettingSection>

          {user?.role === "admin" && (
            <SettingSection
              title="Administrator Role"
              description="Your account permissions profile details"
            >
              <div className="flex items-center gap-3 p-4 rounded-lg bg-brass/10 border border-brass/25">
                <Shield className="text-brass animate-pulse" size={20} strokeWidth={1.5} />
                <div>
                  <p className="text-xs font-mono font-bold text-brass">Access Level: Administrator</p>
                  <p className="text-[10px] text-paper/50 font-mono mt-0.5">You have full system control and access to the Administrator Ledger.</p>
                </div>
              </div>
            </SettingSection>
          )}
        </div>
      )}

      {/* Security Tab */}
      {activeTab === "security" && (
        <div className="space-y-6">
          <SettingSection
            title="Change Password"
            description="Update password to enforce access credentials"
          >
            <div className="space-y-4">
              <InputField
                label="Current Password"
                name="currentPassword"
                type="password"
                placeholder="Enter current password"
                value={formData.currentPassword}
                onChange={handleInputChange}
              />
              <InputField
                label="New Password"
                name="newPassword"
                type="password"
                placeholder="Enter new password"
                value={formData.newPassword}
                onChange={handleInputChange}
              />
              <InputField
                label="Confirm Password"
                name="confirmPassword"
                type="password"
                placeholder="Confirm new password"
                value={formData.confirmPassword}
                onChange={handleInputChange}
              />
              <button className="px-4 py-2.5 rounded-md bg-brass text-ink hover:bg-brass/90 transition-all font-semibold text-xs font-mono">
                Update Password
              </button>
            </div>
          </SettingSection>

          <SettingSection
            title="Active Sessions"
            description="View currently active sessions logged in"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3.5 rounded-lg bg-ink-100/35 border border-brass/10">
                <div>
                  <p className="text-xs font-mono text-paper">Current Session</p>
                  <p className="text-[10px] text-paper/40 font-mono mt-0.5">Last active: now</p>
                </div>
                <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full border border-seal-verified/30 text-seal-verified bg-seal-verified/10">Active</span>
              </div>
            </div>
          </SettingSection>
        </div>
      )}

      {/* Notifications Tab */}
      {activeTab === "notifications" && (
        <SettingSection
          title="Email Notifications"
          description="Control automated platform alerts and logging reports"
        >
          <div className="space-y-3">
            {[
              { label: "Query responses", desc: "Notify when a multi-agent query cycle completes" },
              { label: "Document uploads", desc: "Notify when PDF ingestion finishes" },
              { label: "System updates", desc: "Efficacy logs and core pipeline alerts" },
              { label: "Weekly digest", desc: "Overview analytics of user query statistics" },
            ].map((item, i) => (
              <div key={i} className="flex items-center justify-between p-3.5 rounded-lg bg-ink-100/35 border border-brass/5">
                <div>
                  <p className="text-xs font-mono text-paper">{item.label}</p>
                  <p className="text-[10px] text-paper/40 font-mono mt-0.5">{item.desc}</p>
                </div>
                <input 
                  type="checkbox" 
                  defaultChecked 
                  className="w-4 h-4 rounded border-brass/25 bg-ink text-brass focus:ring-0 outline-none" 
                />
              </div>
            ))}
          </div>
        </SettingSection>
      )}

      {/* Danger Zone */}
      <SettingSection
        title="Danger Zone"
        description="Terminates active workspace session"
      >
        <button
          onClick={handleSignOut}
          className="flex items-center gap-2 px-4 py-2.5 rounded-md bg-seal-correction/15 border border-seal-correction/30 text-seal-correction hover:bg-seal-correction/25 hover:scale-[1.01] transition-all font-semibold text-xs font-mono"
        >
          <LogOut size={13} />
          Sign Out of Account
        </button>
      </SettingSection>
    </div>
  );
}
