export default function Container({ children }: { children: React.ReactNode }) {
  // data-login-page -> remove the width limit and padding
  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-8 has-[>[data-login-page]]:max-w-none has-[>[data-login-page]]:p-0">
      {children}
    </div>
  );
}