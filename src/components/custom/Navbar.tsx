"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { LogoutButton } from "../logout-button";
import Image from "next/image";
import pokeball from "@/images/pokeball.png";

const navLinks = [
  { href: "/", label: "Home" },
  { href: "/dashboard", label: "Dashboard" },
  { href: "/builder", label: "Builder" },
  { href: "/collection", label: "Collection" },
];

export default function Navbar() {
  const pathname = usePathname();
  const [loggedIn, setLoggedIn] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();
    let mounted = true;
    let authChanged = false;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;

      authChanged = true;
      setLoggedIn(session !== null);
      setAuthLoading(false);
    });

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted || authChanged) return;

      setLoggedIn(!error && data.session !== null);
      setAuthLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  return (
    <nav
      aria-label="Main navigation"
      className="w-full border-b border-border bg-white"
    >
      <div className="flex w-full items-center gap-3 px-9 py-3 md:grid md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        {/* PokéDecks Logo */}
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 md:justify-self-start">
          <Image
            src={pokeball}
            alt=""
            width={28}
            height={28}
            className="shrink-0" />
          <span className="text-xl font-extrabold tracking-tight sm:text-2xl">
            PokéDecks
          </span>
        </Link>

        {/* Navigation Links */}
        <div className="flex min-w-0 flex-1 items-center gap-3 overflow-x-auto whitespace-nowrap md:justify-center md:gap-5">
          {navLinks.map(({ href, label }) => {
            const isActive =
              pathname === href ||
              (href !== "/" && pathname.startsWith(`${href}/`));

            return (
              <Link
                key={href}
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={`shrink-0 border-b-2 px-1 py-2 text-base font-bold transition-colors md:text-lg ${
                isActive
                  ? "border-primary text-primary"
                  : "border-transparent text-foreground hover:text-primary"
               }`}
              >
                {label}
              </Link>
            );
          })}
        </div>

        {/* Sign in / Logout */}
        <div className="shrink-0 md:justify-self-end">
          {!authLoading &&
            (loggedIn ? (
              <LogoutButton />
            ) : (
              <Link
                href="/auth/login"
                className={buttonVariants({ variant: "outline" })}
              >
                Sign in
              </Link>
            ))}
        </div>
      </div>
    </nav>
  );
}