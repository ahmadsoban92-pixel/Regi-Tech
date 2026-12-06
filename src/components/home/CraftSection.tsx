import Image from "next/image";
import content from "@/content/home.json";
import { ButtonLink } from "@/components/ui/ButtonLink";

const showcaseImages = [
  { src: "/assets/product-photos/final/handcrafted/6x8.jpg", alt: "Complete hand-crafted motorcycle plate with black border", label: "Hand Crafted" },
  { src: "/assets/product-photos/final/crystal-3d/5x7.jpg", alt: "Complete Crystal 3D motorcycle plate", label: "Crystal 3D" },
  { src: "/assets/product-photos/final/black-4d/4x6.jpg", alt: "Complete Black 4D motorcycle plate", label: "Black 4D" },
];

export function CraftSection() {
  return (
    <section className="border-y border-[var(--line)] bg-[var(--background-deep)] py-16 md:py-24">
      <div className="site-container grid items-start gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-9">
        <div className="grid min-w-0 grid-cols-2 gap-3 sm:gap-4">
          {showcaseImages.map((photo, index) => (
            <figure className={`panel min-w-0 overflow-hidden ${index === 0 ? "col-span-2" : ""}`} key={photo.src}>
              <div className="relative aspect-[4/3] w-full bg-[var(--surface-soft)]">
                <Image alt={photo.alt} className="object-contain" fill sizes={index === 0 ? "(min-width: 1024px) 55vw, 100vw" : "(min-width: 1024px) 28vw, 50vw"} src={photo.src} />
              </div>
              <figcaption className="px-3 py-2 text-xs font-semibold sm:px-4 sm:text-sm">{photo.label}</figcaption>
            </figure>
          ))}
        </div>
        <div>
          <p className="eyebrow">{content.craftEyebrow}</p>
          <h2 className="section-heading mt-3">{content.craftTitle}</h2>
          <p className="mt-5 text-base leading-7 text-[var(--label)]">{content.craftBody}</p>
          <div className="mt-7 space-y-5">
            {content.craftFeatures.map((feature) => (
              <div className="flex gap-4" key={feature.title}>
                <div className="grid size-10 shrink-0 place-items-center rounded-full border border-[var(--accent-border)] bg-[var(--accent-soft)]">
                  <Image alt="" aria-hidden height={18} src={feature.icon} width={18} />
                </div>
                <div><h3 className="font-semibold">{feature.title}</h3><p className="mt-1 text-sm leading-6 text-[var(--muted)]">{feature.body}</p></div>
              </div>
            ))}
          </div>
          <ButtonLink className="mt-8" href="/our-plates">{content.craftCta}</ButtonLink>
        </div>
      </div>
    </section>
  );
}
