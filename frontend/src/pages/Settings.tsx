import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { Save, LogOut, Lock, User, Shield, Bell, ChevronDown, ChevronUp, Mail, Globe, Server } from "lucide-react";
import clsx from "clsx";

export default function Settings() {
  const { user, signOut } = useAuth();
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  
  // Section toggle state
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    account: true,
    notifications: false,
    security: false,
    whitelist: false,
  });

  const [formData, setFormData] = useState({
    fullName: user?.full_name || "",
    email: user?.email || "",
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
    // SMTP fields (simulated / mock admin config)
    smtpHost: localStorage.getItem("config_smtp_host") || "smtp.gmail.com",
    smtpPort: localStorage.getItem("config_smtp_port") || "587",
    smtpUsername: localStorage.getItem("config_smtp_username") || "verify@docchat.ai",
    smtpPassword: "••••••••••••",
    smtpFromEmail: localStorage.getItem("config_smtp_from") || "DocChat AI <verify@docchat.ai>",
    // Domain Whitelist fields (simulated / mock admin config)
    allowedDomains: localStorage.getItem("config_allowed_domains") || "gmail.com, docchat.ai, company.com",
  });

  const toggleSection = (section: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const showSuccess = (msg: string) => {
    setSaveSuccess(msg);
    setTimeout(() => setSaveSuccess(null), 3000);
  };

  const handleSaveAccount = () => {
    showSuccess("Profile information updated successfully.");
  };

  const handleSaveSMTP = () => {
    localStorage.setItem("config_smtp_host", formData.smtpHost);
    localStorage.setItem("config_smtp_port", formData.smtpPort);
    localStorage.setItem("config_smtp_username", formData.smtpUsername);
    localStorage.setItem("config_smtp_from", formData.smtpFromEmail);
    showSuccess("SMTP gateway configuration saved successfully.");
  };

  const handleSaveWhitelist = () => {
    localStorage.setItem("config_allowed_domains", formData.allowedDomains);
    showSuccess("Allowed email domain whitelist updated successfully.");
  };

  const handleUpdatePassword = () => {
    if (formData.newPassword !== formData.confirmPassword) {
      alert("New password and confirmation do not match!");
      return;
    }
    showSuccess("Password updated successfully.");
    setFormData(prev => ({ ...prev, currentPassword: "", newPassword: "", confirmPassword: "" }));
  };

  const handleSignOut = () => {
    signOut();
  };

  const CollapsibleHeader = ({ sectionId, title, desc, icon: Icon }: any) => {
    const isExpanded = expandedSections[sectionId];
    return (
      <button
        onClick={() => toggleSection(sectionId)}
        className="w-full flex items-center justify-between p-5 bg-[#112225]/45 hover:bg-[#15292d]/55 border-b border-brass/10 transition-all text-left focus:outline-none"
      >
        <div className="flex items-center gap-3.5">
          <div className="p-2 rounded-lg bg-brass/10 border border-brass/25 text-brass">
            <Icon size={16} />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-paper font-mono tracking-wide">{title}</h3>
            <p className="text-[10px] text-paper/40 font-mono mt-0.5">{desc}</p>
          </div>
        </div>
        <div className="text-brass/70">
          {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </div>
      </button>
    );
  };

  const InputField = ({ label, name, type = "text", placeholder, value, onChange, disabled }: any) => (
    <div className="mb-4">
      <label className="block text-[10px] font-mono text-paper/60 uppercase tracking-wider mb-2">{label}</label>
      <input
        type={type}
        name={name}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        disabled={disabled}
        className="w-full px-4 py-2.5 bg-ink-100/50 border border-brass/10 rounded-lg text-paper text-sm placeholder:text-paper/20 focus:border-brass/45 outline-none transition-all disabled:opacity-40 disabled:cursor-not-allowed"
      />
    </div>
  );

  return (
    <div className="h-full overflow-y-auto px-8 py-8 max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-brass/70">
          User Preferences
        </p>
        <h1 className="font-display text-2xl text-paper mt-0.5">Settings</h1>
      </div>

      {saveSuccess && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-xs font-mono text-emerald-400 animate-pulse">
          ✓ {saveSuccess}
        </div>
      )}

      {/* Accordion List */}
      <div className="glass-panel rounded-xl border border-brass/15 overflow-hidden shadow-2xl">
        
        {/* Section 1: Account Info */}
        <div>
          <CollapsibleHeader
            sectionId="account"
            title="Account Profile"
            desc="Configure your personal workspace identity"
            icon={User}
          />
          {expandedSections.account && (
            <div className="p-6 bg-[#071113]/30 border-b border-brass/10 space-y-4 animate-in fade-in slide-in-from-top-1 duration-200">
              <InputField
                label="Full Name"
                name="fullName"
                placeholder="Enter full name"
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
              <button
                onClick={handleSaveAccount}
                className="flex items-center gap-2 px-4 py-2 bg-brass text-ink hover:bg-brass/90 rounded-md font-semibold text-xs font-mono transition-all shadow-md shadow-brass/5"
              >
                <Save size={13} /> Save Profile
              </button>
            </div>
          )}
        </div>

        {/* Section 2: Notifications */}
        <div>
          <CollapsibleHeader
            sectionId="notifications"
            title="Alerts & SMTP Configuration"
            desc="Manage platform notifications and server relay settings"
            icon={Bell}
          />
          {expandedSections.notifications && (
            <div className="p-6 bg-[#071113]/30 border-b border-brass/10 space-y-6 animate-in fade-in slide-in-from-top-1 duration-200">
              {/* Preferences list */}
              <div>
                <h4 className="text-[10px] font-mono uppercase tracking-wider text-brass/65 mb-3">System Notification Feeds</h4>
                <div className="space-y-2.5">
                  {[
                    { label: "Query responses", desc: "Notify when a multi-agent query cycle completes" },
                    { label: "Document uploads", desc: "Notify when PDF ingestion finishes" },
                    { label: "Task Assignments", desc: "Receive email notifications when operational tasks are assigned" },
                  ].map((item, i) => (
                    <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-ink-100/35 border border-brass/5">
                      <div>
                        <p className="text-xs font-mono text-paper">{item.label}</p>
                        <p className="text-[9px] text-paper/40 font-mono mt-0.5">{item.desc}</p>
                      </div>
                      <input 
                        type="checkbox" 
                        defaultChecked 
                        className="w-4 h-4 rounded border-brass/25 bg-ink text-brass focus:ring-0 outline-none cursor-pointer" 
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* SMTP configuration for Admins */}
              {user?.role === "admin" && (
                <div className="pt-4 border-t border-brass/10 space-y-4">
                  <h4 className="text-[10px] font-mono uppercase tracking-wider text-brass/65 flex items-center gap-1.5">
                    <Server size={12} /> SMTP Server Gateway (Admin Only)
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <InputField
                      label="SMTP Host"
                      name="smtpHost"
                      placeholder="smtp.mail.com"
                      value={formData.smtpHost}
                      onChange={handleInputChange}
                    />
                    <InputField
                      label="SMTP Port"
                      name="smtpPort"
                      placeholder="587"
                      value={formData.smtpPort}
                      onChange={handleInputChange}
                    />
                  </div>
                  <InputField
                    label="SMTP Username"
                    name="smtpUsername"
                    placeholder="user@mail.com"
                    value={formData.smtpUsername}
                    onChange={handleInputChange}
                  />
                  <InputField
                    label="SMTP Password"
                    name="smtpPassword"
                    type="password"
                    placeholder="Enter SMTP password"
                    value={formData.smtpPassword}
                    onChange={handleInputChange}
                  />
                  <InputField
                    label="SMTP Sender Address"
                    name="smtpFromEmail"
                    placeholder="System Sender <verify@docchat.ai>"
                    value={formData.smtpFromEmail}
                    onChange={handleInputChange}
                  />
                  <button
                    onClick={handleSaveSMTP}
                    className="flex items-center gap-2 px-4 py-2 bg-brass text-ink hover:bg-brass/90 rounded-md font-semibold text-xs font-mono transition-all shadow-md shadow-brass/5"
                  >
                    <Save size={13} /> Save SMTP Configurations
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Section 3: Security */}
        <div>
          <CollapsibleHeader
            sectionId="security"
            title="Access & Security Credentials"
            desc="Update your authentication credentials and session policies"
            icon={Lock}
          />
          {expandedSections.security && (
            <div className="p-6 bg-[#071113]/30 border-b border-brass/10 space-y-6 animate-in fade-in slide-in-from-top-1 duration-200">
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
                  label="Confirm New Password"
                  name="confirmPassword"
                  type="password"
                  placeholder="Confirm new password"
                  value={formData.confirmPassword}
                  onChange={handleInputChange}
                />
                <button
                  onClick={handleUpdatePassword}
                  className="px-4 py-2 bg-brass text-ink hover:bg-brass/90 rounded-md font-semibold text-xs font-mono transition-all"
                >
                  Update Account Password
                </button>
              </div>

              <div className="pt-4 border-t border-brass/10">
                <h4 className="text-[10px] font-mono uppercase tracking-wider text-brass/65 mb-3">Active Workspace Sessions</h4>
                <div className="flex items-center justify-between p-3 rounded-lg bg-ink-100/35 border border-brass/10 font-mono text-xs">
                  <div>
                    <p className="text-paper">Current Session (Browser)</p>
                    <p className="text-[9px] text-paper/40 mt-0.5">Last active: now · IP: 127.0.0.1</p>
                  </div>
                  <span className="text-[9px] uppercase px-2 py-0.5 rounded-full border border-emerald-500/30 text-emerald-400 bg-emerald-500/10">Active</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Section 4: Domain Whitelist */}
        {user?.role === "admin" && (
          <div>
            <CollapsibleHeader
              sectionId="whitelist"
              title="Allowed Registration Domains"
              desc="Restricts access whitelist parameters for registrations"
              icon={Globe}
            />
            {expandedSections.whitelist && (
              <div className="p-6 bg-[#071113]/30 space-y-4 animate-in fade-in slide-in-from-top-1 duration-200">
                <div className="p-4 rounded-lg bg-brass/10 border border-brass/25">
                  <Shield className="text-brass animate-pulse mb-1.5" size={16} />
                  <p className="text-xs font-mono font-bold text-brass">Access Whitelist Policy</p>
                  <p className="text-[10px] text-paper/60 font-mono mt-0.5 leading-relaxed">
                    New staff and user registration can be locked down to specific organizational domains. Enter allowed email domains (comma-separated).
                  </p>
                </div>
                
                <div className="mb-4">
                  <label className="block text-[10px] font-mono text-paper/60 uppercase tracking-wider mb-2">Allowed Email Domains</label>
                  <textarea
                    name="allowedDomains"
                    rows={2}
                    value={formData.allowedDomains}
                    onChange={handleInputChange}
                    placeholder="company.com, company-staff.org"
                    className="w-full px-4 py-2.5 bg-ink-100/50 border border-brass/10 rounded-lg text-paper text-sm placeholder:text-paper/20 focus:border-brass/45 outline-none transition-all resize-none font-mono"
                  />
                </div>

                <button
                  onClick={handleSaveWhitelist}
                  className="flex items-center gap-2 px-4 py-2 bg-brass text-ink hover:bg-brass/90 rounded-md font-semibold text-xs font-mono transition-all shadow-md shadow-brass/5"
                >
                  <Save size={13} /> Save Domain Whitelist
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Sign Out Card */}
      <div className="glass-panel rounded-xl border border-brass/15 p-5 shadow-xl flex items-center justify-between">
        <div>
          <h3 className="text-xs font-mono font-bold text-paper">Active Workspace Access</h3>
          <p className="text-[9px] text-paper/40 font-mono mt-0.5">Logout to securely terminate current session</p>
        </div>
        <button
          onClick={handleSignOut}
          className="flex items-center gap-2 px-4 py-2 rounded-md bg-rose-500/10 border border-rose-500/30 text-rose-400 hover:bg-rose-500/25 transition-all font-semibold text-xs font-mono"
        >
          <LogOut size={13} /> Sign Out Session
        </button>
      </div>
    </div>
  );
}
