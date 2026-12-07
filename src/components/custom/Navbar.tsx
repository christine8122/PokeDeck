"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Hammer,
  Home,
  LayoutDashboard,
  Library,
  LogIn,
  Menu,
  User,
  X,
} from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import pokeball from "@/images/pokeball.png";
import { createClient } from "@/lib/supabase/client";
import { LogoutButton } from "../logout-button";

// Desktop and mobile use the same links. The mobile menu also shows the icons.
const navLinks = [
  { href: "/", label: "Home", icon: Home },
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/builder", label: "Builder", icon: Hammer },
  { href: "/collection", label: "Collection", icon: Library },
  { href: "/profile", label: "Profile", icon: User },
];

export default function Navbar() {
  const pathname = usePathname();
  const [loggedIn, setLoggedIn] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);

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

  // Close the mobile menu whenever you go to a new page.
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // "/builder/12" should still highlight Builder. Home only matches "/".
  const isActive = (href: string) =>
    pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));

  return (
    <nav
      aria-label="Main navigation"
      className="sticky top-0 z-50 w-full border-b border-border bg-white lg:relative lg:z-auto"
    >
      <div className="flex h-16 w-full items-center px-4 sm:px-8 lg:grid lg:h-20 lg:grid-cols-[1fr_auto_1fr] lg:gap-6 lg:px-9">
        {/* PokéDecks logo */}
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2 lg:justify-self-start"
        >
          <Image
            src={pokeball}
            alt=""
            width={28}
            height={28}
            className="shrink-0"
          />
          <span className="text-xl font-extrabold tracking-tight sm:text-2xl">
            PokéDecks
          </span>
        </Link>

        {/* Desktop links stay centered between the logo and sign-in button. */}
        <div className="hidden items-center justify-center gap-5 lg:flex">
          {navLinks.map(({ href, label }) => {
            const active = isActive(href);

            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`shrink-0 border-b-2 px-1 py-2 text-lg font-bold transition-colors ${
                  active
                    ? "border-primary text-primary"
                    : "border-transparent text-foreground hover:text-primary"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </div>

        {/* Desktop sign in / logout */}
        <div className="hidden justify-self-end lg:block">
          {!authLoading &&
            (loggedIn ? (
              <LogoutButton />
            ) : (
              <Link
                href="/auth/login"
                aria-current={isActive("/auth/login") ? "page" : undefined}
                className={buttonVariants({ variant: "outline" })}
              >
                Sign in
              </Link>
            ))}
        </div>

        {/* Mobile menu. The popover handles Escape and tapping outside. */}
        <Popover open={menuOpen} onOpenChange={setMenuOpen}>
          <PopoverTrigger
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            className="ml-auto flex size-11 items-center justify-center rounded-xl hover:bg-muted lg:hidden"
          >
            {menuOpen ? (
              <X aria-hidden="true" className="size-6" />
            ) : (
              <Menu aria-hidden="true" className="size-6" />
            )}
          </PopoverTrigger>

          <PopoverContent
            align="end"
            sideOffset={8}
            aria-label="Mobile navigation"
            className="flex w-64 max-w-[calc(100vw-2rem)] flex-col gap-1 rounded-xl bg-white/95 p-2 text-slate-900 shadow-lg ring-1 ring-slate-200 lg:hidden"
          >
            {navLinks.map(({ href, label, icon: Icon }) => {
              const active = isActive(href);

              return (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMenuOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-lg px-3 py-3 font-bold transition-colors ${
                    active
                      ? "bg-primary/10 text-primary"
                      : "text-foreground hover:bg-muted"
                  }`}
                >
                  <Icon aria-hidden="true" className="size-4" />
                  {label}
                </Link>
              );
            })}

            {!authLoading && (
              <div className="mt-1 border-t border-border pt-2">
                {loggedIn ? (
                  <LogoutButton />
                ) : (
                  <Link
                    href="/auth/login"
                    onClick={() => setMenuOpen(false)}
                    aria-current={isActive("/auth/login") ? "page" : undefined}
                    className={buttonVariants({
                      variant: "outline",
                      className: "w-full justify-start gap-3",
                    })}
                  >
                    <LogIn aria-hidden="true" className="size-4" />
                    Sign in
                  </Link>
                )}
              </div>
            )}
          </PopoverContent>
        </Popover>
      </div>
    </nav>
  );
}