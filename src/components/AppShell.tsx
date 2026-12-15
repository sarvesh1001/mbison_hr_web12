"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
    BarChart3,
    Bell,
    BookOpen,
    Building2,
    CalendarDays,
    Clock,
    CreditCard,
    Fingerprint,
    KeyRound,
    LayoutDashboard,
    LogOut,
    Menu,
    TabletSmartphone,
    Users,
    Wallet,
    X,
  } from "lucide-react";
  import { HR_PERMS, type NotificationItem } from "@mbison-hr/shared-types";
import { useHRAuth } from "@/context/HRAuthContext";

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    session,
    access,
    loading,
    locale,
    toggleLocale,
    api,
    logout,
    hasAnyPerm,
    hasPerm,
  } = useHRAuth();
  const pathname = usePathname();
  const router = useRouter();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifs, setNotifs] = useState<NotificationItem[]>([]);
  const [notifLoading, setNotifLoading] = useState(false);

  // Change password modal
  const [showPwdModal, setShowPwdModal] = useState(false);
  const [curPwd, setCurPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [pwdErr, setPwdErr] = useState("");
  const [pwdMsg, setPwdMsg] = useState("");
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    if (!loading && !session) {
      router.replace("/login");
    }
  }, [loading, session, router]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    const fetchUnread = async () => {
      try {
        const res = await api.unreadCount();
        if (!cancelled) setUnreadCount(res?.unread_count || 0);
      } catch {}
    };
    void fetchUnread();
    const timer = setInterval(() => void fetchUnread(), 30000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [session, api]);

  const loadNotifications = async () => {
    setNotifLoading(true);
    try {
      const res = await api.listNotifications(20);
      setNotifs(res?.items || []);
      setUnreadCount(res?.unread_count ?? 0);
    } catch {
      setNotifs([]);
    } finally {
      setNotifLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdErr("");
    setPwdMsg("");
    if (newPwd !== confirmPwd) {
      setPwdErr("New password and confirmation do not match.");
      return;
    }
    setSavingPwd(true);
    try {
      await api.changePassword(curPwd, newPwd);
      setPwdMsg("Password changed successfully.");
      setCurPwd("");
      setNewPwd("");
      setConfirmPwd("");
      setTimeout(() => {
        setShowPwdModal(false);
        setPwdMsg("");
      }, 1000);
    } catch (e: unknown) {
      setPwdErr(e instanceof Error ? e.message : "Failed to change password");
    } finally {
      setSavingPwd(false);
    }
  };

  if (loading || !session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7FAFC] text-slate-600 font-semibold">
        Loading Mbison HR...
      </div>
    );
  }

  const activated = Boolean(access?.hr_activated);

  const navItems = [
    {
      href: "/",
      label: locale === "hi" ? "डैशबोर्ड" : "Dashboard",
      icon: LayoutDashboard,
      show: true,
    },
    {
      href: "/org",
      label: locale === "hi" ? "लोकेशन व विभाग" : "Locations & Org",
      icon: Building2,
      show:
        !activated ||
        hasAnyPerm([HR_PERMS.LOCATION_VIEW, HR_PERMS.LOCATION_MANAGE, HR_PERMS.ORG_MANAGE]),
    },
    {
        href: "/khatabook",
        label: locale === "hi" ? "कर्मचारी खाता बुक" : "Khatabook",
        icon: BookOpen,
        show:
          !activated ||
          hasAnyPerm([HR_PERMS.PAYROLL_VIEW, HR_PERMS.PAYROLL_LOAN_FINE_MANAGE]),
      },
    {
      href: "/employees",
      label: locale === "hi" ? "कर्मचारी" : "Employees",
      icon: Users,
      show:
        !activated ||
        hasAnyPerm([HR_PERMS.EMPLOYEE_VIEW, HR_PERMS.EMPLOYEE_CREATE]),
    },
    {
      href: "/devices",
      label: locale === "hi" ? "बायोमेट्रिक मशीन" : "Biometric Devices",
      icon: Fingerprint,
      show:
        !activated ||
        hasAnyPerm([HR_PERMS.ATTENDANCE_DEVICE_MANAGE, HR_PERMS.ATTENDANCE_BIOMETRIC_MANAGE]),
    },
    {
      href: "/kiosk",
      label: locale === "hi" ? "कियोस्क पंच" : "Kiosk Simulator",
      icon: TabletSmartphone,
      show:
        !activated ||
        hasAnyPerm([HR_PERMS.ATTENDANCE_SELF_PUNCH, HR_PERMS.ATTENDANCE_TEAM_PUNCH, HR_PERMS.ATTENDANCE_DEVICE_MANAGE]),
    },
    {
      href: "/attendance",
      label: locale === "hi" ? "हाज़िरी व इम्पोर्ट" : "Attendance & Import",
      icon: Clock,
      show:
        !activated ||
        hasAnyPerm([HR_PERMS.ATTENDANCE_VIEW, HR_PERMS.ATTENDANCE_CORRECT, HR_PERMS.ATTENDANCE_IMPORT]),
    },
    {
      href: "/leave",
      label: locale === "hi" ? "छुट्टी (Leave)" : "Leave",
      icon: CalendarDays,
      show:
        !activated ||
        hasAnyPerm([HR_PERMS.LEAVE_SELF_APPLY, HR_PERMS.LEAVE_VIEW, HR_PERMS.LEAVE_APPROVE]),
    },
    {
      href: "/payroll",
      label: locale === "hi" ? "सैलरी व पेस्लिप" : "Payroll & Payslips",
      icon: Wallet,
      show:
        !activated ||
        hasAnyPerm([HR_PERMS.PAYROLL_VIEW, HR_PERMS.PAYROLL_RUN, HR_PERMS.PAYROLL_APPROVE]),
    },
    {
      href: "/reports",
      label: locale === "hi" ? "MIS रिपोर्ट्स" : "MIS Reports",
      icon: BarChart3,
      show:
        !activated ||
        hasAnyPerm([HR_PERMS.ATTENDANCE_VIEW, HR_PERMS.PAYROLL_VIEW]),
    },
    {
      href: "/billing",
      label: locale === "hi" ? "बिलिंग व प्लान" : "Billing & Plan",
      icon: CreditCard,
      show:
        !activated ||
        hasAnyPerm([HR_PERMS.BILLING_VIEW, HR_PERMS.BILLING_MANAGE]),
    },
  ].filter((n) => n.show);

  const sidebarContent = (isMobile: boolean) => (
    <>
      <div className="p-5 border-b border-slate-800 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/icons/logo.png"
            alt="Mbison HR"
            className="w-10 h-10 rounded-xl object-contain shrink-0"
          />
          <div className="min-w-0">
            <div className="font-extrabold text-lg leading-tight truncate">
              Mbison HR
            </div>
            <div className="text-xs text-slate-400 capitalize truncate">
              {session.username} • {access?.role_name || session.roleName}
            </div>
          </div>
        </div>
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => isMobile && setMobileMenuOpen(false)}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition ${
                active
                  ? "bg-[#49B9DF] text-white"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white"
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800 space-y-2">
        <button
          onClick={toggleLocale}
          className="w-full px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-[#8EDCF3]"
        >
          {locale === "en" ? "भाषा बदलें: हिन्दी" : "Switch Language: English"}
        </button>
        <button
          onClick={() => {
            if (isMobile) setMobileMenuOpen(false);
            setPwdErr("");
            setPwdMsg("");
            setShowPwdModal(true);
          }}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
        >
          <KeyRound className="w-4 h-4" />
          {locale === "hi" ? "पासवर्ड बदलें" : "Change Password"}
        </button>
        <button
          onClick={async () => {
            await logout();
            router.replace("/login");
          }}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-red-950/60 hover:bg-red-900 text-red-200 text-xs font-bold"
        >
          <LogOut className="w-4 h-4" />
          {locale === "hi" ? "लॉगआउट" : "Logout"}
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-[100dvh] flex bg-[#F7FAFC] text-slate-900 overflow-x-hidden">
      <aside className="hidden md:flex md:w-64 bg-[#10243B] text-white flex-col shrink-0">
        {sidebarContent(false)}
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-[#10243B]/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[82vw] bg-[#10243B] text-white flex flex-col h-full shadow-2xl">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-14 sm:h-16 bg-white border-b border-slate-200 px-3 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 -ml-1 rounded-lg text-slate-700 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {access?.hr_activated
                ? `${access.plan_code} (${access.subscription_status})`
                : "HR Onboarding"}
            </span>
          </div>

          <div className="relative flex items-center gap-2">
            {hasPerm(HR_PERMS.BILLING_VIEW) && access?.subscription_status === "trial" && (
              <Link
                href="/billing"
                className="hidden sm:inline-block px-2.5 py-1 rounded-lg bg-[#E8F7FC] border border-[#8EDCF3] text-[#167DA5] text-xs font-bold"
              >
                ₹600/mo Pro Plan
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                const next = !notifOpen;
                setNotifOpen(next);
                if (next) void loadNotifications();
              }}
              className="relative flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs sm:text-sm font-semibold"
            >
              <Bell className="w-4 h-4 text-slate-700" />
              <span className="hidden sm:inline">
                {locale === "hi" ? "अलर्ट" : "Alerts"}
              </span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 text-xs font-bold rounded-full bg-red-600 text-white">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-11 w-80 max-w-[90vw] rounded-2xl border border-slate-200 bg-white p-3 shadow-xl z-40">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-800">Notifications</span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={async () => {
                        await api.markAllNotificationsRead();
                        setNotifs((p) => p.map((n) => ({ ...n, is_read: true })));
                        setUnreadCount(0);
                      }}
                      className="text-[11px] font-bold text-indigo-600 hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                {notifLoading ? (
                  <div className="text-xs text-slate-500 py-4 text-center">Loading...</div>
                ) : notifs.length === 0 ? (
                  <div className="text-xs text-slate-500 py-4 text-center">
                    No notifications yet.
                  </div>
                ) : (
                  <div className="max-h-72 overflow-y-auto space-y-2">
                    {notifs.map((n) => (
                      <div
                        key={n.id}
                        onClick={async () => {
                          if (!n.is_read) {
                            await api.markNotificationRead(n.id);
                            setNotifs((p) =>
                              p.map((x) => (x.id === n.id ? { ...x, is_read: true } : x))
                            );
                            setUnreadCount((c) => Math.max(0, c - 1));
                          }
                        }}
                        className={`rounded-xl border p-2.5 text-xs cursor-pointer ${
                          n.is_read
                            ? "border-slate-200 bg-white text-slate-600"
                            : "border-indigo-200 bg-indigo-50/70 text-slate-900"
                        }`}
                      >
                        <div className="font-bold">{n.title}</div>
                        <div className="mt-0.5 text-[11px]">{n.body}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 min-w-0 p-3 sm:p-6 overflow-x-hidden">
          {children}
        </main>
      </div>

      {showPwdModal && (
        <div className="fixed inset-0 bg-[#10243B]/50 flex items-center justify-center p-4 z-50">
          <form
            onSubmit={handleChangePassword}
            className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 text-slate-900"
          >
            <h2 className="text-lg font-extrabold">Change Password</h2>
            {pwdMsg && (
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                {pwdMsg}
              </div>
            )}
            {pwdErr && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                {pwdErr}
              </div>
            )}
            <input
              type="password"
              required
              placeholder="Current Password"
              value={curPwd}
              onChange={(e) => setCurPwd(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm"
            />
            <input
              type="password"
              required
              placeholder="New Password"
              value={newPwd}
              onChange={(e) => setNewPwd(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm"
            />
            <input
              type="password"
              required
              placeholder="Confirm New Password"
              value={confirmPwd}
              onChange={(e) => setConfirmPwd(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowPwdModal(false)}
                className="flex-1 py-2 rounded-xl border border-slate-300 font-bold text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingPwd}
                className="flex-1 py-2 rounded-xl bg-[#49B9DF] text-white font-bold text-sm disabled:opacity-50"
              >
                {savingPwd ? "Saving..." : "Update"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}