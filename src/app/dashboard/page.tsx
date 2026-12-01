"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronRight, Globe, Lock } from "lucide-react";

import Container from "@/components/custom/Container";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import PokemonCard from "@/components/ui/PokemonCard";
import { getTypeColor } from "@/components/custom/CardArt";
import { createClient } from "@/lib/supabase/client";
import { DeckRow } from "@/lib/supabase/types";
import {
  CARD_COLUMNS,
  CARDS_TABLE,
  cardNumberFromId,
  decodeTypes,
  parseHp,
  type CardRow,
} from "@/lib/tcg-cards";

// How many decks show under Recent Decks
const RECENT_DECK_COUNT = 5;

// How many cards show under Recently added to collection
const RECENT_CARD_COUNT = 4;

// One row of user_collections, with the card's details joined in
type CollectionRow = {
  card_id: string;
  card_quantity: number | null;
  cards: CardRow;
};

// The card details the dashboard needs (enough for the card art and its color)
type PreviewCard = {
  id: string;
  name: string;
  types: string[];
  set: string;
  number: string;
  hp: number | null;
  stage?: string;
};

function rowToPreviewCard(row: CardRow): PreviewCard {
  return {
    id: row.id,
    name: row.name,
    types: decodeTypes(row.types),
    set: row.set,
    number: cardNumberFromId(row.id),
    hp: parseHp(row.hp),
    stage: row.stage ?? undefined,
  };
}

