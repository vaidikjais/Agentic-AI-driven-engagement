import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import FeatureRow from "@/components/FeatureRow";
import Footer from "@/components/Footer";

export default function Home() {
  return (
    <div className="min-h-screen bg-tvs-dark">
      <Navbar />
      <Hero />
      <FeatureRow />
      <Footer />
    </div>
  );
}
