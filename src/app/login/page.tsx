"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Briefcase, Lock } from "lucide-react";
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const configured = isSupabaseConfigured();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      router.push("/dashboard");
      return;
    }
    setLoading(true);
    setMsg(null);
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setLoading(false);
    if (error) {
      setMsg("Email hoặc mật khẩu không đúng. Vui lòng kiểm tra lại.");
      return;
    }
    router.push("/dashboard");
    router.refresh();
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#111113] border border-slate-200/80 dark:border-zinc-800 p-8 space-y-6 shadow-xs">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#111111] dark:bg-[#6C63FF] text-white flex items-center justify-center mx-auto">
            <Briefcase className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-bold text-[#111111] dark:text-zinc-100">
            Đăng nhập RecruitApp
          </h1>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            Không gian tuyển dụng cá nhân bảo vệ bởi Single-Owner Auth
          </p>
        </div>

        {!configured ? (
          <div className="p-4 rounded-2xl bg-[#ECEBFF]/70 dark:bg-[#6C63FF]/15 text-xs space-y-3 text-slate-700 dark:text-zinc-200">
            <div className="font-semibold text-[#5B5CE6] flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" /> Đang ở chế độ cục bộ (chưa gắn Supabase)
            </div>
            <p className="leading-relaxed">
              Bạn có thể vào thẳng Dashboard để trải nghiệm ngay. Khi nào triển khai lên Vercel, chỉ cần điền <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code>, <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> và <code className="font-mono">OWNER_EMAIL</code> để kích hoạt khóa đăng nhập riêng tư.
            </p>
            <Link
              href="/dashboard"
              className="block text-center py-2.5 rounded-full bg-[#111111] dark:bg-[#6C63FF] text-white font-semibold"
            >
              Vào ngay Dashboard →
            </Link>
          </div>
        ) : (
          <form onSubmit={handleLogin} className="space-y-4 text-xs">
            <div>
              <label className="block text-slate-500 mb-1">Email chủ sở hữu</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Mật khẩu</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"
              />
            </div>
            {msg && (
              <div className="p-2.5 rounded-xl bg-rose-50 text-rose-700 text-xs">
                {msg}
              </div>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-full bg-[#111111] dark:bg-[#6C63FF] text-white font-semibold cursor-pointer disabled:opacity-50"
            >
              {loading ? "Đang xác thực..." : "Đăng nhập"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
