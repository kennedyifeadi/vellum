import Navbar from "@/components/shared/Navbar";
import Footer from "@/components/shared/Footer";

export default function MarketingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // Clipped rather than hidden where supported: a hidden overflow makes this a scroll container,
    // which would take scroll-driven animations and sticky positioning away from the page's scroll.
    <div className="flex flex-col min-h-screen overflow-x-hidden supports-[overflow:clip]:overflow-x-clip">
      <Navbar />
      <main className="flex-1 bg-surface">
        {children}
      </main>
      <Footer />
    </div>
  );
}
