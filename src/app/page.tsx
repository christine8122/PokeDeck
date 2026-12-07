import Image from "next/image";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import pikachuHero from "@/images/pikachu-hero.png";
import squirtle from "@/images/squirtle.png";
import charmander from "@/images/charmander.png";
import bulbasaur from "@/images/bulbasaur.png";
import card1 from "@/images/card1.png";
import card2 from "@/images/card2.png";

const features = [
  {
    title: "Browse cards",
    description: "Search by name, set, type, or rarity.",
    color: "bg-[#1B3CBF]",
    image: squirtle,
    imageAlt: "Squirtle",
  },
  {
    title: "Track your collection",
    description: "Keep tabs on the cards you own.",
    color: "bg-[#E6562A]",
    image: charmander,
    imageAlt: "Charmander",
  },
  {
    title: "Share public decks",
    description: "Send friends a link to your deck.",
    color: "bg-[#00D580]",
    image: bulbasaur,
    imageAlt: "Bulbasaur",
  },
];

export default function HomePage() {
  return (
    <main>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-8 pb-8 sm:pt-12 md:grid-cols-2 md:pt-20">
        {/* Left: copy */}
        <div>
          <h1 className="text-4xl leading-[1.05] font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
            Build the deck you can&apos;t find{" "}
            <span className="text-primary">in your binder.</span>
          </h1>

          <p className="mt-5 max-w-md text-lg text-muted-foreground">
            Track the cards you own, build your next deck, and share it with
            friends.
          </p>

          {/* CTAs: stacked full width on phones, side by side on bigger screens */}
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link
              href="/dashboard"
              className={buttonVariants({
                className: "h-12 w-full px-5 text-base font-bold sm:w-auto sm:text-lg",
              })}
            >
              Open my dashboard
            </Link>

            <Link
              href="/collection"
              className={buttonVariants({
                variant: "outline",
                className:
                  "h-12 w-full border-primary/30 bg-white px-5 text-base font-bold hover:border-primary hover:bg-white hover:text-foreground hover:shadow-sm motion-safe:transition-[translate,box-shadow] motion-safe:hover:-translate-y-0.5 sm:w-auto sm:text-lg",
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

      <section className="px-4 py-12 sm:px-6">
        <h2 className="text-center text-4xl font-extrabold after:mx-auto after:mt-3 after:block after:h-1 after:w-74 after:max-w-full after:rounded-full after:bg-primary after:content-['']">
          Make it your deck
        </h2>

        <div className="mx-auto mt-12 grid max-w-6xl gap-4 md:grid-cols-3">
          {features.map(({ title, description, color, image, imageAlt }) => (
            <article
              key={title}
              className="min-h-80 overflow-hidden rounded-xl border-primary text-slate-900"
            >
              <div className="relative isolate flex h-74 items-center justify-center">
                <div
                  aria-hidden="true"
                  className={`absolute top-1/2 left-1/2 -z-10 size-40 -translate-x-1/2 -translate-y-1/2 rounded-full ${color}`}
                />
                <Image
                  src={image}
                  alt={imageAlt}
                  className="h-90 w-40 object-contain drop-shadow-lg"
                />
              </div>

              <div className="px-5 pt-2 pb-6 text-center">
                <h3 className="text-xl leading-tight font-extrabold lg:text-2xl">
                  {title}
                </h3>
                <p className="mx-auto mt-2 max-w-[24ch] text-base leading-snug text-slate-700">
                  {description}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 md:grid-cols-[1fr_minmax(0,24rem)] lg:grid-cols-[1fr_minmax(0,30rem)]">
        <div>
          <h2 className="text-3xl font-extrabold after:mt-3 after:block after:h-1 after:w-62 after:max-w-full after:rounded-full after:bg-primary after:content-['']">
            About PokeDecks
          </h2>

          <p className="mt-4 max-w-lg text-lg leading-relaxed text-muted-foreground">
            We built PokeDecks for people who love collecting Pokémon cards.
            It gives you one place to see what you own, try out deck ideas,
            and share your favorites.
          </p>
        </div>

        <div
          aria-hidden="true"
          className="relative isolate mx-auto aspect-[4/3] w-full max-w-[30rem]"
        >
          <Image
            src={card1}
            alt=""
            className="absolute top-[6%] right-[6%] h-auto w-[70%] rotate-12 rounded-lg"
          />
          <Image
            src={card2}
            alt=""
            className="absolute top-[16%] left-[6%] z-10 h-auto w-[65%] -rotate-12 rounded-lg"
          />
        </div>
      </section>
    </main>
  );
}