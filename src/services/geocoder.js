const GEOCODER_BASE =
  "https://opengis.detroitmi.gov/opengis/rest/services/BaseUnits/BaseUnitGeocoder/GeocodeServer";

export async function suggestAddresses(text, signal) {
  const query = text.trim();
  if (query.length < 2) return [];

  const params = new URLSearchParams({
    text: query,
    maxSuggestions: "6",
    f: "json",
  });

  const res = await fetch(`${GEOCODER_BASE}/suggest?${params}`, { signal });
  if (!res.ok) throw new Error(`Geocoder suggest failed (${res.status})`);
  const data = await res.json();
  return (data.suggestions || []).map((s) => ({
    text: s.text,
    magicKey: s.magicKey,
  }));
}

export async function geocodeAddress(singleLine, magicKey, signal) {
  const query = singleLine.trim();
  if (!query) return null;

  const params = new URLSearchParams({
    SingleLine: query,
    maxLocations: "5",
    outSR: "4326",
    outFields: "ShortLabel,Match_addr",
    f: "json",
  });
  if (magicKey) {
    params.set("magicKey", magicKey);
  }

  const res = await fetch(`${GEOCODER_BASE}/findAddressCandidates?${params}`, {
    signal,
  });
  if (!res.ok) throw new Error(`Geocoder lookup failed (${res.status})`);
  const data = await res.json();
  const top = data.candidates?.[0];
  if (!top?.location) return null;

  return {
    label: top.attributes?.ShortLabel || top.address || query,
    fullAddress: top.address || query,
    lng: top.location.x,
    lat: top.location.y,
  };
}
