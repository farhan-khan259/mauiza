import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Search, ShieldCheck } from "lucide-react";
import { useLanguage } from "../../context/LanguageContext";
import rightsData from "../../data/rightsToGive.json";
import "./CharacterRights.css";

const characterOption = (character) => `${character.name} (#${character.id})`;
const languageAliases = { sv: "se" };

export default function CharacterRights() {
  const { language, selected, t } = useLanguage();
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [isListOpen, setIsListOpen] = useState(false);
  const [translation, setTranslation] = useState(null);
  const pickerRef = useRef(null);
  const optionsRef = useRef(null);

  const activeTranslation = translation?.language === language ? translation : null;
  const characters = activeTranslation?.characters || rightsData.characters;
  const translationStatus = language === "en" || activeTranslation?.characters ? "ready" : activeTranslation ? "missing" : "loading";
  const selectedCharacter = characters.find((character) => character.id === selectedId);

  useEffect(() => {
    if (language === "en") return;
    const controller = new AbortController();
    const expectedCode = languageAliases[language] || language;
    async function loadRights() {
      try {
        const response = await fetch(`/rights_to_give_${expectedCode}.json`, { signal: controller.signal });
        if (!response.ok) throw new Error("Rights translation unavailable");
        const data = await response.json();
        if (data.language !== expectedCode || !Array.isArray(data.characters)) throw new Error("Invalid rights translation");
        if (!controller.signal.aborted) setTranslation({ language, characters: data.characters });
      } catch {
        if (!controller.signal.aborted) setTranslation({ language });
      }
    }
    void loadRights();
    return () => controller.abort();
  }, [language]);

  const filteredCharacters = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    if (!search) return characters;
    return characters.filter((character) =>
      `${character.id} ${character.name} ${rightsData.characters.find(item => item.id === character.id)?.name || ""} ${character.group} ${character.group_name}`
        .toLocaleLowerCase()
        .includes(search),
    );
  }, [query, characters]);

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (!pickerRef.current?.contains(event.target)) setIsListOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => document.removeEventListener("pointerdown", closeOnOutsideClick);
  }, []);

  const chooseCharacter = (character) => {
    setSelectedId(character.id);
    setQuery("");
    setIsListOpen(false);
  };

  const handleSearchKeyDown = (event) => {
    if (event.key === "Escape") {
      setIsListOpen(false);
      setQuery("");
    } else if (event.key === "ArrowDown" && isListOpen) {
      event.preventDefault();
      optionsRef.current?.querySelector("button")?.focus();
    } else if (event.key === "Enter" && isListOpen && filteredCharacters.length) {
      event.preventDefault();
      chooseCharacter(filteredCharacters[0]);
    }
  };

  return (
    <main className="character-rights-page" lang={language} dir={selected?.direction || "ltr"} data-translation-owned>
      <div className="character-rights-content">
        <header className="character-rights-header">
          <div className="character-rights-heading">
            <div className="character-rights-heading-icon" aria-hidden="true"><ShieldCheck /></div>
            <div>
              <p className="character-rights-eyebrow">{t("Essentials")}</p>
              <h1>{t("Rights in Islam")}</h1>
            </div>
          </div>
          <p className="character-rights-intro">
            {t("Search below to see the rights you must give. Each right is shown with its reference.")}
          </p>

          <div className="character-rights-picker-card">
            <div className="character-rights-picker" ref={pickerRef}>
              <label className="character-rights-search-label" htmlFor="character-rights-search">
                {t("Search or choose a topic")}
              </label>
              <div className="character-rights-search-wrap">
                <Search aria-hidden="true" />
                <input
                  id="character-rights-search"
                  className="character-rights-search"
                  type="search"
                  role="combobox"
                  aria-autocomplete="list"
                  aria-expanded={isListOpen}
                  aria-controls="character-rights-options"
                  autoComplete="off"
                  placeholder={t("Search for a topic…")}
                  value={isListOpen ? query : selectedCharacter ? characterOption(selectedCharacter) : query}
                  onFocus={() => {
                    setQuery("");
                    setIsListOpen(true);
                  }}
                  onChange={(event) => {
                    setSelectedId(null);
                    setQuery(event.target.value);
                    setIsListOpen(true);
                  }}
                  onKeyDown={handleSearchKeyDown}
                />
              </div>
              {isListOpen && (
                <div
                  className="character-rights-options"
                  id="character-rights-options"
                  role="listbox"
                  aria-label={t("Choose a topic")}
                  ref={optionsRef}
                >
                  {filteredCharacters.length ? (
                    filteredCharacters.map((character) => (
                      <button
                        className="character-rights-option"
                        id={`character-rights-option-${character.id}`}
                        key={character.id}
                        type="button"
                        role="option"
                        aria-selected={character.id === selectedId}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => chooseCharacter(character)}
                      >
                        <span className="character-rights-option-number">{character.id}</span>
                        <span className="character-rights-option-copy"><strong>{character.name}</strong><small>{character.group} · {character.group_name}</small></span>
                      </button>
                    ))
                  ) : (
                    <p className="character-rights-no-options" role="status">
                      {t("No topics match your search.")}
                    </p>
                  )}
                </div>
              )}
            </div>
            <p className="character-rights-translation-note" role="note">
              <BookOpen aria-hidden="true" />
              {translationStatus === "ready"
                ? t("Reviewed translations are available for these topics.")
                : translationStatus === "loading"
                  ? t("Loading translations...")
                  : t("Translations are unavailable for this language; the supplied source text is shown.")}
            </p>
          </div>
        </header>

        {selectedCharacter ? (
          <section className="character-rights-result" aria-live="polite">
            <header className="character-rights-character">
              <div className="character-rights-character-main">
                <span className="character-rights-character-id">{selectedCharacter.id}</span>
                <h2>{selectedCharacter.name}</h2>
              </div>
              <div className="character-rights-meta">
                <span>{selectedCharacter.group} · {selectedCharacter.group_name}</span>
                <span>{selectedCharacter.rights_to_give.length} {t("rights to give")}</span>
              </div>

            </header>

            <ol className="character-rights-list">
              {selectedCharacter.rights_to_give.map((right) => (
                <li className="character-right-card" key={right.no}>
                  <h3>
                    <span className="character-right-number">{right.no}</span>
                    <span>{right.right}</span>
                  </h3>
                  {right.reference && (
                    <p className="character-right-reference">
                      {t("Reference:")} <span>{right.reference}</span>
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </section>
        ) : (
          <p className="character-rights-prompt" role="status">
            {query
              ? t("Choose a topic from the suggestions to view its rights.")
              : t("Choose to view the rights in Islam.")}
          </p>
        )}
      </div>
    </main>
  );
}
