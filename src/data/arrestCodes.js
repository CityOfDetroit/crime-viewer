const arrestCodes = {
  "09001": { area: "Violent", description: "MURDER / NON-NEGLIGENT MANSLAUGHTER (VOLUNTARY)", category: "HOMICIDE" },
  "09002": { area: "Violent", description: "NEGLIGENT HOMICIDE / MANSLAUGHTER (INVOLUNTARY)", category: "HOMICIDE" },
  "09003": { area: "Violent", description: "NEGLIGENT HOMICIDE - VEHICLE / BOAT / SNOWMOBILE / ORV", category: "HOMICIDE" },
  "09004": { area: "Violent", description: "HOMICIDE - JUSTIFIABLE", category: "JUSTIFIABLE HOMICIDE" },
  "10001": { area: "Other", description: "KIDNAPPING / ABDUCTION", category: "KIDNAPPING" },
  "10002": { area: "Other", description: "PARENTAL KIDNAPPING", category: "KIDNAPPING" },
  "11001": { area: "Violent", description: "CSC 1ST DEGREE - PENIS / VAGINA", category: "SEXUAL ASSAULT" },
  "11002": { area: "Violent", description: "CSC 3RD DEGREE - PENIS / VAGINA", category: "SEXUAL ASSAULT" },
  "11003": { area: "Violent", description: "CSC 1ST DEGREE - ORAL / ANAL", category: "SEXUAL ASSAULT" },
  "11004": { area: "Violent", description: "CSC 3RD DEGREE - ORAL / ANAL", category: "SEXUAL ASSAULT" },
  "11005": { area: "Violent", description: "CSC 1ST DEGREE - OBJECT", category: "SEXUAL ASSAULT" },
  "11006": { area: "Violent", description: "CSC 3RD DEGREE - OBJECT", category: "SEXUAL ASSAULT" },
  "11007": { area: "Violent", description: "CSC 2ND DEGREE - FORCIBLE CONTACT", category: "SEX OFFENSES" },
  "11008": { area: "Violent", description: "CSC 4TH DEGREE - FORCIBLE CONTACT", category: "SEX OFFENSES" },
  "12000": { area: "Violent", description: "ROBBERY", category: "ROBBERY" },
  "12001": { area: "Violent", description: "ROBBERY - ARMED", category: "ROBBERY" },
  "12002": { area: "Violent", description: "ROBBERY - UNARMED", category: "ROBBERY" },
  "13001": { area: "Violent", description: "ASSAULT AND BATTERY/SIMPLE ASSAULT", category: "ASSAULT" },
  "13002": { area: "Violent", description: "AGGRAVATED / FELONIOUS ASSAULT", category: "AGGRAVATED ASSAULT" },
  "13003": { area: "Violent", description: "INTIMIDATION / STALKING", category: "ASSAULT" },
  "13012": { area: "Violent", description: "AGGRAVATED / FELONIOUS ASSAULT (DOMESTIC)", category: "AGGRAVATED ASSAULT" },
  "13016": { area: "Violent", description: "INTIMIDATION", category: "ASSAULT" },
  "20000": { area: "Property", description: "ARSON", category: "ARSON" },
  "21000": { area: "Property", description: "EXTORTION", category: "EXTORTION" },
  "22001": { area: "Property", description: "BURGLARY - FORCED ENTRY", category: "BURGLARY" },
  "22002": { area: "Property", description: "BURGLARY - ENTRY WITHOUT FORCE (INTENT TO COMMIT)", category: "BURGLARY" },
  "22003": { area: "Property", description: "ENTRY WITHOUT PERMISSION (NO INTENT)", category: "BURGLARY" },
  "22004": { area: "Property", description: "POSSESSION OF BURGLARY TOOLS", category: "BURGLARY" },
  "23001": { area: "Property", description: "LARCENY - POCKETPICKING", category: "LARCENY" },
  "23002": { area: "Property", description: "LARCENY - PURSE SNATCHING", category: "LARCENY" },
  "23003": { area: "Property", description: "LARCENY - THEFT FROM BUILDING", category: "LARCENY" },
  "23004": { area: "Property", description: "LARCENY - FROM A COIN OPERATED MACHINE", category: "LARCENY" },
  "23005": { area: "Property", description: "LARCENY - PERSONAL PROPERTY FROM MOTOR VEHICLE", category: "LARCENY" },
  "23006": { area: "Property", description: "LARCENY - THEFT OF MOTOR VEHICLE PARTS / ACCESSORIES", category: "LARCENY" },
  "23007": { area: "Property", description: "LARCENY - OTHER", category: "LARCENY" },
  "23009": { area: "Property", description: "LARCENY FROM GROUNDS", category: "LARCENY" },
  "23010": { area: "Property", description: "LARCENY OF MAIL", category: "LARCENY" },
  "23079": { area: "Property", description: "LARCENY OF GASOLINE - SELF SERVICE STATION", category: "LARCENY" },
  "24001": { area: "Property", description: "MOTOR VEHICLE THEFT", category: "STOLEN VEHICLE" },
  "24002": { area: "Property", description: "MOTOR VEHICLE AS STOLEN PROPERTY (RECOVERED ONLY)", category: "STOLEN PROPERTY" },
  "24003": { area: "Property", description: "MOTOR VEHICLE FRAUD", category: "STOLEN VEHICLE" },
  "25000": { area: "Other", description: "FORGERY / COUNTERFEITING", category: "FORGERY" },
  "26001": { area: "Other", description: "FRAUD - FALSE PRETENSE / SWINDLE / CONFIDENCE GAME", category: "FRAUD" },
  "26002": { area: "Other", description: "FRAUD - CREDIT CARD/AUTOMATIC TELLER MACHINE", category: "FRAUD" },
  "26003": { area: "Other", description: "FRAUD - IMPERSONATION", category: "FRAUD" },
  "26004": { area: "Other", description: "FRAUD - WELFARE", category: "FRAUD" },
  "26005": { area: "Other", description: "FRAUD BY WIRE", category: "FRAUD" },
  "26006": { area: "Other", description: "FRAUD - NON SUFFICENT FUNDS CHECKS", category: "FRAUD" },
  "28000": { area: "Property", description: "STOLEN PROPERTY", category: "STOLEN PROPERTY" },
  "28003": { area: "Property", description: "POSSESSION OF STOLEN PROPERTY", category: "STOLEN PROPERTY" },
  "29000": { area: "Property", description: "DAMAGE TO PROPERTY", category: "DAMAGE TO PROPERTY" },
  "30001": { area: "Other", description: "RETAIL FRAUD - MISREPRESENTATION", category: "FRAUD" },
  "30002": { area: "Other", description: "RETAIL FRAUD - THEFT", category: "FRAUD" },
  "35001": { area: "Other", description: "VIOLATION OF CONTROLED SUBSTANCE ACT - (VCSA)", category: "DANGEROUS DRUGS" },
  "35002": { area: "Other", description: "NARCOTIC EQUIPMENT VIOLATIONS", category: "DANGEROUS DRUGS" },
  "36001": { area: "Other", description: "SEXUAL PENETRATION NONFORCIBLE - BLOOD / AFFINITY", category: "SEX OFFENSES" },
  "36002": { area: "Other", description: "SEXUAL PENETRATION NONFORCIBLE - OTHER", category: "SEX OFFENSES" },
  "36004": { area: "Other", description: "SEX OFFENSE - OTHER", category: "SEX OFFENSES" },
  "36005": { area: "Other", description: "INDECENT EXPOSURE", category: "SEX OFFENSES" },
  "38001": { area: "Other", description: "FAMILY - ABUSE / NEGLECT NONVIOLENT", category: "FAMILY OFFENSE" },
  "38002": { area: "Other", description: "FAMILY - NONSUPPORT", category: "FAMILY OFFENSE" },
  "38003": { area: "Other", description: "FAMILY - OTHER", category: "FAMILY OFFENSE" },
  "39001": { area: "Other", description: "GAMBLING - BETTING / WAGERING", category: "GAMBLING" },
  "39003": { area: "Other", description: "GAMBLING - EQUIPMENT VIOLATIONS", category: "GAMBLING" },
  "40001": { area: "Other", description: "COMMERCIALIZED SEX - PROSTITUTION", category: "SEX OFFENSES" },
  "40002": { area: "Other", description: "COMMERCIALIZED SEX - ASSISTING / PROMOTING PROSTITUTION", category: "SEX OFFENSES" },
  "41001": { area: "Other", description: "LIQUOR LICENSE - ESTABLISHMENT", category: "LIQUOR" },
  "41002": { area: "Other", description: "LIQUOR VIOLATIONS - OTHER", category: "LIQUOR" },
  "41096": { area: "Other", description: "ALCOHOL - MINOR IN POSSESSION", category: "LIQUOR" },
  "48000": { area: "Other", description: "OBSTRUCTING POLICE", category: "OBSTRUCTING THE POLICE" },
  "48072": { area: "Other", description: "IMPERSONATING OF A POLICE OFFICER", category: "OBSTRUCTING THE POLICE" },
  "50000": { area: "Other", description: "OBSTRUCTING JUSTICE", category: "OBSTRUCTING JUDICIARY" },
  "50012": { area: "Other", description: "PROBATION VIOLATION", category: "OBSTRUCTING JUDICIARY" },
  "52001": { area: "Other", description: "WEAPONS OFFENSE - CONCEALED", category: "WEAPONS OFFENSES" },
  "52002": { area: "Other", description: "WEAPONS OFFENSE - EXPLOSSIVES", category: "WEAPONS OFFENSES" },
  "52003": { area: "Other", description: "WEAPONS OFFENSE - OTHER", category: "WEAPONS OFFENSES" },
  "53001": { area: "Other", description: "DISORDERLY CONDUCT - GENERAL", category: "DISORDERLY CONDUCT" },
  "53002": { area: "Other", description: "PUBLIC PEACE - OTHER", category: "DISORDERLY CONDUCT" },
  "54001": { area: "Other", description: "ACCIDENT, HIT & RUN", category: "OUIL" },
  "55000": { area: "Other", description: "HEALTH AND SAFETY", category: "OTHER" },
  "55086": { area: "Other", description: "ANIMAL - CRUELTY", category: "OTHER" },
  "57001": { area: "Other", description: "TRESPASS", category: "OTHER" },
  "57002": { area: "Other", description: "INVASION OF PRIVACY - OTHER", category: "OTHER" },
  "70000": { area: "Other", description: "RUNAWAY", category: "RUNAWAY" },
  "73000": { area: "Other", description: "MISCELLANEOUS CRIMINAL OFFENSE", category: "MISCELLANEOUS" },
  "75000": { area: "Other", description: "SOLICITATION (ALL CRIMES EXCEPT PROSTITUTION)", category: "SOLICITATION" },
};

