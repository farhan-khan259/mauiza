import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { apiUrl } from "../../utils/api";

async function findPlaces(query, signal) {
  const pair = query.match(/^([+-]?(?:\d+\.?\d*|\.\d+))(?:\s*[,،]\s*|\s+)([+-]?(?:\d+\.?\d*|\.\d+))$/);
  if (pair) {
    const latitude = Number(pair[1]);
    const longitude = Number(pair[2]);
    if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
      return { message: "Latitude must be between −90 and 90, longitude between −180 and 180." };
    }
    return { places: [{ latitude, longitude, label: query, coordinates: true }] };
  }
  if (/^[+-]?\d+\.\d+\s*[,،]?\s*[+-]?$/.test(query)) {
    return { message: "Enter both latitude and longitude." };
  }
  const response = await fetch(apiUrl("/api/geocode?q=" + encodeURIComponent(query)), { signal });
  if (!response.ok) throw new Error("Location search failed");
  const { data } = await response.json();
  const places = data.filter(place => Number.isFinite(place.latitude) && Number.isFinite(place.longitude));
  return places.length ? { places } : { message: "No locations found. Try another name or address." };
}

export default function LocationSearch({ onChoose, t }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);
  const pending = useRef({});

  function cancel() {
    clearTimeout(pending.current.timer);
    pending.current.controller?.abort();
  }
  useEffect(() => cancel, []);

  function close() {
    cancel();
    setResults(null);
  }

  function select(place) {
    close();
    setQuery("");
    onChoose(place);
  }

  function search(value, submit = false) {
    cancel();
    const text = value.trim();
    if (!text) {
      setResults(null);
      return;
    }
    const controller = new AbortController();
    setResults({ message: "Searching…" });
    const timer = setTimeout(async () => {
      try {
        const result = await findPlaces(text, controller.signal);
        if (controller.signal.aborted) return;
        if (submit && result.places) select(result.places[0]);
        else setResults(result);
      } catch {
        if (!controller.signal.aborted) setResults({ message: "Location search unavailable. Try again or enter coordinates." });
      }
    }, submit ? 0 : 300);
    pending.current = { controller, timer };
  }

  return <form className="daily-search-form" role="search"
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) close(); }}
    onKeyDown={event => { if (event.key === "Escape") close(); }}
    onSubmit={event => {
      event.preventDefault();
      if (results?.places) select(results.places[0]);
      else search(query, true);
    }}>
    <div className="daily-place-search">
      <Search size={16} />
      <input value={query} required autoComplete="off" aria-label={t("searchCity")}
        placeholder="City, address or coordinates"
        onFocus={() => { if (!results) search(query); }}
        onChange={event => { setQuery(event.target.value); search(event.target.value); }} />
      {results && <div className="place-results" aria-live="polite">
        {results.message && <span role="status">{results.message}</span>}
        {results.places?.map(place => <button type="button" key={place.placeId || place.label}
          onMouseDown={event => event.preventDefault()} onClick={() => select(place)}>
          {place.city && !place.label.includes(place.city) ? place.city + ", " : ""}{place.label}
        </button>)}
      </div>}
    </div>
    <button type="submit" className="daily-button daily-button-save" onMouseDown={event => event.preventDefault()}>
      <Search />{t("searchLocation")}
    </button>
  </form>;
}
