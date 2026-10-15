import { LoginForm } from "@/components/login-form";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-center text-xs font-semibold tracking-[0.2em] text-teal-700">SYSTEMS LIMITED CANTEEN</p>
        <h1 className="mt-2 mb-8 text-center text-3xl font-bold text-slate-900">CANTEEN POS</h1>
        <LoginForm />
      </div>
    </main>
  );
}
