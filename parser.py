"""Rule-based multilingual work utterance parser and fair-wage calculator."""

from __future__ import annotations

import re
from typing import Any

DEVANAGARI_DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")

FAIR_WAGE_RATES: dict[str, tuple[int, int]] = {
    "painter": (700, 900),
    "mason": (800, 1000),
    "labourer": (500, 700),
    "driver": (600, 900),
    "cleaner": (400, 600),
}

NUMBER_WORDS: dict[str, int] = {
    # English
    "zero": 0,
    "one": 1,
    "two": 2,
    "three": 3,
    "four": 4,
    "five": 5,
    "six": 6,
    "seven": 7,
    "eight": 8,
    "nine": 9,
    "ten": 10,
    "eleven": 11,
    "twelve": 12,
    "thirteen": 13,
    "fourteen": 14,
    "fifteen": 15,
    "sixteen": 16,
    "seventeen": 17,
    "eighteen": 18,
    "nineteen": 19,
    "twenty": 20,
    "thirty": 30,
    "forty": 40,
    "fifty": 50,
    "sixty": 60,
    "seventy": 70,
    "eighty": 80,
    "ninety": 90,
    # Hindi (Latin)
    "shunya": 0,
    "ek": 1,
    "do": 2,
    "teen": 3,
    "chaar": 4,
    "char": 4,
    "paanch": 5,
    "panch": 5,
    "chhah": 6,
    "chhe": 6,
    "che": 6,
    "saat": 7,
    "sat": 7,
    "aath": 8,
    "ath": 8,
    "nau": 9,
    "das": 10,
    "gyarah": 11,
    "barah": 12,
    "baarah": 12,
    "terah": 13,
    "chaudah": 14,
    "pandrah": 15,
    "solah": 16,
    "satrah": 17,
    "atharah": 18,
    "unnis": 19,
    "bees": 20,
    "pachees": 25,
    "tees": 30,
    "chalis": 40,
    "pachaas": 50,
    "pachas": 50,
    "saath": 60,
    "sattar": 70,
    "assi": 80,
    "nabbe": 90,
    # Hindi (Devanagari)
    "शून्य": 0,
    "एक": 1,
    "दो": 2,
    "तीन": 3,
    "चार": 4,
    "पांच": 5,
    "पाँच": 5,
    "छह": 6,
    "छे": 6,
    "सात": 7,
    "आठ": 8,
    "नौ": 9,
    "दस": 10,
    "ग्यारह": 11,
    "बारह": 12,
    "तेरह": 13,
    "चौदह": 14,
    "पंद्रह": 15,
    "सोलह": 16,
    "सत्रह": 17,
    "अठारह": 18,
    "उन्नीस": 19,
    "बीस": 20,
    "पच्चीस": 25,
    "तीस": 30,
    "चालीस": 40,
    "पचास": 50,
    "साठ": 60,
    "सत्तर": 70,
    "अस्सी": 80,
    "नब्बे": 90,
}

MULTIPLIERS: dict[str, int] = {
    "hundred": 100,
    "sau": 100,
    "सौ": 100,
    "thousand": 1000,
    "hazaar": 1000,
    "hajar": 1000,
    "हजार": 1000,
    "हज़ार": 1000,
}

CONNECTORS = {"and", "aur", "और"}

HOURS_WORDS = (
    "hours",
    "hour",
    "hrs",
    "hr",
    # Hindi
    "ghante",
    "ghanta",
    "ghanto",
    "घंटे",
    "घंटा",
    "घंटों",
    # Telugu
    "gantalu",
    "ganta",
    "గంటలు",
    "గంట",
    # Tamil
    "mani neram",
    "mani",
    "மணி நேரம்",
    "மணி",
    # Bengali
    "ghonta",
    "ঘণ্টা",
    "ঘন্টা",
    # Marathi
    "taas",
    "tas",
    "तास",
    # Gujarati
    "kalak",
    "kallaak",
    "કલાક",
    # Kannada
    "gante",
    "ಗಂಟೆ",
    # Malayalam
    "manikkoor",
    "manikoor",
    "മണിക്കൂർ",
    # Punjabi
    "ਘੰਟੇ",
    "ਘੰਟਾ",
)

