/**
 * Accurate Hindi Devanagari Number-to-Words & Date-to-Words utilities
 * for Class 5th & 8th Board Certificate-cum-Marksheet.
 */

const HINDI_0_TO_99: string[] = [
  'शून्य', 'एक', 'दो', 'तीन', 'चार', 'पाँच', 'छह', 'सात', 'आठ', 'नौ',
  'दस', 'ग्यारह', 'बारह', 'तेरह', 'चौदह', 'पन्द्रह', 'सोलह', 'सत्रह', 'अठारह', 'उन्नीस',
  'बीस', 'इक्कीस', 'बाईस', 'तेईस', 'चौबीस', 'पच्चीस', 'छब्बीस', 'सत्ताईस', 'अट्ठाईस', 'उनतीस',
  'तीस', 'इकतीस', 'बत्तीस', 'तैंतीस', 'चौंतीस', 'पैंतीस', 'छत्तीस', 'सैंतीस', 'अड़तीस', 'उनतालीस',
  'चालीस', 'इकतालीस', 'बयालीस', 'तैंतालीस', 'चवालीस', 'पैंतालीस', 'छियालीस', 'सैंतालीस', 'अड़तालीस', 'उनचास',
  'पचास', 'इक्यावन', 'बावन', 'तिरेपन', 'चौवन', 'पचपन', 'छप्पन', 'सत्तावन', 'अट्ठावन', 'उनसठ',
  'साठ', 'इकसठ', 'बासठ', 'तिरेसठ', 'चौंसठ', 'पैंसठ', 'छियासठ', 'सड़सठ', 'अड़सठ', 'उनहत्तर',
  'सत्तर', 'इकहत्तर', 'बहत्तर', 'तिहत्तर', 'चौहत्तर', 'पचहत्तर', 'छिहत्तर', 'सतहत्तर', 'अठहत्तर', 'उनासी',
  'अस्सी', 'इक्यासी', 'बयासी', 'तिरासी', 'चौरासी', 'पचासी', 'छियासी', 'सत्तासी', 'अट्ठासी', 'नवासी',
  'नब्बे', 'इक्यानवे', 'बानवे', 'तिरानवे', 'चौरानवे', 'पचानवे', 'छियानवे', 'सत्तानवे', 'अट्ठानवे', 'निन्यानवे',
];

const HINDI_MONTHS: string[] = [
  'जनवरी', 'फरवरी', 'मार्च', 'अप्रैल', 'मई', 'जून',
  'जुलाई', 'अगस्त', 'सितम्बर', 'अक्टूबर', 'नवम्बर', 'दिसम्बर',
];

/**
 * Converts a non-negative integer (0 - 9999) into crisp Hindi words.
 * Example: 171 -> "एक सौ इकहत्तर", 2015 -> "दो हजार पन्द्रह"
 */
export function numberToHindiWords(num: number): string {
  if (!Number.isFinite(num) || num < 0) return '';
  const n = Math.round(num);
  if (n < 100) return HINDI_0_TO_99[n];

  const parts: string[] = [];
  const thousands = Math.floor(n / 1000);
  const remAfterThousand = n % 1000;
  const hundreds = Math.floor(remAfterThousand / 100);
  const lastTwo = remAfterThousand % 100;

  if (thousands > 0) {
    parts.push(`${HINDI_0_TO_99[thousands] ?? String(thousands)} हजार`);
  }
  if (hundreds > 0) {
    parts.push(`${HINDI_0_TO_99[hundreds]} सौ`);
  }
  if (lastTwo > 0) {
    parts.push(HINDI_0_TO_99[lastTwo]);
  }
  return parts.join(' ');
}

/**
 * Parses DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, or YYYY-MM-DD into { d, m, y }
 */
function parseDobParts(dob?: string): { d: number; m: number; y: number } | null {
  if (!dob) return null;
  const clean = dob.trim();
  if (!clean) return null;

  const isoMatch = clean.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (d >= 1 && d <= 31 && m >= 1 && m <= 12 && y >= 1990 && y <= 2035) {
      return { d, m, y };
    }
  }

  const dmyMatch = clean.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (dmyMatch) {
    const d = Number(dmyMatch[1]);
    const m = Number(dmyMatch[2]);
    const y = Number(dmyMatch[3]);
    if (d >= 1 && d <= 31 && m >= 1 && m <= 12 && y >= 1990 && y <= 2035) {
      return { d, m, y };
    }
  }
  return null;
}

/**
 * Formats DOB in dotted official format: DD.MM.YYYY (e.g. 07.08.2015)
 */
export function formatDobDots(dob?: string): string {
  const parts = parseDobParts(dob);
  if (!parts) return dob?.trim() || '-';
  return `${String(parts.d).padStart(2, '0')}.${String(parts.m).padStart(2, '0')}.${parts.y}`;
}

/**
 * Converts DOB into Hindi words: e.g. "07/08/2015" -> "सात अगस्त दो हजार पन्द्रह"
 */
export function dateToHindiWords(dob?: string): string {
  const parts = parseDobParts(dob);
  if (!parts) return '';
  const dayWord = HINDI_0_TO_99[parts.d] ?? String(parts.d);
  const monthWord = HINDI_MONTHS[parts.m - 1] ?? '';
  const yearWord = numberToHindiWords(parts.y);
  return `${dayWord} ${monthWord} ${yearWord}`.trim();
}
