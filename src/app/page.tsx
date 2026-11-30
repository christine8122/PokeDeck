import Image from "next/image";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import pikachuHero from "@/images/pikachu-hero.png";
import styles from "./page.module.css";

const features = [
  {
    title: "Browse cards",
    description: "Search by name, type, set, or rarity.",
    color: "bg-[#ff843d]",
  },
  {
    title: "Track your collection",
    description: "Keep tabs on the cards you own.",
    color: "bg-[#2448d8]",
  },
  {
    title: "Share public decks",
    description: "Send friends a link to your deck.",
    color: "bg-primary",
  },
];

export default function HomePage() {
  return (
    <>
      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 md:grid-cols-2 md:py-20">
          <div>
            <h1 className="text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              Build the deck you can&apos;t find{" "}
              <span className="text-primary">in your binder.</span>
            </h1>

            <p className="mt-5 max-w-md text-lg text-muted-foreground">
              Track the cards you own, build your next deck, and share it
              with friends.
            </p>

            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/dashboard"
                className={buttonVariants({ className: "h-12 px-5 text-base font-bold sm:text-lg" })}
              >
                Open my dashboard
              </Link>
              <Link
                href="/collection"
                className={buttonVariants({
                  variant: "outline",
                  className: "h-12 border-primary/30 bg-white px-5 text-base font-bold hover:border-primary hover:bg-white hover:text-foreground hover:shadow-sm motion-safe:transition-[translate,box-shadow] motion-safe:hover:-translate-y-0.5 sm:text-lg",
                })}
              >
                Browse cards
              </Link>
            </div>
          </div>

          <div className="relative isolate mx-auto aspect-[4/5] w-full max-w-96">
            <div
              aria-hidden="true"
              className="absolute inset-x-[7%] top-[17%] -z-10 aspect-square rounded-full bg-[#2448d8]"
            />
          <Image
            src={pikachuHero}
            alt="Pikachu jumping"
            fill
            sizes="(max-width: 420px) 90vw, 384px"
            className="object-contain"
            unoptimized
          />
          </div>
        </section>

        <section className="rounded-2xl bg-[#ededeb] px-4 py-10 sm:px-6">
          <h2 className="text-center text-3xl font-extrabold">
            Make it your deck
          </h2>

          <div className="mx-auto mt-6 grid max-w-6xl gap-4 md:grid-cols-3">
            {features.map(({ title, description, color }) => (
              <article
                key={title}
                className="rounded-xl border border-border bg-card p-2 text-card-foreground"
              >
                <div aria-hidden="true" className={`h-24 rounded-lg ${color}`} />
                <div className="px-3 py-4">
                  <h3 className="text-xl font-extrabold">{title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 md:grid-cols-[1fr_minmax(0,24rem)]">
          <div>
            <h2 className="text-3xl font-extrabold">About PokeDecks</h2>
            <p className="mt-4 max-w-lg text-lg leading-relaxed text-muted-foreground">
              We built PokeDecks for people who love collecting Pokémon cards.
              It gives you one place to see what you own, try out deck ideas,
              and share your favorites.
            </p>
          </div>

          <div
            aria-hidden="true"
            className="grid aspect-[2/1] w-full max-w-96 grid-cols-2 gap-1 rounded-xl bg-[#22263e] p-2"
          >
            <div className="rounded-lg bg-[#2448d8]" />
            <div className="rounded-lg bg-[#dce2f8]" />
          </div>
        </section>
      </main>

      
    </>
  );
}
