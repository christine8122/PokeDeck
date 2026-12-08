"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Globe, Lock, X } from "lucide-react";

import Container from "@/components/custom/Container";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import PokemonCard from "@/components/ui/PokemonCard";
import { getTypeColor } from "@/components/custom/CardArt";
import cardpack from "@/images/coolpack2.png";
import { createClient } from "@/lib/supabase/client";
import {
  CARD_COLUMNS,
  CARDS_TABLE,
  cardNumberFromId,
  decodeTypes,
  parseHp,
  type CardRow,
} from "@/lib/tcg-cards";
import { Tables } from "@/lib/supabase/database.types";

type DeckRow = Tables<"user_decks">;

// How many decks show under Recent Decks
const RECENT_DECK_COUNT = 4;

// How many cards show under Recently added
const RECENT_CARD_COUNT = 3;

// How many wishlist cards show on the dashboard itself
const WISHLIST_PREVIEW_COUNT = 4;

// How many wishlist cards show per page in the wishlist modal
const WISHLIST_PAGE_SIZE = 8;

// How many card ids to ask Supabase for at once (keeps the request URL short)
const CARD_FETCH_CHUNK = 100;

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

// A card one of your decks uses that you don't own enough copies of
type WishlistItem = {
  card: PreviewCard;
  missing: number;
  deckId: number;
  deckName: string;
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
  const [cardsById, setCardsById] = useState<Map<string, PreviewCard>>(
    new Map(),
  );
  const [recentCollection, setRecentCollection] = useState<
    { card: PreviewCard; qty: number }[]
  >([]);
  const [cardsOwned, setCardsOwned] = useState(0);
  const [wishlist, setWishlist] = useState<WishlistItem[]>([]);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [wishlistPage, setWishlistPage] = useState(0);
  const [status, setStatus] = useState<
    "loading" | "loggedOut" | "ready" | "error"
  >("loading");
  const [errorMessage, setErrorMessage] = useState("");

  // Stop the page behind the wishlist modal from scrolling while it's open
  useEffect(() => {
    if (!wishlistOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [wishlistOpen]);

  // Escape closes the wishlist modal
  useEffect(() => {
    if (!wishlistOpen) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setWishlistOpen(false);
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [wishlistOpen]);

  // Load your decks and collection, then just the cards the dashboard needs to show
  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;

    async function loadDashboard() {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();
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
      const userId = userData.user.id;

      // Your collection, with each card's details joined in, newest first
      const collectionResult = await supabase
        .from("user_collections")
        .select(`card_id, card_quantity, cards!inner(${CARD_COLUMNS})`)
        .eq("user_id", userId)
        .order("added_at", { ascending: false });
      if (cancelled) return;

      // The rest of the dashboard still works without the collection
      if (collectionResult.error) console.log(collectionResult.error.message);

      const collectionRows = (collectionResult.data ??
        []) as unknown as CollectionRow[];

      // Every copy counts toward "Cards owned"
      const totalOwned = collectionRows.reduce(
        (sum, row) => sum + Number(row.card_quantity ?? 0),
        0,
      );

      const recentCards = collectionRows
        .slice(0, RECENT_CARD_COUNT)
        .map((row) => ({
          card: rowToPreviewCard(row.cards),
          qty: Number(row.card_quantity ?? 1),
        }));

      // ---- Wishlist: cards your decks use that you don't own enough of ----

      // How many copies of each card you own
      const ownedQty = new Map<string, number>();
      for (const row of collectionRows) {
        const current = ownedQty.get(row.card_id) ?? 0;
        ownedQty.set(row.card_id, current + Number(row.card_quantity ?? 0));
      }

      // The most copies of each card any one deck uses, and the newest deck that uses it.
      // Decks are newest first, so the first deck we see a card in is the newest one.
      const neededQty = new Map<string, number>();
      const deckForCard = new Map<string, DeckRow>();
      for (const deck of loadedDecks) {
        const copiesInDeck = new Map<string, number>();
        for (const cardId of deck.cards) {
          copiesInDeck.set(cardId, (copiesInDeck.get(cardId) ?? 0) + 1);
        }

        for (const [cardId, copies] of copiesInDeck) {
          if (copies > (neededQty.get(cardId) ?? 0)) {
            neededQty.set(cardId, copies);
          }
          if (!deckForCard.has(cardId)) {
            deckForCard.set(cardId, deck);
          }
        }
      }

      const missingCards: { cardId: string; missing: number; deck: DeckRow }[] =
        [];
      for (const [cardId, needed] of neededQty) {
        const missing = needed - (ownedQty.get(cardId) ?? 0);
        const deck = deckForCard.get(cardId);
        if (missing > 0 && deck) {
          missingCards.push({ cardId, missing, deck });
        }
      }

      // ---- Load card details ----
      // The first card of each recent deck (for its color square) plus every wishlist card
      const neededIds = new Set<string>();
      for (const deck of loadedDecks.slice(0, RECENT_DECK_COUNT)) {
        if (deck.cards.length > 0) neededIds.add(deck.cards[0]);
      }
      for (const item of missingCards) {
        neededIds.add(item.cardId);
      }

      // Big wishlists can have hundreds of cards, so ask for them in chunks
      const loadedCards = new Map<string, PreviewCard>();
      const idList = [...neededIds];
      for (let i = 0; i < idList.length; i += CARD_FETCH_CHUNK) {
        const chunk = idList.slice(i, i + CARD_FETCH_CHUNK);
        const { data: cardData, error: cardError } = await supabase
          .from(CARDS_TABLE)
          .select(CARD_COLUMNS)
          .in("id", chunk);
        if (cancelled) return;

        // Missing cards just get skipped, so this isn't worth failing over
        if (cardError) {
          console.log(cardError.message);
          continue;
        }

        for (const row of (cardData ?? []) as CardRow[]) {
          loadedCards.set(row.id, rowToPreviewCard(row));
        }
      }

      const wishlistItems: WishlistItem[] = [];
      for (const item of missingCards) {
        const card = loadedCards.get(item.cardId);
        if (!card) continue;
        wishlistItems.push({
          card,
          missing: item.missing,
          deckId: item.deck.id,
          deckName: item.deck.name || "Untitled Deck",
        });
      }

      setDecks(loadedDecks);
      setCardsById(loadedCards);
      setCardsOwned(totalOwned);
      setRecentCollection(recentCards);
      setWishlist(wishlistItems);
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
        <p className="py-16 text-center text-lg text-muted-foreground">
          Loading your dashboard...
        </p>
      </Container>
    );
  }

  if (status === "loggedOut") {
    return (
      <Container>
        <div className="py-16 text-center">
          <h1 className="text-3xl font-bold">You&apos;re not logged in</h1>
          <p className="mt-2 text-lg text-muted-foreground">
            Log in to see your collection and decks.
          </p>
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
          <p className="text-lg font-medium">
            Couldn&apos;t load your dashboard.
          </p>
          <p className="mt-2 text-base text-muted-foreground">{errorMessage}</p>
        </div>
      </Container>
    );
  }

  // ---- Numbers for the stat cards ----

  const stats = [
    { value: cardsOwned, label: "Cards owned", accent: "bg-[#1B3CBF]" },
    { value: decks.length, label: "Decks built", accent: "bg-[#E6562A]" },
    { value: wishlist.length, label: "Wishlist items", accent: "bg-[#00D580]" },
  ];

  const recentDecks = decks.slice(0, RECENT_DECK_COUNT);

  const wishlistPreview = wishlist.slice(0, WISHLIST_PREVIEW_COUNT);

  // Pages for the wishlist modal
  const wishlistPageCount = Math.max(
    1,
    Math.ceil(wishlist.length / WISHLIST_PAGE_SIZE),
  );
  const pageStart = wishlistPage * WISHLIST_PAGE_SIZE;
  const wishlistPageItems = wishlist.slice(
    pageStart,
    pageStart + WISHLIST_PAGE_SIZE,
  );

  function openWishlist() {
    setWishlistPage(0);
    setWishlistOpen(true);
  }

  function renderWishlistItem(item: WishlistItem) {
    return (
      <div key={item.card.id} className="flex flex-col gap-2">
        <PokemonCard
          card={item.card}
          label={`Open ${item.deckName} in the builder`}
          onOpen={() => router.push(`/builder/${item.deckId}`)}
        />
        <p className="truncate text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">
            Need {item.missing}
          </span>{" "}
          for {item.deckName}
        </p>
      </div>
    );
  }

  let wishlistEmptyText = "You own every card in your decks. Nice!";
  if (decks.length === 0) {
    wishlistEmptyText =
      "Build a deck and any cards you don't own will show up here.";
  }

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
              <p className="text-3xl leading-none font-extrabold">
                {stat.value}
              </p>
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
            {recentDecks.length === 0 && (
              <p className="py-6 text-center text-base text-muted-foreground">
                You haven&apos;t saved any decks yet.{" "}
                <Link
                  href="/builder"
                  className="font-semibold text-foreground underline"
                >
                  Build your first one
                </Link>
                .
              </p>
            )}

            <ul className="space-y-2.5">
              {recentDecks.map((deck) => {
                // The deck's color comes from its first card's type
                const firstCard = cardsById.get(deck.cards[0]);
                const color = getTypeColor(firstCard?.types[0]);

                return (
                  <li key={deck.id}>
                    <Link
                      href={`/builder/${deck.id}`}
                      className="flex items-center gap-3 rounded-lg border border-border bg-background p-2.5 transition-colors hover:border-primary/50"
                    >
                      <span
                        aria-hidden="true"
                        className={`size-12 shrink-0 rounded-md ${color}`}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-base font-extrabold">
                          {deck.name || "Untitled Deck"}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {deck.cards.length} / 60 cards
                        </p>
                      </div>

                      {/* Public or private badge */}
                      {deck.public && (
                        <span className="hidden items-center gap-1 rounded-full bg-green-100 px-2 py-1 text-xs font-semibold text-green-800 sm:inline-flex">
                          <Globe className="size-3" />
                          Public
                        </span>
                      )}
                      {!deck.public && (
                        <span className="hidden items-center gap-1 rounded-full bg-muted px-2 py-1 text-xs font-semibold text-muted-foreground sm:inline-flex">
                          <Lock className="size-3" />
                          Private
                        </span>
                      )}

                      <ChevronRight
                        aria-hidden="true"
                        className="size-4 shrink-0 text-primary"
                      />
                    </Link>
                  </li>
                );
              })}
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
            {recentCollection.length === 0 && (
              <p className="py-6 text-center text-base text-muted-foreground">
                Your collection is empty.{" "}
                <Link
                  href="/collection"
                  className="font-semibold text-foreground underline"
                >
                  Add your first cards
                </Link>
                .
              </p>
            )}

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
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
      </div>

      {/* Wishlist */}
      <Card className="mt-4 shadow-sm">
        <CardHeader>
          <CardTitle className="text-xl font-bold">Wishlist</CardTitle>
          {wishlist.length > WISHLIST_PREVIEW_COUNT && (
            <CardAction>
              <button
                type="button"
                onClick={openWishlist}
                className={buttonVariants({ variant: "link", size: "default" })}
              >
                <span>View all {wishlist.length}</span>
                <ChevronRight
                  aria-hidden="true"
                  className="size-4 shrink-0 text-primary"
                />
              </button>
            </CardAction>
          )}
        </CardHeader>

        <CardContent>
          {wishlist.length === 0 && (
            <p className="py-6 text-center text-base text-muted-foreground">
              {wishlistEmptyText}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {wishlistPreview.map((item) => renderWishlistItem(item))}
          </div>
        </CardContent>
      </Card>

      {/* Wishlist modal with every card, a page at a time */}
      {wishlistOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
          onClick={() => setWishlistOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="wishlist-title"
            className="flex max-h-[90vh] w-full max-w-5xl flex-col rounded-t-2xl bg-background shadow-2xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-4 border-b p-4 sm:p-6">
              <div>
                <h2
                  id="wishlist-title"
                  className="text-2xl font-bold sm:text-3xl"
                >
                  Wishlist
                </h2>
                <p className="text-base text-muted-foreground">
                  {wishlist.length} cards to get
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setWishlistOpen(false)}
                aria-label="Close wishlist"
              >
                <X className="size-5" />
              </Button>
            </div>

            {/* Cards for this page */}
            <div className="overflow-y-auto overscroll-contain p-4 sm:p-6">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5 lg:grid-cols-4">
                {wishlistPageItems.map((item) => renderWishlistItem(item))}
              </div>
            </div>

            {/* Page controls */}
            <div className="flex items-center justify-between gap-4 border-t p-4">
              <Button
                variant="outline"
                onClick={() => setWishlistPage(wishlistPage - 1)}
                disabled={wishlistPage === 0}
              >
                <ChevronLeft className="size-4" />
                Prev
              </Button>
              <p className="text-base text-muted-foreground">
                Page {wishlistPage + 1} of {wishlistPageCount}
              </p>
              <Button
                variant="outline"
                onClick={() => setWishlistPage(wishlistPage + 1)}
                disabled={wishlistPage >= wishlistPageCount - 1}
              >
                Next
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </Container>
  );
}
