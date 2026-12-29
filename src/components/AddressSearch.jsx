import React, { useEffect, useRef, useState } from "react";
import { Loader2, MapPin, Search, X } from "lucide-react";
import { geocodeAddress, suggestAddresses } from "../services/geocoder";

const AddressSearch = ({ onSelectLocation, onClearLocation }) => {
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [loading, setLoading] = useState(false);
  const [noMatch, setNoMatch] = useState(false);

  const containerRef = useRef(null);
  const suggestAbortRef = useRef(null);
  const geocodeAbortRef = useRef(null);
  const suppressSuggestRef = useRef(false);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    if (suppressSuggestRef.current) {
      suppressSuggestRef.current = false;
      return;
    }

    const trimmed = query.trim();
    setNoMatch(false);
    if (trimmed.length < 2) {
      setSuggestions([]);
      setIsOpen(false);
      return;
    }

    const timer = setTimeout(async () => {
      if (suggestAbortRef.current) suggestAbortRef.current.abort();
      const controller = new AbortController();
      suggestAbortRef.current = controller;

      try {
        setLoading(true);
        const items = await suggestAddresses(trimmed, controller.signal);
        setSuggestions(items);
        setActiveIndex(-1);
        setIsOpen(items.length > 0);
      } catch (err) {
        if (err?.name !== "AbortError") {
          setSuggestions([]);
        }
      } finally {
        if (suggestAbortRef.current === controller) {
          setLoading(false);
        }
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query]);

  const executeLookup = async (text, magicKey) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    if (suggestAbortRef.current) suggestAbortRef.current.abort();
    if (geocodeAbortRef.current) geocodeAbortRef.current.abort();
    const controller = new AbortController();
    geocodeAbortRef.current = controller;

    try {
      setLoading(true);
      setNoMatch(false);
      const result = await geocodeAddress(trimmed, magicKey, controller.signal);
      setIsOpen(false);
      if (result) {
        suppressSuggestRef.current = true;
        setQuery(result.label);
        onSelectLocation(result);
      } else {
        setNoMatch(true);
      }
    } catch (err) {
      if (err?.name !== "AbortError") {
        setNoMatch(true);
      }
    } finally {
      if (geocodeAbortRef.current === controller) {
        setLoading(false);
      }
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "ArrowDown" && suggestions.length > 0) {
      e.preventDefault();
      setIsOpen(true);
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === "ArrowUp" && suggestions.length > 0) {
      e.preventDefault();
      setIsOpen(true);
      setActiveIndex((prev) =>
        prev <= 0 ? suggestions.length - 1 : prev - 1
      );
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (isOpen && activeIndex >= 0 && suggestions[activeIndex]) {
        const chosen = suggestions[activeIndex];
        executeLookup(chosen.text, chosen.magicKey);
      } else if (suggestions.length > 0 && isOpen) {
        executeLookup(suggestions[0].text, suggestions[0].magicKey);
      } else {
        executeLookup(query);
      }
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  };

  const handleClear = () => {
    if (suggestAbortRef.current) suggestAbortRef.current.abort();
    if (geocodeAbortRef.current) geocodeAbortRef.current.abort();
    setQuery("");
    setSuggestions([]);
    setIsOpen(false);
    setNoMatch(false);
    onClearLocation?.();
  };

  return (
    <div className="address-search" ref={containerRef}>
      <div className="address-search__box">
        <Search className="address-search__icon" size={16} aria-hidden="true" />
        <input
          type="text"
          className="address-search__input"
          placeholder="Search Detroit address or street…"
          aria-label="Search for a Detroit address"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => {
            if (suggestions.length > 0) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          autoComplete="off"
        />
        {loading && (
          <Loader2
            className="address-search__spinner"
            size={15}
            aria-label="Searching"
          />
        )}
        {query && !loading && (
          <button
            type="button"
            className="address-search__clear"
            onClick={handleClear}
            aria-label="Clear address search"
          >
            <X size={15} />
          </button>
        )}
      </div>

      {isOpen && suggestions.length > 0 && (
        <ul className="address-search__list" role="listbox">
          {suggestions.map((item, idx) => (
            <li
              key={`${item.magicKey || item.text}_${idx}`}
              role="option"
              aria-selected={idx === activeIndex}
              className={`address-search__item ${
                idx === activeIndex ? "is-active" : ""
              }`}
              onMouseDown={(e) => {
                e.preventDefault();
                executeLookup(item.text, item.magicKey);
              }}
              onMouseEnter={() => setActiveIndex(idx)}
            >
              <MapPin size={14} className="address-search__pin" />
              <span>{item.text}</span>
            </li>
          ))}
        </ul>
      )}

      {noMatch && !isOpen && (
        <div className="address-search__empty" role="status">
          No matching Detroit address found.
        </div>
      )}
    </div>
  );
};

export default AddressSearch;