RUPEE_WORDS = (
    "rupees",
    "rupee",
    "rs",
    "inr",
    "bucks",
    # Hindi / Marathi / Bengali / Gujarati / Punjabi
    "rupaye",
    "rupaiya",
    "rupay",
    "rupiya",
    "rupiye",
    "taka",
    "रुपये",
    "रुपया",
    "रुपए",
    "टका",
    "টাকা",
    "রুপি",
    "રૂપિયા",
    "ਰੁਪਏ",
    # Telugu
    "rupayalu",
    "rupai",
    "రూపాయలు",
    "రూపాయి",
    # Tamil
    "roobai",
    "rubai",
    "ரூபாய்",
    # Kannada
    "rupaayi",
    "రూపాయి",
    "ರೂಪಾಯಿ",
    # Malayalam
    "roopa",
    "rupa",
    "രൂപ",
)

SKILL_KEYWORDS: dict[str, tuple[str, ...]] = {
    "painter": ("painter", "painting", "paint", "putai", "rang", "पेंटर", "पुताई", "रंग"),
    "mason": ("mason", "masonry", "rajmistri", "mistri", "plaster", "brick", "राजमिस्त्री", "मिस्त्री"),
    "labourer": (
        "labourer",
        "laborer",
        "labour",
        "labor",
        "helper",
        "mazdoor",
        "majdoor",
        "beldar",
        "coolie",
        "मजदूर",
        "हेल्पर",
    ),
    "driver": ("driver", "driving", "tempo", "truck", "ड्राइवर"),
    "cleaner": ("cleaner", "cleaning", "safai", "sweep", "housekeeping", "सफाई"),
}

LEADING_FILLERS = {
    "today",
    "yesterday",
    "aaj",
    "kal",
    "आज",
    "कल",
    "i",
    "worked",
    "work",
    "did",
    "maine",
    "nenu",
    "kaam",
    "pani",
    "kiya",
    "the",
    "a",
    "an",
}

TRAILING_STOP_WORDS = {
    "today",
    "yesterday",
    "aaj",
    "kal",
    "hours",
    "hour",
    "hrs",
    "hr",
    "rupees",
    "rupee",
    "rs",
    "as",
    "for",
    "at",
    "with",
    "and",
    "doing",
    "work",
    "worked",
    "working",
    "kaam",
    "pani",
    "painter",
    "painting",
    "paint",
    "mason",
    "labourer",
    "laborer",
    "labour",
    "helper",
    "driver",
    "cleaner",
    "half",
    "day",
}

WRONG_DIRECTION_PATTERN = re.compile(
    r"(?:^|\b)(?:i\s+(?:gave|paid|lent|sent)|gave|paid|lent|maine\s+.+?\s+ko\s+.+?\s+(?:diya|diye|di))\b",
    re.IGNORECASE | re.UNICODE,
)


def _strip_filler_words(candidate: str) -> str:
    """Clean leading/trailing punctuation and filler tokens from an employer name."""
    cleaned = re.sub(r"^[\s,.;:!?\"'()-]+|[\s,.;:!?\"'()-]+$", "", candidate)
    tokens = cleaned.split()
    while tokens and tokens[0].lower().strip(",.;:!?") in LEADING_FILLERS:
        tokens.pop(0)
    while tokens and tokens[-1].lower().strip(",.;:!?") in TRAILING_STOP_WORDS:
        tokens.pop()
    result = " ".join(tokens)
    result = re.sub(r"^[\s,.;:!?\"'()-]+|[\s,.;:!?\"'()-]+$", "", result)
    if result.lower() in TRAILING_STOP_WORDS or result.lower() in LEADING_FILLERS:
        return ""
    if re.fullmatch(r"[\d.]+", result):
        return ""
    return result


