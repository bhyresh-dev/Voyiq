"use client";

import React, { useState } from "react";
import { Compass, Mail, Lock, User, Sparkles, ShieldCheck } from "lucide-react";
import { insforge } from "@/lib/insforge";
import { useVoyiq } from "@/lib/VoyiqContext";

export default function AuthScreen() {
  const { showToast, refreshSession } = useVoyiq();
  const [isLogin, setIsLogin] = useState(true);
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authName, setAuthName] = useState("");
  const [loadingAuth, setLoadingAuth] = useState(false);
  const [showOtpVerification, setShowOtpVerification] = useState(false);
  const [verificationCode, setVerificationCode] = useState("");
  const [loadingResend, setLoadingResend] = useState(false);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingAuth(true);
    try {
      if (isLogin) {
        const { error } = await insforge.auth.signInWithPassword({
          email: authEmail,
          password: authPassword,
        });
        if (error) throw error;
        await refreshSession();
        showToast("Signed in successfully!");
      } else {
        const { data, error } = await insforge.auth.signUp({
          email: authEmail,
          password: authPassword,
        });
        if (error) throw error;

        showToast("Verification code sent to your email!");
        setShowOtpVerification(true);
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoadingAuth(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingAuth(true);
    try {
      const { data, error } = await insforge.auth.verifyEmail({
        email: authEmail,
        otp: verificationCode,
      });
      if (error) throw error;

      if (data?.user) {
        const { error: dbError } = await insforge.database.from('users').upsert([{
          id: data.user.id,
          email: authEmail,
          username: authName || "Traveler",
          role: 'user'
        }]);
        if (dbError) {
          console.error("Database user profile creation error:", dbError);
        }
      }

      await refreshSession();
      showToast("Email verified and signed in successfully!");
      setShowOtpVerification(false);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Verification failed");
    } finally {
      setLoadingAuth(false);
    }
  };

  const handleResendCode = async () => {
    setLoadingResend(true);
    try {
      const { error } = await insforge.auth.resendVerificationEmail({
        email: authEmail,
      });
      if (error) throw error;
      showToast("Verification code resent to your email.");
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : "Failed to resend code");
    } finally {
      setLoadingResend(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-6 relative overflow-hidden text-slate-100">
      <div className="absolute inset-0 z-0">
        <div className="absolute top-1/4 left-1/4 w-[500px] h-[500px] bg-blue-600/10 blur-[120px] rounded-full mix-blend-screen pointer-events-none"></div>
        <div className="absolute bottom-1/4 right-1/4 w-[400px] h-[400px] bg-emerald-600/10 blur-[100px] rounded-full mix-blend-screen pointer-events-none"></div>
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10"></div>
      </div>

      <div className="w-full max-w-md bg-slate-900/60 backdrop-blur-xl border border-slate-800 rounded-3xl p-8 z-10 shadow-2xl relative">
        {showOtpVerification ? (
          <div>
            <div className="text-center mb-8">
              <div className="inline-flex p-3 bg-emerald-600/10 text-emerald-400 rounded-2xl mb-4 shadow-[0_0_20px_rgba(16,185,129,0.2)]">
                <ShieldCheck className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-blue-400 to-emerald-400 bg-clip-text text-transparent">Verify Email</h2>
              <p className="text-slate-400 text-sm mt-2">
                We've sent a 6-digit verification code to <span className="text-slate-200 font-semibold">{authEmail}</span>.
              </p>
            </div>

            <form onSubmit={handleVerifyOtp} className="space-y-5">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-400 block">Verification Code</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input
                    type="text"
                    required
                    maxLength={6}
                    pattern="[0-9]{6}"
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ""))}
                    className="w-full bg-slate-950/50 border border-slate-800 rounded-xl pl-10 pr-4 py-3 text-sm tracking-[0.25em] font-mono text-center focus:outline-none focus:border-emerald-500 transition-colors placeholder-slate-600"
                    placeholder="000000"
                  />
                </div>
                <p className="text-[10px] text-slate-500 text-center">Enter the 6-digit code from your inbox.</p>
              </div>

              <button
                type="submit"
                disabled={loadingAuth}
                className="w-full bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 disabled:from-slate-800 disabled:to-slate-800 transition-all text-white font-bold rounded-xl py-3.5 text-sm shadow-[0_0_20px_rgba(16,185,129,0.3)] flex justify-center items-center gap-2"
              >
                {loadingAuth ? "Verifying..." : "Verify & Activate Workspace"}
              </button>
            </form>

            <div className="mt-6 flex flex-col items-center gap-3">
              <button
                type="button"
                disabled={loadingResend}
                onClick={handleResendCode}
                className="text-xs text-slate-400 hover:text-emerald-400 transition-colors disabled:text-slate-600 font-medium"
              >
                {loadingResend ? "Resending..." : "Didn't receive a code? Resend"}
              </button>
              
              <button
                type="button"
                onClick={() => {
                  setShowOtpVerification(false);
                  setVerificationCode("");
                }}
                className="text-xs text-slate-500 hover:text-slate-300 transition-colors font-medium"
              >
                Back to Authentication
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div className="text-center mb-8">
              <div className="inline-flex p-3 bg-blue-600/10 text-blue-400 rounded-2xl mb-4 shadow-[0_0_20px_rgba(37,99,235,0.2)]">
                <Compass className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-blue-400 to-emerald-400 bg-clip-text text-transparent">Voyiq</h2>
              <p className="text-slate-400 text-sm mt-1">Premium AI Travel Intelligence</p>
            </div>

            <form onSubmit={handleAuth} className="space-y-5">
              {!isLogin && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-400 block">Full Name</label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                      type="text"
                      required
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      className="w-full bg-slate-950/50 border border-slate-800 rounded-xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-blue-500 transition-colors placeholder-slate-600"
                      placeholder="Alex Wander"
                    />
                  </div>
                </div>
              )}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-400 block">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    className="w-full bg-slate-950/50 border border-slate-800 rounded-xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-blue-500 transition-colors placeholder-slate-600"
                    placeholder="alex@example.com"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-400 block">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input
                    type="password"
                    required
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    className="w-full bg-slate-950/50 border border-slate-800 rounded-xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-blue-500 transition-colors placeholder-slate-600"
                    placeholder="••••••••"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={loadingAuth}
                className="w-full bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 disabled:from-slate-800 disabled:to-slate-800 transition-all text-white font-bold rounded-xl py-3.5 text-sm shadow-[0_0_20px_rgba(37,99,235,0.3)] flex justify-center items-center gap-2"
              >
                {loadingAuth ? "Processing..." : isLogin ? "Sign In to Workspace" : "Create Account"}
                {!loadingAuth && !isLogin && <Sparkles className="w-4 h-4" />}
              </button>
            </form>

            <div className="mt-6 text-center">
              <button
                type="button"
                onClick={() => setIsLogin(!isLogin)}
                className="text-xs text-slate-400 hover:text-blue-400 transition-colors"
              >
                {isLogin ? "Need an account? Create one" : "Already have an account? Sign in"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
