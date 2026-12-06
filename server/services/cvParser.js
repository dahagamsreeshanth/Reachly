const pdfParse = require("pdf-parse");

// Dictionary of technical & startup skills matched case-insensitively against CV text.
// Keeping this as a plain array makes it easy to inspect, extend, and explain without an LLM.
const SKILLS_DICTIONARY = [
  "HTML",
  "CSS",
  "SASS",
  "JavaScript",
  "TypeScript",
  "React",
  "React Native",
  "Next.js",
  "Redux",
  "Vue",
  "Angular",
  "Vite",
  "Tailwind CSS",
  "Node.js",
  "Express",
  "Python",
  "FastAPI",
  "Django",
  "Flask",
  "Java",
  "Spring Boot",
  "Go",
  "Rust",
  "C++",
  "C",
  "SQL",
  "MySQL",
  "PostgreSQL",
  "SQLite",
  "MongoDB",
  "Mongoose",
  "Prisma",
  "Redis",
  "Firebase",
  "Supabase",
  "GraphQL",
  "REST API",
  "WebSockets",
  "Docker",
  "Kubernetes",
  "AWS",
  "GCP",
  "Azure",
  "Linux",
  "Git",
  "CI/CD",
  "Jest",
  "Distributed Systems",
  "Machine Learning",
  "Deep Learning",
  "NLP",
  "LLM",
  "PyTorch",
  "TensorFlow",
  "Data Engineering",
  "Product Management",
  "Growth",
  "Figma",
  "IoT"
];

// Dictionary of startup domains/interests aligned with our Indian startup dataset.
const INTERESTS_DICTIONARY = [
  "fintech",
  "payments",
  "edtech",
  "saas",
  "healthtech",
  "climatetech",
  "ai",
  "devtools",
  "cloud",
  "commerce",
  "e-commerce",
  "logistics",
  "mobility",
  "consumer",
  "b2b",
  "agritech"
];

// Common Indian startup cities and aliases (e.g. Bangalore -> Bengaluru) for consistent matching.
const CITY_PATTERNS = [
  { label: "Bengaluru", regex: /\b(bengaluru|bangalore)\b/i },
  { label: "Mumbai", regex: /\bmumbai\b/i },
  { label: "Delhi NCR", regex: /\b(delhi\s*ncr|new\s*delhi|delhi|gurugram|gurgaon|noida)\b/i },
  { label: "Hyderabad", regex: /\bhyderabad\b/i },
  { label: "Pune", regex: /\bpune\b/i },
  { label: "Chennai", regex: /\bchennai\b/i },
  { label: "Kolkata", regex: /\bkolkata\b/i },
  { label: "Ahmedabad", regex: /\bahmedabad\b/i }
];

/**
 * Escapes regex special characters so terms like "C++" or "Node.js" match literally.
 */
function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Matches dictionary terms using non-alphanumeric boundaries so short tokens like "Go" or "C"
 * do not match inside unrelated words like "Google" or "React".
 */
function matchDictionaryTerms(text, dictionary) {
  if (!text) return [];
  const found = [];

  for (const term of dictionary) {
    const escaped = escapeRegex(term);
    const regex = new RegExp(`(^|[^a-zA-Z0-9])${escaped}(?=$|[^a-zA-Z0-9])`, "i");
    if (regex.test(text)) {
      found.push(term);
    }
  }

  return found;
}

/**
 * Picks the candidate's name from the top lines of the resume, handling headers that
 * place contact info on the same line separated by "|", "•", or multiple spaces.
 */
function extractName(rawText) {
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 10);

  const skipWords = /resume|curriculum vitae|\bcv\b|profile|summary|objective|education|experience/i;

  for (const line of lines) {
    if (skipWords.test(line)) continue;

    // If contact details share the first line (e.g. "Sreeshanth Reddy | sree@mail.com"), take left segment.
    const candidate = line
      .split(/[|•]|\s{2,}/)[0]
      .replace(/[+()\d-]{6,}.*$/, "")
      .trim();

    if (!candidate || candidate.includes("@") || /\d/.test(candidate)) continue;

    const words = candidate.split(/\s+/);
    if (words.length >= 1 && words.length <= 5 && /^[a-zA-Z.'\-\s]+$/.test(candidate)) {
      return candidate;
    }
  }

  return "";
}

/**
 * Extracts college/university name by scanning academic keywords or the first line under Education.
 */
function extractCollege(rawText) {
  const lines = rawText.split(/\r?\n/).map((line) => line.trim());
  const collegeKeyword =
    /\b(IIT|NIT|BITS|IIIT|IIM|VIT|SRM|DTU|NSUT|RVCE|PES|Manipal|Institute(?:\s+of\s+[A-Za-z &]+)?|University|College|School of Engineering|Academy)\b/i;

  for (const line of lines) {
    if (!line) continue;
    if (collegeKeyword.test(line)) {
      const cleaned = line.split(/[|•]/)[0].trim();
      return cleaned.slice(0, 120);
    }
  }

  // Fallback: look for the line immediately following an "Education" heading.
  for (let i = 0; i < lines.length - 1; i += 1) {
    if (/^education\b/i.test(lines[i])) {
      for (let j = i + 1; j < Math.min(i + 4, lines.length); j += 1) {
        if (lines[j]) {
          return lines[j].split(/[|•]/)[0].trim().slice(0, 120);
        }
      }
    }
  }

  return "";
}