export default function DashboardPage() {
  const router = useRouter();
  const [decks, setDecks] = useState<DeckRow[]>([]);
  const [cardsById, setCardsById] = useState<Map<string, PreviewCard>>(new Map());
  const [recentCollection, setRecentCollection] = useState<{ card: PreviewCard; qty: number }[]>([]);
  const [cardsOwned, setCardsOwned] = useState(0);
  const [status, setStatus] = useState<"loading" | "loggedOut" | "ready" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState("");

  // Load your decks, then just the cards the dashboard needs to show
  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;

    async function loadDashboard() {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (cancelled) return;

      if (userError || !userData.user) {
        setStatus("loggedOut");
        return;
      }

      // Newest decks first (ids count up as decks are created)
      const { data: deckData, error: deckError } = await supabase
        .from("user_decks")
        .select("*")
        .eq("owner_id", userData.user.id)
        .order("id", { ascending: false });
      if (cancelled) return;

      if (deckError) {
        setErrorMessage(deckError.message);
        setStatus("error");
        return;
      }

      const loadedDecks: DeckRow[] = deckData ?? [];

      // Only fetch the cards we need for the deck list: the first card of each
      // recent deck, for its color square
      const neededIds = new Set<string>();
      for (const deck of loadedDecks.slice(0, RECENT_DECK_COUNT)) {
        if (deck.cards.length > 0) neededIds.add(deck.cards[0]);
      }

      const loadedCards = new Map<string, PreviewCard>();
      if (neededIds.size > 0) {
        const { data: cardData, error: cardError } = await supabase
          .from(CARDS_TABLE)
          .select(CARD_COLUMNS)
          .in("id", [...neededIds]);
        if (cancelled) return;

        // Missing cards just show a gray dot, so this isn't worth failing over
        if (cardError) console.log(cardError.message);

        for (const row of (cardData ?? []) as CardRow[]) {
          loadedCards.set(row.id, rowToPreviewCard(row));
        }
      }

      // Your collection, with each card's details joined in, newest first
      const userId = userData.user.id;

      async function fetchCollection(newestFirst: boolean) {
        let query = supabase
          .from("user_collections")
          .select(`card_id, card_quantity, cards!inner(${CARD_COLUMNS})`)
          .eq("user_id", userId);

        if (newestFirst) {
          query = query.order("created_at", { ascending: false });
        }

        return await query;
      }

      let collectionResult = await fetchCollection(true);

      // If the table doesn't have a created_at column, load it without sorting
      if (collectionResult.error) {
        collectionResult = await fetchCollection(false);
      }
      if (cancelled) return;

      // The rest of the dashboard still works without the collection
      if (collectionResult.error) console.log(collectionResult.error.message);

      const collectionRows = (collectionResult.data ?? []) as unknown as CollectionRow[];

      // Every copy counts toward "Cards owned"
      const totalOwned = collectionRows.reduce(
        (sum, row) => sum + Number(row.card_quantity ?? 0),
        0,
      );

      const recentCards = collectionRows.slice(0, RECENT_CARD_COUNT).map((row) => ({
        card: rowToPreviewCard(row.cards),
        qty: Number(row.card_quantity ?? 1),
      }));

      setDecks(loadedDecks);
      setCardsById(loadedCards);
      setCardsOwned(totalOwned);
      setRecentCollection(recentCards);
      setStatus("ready");
    }

    loadDashboard();

    return () => {
      cancelled = true;
    };
  }, []);

  if (status === "loading") {
    return (
      <Container>
        <p className="py-16 text-center text-lg text-muted-foreground">Loading your dashboard...</p>
      </Container>
    );
  }

  if (status === "loggedOut") {
    return (
      <Container>
        <div className="py-16 text-center">
          <h1 className="text-3xl font-bold">You&apos;re not logged in</h1>
          <p className="mt-2 text-lg text-muted-foreground">Log in to see your collection and decks.</p>
          <Link
            href="/auth/login"
            className="mt-6 inline-flex h-12 items-center rounded-lg bg-primary px-6 text-base font-medium text-primary-foreground hover:bg-primary/80"
          >
            Log in
          </Link>
        </div>
      </Container>
    );
  }

  if (status === "error") {
    return (
      <Container>
        <div className="py-16 text-center">
          <p className="text-lg font-medium">Couldn&apos;t load your dashboard.</p>
          <p className="mt-2 text-base text-muted-foreground">{errorMessage}</p>
        </div>
      </Container>
    );
  }

  // ---- Numbers for the stat cards ----

  const publicDecks = decks.filter((deck) => deck.public).length;

  const stats = [
    { value: cardsOwned, label: "Cards owned", ring: "ring-yellow-300" },
    { value: decks.length, label: "Decks built", ring: "ring-green-300" },
    { value: publicDecks, label: "Public decks", ring: "ring-pink-300" },
  ];

  const recentDecks = decks.slice(0, RECENT_DECK_COUNT);

  return (
    <Container>
      {/* Heading */}
      <header className="mb-8">
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl">Welcome Back</h1>
        <p className="mt-2 text-lg text-muted-foreground sm:text-2xl">
          Here&apos;s where your collection and decks stand.
        </p>
      </header>

      {/* Stat cards */}
      <section className="mb-8 grid gap-6 sm:grid-cols-3">
        {stats.map((stat) => (
          <Card key={stat.label} className={`ring-2 shadow-sm ${stat.ring}`}>
            <CardContent>
              <p className="text-5xl font-extrabold">{stat.value}</p>
              <p className="mt-1 text-2xl text-muted-foreground">{stat.label}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      {/* Recent decks */}
      <Card className="mb-8 shadow-sm">
        <CardHeader>
          <CardTitle className="text-3xl font-bold">Recent Decks</CardTitle>
          <CardAction>
            <Link
              href="/builder"
              className={buttonVariants({ variant: "link", size: "default" })}
            >
              <span className="text-lg">Open builder</span>
              <ChevronRight className="h-6 w-6" />
            </Link>
          </CardAction>
        </CardHeader>

        <CardContent>
          {recentDecks.length === 0 && (
            <p className="py-6 text-center text-lg text-muted-foreground">
              You haven&apos;t saved any decks yet.{" "}
              <Link href="/builder" className="font-semibold text-foreground underline">
                Build your first one
              </Link>
              .
            </p>
          )}

          <ul className="divide-y divide-border">
            {recentDecks.map((deck) => {
              // The deck's color comes from its first card's type
              const firstCard = cardsById.get(deck.cards[0]);
              const color = getTypeColor(firstCard?.types[0]);

              return (
                <li key={deck.id}>
                  <Link
                    href={`/builder/${deck.id}`}
                    className="flex items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-muted"
                  >
                    <span className={`size-12 shrink-0 rounded-lg sm:size-16 ${color}`} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xl sm:text-2xl">{deck.name || "Untitled Deck"}</p>
                      <p className="text-base text-muted-foreground sm:text-lg">
                        {deck.cards.length} / 60 cards
                      </p>
                    </div>

                    {/* Public or private badge */}
                    {deck.public && (
                      <span className="hidden items-center gap-1 rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-800 sm:inline-flex">
                        <Globe className="size-3" />
                        Public
                      </span>
                    )}
                    {!deck.public && (
                      <span className="hidden items-center gap-1 rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground sm:inline-flex">
                        <Lock className="size-3" />
                        Private
                      </span>
                    )}

                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      {/* Recently added to collection */}
      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle className="text-3xl font-bold">Recently added to collection</CardTitle>
          <CardAction>
            <Link
              href="/collection"
              className={buttonVariants({ variant: "link", size: "default" })}
            >
              <span className="text-lg">View collection</span>
              <ChevronRight className="h-6 w-6" />
            </Link>
          </CardAction>
        </CardHeader>

        <CardContent>
          {recentCollection.length === 0 && (
            <p className="py-6 text-center text-lg text-muted-foreground">
              Your collection is empty.{" "}
              <Link href="/collection" className="font-semibold text-foreground underline">
                Add your first cards
              </Link>
              .
            </p>
          )}

          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {recentCollection.map(({ card, qty }) => (
              <PokemonCard
                key={card.id}
                card={card}
                // Same as the collection page: only show the badge at 2 or more
                copies={qty > 1 ? qty : 0}
                label={`View ${card.name} in your collection`}
                onOpen={() => router.push("/collection")}
              />
            ))}
          </div>
        </CardContent>
      </Card>
    </Container>
  );
}