def _extract_employer(original_text: str) -> str:
    """Extract employer name from original text to preserve names with number words."""
    # 1. Hindi / Telugu "at the place of" patterns (name comes before marker)
    place_match = re.search(
        r"([^\n,.;!?]+?)\s+(?:ke\s+yahan|ke\s+yaha|ke\s+paas|ke\s+pas|ki\s+jagah|"
        r"के\s+यहाँ|के\s+यहां|के\s+पास|के\s+यहा|"
        r"garu\s+daggara|daggara|daggar|vadda|దగ్గర|వద్ద)(?=\s|$|[,.;!?])",
        original_text,
        flags=re.IGNORECASE | re.UNICODE,
    )
    if place_match:
        name = _strip_filler_words(place_match.group(1))
        if name:
            return name

    # 2. English "for / at / with" patterns (name comes after preposition)
    for match in re.finditer(
        r"(?:^|\s)(?:for|at|with)\s+([^\d,.;\n!?]+)",
        original_text,
        flags=re.IGNORECASE | re.UNICODE,
    ):
        raw = match.group(1)
        # Cut off at known stop words like "today", "hours", "as a painter", etc.
        parts = raw.split()
        kept: list[str] = []
        for word in parts:
            low = word.lower().strip(",.;:!?")
            if low in TRAILING_STOP_WORDS:
                break
            kept.append(word)
        name = _strip_filler_words(" ".join(kept))
        if name:
            return name

    return ""


def _convert_number_words(text: str, protected_name: str = "") -> str:
    """Convert English and Hindi number words (including compounds) into digits."""
    protected_tokens = {
        tok.lower().strip(",.;:!?") for tok in protected_name.split() if tok.strip()
    }
    # Split keeping delimiters so spacing/punctuation stays intact
    parts = re.split(r"([^\w\u0900-\u097F]+)", text, flags=re.UNICODE)

    def flush_number(total: int, current: int, pending_digits: bool) -> list[str]:
        if not pending_digits:
            return []
        return [str(total + current)]

    out: list[str] = []
    total = 0
    current = 0
    in_number = False
    pending_sep: list[str] = []
    connector_buf: list[str] = []

    i = 0
    while i < len(parts):
        tok = parts[i]
        is_sep = tok == "" or bool(re.fullmatch(r"[^\w\u0900-\u097F]+", tok, flags=re.UNICODE))

        if is_sep:
            if in_number:
                pending_sep.append(tok)
            else:
                out.append(tok)
            i += 1
            continue

        low = tok.lower()
        is_protected = low in protected_tokens

        if not is_protected and low in NUMBER_WORDS:
            val = NUMBER_WORDS[low]
            if not in_number:
                in_number = True
                total = 0
                current = val
                pending_sep = []
                connector_buf = []
            else:
                # Can this word combine into the current compound number?
                can_combine = (
                    current == 0
                    or (current % 100 == 0 and val < 100)
                    or (current >= 20 and current % 10 == 0 and val < 10)
                )
                if can_combine:
                    current += val
                    pending_sep = []
                    connector_buf = []
                else:
                    out.extend(flush_number(total, current, True))
                    out.extend(connector_buf)
                    out.extend(pending_sep)
                    total = 0
                    current = val
                    pending_sep = []
                    connector_buf = []
            i += 1
            continue

        if not is_protected and low in MULTIPLIERS:
            mult = MULTIPLIERS[low]
            if not in_number:
                in_number = True
                total = 0
                current = 1
            if mult == 100:
                current = (current or 1) * 100
            else:
                total += (current or 1) * mult
                current = 0
            pending_sep = []
            connector_buf = []
            i += 1
            continue

        if in_number and low in CONNECTORS:
            # Look ahead to see if next word token is a number/multiplier
            j = i + 1
            while j < len(parts) and (
                parts[j] == ""
                or re.fullmatch(r"[^\w\u0900-\u097F]+", parts[j], flags=re.UNICODE)
            ):
                j += 1
            if j < len(parts):
                nxt = parts[j].lower()
                if nxt not in protected_tokens and (nxt in NUMBER_WORDS or nxt in MULTIPLIERS):
                    connector_buf.extend(pending_sep)
                    connector_buf.append(tok)
                    pending_sep = []
                    i += 1
                    continue

        if in_number:
            out.extend(flush_number(total, current, True))
            out.extend(connector_buf)
            out.extend(pending_sep)
            in_number = False
            total = 0
            current = 0
            pending_sep = []
            connector_buf = []

        out.append(tok)
        i += 1

    if in_number:
        out.extend(flush_number(total, current, True))
        out.extend(connector_buf)
        out.extend(pending_sep)

    return "".join(out)


