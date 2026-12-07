import { SignUpForm } from "@/components/sign-up-form";

export default function Page() {
  return (
    <div
      data-login-page
      className="flex min-h-svh w-full items-center justify-center bg-[#F8F8F5] p-6 md:p-10"
    >
      <div className="w-full max-w-sm">
        <SignUpForm />
      </div>
    </div>
  );
}