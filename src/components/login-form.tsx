"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";

import { cn } from "@/lib/utils";
import { safeNextPath } from "@/lib/safe-next-path";
import { createClient } from "@/lib/supabase/client";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

export function LoginForm({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    const supabase = createClient();
    setIsLoading(true);
    setError(null);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      const next = new URLSearchParams(window.location.search).get("next");
      router.push(safeNextPath(next, "/dashboard"));
    } catch (error: unknown) {
      setError(
        error instanceof Error ? error.message : "An error occurred"
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
  <div className={cn("w-full max-w-2xl", className)} {...props}>
    <Card className="w-full border-t-4 border-t-[#E6562A] bg-white py-8 shadow-lg sm:py-10">
      {/* Card Header */}
      <CardHeader className="px-6 text-center sm:px-10">
        <CardTitle className="text-4xl font-extrabold tracking-tight text-[#1B3CBF] sm:text-5xl">
          Log in
        </CardTitle>

        <CardDescription className="text-lg">
          Welcome back, trainer.
        </CardDescription>
      </CardHeader>

      {/* Login Form */}
      <CardContent className="px-6 sm:px-10">
        <form onSubmit={handleLogin} className="space-y-7">
          {/* Email */}
          <div className="space-y-3">
            <Label htmlFor="email" className="text-lg">
              Email
            </Label>

            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              className="h-14 px-4 text-lg focus-visible:border-[#2448D8] focus-visible:ring-[#2448D8]/30 md:text-lg"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          {/* Password */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="password" className="text-lg">
                Password
              </Label>

              <Link
                href="/auth/forgot-password"
                className="text-base text-primary hover:underline sm:text-lg"
              >
                Forgot Password?
              </Link>
            </div>

            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              className="h-14 px-4 text-lg focus-visible:border-[#2448D8] focus-visible:ring-[#2448D8]/30 md:text-lg"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && (
            <p role="alert" className="text-base text-red-700">
              {error}
            </p>
          )}

          {/* Login Button */}
          <Button
            type="submit"
            size="lg"
            disabled={isLoading}
            className="h-14 w-full bg-[#2448D8] text-lg font-bold text-white hover:bg-[#1B3CBF] focus-visible:ring-[#2448D8]/40"
          >
            {isLoading ? "Logging in..." : "Log in"}
          </Button>
        </form>
      </CardContent>

      {/* Create Account */}
      <CardFooter className="justify-center border-t-0 bg-transparent px-6 sm:px-10">
        <p className="flex flex-col items-center text-center text-lg leading-tight text-muted-foreground">
        <span>Don&apos;t have an account?</span>
          <Link
            href="/auth/sign-up"
           className="whitespace-nowrap font-medium text-primary underline-offset-4 hover:underline"
          >
            Create Account
          </Link>
        </p>
      </CardFooter>
    </Card>
  </div>
);
}