def _extract_skill(text_lower: str) -> str:
    """Match a skill from known keywords."""
    for skill, keywords in SKILL_KEYWORDS.items():
        for kw in keywords:
            if re.search(rf"(?<!\w){re.escape(kw)}(?!\w)", text_lower, flags=re.UNICODE):
                return skill
    return ""


def _parse_number(token: str) -> float | int:
    val = float(token)
    return int(val) if val.is_integer() else round(val, 2)


def parse_work_text(text: str) -> dict[str, Any]:
    """Parse spoken or typed text into {employer, hours, amount, skill}."""
    raw = (text or "").strip()
    if not raw:
        return {"employer": "", "hours": None, "amount": None, "skill": ""}

    # Guard against wrong-direction statements such as "I gave Mehta 100"
    if WRONG_DIRECTION_PATTERN.search(raw):
        return {"employer": "", "hours": None, "amount": None, "skill": ""}

    employer = _extract_employer(raw)

    normalized = raw.lower().translate(DEVANAGARI_DIGITS)
    normalized = normalized.replace("₹", " rupees ")
    normalized = _convert_number_words(normalized, protected_name=employer)
    # Collapse repeated whitespace
    normalized = re.sub(r"\s+", " ", normalized).strip()

    skill = _extract_skill(normalized)

    # Extract hours
    hours: float | int | None = None
    hours_alt = "|".join(re.escape(w) for w in HOURS_WORDS)
    hours_match = re.search(
        rf"(\d+(?:\.\d+)?)\s*(?:{hours_alt})(?!\w)",
        normalized,
        flags=re.UNICODE,
    )
    if hours_match:
        hours = _parse_number(hours_match.group(1))
    elif re.search(
        r"(?<!\w)(?:half[\s-]+day|aadha\s+din|adha\s+din|ardha\s+dinam|आधा\s+दिन)(?!\w)",
        normalized,
        flags=re.UNICODE,
    ):
        hours = 4

    # Extract amount: number followed by a rupee word, or after rs / rupees
    amount: float | int | None = None
    rupee_alt = "|".join(re.escape(w) for w in RUPEE_WORDS)
    amt_after_match = re.search(
        rf"(\d+(?:\.\d+)?)\s*(?:{rupee_alt})(?!\w)",
        normalized,
        flags=re.UNICODE,
    )
    if amt_after_match:
        amount = _parse_number(amt_after_match.group(1))
    else:
        amt_prefix_match = re.search(
            r"(?<!\w)(?:rs\.?|rupees|rupee)\s*(\d+(?:\.\d+)?)",
            normalized,
            flags=re.UNICODE,
        )
        if amt_prefix_match:
            amount = _parse_number(amt_prefix_match.group(1))

    # Fallback for amount: largest other number >= 50 that is not hours
    if amount is None:
        all_nums = [_parse_number(m.group(1)) for m in re.finditer(r"(\d+(?:\.\d+)?)", normalized)]
        candidates = []
        used_hours = False
        for num in all_nums:
            if hours is not None and not used_hours and num == hours:
                used_hours = True
                continue
            if num >= 50:
                candidates.append(num)
        if candidates:
            amount = max(candidates)

    return {
        "employer": employer,
        "hours": hours,
        "amount": amount,
        "skill": skill,
    }


def calculate_fair_wage(skill: str, hours: float, amount: float) -> dict[str, Any]:
    """Return illustrative sample fair-wage range scaled to hours and below_range flag."""
    clean_skill = (skill or "").strip().lower()
    if clean_skill not in FAIR_WAGE_RATES or hours <= 0:
        return {
            "skill": clean_skill,
            "hours": hours,
            "amount": amount,
            "low": None,
            "high": None,
            "below_range": False,
            "known_skill": False,
        }

    base_low, base_high = FAIR_WAGE_RATES[clean_skill]
    scaled_low = base_low * hours / 8.0
    scaled_high = base_high * hours / 8.0
    below_range = amount < scaled_low
    return {
        "skill": clean_skill,
        "hours": hours,
        "amount": amount,
        "low": int(round(scaled_low)),
        "high": int(round(scaled_high)),
        "base_low": base_low,
        "base_high": base_high,
        "below_range": below_range,
        "known_skill": True,
    }
