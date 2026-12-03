"use client";

import { use, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Plus,
  Save,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";

import Container from "@/components/custom/Container";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardTitle } from "@/components/ui/card";
import PokemonCard from "@/components/ui/PokemonCard";
import { createClient } from "@/lib/supabase/client";
import { CardImage, getTypeColor } from "@/components/custom/CardArt";
import {
  CARD_COLUMNS,
  CARDS_TABLE,
  cardNumberFromId,
  cleanRarity,
  decodeTypes,
  decodeVariants,
  isMcDonaldsSet,
  parseHp,
  type CardRow,
} from "@/lib/tcg-cards";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { notFound, useRouter } from "next/navigation";
import { Tables } from "@/lib/supabase/database.types";

import { CopyDeckLinkButton } from "./copy-link";
import { Input } from "@/components/ui/input";

// ---- Supabase settings ----

// Supabase returns at most 1000 rows per request, so we load in batches
const BATCH_SIZE = 1000;

// How many cards show on each page of the grid
const PAGE_SIZE = 24;

// ---- Card data ----

// The cleaned-up version the page actually uses
type TcgCard = {
  id: string;
  name: string;
  types: string[];
  rarity: string;
  set: string;
  number: string;
  finishes: string[];
  hp: number | null;
  stage: string;
  price: string;
  owned: boolean;
};

// Cards that have already finised downloading
let cachedCards: TcgCard[] | null = null;

// A card download that is currently in progress
let cardsPromise: Promise<TcgCard[]> | null = null;

// Convert a Supabase row into the shape the page uses
function rowToCard(row: CardRow): TcgCard {
  return {
    id: row.id,
    name: row.name,
    types: decodeTypes(row.types),
    rarity: cleanRarity(row.rarity),
    set: row.set,
    number: cardNumberFromId(row.id),
    finishes: decodeVariants(row.variants),
    hp: parseHp(row.hp),
    stage: row.stage ?? "Unknown",
    price: "—", // No price data in the table yet
    owned: false, // TODO: hook up to the user's collection
  };
}

async function getCachedCards(): Promise<TcgCard[]> {
  // 1. If the cards are already downloaded, reuse them
  if (cachedCards !== null) {
    console.log("Using cached cards");
    return cachedCards;
  }

  // 2. If no download is running, start over
  if (cardsPromise === null) {
    cardsPromise = (async () => {
      const supabase = createClient();
      const rows: CardRow[] = [];

      console.log("Fetching cards from Supabase");

      while (true) {
        const { data, error } = await supabase
          .from(CARDS_TABLE)
          .select(CARD_COLUMNS)
          .order("id")
          .range(rows.length, rows.length + BATCH_SIZE - 1);

        if (error) {
          throw new Error(error.message);
        }
        rows.push(...((data ?? []) as CardRow[]));

        if (!data || data.length < BATCH_SIZE) {
          break;
        }
      }

      const convertedCards = rows.map(rowToCard);

      cachedCards = convertedCards;

      console.log(`Cached ${convertedCards.length} cards`);

      return convertedCards;
    })();
  }

  // 3. wait for the existing download
  try {
    return await cardsPromise;
  } finally {
    cardsPromise = null;
  }
}

function deckRowToCardList(
  cardMap: Map<string, TcgCard>,
  row: Tables<"user_decks">,
): DeckEntry[] {
  const entries: DeckEntry[] = [];

  for (const cardId of row.cards) {
    const resolved = cardMap.get(cardId);

    if (!resolved) continue;

    const existingEntry = entries.find((entry) => entry.card.id === cardId);

    if (existingEntry) {
      existingEntry.qty += 1;
    } else {
      entries.push({ card: resolved, qty: 1 });
    }
  }
  return entries;
}

// Trainer and Energy cards have no Pokémon type
const NO_TYPE = "No type";

// Types for filtering/display, using "No type" for Trainers and Energy
const typesOrNone = (card: TcgCard) =>
  card.types.length > 0 ? card.types : [NO_TYPE];

// The first type is used for the card's color
const primaryType = (card: TcgCard) => card.types[0] ?? NO_TYPE;

// Card colors come from the shared CardArt component so every page matches
const getCardColor = getTypeColor;

// ---- Filters ----

const RARITY_ORDER = ["Common", "Uncommon", "Rare", "Rare Holo"];

const uniqueSorted = (values: string[]) => [...new Set(values)].sort();

// Known rarities in order first, anything else alphabetically after
const rarityRank = (rarity: string) => {
  const index = RARITY_ORDER.indexOf(rarity);
  return index === -1 ? RARITY_ORDER.length : index;
};

// Type, rarity, set, and finish are lists so you can pick more than one of each
type Filters = {
  search: string;
  type: string[];
  rarity: string[];
  set: string[];
  finish: string[];
  sortOrder: string;
  ownedOnly: boolean;
};

const emptyFilters: Filters = {
  search: "",
  type: [],
  rarity: [],
  set: [],
  finish: [],
  sortOrder: "az",
  ownedOnly: false,
};

// True if the card has at least one of the selected values (or nothing is selected)
const matchesAny = (selected: string[], cardValues: string[]) =>
  selected.length === 0 || cardValues.some((v) => selected.includes(v));