/**
 * Extracts degree name using common Indian undergraduate/postgraduate degree patterns.
 */
function extractDegree(rawText) {
  const degreeRegex =
    /\b(B\.?\s?Tech|M\.?\s?Tech|B\.?\s?E\.?|M\.?\s?E\.?|MBA|B\.?\s?Sc|M\.?\s?Sc|BBA|BCA|MCA|B\.?\s?Com|Bachelor(?:'s)?(?:\s+of|\s+in)?\s+[A-Za-z &]+|Master(?:'s)?(?:\s+of|\s+in)?\s+[A-Za-z &]+|Ph\.?\s?D\.?)\b/i;
  const match = rawText.match(degreeRegex);
  return match ? match[0].replace(/\s+/g, " ").trim() : "";
}

/**
 * Extracts a plausible graduation year (2000-2032), prioritizing years near Education/Batch keywords.
 */
function extractGradYear(rawText) {
  const contextualMatch = rawText.match(
    /(?:class of|batch of|graduat(?:ing|ion)|expected|b\.?\s?tech|m\.?\s?tech|b\.?\s?e\.?|degree)[^\n]{0,50}\b(20[0-2]\d|203[0-2])\b/i
  );
  if (contextualMatch) {
    return contextualMatch[1];
  }

  const allYears = rawText.match(/\b(20[0-2]\d|203[0-2])\b/g);
  if (!allYears || allYears.length === 0) return "";

  return allYears.sort().at(-1);
}

/**
 * Extracts past company names from explicit "Role at Company" lines and lines inside an Experience section.
 */
function extractPastCompanies(rawText) {
  const companies = new Set();
  const lines = rawText.split(/\r?\n/).map((line) => line.trim());

  const roleAtCompanyRegex =
    /\b(?:intern|developer|engineer|analyst|lead|manager|associate|fellow|trainee|consultant)\s+(?:at|@)\s+([A-Z][A-Za-z0-9&.\- ]{1,45})/i;
  const atSymbolRegex = /(?:^|\s)@\s*([A-Z][A-Za-z0-9&.\- ]{1,45})/;
  const companySuffixRegex =
    /^([A-Z][A-Za-z0-9&.\- ]{1,40}\b(?:Labs|Technologies|Tech|Systems|Solutions|Pvt\.?\s*Ltd\.?|Inc\.?|AI|Software|Studios|FinCorp|Ventures))\b/;

  let inExperienceSection = false;
  const startSectionRegex = /^(?:work\s+)?(?:experience|internships?|employment)\b/i;
  const stopSectionRegex = /^(?:projects?|education|skills|technical skills|certifications?|achievements?|publications?)\b/i;

  for (const line of lines) {
    if (!line) continue;

    if (startSectionRegex.test(line)) {
      inExperienceSection = true;
      continue;
    }
    if (inExperienceSection && stopSectionRegex.test(line)) {
      inExperienceSection = false;
    }

    const match = line.match(roleAtCompanyRegex) || line.match(atSymbolRegex);
    if (match && match[1]) {
      const cleaned = match[1].split(/[|,–\-(\n]/)[0].trim();
      if (cleaned.length >= 2) companies.add(cleaned);
      continue;
    }

    const suffixMatch = line.match(companySuffixRegex);
    if (suffixMatch && suffixMatch[1]) {
      companies.add(suffixMatch[1].trim());
      continue;
    }

    // Inside an Experience section, handle "Company Name | Role" or "Role — Company Name | Date"
    if (inExperienceSection && line.includes("|")) {
      const left = line.split("|")[0].trim();
      if (
        left.length >= 2 &&
        left.length <= 45 &&
        !/\b(intern|developer|engineer|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|20\d\d)\b/i.test(
          left
        )
      ) {
        companies.add(left);
      }
    }
  }

  return Array.from(companies).slice(0, 8);
}

/**
 * Extracts the first matching Indian city from the text.
 */
function extractCity(rawText) {
  for (const entry of CITY_PATTERNS) {
    if (entry.regex.test(rawText)) {
      return entry.label;
    }
  }
  return "";
}

/**
 * Extracts structured profile facts from plain CV text using dictionaries and regexes.
 * Never calls an external LLM.
 */
function extractProfileFromText(rawText) {
  const text = String(rawText || "").trim();

  return {
    name: extractName(text),
    college: extractCollege(text),
    degree: extractDegree(text),
    gradYear: extractGradYear(text),
    pastCompanies: extractPastCompanies(text),
    skills: matchDictionaryTerms(text, SKILLS_DICTIONARY),
    interests: matchDictionaryTerms(text, INTERESTS_DICTIONARY),
    city: extractCity(text),
    rawText: text
  };
}

/**
 * Extracts text from a PDF Buffer using pdf-parse, then runs deterministic fact extraction.
 */
async function parseCvBuffer(pdfBuffer) {
  const parsed = await pdfParse(pdfBuffer);
  const text = (parsed && parsed.text ? parsed.text : "").trim();

  if (!text) {
    const err = new Error(
      "Could not read any text from this PDF. If it is a scanned image PDF, please paste your resume text or fill the form manually."
    );
    err.status = 400;
    throw err;
  }

  return extractProfileFromText(text);
}

module.exports = {
  SKILLS_DICTIONARY,
  INTERESTS_DICTIONARY,
  extractProfileFromText,
  parseCvBuffer
};
