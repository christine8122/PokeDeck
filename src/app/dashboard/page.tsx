import Link from "next/link";
import { ChevronRight } from "lucide-react";

import Container from "@/components/custom/Container";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import Image from "next/image";
import cardpack from "@/images/coolpack2.png";

// ---- Placeholder data will be swapped for API later ----

const stats = [
  { value: 0, label: "Cards owned", accent: "bg-[#1B3CBF]" },
  { value: 0, label: "Decks built", accent: "bg-[#E6562A]" },
  { value: 0, label: "Wishlist items", accent: "bg-[#00D580]" },
];

const recentDecks = [
  { id: "1", name: "Placeholder", cards: 0, edited: "0 days ago", color: "bg-primary" },
  { id: "2", name: "Placeholder", cards: 0, edited: "0 days ago", color: "bg-blue-700" },
  { id: "3", name: "Placeholder", cards: 0, edited: "0 days ago", color: "bg-lime-500" },
  { id: "4", name: "Placeholder", cards: 0, edited: "0 days ago", color: "bg-amber-500" },
];

type Rarity = "Rare" | "Epic" | "Legendary";

const recentCards: {
  id: string;
  name: string;
  qty: number;
  price: string;
  set: string;
  number: string;
  finish: string;
  rarity: Rarity;
  header: string;
  pill: string;
}[] = [
  { id: "1", name: "Placeholder", qty: 2, price: "$0.00", set: "Base Set", number: "#15", finish: "Rare Holo", rarity: "Rare", header: "bg-green-500", pill: "bg-green-500" },
  { id: "2", name: "Placeholder", qty: 1, price: "$0.00", set: "Base Set", number: "#4", finish: "Rare Holo", rarity: "Epic", header: "bg-amber-300", pill: "bg-amber-300" },
  { id: "3", name: "Placeholder", qty: 3, price: "$0.00", set: "Base Set", number: "#1", finish: "Rare Holo", rarity: "Legendary", header: "bg-lime-500", pill: "bg-lime-500" },
  { id: "4", name: "Placeholder", qty: 1, price: "$0.00", set: "Base Set", number: "#6", finish: "Rare Holo", rarity: "Epic", header: "bg-blue-700", pill: "bg-blue-700" },
];

const rarityRibbon: Record<Rarity, string> = {
  Rare: "bg-red-500",
  Epic: "bg-violet-600",
  Legendary: "bg-amber-400",
};

// ---- Page ----

export default function DashboardPage() {
  return (
    <Container>
      {/* Heading */}
      <header className="relative mb-6 overflow-hidden rounded-2xl bg-[#2448d8] px-5 py-6 text-white sm:py-8 sm:pr-56 sm:pl-8">
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
          Welcome back, trainer.
        </h1>

        <p className="mt-2 text-white/90">
          Pick up your next deck or see what&apos;s in your binder.
        </p>

        <Link
          href="/builder"
          className={buttonVariants({
            className: "mt-5 h-10 gap-2 px-4 font-bold",
          })}
        >
          <span aria-hidden="true">+</span>
          New Deck
        </Link>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-8 hidden items-center justify-center sm:flex lg:right-16"
        >
          <div className="absolute h-40 w-44 bg-[radial-gradient(ellipse_at_center,rgba(147,197,253,0.45),transparent_72%)]" />
          <Image
            src={cardpack}
            alt=""
            sizes="176px"
            className="relative h-40 w-44 rotate-6 object-contain drop-shadow-xl"
          />
        </div>
      </header>

      {/* Stat cards */}
      <section className="mb-6 grid grid-cols-3 gap-2 sm:gap-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="flex min-w-0 items-center gap-2 rounded-xl sm:gap-3 border border-border bg-card px-2 py-3 sm:px-3"
          >
            <span
              aria-hidden="true"
              className={`h-13 w-1.5 shrink-0 rounded-full ${stat.accent}`}
            />
            <div>
              <p className="text-3xl leading-none font-extrabold">{stat.value}</p>
              <p className="mt-1 text-xs leading-tight text-muted-foreground sm:text-sm">
                {stat.label}
              </p>
            </div>
          </div>
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Recent decks */}
        <Card className="min-w-0 shadow-sm">
          <CardHeader>
            <CardTitle className="text-xl font-bold">Recent Decks</CardTitle>
            <CardAction>
              <Link
                href="/builder"
                className={buttonVariants({ variant: "link", size: "default" })}
              >
                <span>View Builder</span>
                <ChevronRight className="size-4" />
              </Link>
            </CardAction>
          </CardHeader>

          <CardContent>
            <ul className="space-y-2.5">
              {recentDecks.map((deck) => (
                <li key={deck.id}>
                  <Link
                    href={`/builder/${deck.id}`}
                    className="flex items-center gap-3 rounded-lg border border-border bg-background p-2.5 transition-colors hover:border-primary/50"
                  >
                    <span
                      aria-hidden="true"
                      className={`size-12 shrink-0 rounded-md ${deck.color}`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-base font-extrabold">{deck.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {deck.cards} cards · edited {deck.edited}
                      </p>
                    </div>
                    <ChevronRight
                      aria-hidden="true"
                      className="size-4 shrink-0 text-primary"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        {/* Recently added */}
        <Card className="min-w-0 shadow-sm">
          <CardHeader>
            <CardTitle className="text-xl font-bold">Recently added</CardTitle>
            <CardAction>
              <Link
                href="/collection"
                className={buttonVariants({ variant: "link", size: "default" })}
              >
                <span>View Collection</span>
                <ChevronRight
                  aria-hidden="true"
                  className="size-4 shrink-0 text-primary"
                />
              </Link>
            </CardAction>
          </CardHeader>

          <CardContent>
            <div className="grid min-h-[280px] grid-cols-2 gap-3 lg:grid-cols-3">
              {recentCards.slice(0, 3).map((card) => (
                <CollectionPreviewCard key={card.id} card={card} />
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </Container>
  );
}

// ---- Mini TCG card used in "Recently added" ----

function CollectionPreviewCard({ card }: { card: (typeof recentCards)[number] }) {
  return (
    <Card className="relative min-w-0 gap-3 overflow-hidden pt-0 shadow-md sm:gap-5">
      {/* Rarity ribbon */}
      <span
        className={`absolute -left-8 top-4 z-10 w-28 -rotate-45 py-1 text-center text-xs font-bold text-white shadow ${rarityRibbon[card.rarity]}`}
      >
        {card.rarity}
      </span>

      {/* Colored header bar */}
      <div className={`flex items-center justify-between gap-1 px-2 py-2 ${card.header}`}>
        <span className="min-w-0 flex-1 truncate text-center text-xs font-extrabold uppercase tracking-wide text-white [text-shadow:2px_3px_4px_rgba(0,0,0,0.7)]">
          {card.name}
        </span>
        <span className="shrink-0 rounded-full bg-white px-2 py-1 text-xs font-semibold">
          x{card.qty}
        </span>
      </div>

      <CardContent className="space-y-3 p-2">
        <div className="flex items-start">
          {/* Swap for <Image /> once you have card art */}
          <div className="flex aspect-[5/7] flex-1 items-center justify-center rounded-md bg-muted text-sm font-semibold text-muted-foreground">
            Picture
          </div>
        </div>

        <p className="text-sm text-muted-foreground">
          {card.set} · {card.number}
        </p>

        <span
          className={`inline-block rounded-full px-2 py-1 text-xs font-semibold text-white ${card.pill}`}
        >
          {card.finish}
        </span>
      </CardContent>
    </Card>
  );
}