export const CRIME_AREAS = ["Violent", "Property", "Other"];

// Group distinct categories by area in deterministic alphabetical order
export const CATEGORIES_BY_AREA = (() => {
  const map = {
    Violent: new Set(),
    Property: new Set(),
    Other: new Set(),
  };
  for (const info of Object.values(arrestCodes)) {
    if (map[info.area]) {
      map[info.area].add(info.category);
    }
  }
  return {
    Violent: Array.from(map.Violent).sort((a, b) => a.localeCompare(b)),
    Property: Array.from(map.Property).sort((a, b) => a.localeCompare(b)),
    Other: Array.from(map.Other).sort((a, b) => a.localeCompare(b)),
  };
})();

// Fallback category -> area map for newer DPD arrest_charge codes not in the static table
const FALLBACK_CATEGORY_AREA = (() => {
  const lookup = new Map();
  // Register Other first, then Property, then Violent so Violent wins for shared labels like SEX OFFENSES if unmapped
  for (const area of ["Other", "Property", "Violent"]) {
    for (const cat of CATEGORIES_BY_AREA[area]) {
      lookup.set(cat, area);
    }
  }
  return lookup;
})();

export function resolveOffenseInfo(arrestCharge, rawCategory, rawDescription) {
  const code = arrestCharge != null ? String(arrestCharge).trim() : "";
  const known = code ? arrestCodes[code] : null;
  if (known) {
    return known;
  }
  const category = (rawCategory ? String(rawCategory).trim().toUpperCase() : "") || "OTHER";
  const description =
    (rawDescription ? String(rawDescription).trim() : "") ||
    (category !== "OTHER" ? category : "UNSPECIFIED OFFENSE");
  const area = FALLBACK_CATEGORY_AREA.get(category) || "Other";
  return { area, category, description };
}

export default arrestCodes;
