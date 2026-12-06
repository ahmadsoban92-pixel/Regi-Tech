import { CraftSection } from "@/components/home/CraftSection";
import { HomeClosingSection } from "@/components/home/HomeClosingSection";
import { HomeDetailsSection } from "@/components/home/HomeDetailsSection";
import { HomeFaqPreview } from "@/components/home/HomeFaqPreview";
import { HomeHero } from "@/components/home/HomeHero";
import { HomeJourneySection } from "@/components/home/HomeJourneySection";
import { HomeProducts } from "@/components/home/HomeProducts";
import { HomeReviewsSection } from "@/components/home/HomeReviewsSection";
import { PersonalStorySection } from "@/components/home/PersonalStorySection";
import { PageShell } from "@/components/layout/PageShell";
import { Reveal } from "@/components/ui/Reveal";
import Link from "next/link";
import { getActiveBanner } from "@/services/promotions.service";

export const dynamic = "force-dynamic";

const siteIdentity = JSON.stringify({
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "Regi-Tech",
  url: "https://regitech.co.uk/",
});

export default async function HomePage() {
  const banner = await getActiveBanner();
  return (
    <PageShell>
      <script dangerouslySetInnerHTML={{ __html: siteIdentity }} type="application/ld+json" />
      {banner ? <div className="border-b border-amber-300 bg-[var(--accent)] text-[#111]"><div className="site-container flex flex-wrap items-center justify-center gap-x-4 gap-y-2 py-3 text-center text-sm font-semibold"><span>{banner.message}</span><span className="rounded bg-[#111] px-2 py-1 font-mono text-white">{banner.code}</span><Link className="underline underline-offset-4" href="/our-plates">Explore plates</Link></div></div> : null}
      <Reveal><HomeHero /></Reveal>
      <Reveal><HomeProducts /></Reveal>
      <Reveal><CraftSection /></Reveal>
      <Reveal><PersonalStorySection /></Reveal>
      <Reveal><HomeJourneySection /></Reveal>
      <Reveal><HomeDetailsSection /></Reveal>
      <Reveal><HomeFaqPreview /></Reveal>
      <Reveal><HomeReviewsSection /></Reveal>
      <Reveal><HomeClosingSection /></Reveal>
    </PageShell>
  );
}