// Names like "_____'s Pikachu" (a real promo card with a blank name line)
// start with symbols. Sort those after the normal names instead of first.
const startsWithLetterOrNumber = (name: string) => /^[a-z0-9]/i.test(name);

function compareNames(a: string, b: string) {
  const aNormal = startsWithLetterOrNumber(a);
  const bNormal = startsWithLetterOrNumber(b);
  if (aNormal !== bNormal) return aNormal ? -1 : 1;
  return a.localeCompare(b);
}

const DECK_LIMIT = 60;
const COPY_LIMIT = 4;

type DeckEntry = {
  card: TcgCard;
  qty: number;
};

// A deck you saved.
type SavedDeck = {
  id: number;
  name: string;
  entries: DeckEntry[];
  public: boolean;
};

const NEW_DECK_NAME = "Type a deck name...";

const countCards = (entries: DeckEntry[]) =>
  entries.reduce((sum, entry) => sum + entry.qty, 0);

// ---- Builder Page ----

export default function BuilderPage(props: PageProps<"/builder/[[...id]]">) {
  const router = useRouter();

  const { id } = use(props.params);
  const deckId = id?.at(0);
  const parsedDeckId = deckId ? parseInt(deckId) || null : null;

  const [cards, setCards] = useState<TcgCard[] | null>(null);
  const [ownedCards, setOwnedCards] = useState<Map<string, number>>(
    () => new Map(),
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [deckNotFound, setDeckNotFound] = useState<boolean>(false);
  const [page, setPage] = useState(1);
  const gridTopRef = useRef<HTMLDivElement>(null);

  // The deck you're editing right now
  const [deckName, setDeckName] = useState(NEW_DECK_NAME);
  const [isPublic, setIsPublic] = useState(false);
  const [deck, setDeck] = useState<DeckEntry[]>([]);
  const [selected, setSelected] = useState<TcgCard | null>(null);
  const [filters, setFilters] = useState<Filters>(emptyFilters);

  const [savedDecks, setSavedDecks] = useState<SavedDeck[]>([]);
  const [currentDeckId, setCurrentDeckId] = useState<number | null>(
    parsedDeckId,
  );
  const [isDirty, setIsDirty] = useState(false); // changed since the last save
  const [justSaved, setJustSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false); // tracks whether a deck is being saved

  const [loadedSoFar, setLoadedSoFar] = useState(0);

  // Phones only: the deck slides up from the bottom when this is true
  const [deckOpen, setDeckOpen] = useState(false);

  // While the deck sheet is open, stop the page behind it from scrolling
  useEffect(() => {
    if (!deckOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [deckOpen]);

  // Escape closes the deck sheet (unless a card's details are open on top of it)
  useEffect(() => {
    if (!deckOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !selected) setDeckOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [deckOpen, selected]);

  if (deckNotFound) {
    router.push("/builder");
  }

  // Load every card from Supabase, 1000 at a time, when the page opens
  useEffect(() => {
    let cancelled = false;

    async function loadAllCards() {
      try {
        setLoadError(null);

        const loadedCards = await getCachedCards();

        // only update react if this effect is still active
        if (cancelled) return;

        setCards(loadedCards);
        setLoadedSoFar(loadedCards.length);
      } catch (error) {
        setLoadError(
          error instanceof Error ? error.message : "Couldn't load cards",
        );
      }
    }
    loadAllCards();

    return () => {
      cancelled = true;
    };
  }, []);

  // keep full list of cards
  const allCards = useMemo(() => cards ?? [], [cards]);
  // create one Map so saved decks can look up cards quickly
  const cardMap = useMemo(
    () => new Map(allCards.map((card) => [card.id, card])),
    [allCards],
  );

  // Fetch the deck information *after* the cards are fetched. Technically, we could do this before, but that
  // would require rewriting the logic for loading everything, which i do not want to do.

  // Fetch the selected deck when its ID changes
  useEffect(() => {
    if (!cards || currentDeckId === null) return;

    const supabase = createClient();
    let cancelled = false;

    async function fetchDeckInfo() {
      if (currentDeckId === null) return;

      const { data, error } = await supabase
        .from("user_decks")
        .select("*")
        .eq("id", currentDeckId)
        .limit(1)
        .maybeSingle();

      if (cancelled) return;

      console.log("Shared deck lookup", {
        deckId: currentDeckId,
        foundDeck: data != null,
        error: error?.message,
      });

      if (error) {
        setLoadError(error.message);
        return;
      }

      if (data === null) {
        // has to be a state for react because the error boundary of useEffect won't propagate
        setDeckNotFound(true);
        return;
      }

      const deckCards = deckRowToCardList(cardMap, data);

      setDeck(deckCards);
      setDeckName(data.name!);
      setIsPublic(data.public ?? false);
    }

    fetchDeckInfo();

    return () => {
      cancelled = true;
    };
  }, [cards, cardMap, currentDeckId]);

  // Fetch the user's saved decks only when the card catalog loads
  useEffect(() => {
    if (!cards) return;

    const supabase = createClient();
    let cancelled = false;

    async function fetchUserDecks() {
      const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();

      if (cancelled) return;

      if (sessionError) {
        console.log(sessionError.message);
        return;
      }

      if (!sessionData.session) return;

      const userId = sessionData.session.user.id;

      const { data, error } = await supabase
        .from("user_decks")
        .select("*")
        .eq("owner_id", userId);

      if (cancelled) return;

      if (error) {
        console.log(error.message);
        return;
      }

      if (!data) return;

      const userDecks: SavedDeck[] = data.map((d) => ({
        id: d.id,
        name: d.name!,
        entries: deckRowToCardList(cardMap, d),
        public: d.public ?? false,
      }));

      setSavedDecks(userDecks);
    }

    fetchUserDecks();

    return () => {
      cancelled = true;
    };
  }, [cards, cardMap]);

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;

    async function fetchOwnedCards() {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (cancelled) return;

      if (userError) {
        console.error("Couldn't get user:", userError.message);
        return;
      }

      if (!user) {
        setOwnedCards(new Map());
        return;
      }

      const { data, error } = await supabase
        .from("user_collections")
        .select("card_id, card_quantity")
        .eq("user_id", user.id);

      if (cancelled) return;

      if (error) {
        console.error("Couldn't load collection:", error.message);
        return;
      }

      const collectionMap = new Map<string, number>();

      for (const row of data ?? []) {
        if (row.card_id === null) continue;

        collectionMap.set(row.card_id, Number(row.card_quantity ?? 0));
      }

      setOwnedCards(collectionMap);
    }

    fetchOwnedCards();

    return () => {
      cancelled = true;
    };
  }, []);

  // Build the filter chips from the real data
  const filterGroups: FilterGroup[] = useMemo(
    () => [
      {
        key: "type",
        label: "Pokémon Type",
        // Real types A-Z, with "No type" (Trainers/Energy) always last
        options: uniqueSorted(allCards.flatMap(typesOrNone)).sort(
          (a, b) => Number(a === NO_TYPE) - Number(b === NO_TYPE),
        ),
      },
      {
        key: "rarity",
        label: "Rarity",
        options: uniqueSorted(allCards.map((c) => c.rarity)).sort(
          (a, b) => rarityRank(a) - rarityRank(b) || a.localeCompare(b),
        ),
      },
      {
        key: "set",
        label: "Set",
        options: uniqueSorted(allCards.map((c) => c.set)),
      },
      {
        key: "finish",
        label: "Finish",
        options: uniqueSorted(allCards.flatMap((c) => c.finishes)),
      },
    ],
    [allCards],
  );

  const totalCards = deck.reduce((sum, entry) => sum + entry.qty, 0);

  const ownedInDeck = deck.reduce((sum, entry) => {
    const quantityOwned = ownedCards.get(entry.card.id) ?? 0;

    return sum + Math.min(entry.qty, quantityOwned);
  }, 0);

  // Any filter change also sends the grid back to page 1
  function changeFilters(update: (prev: Filters) => Filters) {
    setFilters(update);
    setPage(1);
  }

  // Update one filter at a time
  function updateFilter<K extends keyof Filters>(key: K, value: Filters[K]) {
    changeFilters((prev) => ({
      ...prev,
      [key]: value,
    }));
  }

  const hasActiveFilters =
    filters.search !== "" ||
    filters.type.length > 0 ||
    filters.rarity.length > 0 ||
    filters.set.length > 0 ||
    filters.finish.length > 0 ||
    filters.sortOrder !== "az" ||
    filters.ownedOnly;

  // Find cards matching the selected filters
  const visibleCards = useMemo(() => {
    const query = filters.search.trim().toLowerCase();

    // Inside a group a card can match ANY selected option (Fire OR Water),
    // but it has to pass EVERY group that has something selected.
    const matchingCards = allCards.filter((card) => {
      if (query && !card.name.toLowerCase().includes(query)) return false;

      if (!matchesAny(filters.type, typesOrNone(card))) return false;
      if (!matchesAny(filters.rarity, [card.rarity])) return false;
      if (!matchesAny(filters.set, [card.set])) return false;
      if (!matchesAny(filters.finish, card.finishes)) return false;

      if (filters.ownedOnly && (ownedCards.get(card.id) ?? 0) <= 0) {
        return false;
      }

      return true;
    });

    return matchingCards.sort((a, b) => {
      // Pokémon first, then cards with no type (Trainers/Energy) at the end
      const aHasType = a.types.length > 0;
      const bHasType = b.types.length > 0;
      if (aHasType !== bHasType) return aHasType ? -1 : 1;

      let byName: number;

      if (filters.sortOrder === "za") {
        // Still keep symbol names at the end when sorting Z-A
        const aNormal = startsWithLetterOrNumber(a.name);
        const bNormal = startsWithLetterOrNumber(b.name);
        byName =
          aNormal !== bNormal
            ? aNormal
              ? -1
              : 1
            : b.name.localeCompare(a.name);
      } else {
        byName = compareNames(a.name, b.name);
      }

      if (byName !== 0) return byName;

      // Same name: regular sets always come before McDonald's promo sets
      const aPromo = isMcDonaldsSet(a.set);
      const bPromo = isMcDonaldsSet(b.set);
      if (aPromo !== bPromo) return aPromo ? 1 : -1;

      // Then by set code and card number so the order never jumps around
      return (
        a.set.localeCompare(b.set) ||
        a.number.localeCompare(b.number, undefined, { numeric: true })
      );
    });
  }, [allCards, filters, ownedCards]);

  // Only render one page of cards at a time so we don't fetch every image at once
  const totalPages = Math.max(1, Math.ceil(visibleCards.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const firstIndex = (currentPage - 1) * PAGE_SIZE;
  const shownCards = visibleCards.slice(firstIndex, firstIndex + PAGE_SIZE);

  // Change page and scroll back up to the top of the grid
  function goToPage(next: number) {
    setPage(Math.min(Math.max(next, 1), totalPages));
    gridTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // Find how many copies of a card are in the deck
  const qtyInDeck = (id: string) =>
    deck.find((entry) => entry.card.id === id)?.qty ?? 0;

  const canAdd = (id: string) =>
    totalCards < DECK_LIMIT && qtyInDeck(id) < COPY_LIMIT;

  // Call this whenever the open deck changes
  function markChanged() {
    setIsDirty(true);
    setJustSaved(false);
  }

  // Add a card to the deck
  function addToDeck(card: TcgCard) {
    if (!canAdd(card.id)) return;

    markChanged();

    setDeck((prev) =>
      prev.some((entry) => entry.card.id === card.id)
        ? prev.map((entry) =>
            entry.card.id === card.id
              ? { ...entry, qty: entry.qty + 1 }
              : entry,
          )
        : [...prev, { card, qty: 1 }],
    );
  }

  // Remove one copy of a card
  function removeOne(id: string) {
    markChanged();

    setDeck((prev) =>
      prev
        .map((entry) =>
          entry.card.id === id ? { ...entry, qty: entry.qty - 1 } : entry,
        )
        .filter((entry) => entry.qty > 0),
    );
  }

  // ---- Saving and switching decks ----

  // Save the open deck: update it if it was saved before, otherwise add it to My decks
  async function saveDeck() {
    if (isSaving) return;

    setIsSaving(true);

    try {
      const supabase = createClient();
      const name = deckName.trim() || "Untitled Deck";
      const entries = deck.map((entry) => ({ ...entry }));

      const cards: string[] = entries.flatMap<string>((en) =>
        Array(en.qty).fill(en.card.id),
      );

      if (currentDeckId !== null) {
        const { error } = await supabase
          .from("user_decks")
          .update({
            cards: cards,
            name: name,
            public: isPublic,
          })
          .eq("id", currentDeckId);

        if (error) throw error;

        setSavedDecks((prev) =>
          prev.map((saved) =>
            saved.id === currentDeckId
              ? { ...saved, name, entries, public: isPublic }
              : saved,
          ),
        );
      } else {
        const { data, error } = await supabase
          .from("user_decks")
          .insert({
            name: name,
            cards: cards,
            public: isPublic,
          })
          .select()
          .single();

        if (error) throw error;
        if (!data) throw new Error("Supabase didn't return the new deck");

        // The page stays mounted when the URL changes, so update it directly:
        // this deck now exists, so the next save updates it instead of making a copy
        setCurrentDeckId(data.id);
        setSavedDecks((prev) => [
          ...prev,
          { id: data.id, name, entries, public: isPublic },
        ]);
        router.replace(`/builder/${data.id}`);
      }

      setDeckName(name);
      setIsDirty(false);
      setJustSaved(true);
    } catch (error) {
      console.error("Error saving deck:", error);
      window.alert("Couldn't save the deck. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  // Ask before throwing away unsaved changes. Returns true if it's okay to continue.
  function okToLeaveDeck() {
    return (
      !isDirty ||
      window.confirm(`"${deckName}" has unsaved changes. Discard them?`)
    );
  }

  function openDeck(saved: SavedDeck) {
    if (saved.id === currentDeckId || !okToLeaveDeck()) return;

    setCurrentDeckId(saved.id);
    setDeckName(saved.name);
    setIsPublic(saved.public);
    setDeck(saved.entries.map((entry) => ({ ...entry })));
    setIsDirty(false);
    setJustSaved(false);

    // Keep the URL in sync so it always matches the deck on screen
    router.push(`/builder/${saved.id}`);
  }

  // Reset the page to a fresh, empty deck.
  // Changing the URL alone doesn't do it: Next.js keeps this page mounted, and
  // going to /builder when you're already on /builder does nothing at all.
  function resetDeck() {
    setCurrentDeckId(null);
    setDeckName(NEW_DECK_NAME);
    setIsPublic(false);
    setDeck([]);
    setSelected(null);
    setIsDirty(false);
    setJustSaved(false);
  }

  function startNewDeck() {
    if (!okToLeaveDeck()) return;

    resetDeck();
    router.push("/builder");
  }

  async function deleteDeck() {
    if (currentDeckId === null) return;

    if (!window.confirm(`Delete "${deckName}"? This can't be undone.`)) {
      return;
    }

    const supabase = createClient();
    const deckIdToDelete = currentDeckId;

    const { error } = await supabase
      .from("user_decks")
      .delete()
      .eq("id", deckIdToDelete);

    if (error) {
      console.log(error.message);
      window.alert("Couldn't delete the deck. Please try again.");
      return;
    }

    // Take it out of My Decks and go back to a fresh deck
    setSavedDecks((prev) =>
      prev.filter((saved) => saved.id !== deckIdToDelete),
    );
    resetDeck();
    router.push("/builder");
  }

  // The saved version of the open deck (used by the Copy link button)
  const savedDeck = savedDecks.find((saved) => saved.id === currentDeckId);

  // Little status line under the Save button
  const saveStatus = justSaved
    ? "Saved!"
    : currentDeckId && isDirty
      ? "Unsaved changes"
      : !currentDeckId && deck.length > 0
        ? "Not saved yet"
        : null;

  // The deck editor and saved decks. Shown in the sidebar on desktop and in a
  // slide-up sheet on phones, so it's written once here and used in both spots.
  // Phones pass false because their New deck button lives in the bottom bar.
  const renderDeckPanel = (showNewDeck: boolean) => (
    <>
      <Card className="shadow-md border-2 border-[#1B3CBF]/40">
        <CardContent className="space-y-5">
          {currentDeckId !== null && deck.length === 0 ? (
            <p>Loading...</p>
          ) : (
            <>
              <Input
                value={deckName}
                onChange={(e) => {
                  setDeckName(e.target.value);
                  markChanged();
                }}
                aria-label="Deck name"
                className="w-full rounded-md bg-transparent text-2xl! font-extrabold focus:ring-2 focus:ring-pink-300"
              />

              <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
                <span
                  id="deck-visibility-label"
                  className="text-base font-semibold"
                >
                  Public deck
                </span>

                <button
                  type="button"
                  role="switch"
                  aria-checked={isPublic}
                  aria-labelledby="deck-visibility-label"
                  onClick={() => {
                    setIsPublic(!isPublic);
                    markChanged();
                  }}
                  className={`inline-flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300 focus-visible:ring-offset-2 ${
                    isPublic ? "bg-green-600" : "bg-gray-400"
                  }`}
                >
                  <span
                    className={`size-6 rounded-full bg-white shadow-sm transition-transform ${
                      isPublic ? "translate-x-6" : "translate-x-0"
                    }`}
                  />
                </button>

                {/* Share link, once the deck is saved and public */}
                {savedDeck?.public && isPublic && (
                  <CopyDeckLinkButton
                    key={savedDeck.id}
                    shareUrl={"/builder/" + savedDeck.id}
                  />
                )}
              </div>

              <p className="text-sm text-muted-foreground">
                {isPublic
                  ? "Public — other users can view this deck."
                  : "Private — only you can view this deck."}{" "}
                Click Save to keep changes.
              </p>

              <DeckProgress total={totalCards} />

              {deck.length === 0 ? (
                <p className="py-8 text-center text-xl text-muted-foreground">
                  No cards yet. Hit the + on a card to add it.
                </p>
              ) : (
                <ul className="max-h-96 space-y-2 overflow-y-auto">
                  {deck.map(({ card, qty }) => (
                    <li key={card.id} className="flex items-center gap-3 py-2">
                      <span
                        className={`size-5 shrink-0 rounded-full ${getCardColor(
                          primaryType(card),
                        )}`}
                      />

                      <button
                        type="button"
                        onClick={() => setSelected(card)}
                        className="min-w-0 flex-1 truncate text-left text-sm font-extrabold uppercase tracking-wide hover:text-pink-500"
                      >
                        {card.name}
                      </button>

                      <span className="text-sm font-extrabold">x{qty}</span>

                      <button
                        type="button"
                        onClick={() => removeOne(card.id)}
                        aria-label={`Remove one ${card.name}`}
                        className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:text-destructive"
                      >
                        <X className="size-5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {/* Collection check */}
              <div className="flex items-center gap-2 rounded-lg bg-green-50 px-4 py-3 text-lg text-gray-700">
                <Check className="size-5 shrink-0 text-green-600" />
                {ownedInDeck} of {totalCards} cards already in your collection
              </div>

              {/* Save (and delete, once it's been saved) */}
              <div className="flex gap-2">
                <Button
                  className="flex-1 py-6 text-base"
                  onClick={saveDeck}
                  disabled={
                    isSaving ||
                    deck.length === 0 ||
                    (currentDeckId !== null && !isDirty)
                  }
                >
                  {isSaving ? (
                    <>
                      <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="size-5" />
                      {currentDeckId ? "Save changes" : "Save deck"}
                    </>
                  )}
                </Button>

                {currentDeckId && (
                  <Button
                    variant="outline"
                    className="py-6"
                    aria-label={`Delete ${deckName}`}
                    onClick={deleteDeck}
                  >
                    <Trash2 className="size-5" />
                  </Button>
                )}
              </div>

              {saveStatus && (
                <p className="text-center text-sm text-muted-foreground">
                  {saveStatus}
                </p>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* All saved decks */}
      <Card className="mt-6 shadow-md border-2 border-[#1B3CBF]/40">
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xl font-bold">My Decks</h2>
            {showNewDeck && (
              <Button variant="outline" size="sm" onClick={startNewDeck}>
                <Plus className="size-4" />
                New deck
              </Button>
            )}
          </div>

          {savedDecks.length === 0 ? (
            <p className="py-2 text-sm text-muted-foreground">
              Decks you save will show up here.
            </p>
          ) : (
            <ul className="space-y-1">
              {savedDecks.map((saved) => {
                const isOpen = saved.id === currentDeckId;
                const firstCard = saved.entries[0]?.card;

                return (
                  <li key={saved.id}>
                    <button
                      type="button"
                      onClick={() => openDeck(saved)}
                      aria-current={isOpen ? "true" : undefined}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors ${
                        isOpen
                          ? "bg-muted ring-1 ring-foreground/15"
                          : "hover:bg-muted"
                      }`}
                    >
                      <span
                        className={`size-4 shrink-0 rounded-full ${getCardColor(
                          firstCard ? primaryType(firstCard) : undefined,
                        )}`}
                      />
                      <span className="min-w-0 flex-1 truncate font-semibold">
                        {saved.name}
                        {isOpen && isDirty && (
                          <span
                            className="text-pink-500"
                            title="Unsaved changes"
                          >
                            {" "}
                            •
                          </span>
                        )}
                      </span>
                      <span className="shrink-0 text-sm text-muted-foreground">
                        {countCards(saved.entries)} cards
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );

  return (
    <Container>
      <div className="grid gap-8 pb-24 lg:grid-cols-[300px_1fr] lg:pb-0">
        {/* Left side: Deck list (desktop only, phones use the bottom bar) */}
        <aside className="hidden lg:sticky lg:top-6 lg:block lg:self-start">
          {renderDeckPanel(true)}
        </aside>

        {/* Right side: Search and cards */}
        <section className="min-w-0">
          {/* Search, Filters and Owned */}
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1">
              <Search className="absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />

              <input
                type="text"
                value={filters.search}
                onChange={(e) => updateFilter("search", e.target.value)}
                placeholder="Search all cards..."
                aria-label="Search cards by name"
                className="w-full rounded-lg border border-border bg-card py-3 pl-12 pr-10 text-lg shadow-sm outline-none focus:ring-2 focus:ring-pink-300"
              />

              {filters.search && (
                <button
                  type="button"
                  onClick={() => updateFilter("search", "")}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-5" />
                </button>
              )}
            </div>
           

            
            <FiltersDropdown
              filters={filters}
              groups={filterGroups}
              onChange={updateFilter}
              onClear={() =>
                changeFilters((prev) => ({
                  ...emptyFilters,
                  search: prev.search,
                }))
              }
            />
          </div>

          {/* Result count and clear all */}
          <div
            ref={gridTopRef}
            className="mb-6 flex min-h-9 scroll-mt-6 items-center justify-between gap-3"
          >
            <span className="text-base text-muted-foreground sm:text-xl">
              {cards === null
                ? `Loading cards... (${loadedSoFar} so far)`
                : visibleCards.length === 0
                  ? `Showing 0 of ${allCards.length} cards`
                  : `Showing ${firstIndex + 1}–${firstIndex + shownCards.length} of ${visibleCards.length} cards`}
            </span>
            {hasActiveFilters && (
              <Button
                variant="ghost"
                onClick={() => changeFilters(() => emptyFilters)}
                className="text-base"
              >
                <X className="size-4" />
                Clear all
              </Button>
            )}
          </div>

          {/* Card grid */}
          {loadError ? (
            <div className="rounded-xl border border-dashed border-border py-16 text-center">
              <p className="text-lg font-medium">Couldn&apos;t load cards.</p>
              <p className="mt-2 text-base text-muted-foreground">
                {loadError}
              </p>
            </div>
          ) : cards === null ? (
            <div className="rounded-xl border border-dashed border-border py-16 text-center">
              <p className="text-lg font-medium">
                Loading cards... ({loadedSoFar} so far)
              </p>
            </div>
          ) : visibleCards.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border py-16 text-center">
              <p className="text-lg font-medium">
                No cards match those filters.
              </p>
              <Button
                variant="outline"
                className="mt-4 text-base"
                onClick={() => changeFilters(() => emptyFilters)}
              >
                Clear filters
              </Button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:gap-6 xl:grid-cols-3">
                {shownCards.map((card) => (
                  <PokemonCard
                    key={card.id}
                    card={card}
                    // How many copies are in the deck
                    copies={qtyInDeck(card.id)}
                    onOpen={() => setSelected(card)}
                    onAdd={() => addToDeck(card)}
                    addLabel={`Add ${card.name} to deck`}
                    addDisabled={!canAdd(card.id)}
                    // Phones: no + button. Tap the card, then "Add to deck" in its details.
                    hideAddOnMobile
                  />
                ))}
              </div>

              {totalPages > 1 && (
                <Pagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  onPageChange={goToPage}
                />
              )}
            </>
          )}
        </section>
      </div>

      {/* Phones: deck summary pinned to the bottom of the screen */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background px-4 py-3 shadow-lg lg:hidden">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">
              {deckName}
              {isDirty && (
                <span className="text-pink-500" title="Unsaved changes">
                  {" "}
                  •
                </span>
              )}
            </p>
            <p className="text-sm text-muted-foreground">
              {totalCards} / {DECK_LIMIT} cards
            </p>
          </div>

          {/* New deck sits next to the deck name on phones, outside the deck sheet */}
          <Button
            variant="outline"
            className="h-11 px-4 text-base"
            onClick={startNewDeck}
          >
            <Plus className="size-4" />
            New
          </Button>

          <Button
            className="h-11 px-5 text-base"
            onClick={() => setDeckOpen(true)}
          >
            View deck
          </Button>
        </div>
      </div>

      {/* Phones: the deck slides up as a sheet */}
      {deckOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setDeckOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Your deck"
            className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-2xl bg-background p-4 pb-8 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold">Your deck</h2>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Close deck"
                onClick={() => setDeckOpen(false)}
              >
                <X className="size-5" />
              </Button>
            </div>
            {renderDeckPanel(false)}
          </div>
        </div>
      )}

      {/* Card details modal */}
      {selected && (
        <CardDetailsModal
          card={selected}
          qty={qtyInDeck(selected.id)}
          ownedQty={ownedCards.get(selected.id) ?? 0}
          onClose={() => setSelected(null)}
          onAdd={() => addToDeck(selected)}
          disabled={!canAdd(selected.id)}
        />
      )}
    </Container>
  );
}

// ---- Filter dropdown ----

type FilterKey = "type" | "rarity" | "set" | "finish";

type FilterGroup = {
  key: FilterKey;
  label: string;
  options: string[];
};

function FiltersDropdown({
  filters,
  groups,
  onChange,
  onClear,
}: {
  filters: Filters;
  groups: FilterGroup[];
  onChange: <K extends FilterKey | "sortOrder" | "ownedOnly">(
    key: K,
    value: Filters[K],
  ) => void;
  onClear: () => void;
}) {
  const [open, setOpen] = useState(false);

  // Total selected filters, including Owned
  const activeCount =
    groups.reduce((sum, group) => sum + filters[group.key].length, 0) +
    (filters.sortOrder !== "az" ? 1 : 0) +
    (filters.ownedOnly ? 1 : 0);

  // The Popover handles opening, closing on Escape or a tap outside, and the
  // animation. It also knows the Select menus inside it belong to it, so
  // picking an option doesn't close the filters.

  return (
    <Popover open={open} onOpenChange={(next) => setOpen(next)}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            className="h-12 w-full gap-2 border-2 border-[#1B3CBF]/40 px-5 text-base text-[#1B3CBF] hover:bg-[#1B3CBF]/5 hover:text-[#1B3CBF] focus-visible:ring-[#2448D8]/40 sm:w-auto"
          />
        }
      >
        <SlidersHorizontal className="size-5" />
        Filters
        {activeCount > 0 && (
          <span className="h-12 flex-1 gap-2 border-2 border-[#1B3CBF]/40 px-5 text-base text-[#1B3CBF] hover:bg-[#1B3CBF]/5 hover:text-[#1B3CBF] focus-visible:ring-[#2448D8]/40 sm:flex-none">
            {activeCount}
          </span>
        )}
        <ChevronDown
          className={`size-4 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className="max-h-[75vh] w-96 max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain rounded-xl border-2 border-[#1B3CBF]/30 bg-card p-5 shadow-xl ring-0"
      >
        <h2 className="mb-5 text-xl font-semibold">Filter & Sort</h2>
        <div className="space-y-5">
          {/* Owned cards only */}
          <div className="flex items-center justify-between gap-3 rounded-lg border border-border p-3">
            <span id="owned-only-label" className="text-base font-medium">
              Owned cards only
            </span>

            <button
              type="button"
              role="switch"
              aria-checked={filters.ownedOnly}
              aria-labelledby="owned-only-label"
              onClick={() => onChange("ownedOnly", !filters.ownedOnly)}
              className={`inline-flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-300 focus-visible:ring-offset-2 ${
                filters.ownedOnly ? "bg-green-600" : "bg-gray-400"
              }`}
            >
              <span
                className={`size-6 rounded-full bg-white shadow-sm transition-transform ${
                  filters.ownedOnly ? "translate-x-6" : "translate-x-0"
                }`}
              />
            </button>
          </div>

          {groups.map((group) => (
            <fieldset key={group.key}>
              <legend className="mb-3 text-base font-medium">
                {group.label}
              </legend>
              <Select
                multiple
                value={filters[group.key]}
                onValueChange={(values) => onChange(group.key, values ?? [])}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={group.label} />
                </SelectTrigger>
                <SelectContent>
                  {group.options.map((item) => (
                    <SelectItem key={item} value={item}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </fieldset>
          ))}

          {/* Sort dropdown */}
          <div className="space-y-2">
            <p className="text-base font-medium">Sort by</p>
            <Select
              value={filters.sortOrder}
              onValueChange={(value) => {
                if (value !== null) {
                  onChange("sortOrder", value);
                }
              }}
            >
              <SelectTrigger className="w-full" aria-label="Sort by">
                <SelectValue placeholder="Sort Order" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="az">Name: A-Z</SelectItem>
                <SelectItem value="za">Name: Z-A</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Clear and Done */}
        <div className="mt-6 flex items-center justify-between gap-3 border-t border-border pt-4">
          <Button
            type="button"
            variant="outline"
            onClick={onClear}
            disabled={activeCount === 0}
            className="text-base"
          >
            Clear filters
          </Button>

          <Button
            type="button"
            onClick={() => setOpen(false)}
            className="text-base"
          >
            Done
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

// ---- Page numbers under the grid ----

// Which page buttons to show, e.g. [1, "...", 4, 5, 6, "...", 20]
function getPageItems(current: number, total: number) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  const items: (number | "...")[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  if (start > 2) items.push("...");
  for (let p = start; p <= end; p++) items.push(p);
  if (end < total - 1) items.push("...");

  items.push(total);
  return items;
}

function Pagination({
  currentPage,
  totalPages,
  onPageChange,
}: {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  return (
    <nav
      aria-label="Card pages"
      className="mt-8 flex items-center justify-center gap-2"
    >
      <Button
        variant="outline"
        className="text-base"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
      >
        <ChevronLeft className="size-4" />
        Prev
      </Button>

      {/* Phones: just "3 of 20" */}
      <span className="px-2 text-base text-muted-foreground sm:hidden">
        {currentPage} of {totalPages}
      </span>

      {/* Bigger screens: numbered page buttons */}
      <div className="hidden items-center gap-2 sm:flex">
        {getPageItems(currentPage, totalPages).map((item, i) =>
          item === "..." ? (
            <span
              key={`dots-${i}`}
              className="px-1 text-base text-muted-foreground"
            >
              …
            </span>
          ) : (
            <Button
              key={item}
              variant={item === currentPage ? "default" : "outline"}
              size="icon"
              className="text-base"
              aria-label={`Page ${item}`}
              aria-current={item === currentPage ? "page" : undefined}
              onClick={() => onPageChange(item)}
            >
              {item}
            </Button>
          ),
        )}
      </div>

      <Button
        variant="outline"
        className="text-base"
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
      >
        Next
        <ChevronRight className="size-4" />
      </Button>
    </nav>
  );
}

// ---- Deck progress bar ----

function DeckProgress({ total }: { total: number }) {
  return (
    <div className="flex items-center gap-3">
      <div className="relative h-3 flex-1 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-linear-to-r from-yellow-300 via-blue-400 to-indigo-500 transition-all"
          style={{
            width: `${(total / DECK_LIMIT) * 100}%`,
          }}
        />

        {[1, 2, 3, 4, 5].map((n) => (
          <span
            key={n}
            className="absolute top-0 h-full w-px bg-foreground/30"
            style={{
              left: `${(n / 6) * 100}%`,
            }}
          />
        ))}
      </div>
      <span className="shrink-0 text-sm font-bold">
        {total} / {DECK_LIMIT} Cards
      </span>
    </div>
  );
}

// ---- Card details modal ----

function CardDetailsModal({
  card,
  qty,
  ownedQty,
  onClose,
  onAdd,
  disabled,
}: {
  card: TcgCard;
  qty: number;
  ownedQty: number;
  onClose: () => void;
  onAdd: () => void;
  disabled: boolean;
}) {
  const cardColor = getCardColor(primaryType(card));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    window.addEventListener("keydown", onKey);

    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const details = [
    { label: "Type", value: typesOrNone(card).join(" / ") },
    { label: "Stage", value: card.stage },
    { label: "HP", value: card.hp ?? "—" },
    { label: "Rarity", value: card.rarity },
    { label: "Set", value: card.set },
    { label: "Number", value: card.number },
    { label: "Finish", value: card.finishes.join(" / ") || "Normal" },
    { label: "Price", value: card.price },
    { label: "Owned", value: ownedQty > 0 ? `Yes (${ownedQty})` : "No" },
    {
      label: "In this deck",
      value: `${qty} / ${COPY_LIMIT}`,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <Card
        role="dialog"
        aria-modal="true"
        aria-label={`${card.name} details`}
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto pt-0 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`flex items-center justify-between px-4 py-3 text-black ${cardColor}`}
        >
          <CardTitle className="flex justify-center text-xl font-extrabold uppercase tracking-wide">
            {card.name}
          </CardTitle>

          <Button
            variant="ghost"
            size="icon"
            className="text-black"
            aria-label="Close"
            onClick={onClose}
          >
            <X className="size-5" />
          </Button>
        </div>

        <CardContent className="grid gap-5 sm:grid-cols-[180px_1fr]">
          <CardImage
            card={card}
            className="flex h-56 items-center justify-center rounded-lg bg-muted text-base font-semibold text-muted-foreground"
          />

          <div>
            <dl className="space-y-3 text-base">
              {details.map((detail) => (
                <div
                  key={detail.label}
                  className="flex justify-between gap-4 border-b border-border pb-2"
                >
                  <dt className="text-muted-foreground">{detail.label}</dt>

                  <dd className="text-right font-medium">{detail.value}</dd>
                </div>
              ))}
            </dl>

            <p className="pt-4 text-base text-muted-foreground">
              Placeholder description. Card text, attacks, and prices will go
              here.
            </p>
          </div>
        </CardContent>

        <CardFooter className="justify-end gap-3">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>

          <Button onClick={onAdd} disabled={disabled}>
            <Plus className="size-5" />
            Add to deck
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
