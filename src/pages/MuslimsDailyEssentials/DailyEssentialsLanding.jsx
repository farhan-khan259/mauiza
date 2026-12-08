import { ArrowRight, Compass, MapPinned, ScanLine, Clock3, BookOpen } from "lucide-react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import PageHero from "../../components/PageHero/PageHero";
import { useLanguage } from "../../context/LanguageContext";
import essentialsTranslations from "../../data/essentialsTranslations";
import { images } from "../../data/images";
import "./DailyEssentialsLanding.css";

export default function DailyEssentialsLanding({ prayerAndRights = false }) {
  const { language, t: translate } = useLanguage();
  const t = value => essentialsTranslations[language]?.[value] || translate(value);

  const modules = [
    {
      title: t("Qibla Direction Detector"),
      description: t("Use your live location, interactive compass, Qibla angle, and Kaaba distance to find the correct direction with confidence."),
      to: "/daily-essentials/qibla",
      image: images.hero,
      Icon: Compass,
    },
    {
      title: t("Halal Ingredient Checker"),
      description: t("Check ingredients and additives to see whether they are generally halal, need verification, or may be potentially haram."),
      to: "/daily-essentials/halal-scanner",
      image: "https://images.unsplash.com/photo-1601598851547-4302969d0614?auto=format&fit=crop&w=900&q=85",
      Icon: ScanLine,
    },
    {
      title: t("Mosque & Halal Finder"),
      description: t("Explore nearby mosques, Islamic centres, halal restaurants, and food spots around your current location with an interactive map."),
      to: "/daily-essentials/mosque-halal-finder",
      image: images.mosque,
      Icon: MapPinned,
    },
    {
      title: t("Prayer Timings"),
      description: t("View daily prayer times, current prayer status, countdowns, restricted windows, and additional voluntary prayers."),
      to: "/daily-essentials/prayer-timings",
      image: images.namaz,
      Icon: Clock3,
    },
  ];

  const callouts = [t("Face the right direction with confidence."), t("Know what is in your food."), t("Find your community nearby."), t("Keep your day centered on prayer.")];

  const visibleModules = prayerAndRights ? [modules[3], {
    title: t("Rights in Islam"),
    description: t("Choose from the dropdown to view the rights."),
    to: "/essentials/rights-in-islam",
    image: "/images/rights-in-islam.jpg",
    Icon: BookOpen,
  }] : modules;

  return <main className="page essentials-landing" data-translation-owned>
    <PageHero title={t("Essentials")} subtitle={t("Helpful Islamic tools to support your worship, food choices, and everyday Muslim life.")} image={images.hero} />
    <section className="section essentials-section"><div className="container">
      <div className="essentials-intro"><span className="eyebrow">{t("DAILY GUIDE")}</span><h2>{t("Useful tools for every day")}</h2><p>{t("Explore practical essentials tailored to your location and designed with clarity and care for your daily routine.")}</p></div>
      <div className="essentials-grid">{visibleModules.map(({ title, description, to, image, Icon }, index) => <motion.article className={`essential-card ${index % 2 ? "reverse" : ""}`} key={to} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: index * .08 }}>
        <div className="essential-card-image"><img src={image} alt="" /><span><Icon aria-hidden="true" /></span></div><div className="essential-card-content"><p className="course-number">{t("ESSENTIAL")} {String(index + 1).padStart(2, "0")}</p><h2>{title}</h2>{!prayerAndRights && <h3>{callouts[index]}</h3>}<p>{description}</p><Link to={to}>{t("Explore")} <ArrowRight aria-hidden="true" /></Link></div>
      </motion.article>)}</div>
    </div></section>
  </main>;
}
