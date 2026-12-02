import { LoginForm } from "@/components/login-form";

export default function Page() {
  return (
    <div
      data-login-page
      className="relative isolate flex min-h-svh w-full items-center justify-center bg-[#F8F8F5] p-6 md:p-10"
    >
      {/* Fade the pattern so the form is easy to follow. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.12]"
        style={{
          backgroundImage: "url('/images/pattern1.png')",
          backgroundRepeat: "repeat",
          backgroundSize: "420px auto",
        }}
      />

      {/* Keep the login card centered above the pattern. */}
      <div className="relative w-full max-w-sm">
        <LoginForm />
      </div>
    </div>
  );
}