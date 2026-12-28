import { PricingSection } from "@/components/pricing-section";
import { FeatureMatrix } from "@/components/feature-matrix";
import { Footer } from "@/components/footer";

export const metadata = {
  title: "Pricing — Sqrlnk",
  description: "Simple plans for guests, solo developers, creators, and teams.",
};

export default function PricingPage() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col">
      <main className="flex-1">
        <PricingSection />
        <div className="border-t border-border">
          <FeatureMatrix />
        </div>
      </main>
      <Footer />
    </div>
  );
}
