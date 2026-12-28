import { lazy, Suspense, useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar/Navbar";
import Footer from "./components/Footer/Footer";
import ScrollToTop from "./components/ScrollToTop/ScrollToTop";
import Home from "./pages/Home/Home";
import About from "./pages/About/About";
import Courses from "./pages/Courses/Courses";
import Registration from "./pages/Registration/Registration";
import Contact from "./pages/Contact/Contact";
import Resources from "./pages/Resources/Resources";
import Volunteers from "./pages/Volunteers/Volunteers";
import MuslimsDailyEssentials from "./pages/MuslimsDailyEssentials/MuslimsDailyEssentials";
import DailyEssentialsLanding from "./pages/MuslimsDailyEssentials/DailyEssentialsLanding";
import QiblaDetector from "./pages/MuslimsDailyEssentials/QiblaDetector";
import HalalScanner from "./pages/MuslimsDailyEssentials/HalalScanner";
import MosqueHalalFinder from "./pages/MuslimsDailyEssentials/MosqueHalalFinder";
import { LanguageProvider } from "./context/LanguageContext";
import TadabburLanding from "./pages/Tadabbur/Landing";
import { landingPath, legacyLandingPath, platformPath } from "./pages/Tadabbur/client";
const TadabburPlatform = lazy(() => import("./pages/Tadabbur/Platform"));
const CharacterRights = lazy(() => import("./pages/CharacterRights/CharacterRights"));

const pageTitles = {
  "/": "Online Quran Courses & Islamic Education",
  "/about": "About Us",
  "/courses": "Courses",
  "/resources": "Resources",
  "/registration": "Registration",
  "/volunteers": "Volunteers",
  "/contact": "Contact Us",
  "/essentials": "Essentials",
  "/essentials/rights-in-islam": "Rights in Islam",
  "/daily-essentials": "Essentials",
  "/daily-essentials/qibla": "Qibla Finder",
  "/daily-essentials/halal-scanner": "Halal Scanner",
  "/daily-essentials/mosque-halal-finder": "Mosque & Halal Finder",
  "/daily-essentials/prayer-timings": "Prayer Timings",
  [landingPath]: "Reflection",
};

const pageDescriptions = {
  "/": "Mauiza Institute offers online Quran courses, Tajweed, Quran memorization, Arabic reading, prayer lessons, and live Quran reflection.",
  "/courses": "Explore Mauiza’s online courses in Tajweed, Quran memorization, Arabic reading, and prayer, and enroll in a course that suits your level.",
  "/resources": "Find Islamic learning resources from Mauiza, including Quran course materials, guides for new Muslims, and learning roadmaps.",
  "/registration": "Sign up for a Mauiza online Quran course and choose your preferred schedule.",
  "/essentials": "Find daily prayer times and explore the rights and responsibilities of a Muslim in different relationships.",
  "/essentials/rights-in-islam": "Explore rights in Islam by topic, with numbered rights and their Quran and Hadith references.",
  [landingPath]: "Reflect on the Quran in a live study room with translations, tafsir, and notes.",
  [platformPath + "/public-rooms"]: "Browse active public Quran reflection meetings and request to join.",
  [platformPath]: "Open Mauiza Reflection to join or host a live Quran reflection session.",
};

function getPageTitle(pathname) {
  const normalizedPath = pathname.replace(/\/+$/, "") || "/";
  if (normalizedPath.startsWith("/j/") || normalizedPath.startsWith(`${platformPath}/room/`)) return "Live Study Room";
  if (normalizedPath === platformPath) return "Reflection";
  if (normalizedPath === platformPath + "/public-rooms") return "Live Public Rooms";
  if (normalizedPath.startsWith(`${platformPath}/`)) return "Reflection";
  return pageTitles[normalizedPath] || "Page Not Found";
}

export default function App() {
  const { pathname, search, hash } = useLocation();
  const legacyPath = pathname === legacyLandingPath || pathname.startsWith(legacyLandingPath + "/");
  const inPlatform = pathname === platformPath || pathname.startsWith(platformPath + "/") || pathname.startsWith("/j/");

  useEffect(() => {
    document.title = `Mauiza | ${getPageTitle(pathname)}`;
    const pagePath = pathname.replace(/\/+$/, "") || "/";
    const description = pageDescriptions[pagePath] || pageDescriptions["/"];
    for (const selector of ['meta[name="description"]', 'meta[property="og:description"]', 'meta[name="twitter:description"]']) {
      document.querySelector(selector)?.setAttribute("content", description);
    }
    document.querySelector('meta[property="og:title"]')?.setAttribute("content", document.title);
    document.querySelector('meta[name="twitter:title"]')?.setAttribute("content", document.title);
    const canonicalPath = pathname.replace(/\/+$/, "") || "/";
    const privateRoom = canonicalPath.startsWith("/j/") || canonicalPath.startsWith(platformPath + "/room/");
    const canonicalUrl = new URL(privateRoom ? platformPath : canonicalPath === "/index.html" ? "/" : canonicalPath, "https://mauiza.com").href;
    document.querySelector('meta[name="robots"]')?.setAttribute("content", privateRoom ? "noindex, nofollow" : "index, follow");
    document.querySelector('link[rel="canonical"]')?.setAttribute("href", canonicalUrl);
    document.querySelector('meta[property="og:url"]')?.setAttribute("content", canonicalUrl);
  }, [pathname]);

  // A shortcut created after client-side navigation must launch the current page.
  useEffect(() => {
    if (legacyPath || pathname.startsWith("/j/") || pathname.startsWith(platformPath + "/room/")) return;
    const title = getPageTitle(pathname);
    if (title === "Page Not Found") return;
    const startUrl = window.location.href;
    const manifest = {
      id: startUrl,
      start_url: startUrl,
      scope: window.location.origin + "/",
      display: "browser",
      name: pathname === "/" ? "Mauiza" : `${title} | Mauiza`,
      short_name: pathname === "/" ? "Mauiza" : title,
      icons: [{ src: new URL("/logo.jpeg", startUrl).href, type: "image/jpeg" }],
    };
    const link = document.createElement("link");
    link.rel = "manifest";
    link.href = URL.createObjectURL(new Blob([JSON.stringify(manifest)], { type: "application/manifest+json" }));
    document.head.appendChild(link);
    return () => {
      link.remove();
      URL.revokeObjectURL(link.href);
    };
  }, [pathname, search, hash, legacyPath]);

  if (legacyPath) return <Navigate to={{ pathname: landingPath + pathname.slice(legacyLandingPath.length), search, hash }} replace />;
  if (inPlatform) return (
    <LanguageProvider>
      <ScrollToTop />
      <Suspense fallback={<p className="container" role="status">Loading the platform…</p>}>
        <Routes>
          <Route path="/j/:code" element={<TadabburPlatform />} />
          <Route path={platformPath} element={<TadabburPlatform />} />
          <Route path={platformPath + "/public-rooms"} element={<TadabburPlatform />} />
          <Route path={platformPath + "/room/:id"} element={<TadabburPlatform />} />
          <Route path={platformPath + "/*"} element={<TadabburPlatform />} />
        </Routes>
      </Suspense>
    </LanguageProvider>
  );
  return (
    <LanguageProvider>
      <ScrollToTop />
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/index.html" element={<Navigate to={{ pathname: "/", search, hash }} replace />} />
        <Route path="/courses.php" element={<Navigate to="/courses" replace />} />
        <Route path="/about.php" element={<Navigate to="/about" replace />} />
        <Route path="/contact.php" element={<Navigate to="/contact" replace />} />
        <Route path="/resources.php" element={<Navigate to="/resources" replace />} />
        <Route path="/registration.php" element={<Navigate to="/registration" replace />} />
        <Route path="/volunteers.php" element={<Navigate to="/volunteers" replace />} />
        <Route path="/live-quran-contemplation.php" element={<Navigate to={{ pathname: landingPath, search, hash }} replace />} />
        <Route path="/reflection.php" element={<Navigate to={{ pathname: landingPath, search, hash }} replace />} />
        <Route path="/about" element={<About />} />
        <Route path="/courses" element={<Courses />} />
        <Route path="/resources" element={<Resources />} />
        <Route path="/registration" element={<Registration />} />
        <Route path="/volunteers" element={<Volunteers />} />
        <Route path="/muslims-daily-essentials" element={<Navigate to={{ pathname: "/essentials", search, hash }} replace />} />
        <Route path="/essentials" element={<DailyEssentialsLanding prayerAndRights />} />
        <Route path="/essentials/rights-in-islam" element={<Suspense fallback={<p className="container" role="status">Loading Rights in Islam…</p>}><CharacterRights /></Suspense>} />
        <Route path="/daily-essentials" element={<DailyEssentialsLanding />} />
        <Route path="/daily-essentials/qibla" element={<QiblaDetector />} />
        <Route path="/daily-essentials/halal-scanner" element={<HalalScanner />} />
        <Route path="/daily-essentials/mosque-halal-finder" element={<MosqueHalalFinder />} />
        <Route path="/daily-essentials/prayer-timings" element={<MuslimsDailyEssentials />} />
        <Route path={landingPath} element={<TadabburLanding />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Footer />
    </LanguageProvider>
  );
}
