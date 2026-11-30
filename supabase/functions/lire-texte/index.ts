// Fonction Supabase « lire-texte » : transcrit le texte d'une photo de page avec Claude,
// suggère des thèmes / tags pour un extrait (action « tags »),
// définit un mot de vocabulaire en indiquant sa langue (action « definition »),
// et rédige une courte biographie d'un auteur (action « bio »).
// Secret requis (Supabase → Edge Functions → Secrets) : ANTHROPIC_API_KEY
import Anthropic from "npm:@anthropic-ai/sdk@1.3.0";
import { createClient } from "npm:@supabase/supabase-js@2.118.0";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const MODEL = "claude-sonnet-5-5";

// Contexte réel de l'usage, pour que la transcription ne soit pas prise pour de la copie d'œuvre
const SYSTEM = `Tu es l'outil de transcription d'un carnet de lecture personnel et privé.
La personne photographie des pages de livres qu'elle possède et qu'elle est en train de lire, pour conserver les passages qui l'ont marquée, comme on recopie des citations à la main dans un carnet.
Les transcriptions sont stockées dans sa base de données personnelle, accessible à elle seule ; rien n'est publié ni partagé.
Ton rôle se limite à transcrire fidèlement ce qui est visible sur la photo.`;

const PROMPT = `Cette photo montre une ou deux pages d'un livre (en général en français), parfois plusieurs pages assemblées les unes sous les autres.
Transcris fidèlement le texte principal, dans l'ordre de lecture (page de gauche puis page de droite, ou de haut en bas).
- Respecte exactement l'orthographe, la ponctuation, les accents et les guillemets du livre ; ne corrige ni ne modernise rien.
- Recolle les mots coupés par un trait d'union en fin de ligne et réunis les lignes d'un même paragraphe ; sépare les paragraphes par une ligne vide.
- Quand une phrase ou un paragraphe continue sur la page suivante, recolle-le sans saut de ligne (et recolle le mot coupé en bas de page).
- Ignore les en-têtes et pieds de page courants, les numéros de page, et les bouts de texte coupés par le bord de la photo.
- Si un passage est souligné, surligné ou encadré, transcris uniquement ce passage, même s'il commence sur une page et se termine sur la suivante.
- Si un mot est illisible, écris [illisible].
Indique aussi le numéro de page s'il est visible (sinon une chaîne vide). Si le texte transcrit s'étend sur deux pages ou plus, indique la première et la dernière sous la forme « 42-43 ».`;

const SCHEMA = {
  type: "object",
  properties: {
    texte: { type: "string", description: "Le texte transcrit" },
    page: { type: "string", description: "Numéro de page visible (ex. 42, ou 42-43 si le texte est sur deux pages), ou chaîne vide" },
  },
  required: ["texte", "page"],
  additionalProperties: false,
};

// Suggestion de thèmes / tags pour un extrait déjà transcrit
const TAGS_SYSTEM = `Tu aides une personne à classer les extraits de livres de son carnet de lecture personnel par thèmes.
Les thèmes servent de filtres pour retrouver les extraits : ils doivent être courts, en français, en minuscules, au singulier, sans « # » (ex. amour, temps, mort, nature, solitude, enfance, mémoire).`;

const TAGS_SCHEMA = {
  type: "object",
  properties: {
    tags: { type: "array", items: { type: "string" }, description: "3 à 5 thèmes, du plus pertinent au moins pertinent" },
  },
  required: ["tags"],
  additionalProperties: false,
};

// Définition d'un mot rencontré dans un livre
const DEF_SYSTEM = `Tu es le dictionnaire d'un carnet de lecture personnel : la personne note les mots qu'elle découvre dans ses lectures.
Tu réponds toujours en français, de façon claire et concise, comme un bon dictionnaire (Le Robert, le TLFi).`;

const DEF_SCHEMA = {
  type: "object",
  properties: {
    definition: { type: "string", description: "Définition en français" },
    langue: { type: "string", description: "Langue du mot, en français et en minuscules (ex. français, latin, anglais, italien, grec ancien)" },
  },
  required: ["definition", "langue"],
  additionalProperties: false,
};

// Courte biographie d'un auteur
const BIO_SYSTEM = `Tu aides une personne à mieux connaître les auteurs des livres de son carnet de lecture personnel.
Tu réponds en français, dans un style clair et vivant, comme une notice de dictionnaire des auteurs. Tu n'inventes jamais de faits.`;

const BIO_SCHEMA = {
  type: "object",
  properties: {
    bio: { type: "string", description: "Biographie courte en français" },
  },
  required: ["bio"],
  additionalProperties: false,
};

// Clé publique du projet : nouvelles clés « publishable », ancienne clé « anon », ou celle envoyée par l'app
function publicKey(req: Request): string {
  try {
    const keys = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}");
    const key = keys["default"] ?? Object.values(keys)[0];
    if (typeof key === "string" && key) return key;
  } catch { /* variable absente ou invalide */ }
  return Deno.env.get("SUPABASE_ANON_KEY") ?? req.headers.get("apikey") ?? "";
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée" }, 405);
  try {
    return await handle(req);
  } catch (e) {
    // Toujours répondre avec les en-têtes CORS, sinon le navigateur masque l'erreur
    return json({ error: "Erreur : " + (e as Error).message }, 500);
  }
});

async function handle(req: Request): Promise<Response> {
  // Seul un utilisateur connecté à l'app peut utiliser la fonction (et donc votre crédit)
  const authHeader = req.headers.get("Authorization") ?? "";
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, publicKey(req), {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: auth } = await supabase.auth.getUser();
  if (!auth?.user) return json({ error: "Non connecté" }, 401);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Requête invalide" }, 400);
  }

  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) return json({ error: "Secret ANTHROPIC_API_KEY manquant dans Supabase" }, 500);
  // Délais : 60 s par essai, 1 nouvel essai au plus → réponse avant la limite de 150 s des fonctions Supabase
  const client = new Anthropic({ apiKey, timeout: 60_000, maxRetries: 1 });

  try {
    if (body.action === "tags") return await suggestTags(client, body);
    if (body.action === "definition") return await defineWord(client, body);
    if (body.action === "bio") return await authorBio(client, body);
    return await readImage(client, body.image);
  } catch (e) {
    if (e instanceof Anthropic.APIConnectionTimeoutError) return json({ error: "L'IA met trop de temps à répondre, réessayez dans un instant." }, 504);
    if (e instanceof Anthropic.APIConnectionError) return json({ error: "L'IA est injoignable pour le moment, réessayez dans un instant." }, 503);
    if (e instanceof Anthropic.AuthenticationError) return json({ error: "Clé Anthropic invalide (secret ANTHROPIC_API_KEY)" }, 500);
    if (e instanceof Anthropic.RateLimitError) return json({ error: "Trop de demandes, réessayez dans un instant." }, 429);
    if (e instanceof Anthropic.InternalServerError) return json({ error: "L'IA est surchargée, réessayez dans un instant." }, 503);
    if (e instanceof Anthropic.APIError) {
      const msg = e.status === 400 && /credit|billing/i.test(e.message) ? "Crédit Anthropic épuisé" : e.message;
      return json({ error: msg }, 502);
    }
    return json({ error: "Erreur : " + (e as Error).message }, 500);
  }
}

// Réponse de l'IA qui ne serait pas du JSON valide (coupée…) : message clair au lieu d'une erreur technique
function parseJson(text: string) {
  try { return JSON.parse(text); } catch { throw new Error("réponse de l'IA illisible, réessayez"); }
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max).trim() : "");

async function suggestTags(client: Anthropic, body: Record<string, unknown>): Promise<Response> {
  const texte = str(body.texte, 20_000);
  if (!texte) return json({ error: "Pas de texte à analyser" }, 400);
  const existants = Array.isArray(body.tags_existants)
    ? [...new Set(body.tags_existants.filter((t): t is string => typeof t === "string").map((t) => t.trim().slice(0, 40)).filter(Boolean))].slice(0, 300)
    : [];
  const auteur = str(body.auteur, 200);
  const livre = str(body.livre, 300);

  const prompt = `Propose 3 à 5 thèmes pour classer cet extrait.
${existants.length ? `Thèmes déjà utilisés dans le carnet (réutilise-les en priorité, avec exactement la même orthographe, quand ils conviennent ; n'en invente un nouveau que si aucun ne convient) :\n${existants.join(", ")}\n` : ""}
${auteur ? `Auteur : ${auteur}\n` : ""}${livre ? `Livre : ${livre}\n` : ""}
Extrait :
"""
${texte}
"""`;

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 1000,
    output_config: { effort: "low", format: { type: "json_schema", schema: TAGS_SCHEMA } },
    system: TAGS_SYSTEM,
    messages: [{ role: "user", content: prompt }],
  });
  const textBlock = response.content.find((b) => b.type === "text");
  if (!textBlock || textBlock.type !== "text") return json({ error: "Réponse vide" }, 502);
  const tags = (parseJson(textBlock.text).tags ?? [])
    .filter((t: unknown): t is string => typeof t === "string")
    .map((t: string) => t.replace(/^#/, "").trim())
    .filter(Boolean)
    .slice(0, 6);
  return json({ tags });
}

async function defineWord(client: Anthropic, body: Record<string, unknown>): Promise<Response> {
  const mot = str(body.mot, 100);
  if (!mot) return json({ error: "Mot manquant" }, 400);
  const contexte = str(body.contexte, 3000);
  const auteur = str(body.auteur, 200);
  const livre = str(body.livre, 300);

  const prompt = `Mot ou expression : « ${mot} »
${contexte ? `Phrase où il apparaît : « ${contexte} »\n` : ""}${auteur ? `Auteur : ${auteur}\n` : ""}${livre ? `Livre : ${livre}\n` : ""}
Donne :
- definition : ${contexte
    ? "le sens du mot dans cette phrase, en une ou deux phrases. Si c'est une forme conjuguée, accordée ou au pluriel, commence par la forme du dictionnaire suivie de sa nature entre parenthèses, ex. « bruire (v.) : … »."
    : "une définition courte, en commençant par sa nature entre parenthèses, ex. « (n. m.) … ». S'il a plusieurs sens courants, numérote-les brièvement (2 ou 3 au plus)."}
  Si le mot est d'une autre langue que le français, donne sa traduction ou son sens en français.
  Si le mot t'est inconnu, dis-le simplement au lieu d'inventer.
- langue : la langue à laquelle appartient le mot tel qu'il est employé (« français » pour un mot français, même ancien, rare ou d'origine étrangère).`;

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 1000,
    output_config: { effort: "low", format: { type: "json_schema", schema: DEF_SCHEMA } },
    system: DEF_SYSTEM,
    messages: [{ role: "user", content: prompt }],
  });
  const textBlock = response.content.find((b) => b.type === "text");
  if (!textBlock || textBlock.type !== "text") return json({ error: "Réponse vide" }, 502);
  const result = parseJson(textBlock.text);
  return json({ definition: String(result.definition ?? "").trim(), langue: String(result.langue ?? "").trim().toLowerCase() });
}

async function authorBio(client: Anthropic, body: Record<string, unknown>): Promise<Response> {
  const auteur = str(body.auteur, 200);
  if (!auteur) return json({ error: "Auteur manquant" }, 400);
  const livres = Array.isArray(body.livres)
    ? body.livres.filter((t): t is string => typeof t === "string").map((t) => t.trim().slice(0, 200)).filter(Boolean).slice(0, 20)
    : [];

  const prompt = `Auteur : ${auteur}
${livres.length ? `(Pour identifier l'auteur seulement — titres présents dans le carnet : ${livres.join(" ; ")})\n` : ""}
Écris une courte biographie générale de cet auteur (5 à 8 phrases) : dates et lieux de naissance et de mort, nationalité, parcours de vie, courant ou époque, œuvres majeures, ce qui caractérise son écriture.
La biographie porte sur l'auteur et l'ensemble de son œuvre : ne parle pas spécialement des titres du carnet et ne les mets pas en avant ; ils servent uniquement à savoir de qui il s'agit si plusieurs personnes portent ce nom.
Si tu ne connais pas cet auteur ou n'es pas sûr de qui il s'agit, dis-le simplement en une phrase au lieu d'inventer.
Attention aux auteurs vivants : n'indique une date ou un lieu de décès QUE si tu es certain que l'auteur est mort. Dans le doute, ne parle pas de décès et écris seulement « né en … ». N'invente jamais une date.`;

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 1500,
    output_config: { effort: "low", format: { type: "json_schema", schema: BIO_SCHEMA } },
    system: BIO_SYSTEM,
    messages: [{ role: "user", content: prompt }],
  });
  const textBlock = response.content.find((b) => b.type === "text");
  if (!textBlock || textBlock.type !== "text") return json({ error: "Réponse vide" }, 502);
  return json({ bio: String(parseJson(textBlock.text).bio ?? "").trim() });
}

async function readImage(client: Anthropic, image: unknown): Promise<Response> {
  if (typeof image !== "string" || image.length < 100 || image.length > 8_000_000) {
    return json({ error: "Image manquante ou trop grande" }, 400);
  }

  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 8000,
    // En cas de refus par erreur des filtres de sécurité, l'API réessaie avec le modèle recommandé
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
    system: SYSTEM,
    messages: [{
      role: "user",
      content: [
        { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } },
        { type: "text", text: PROMPT },
      ],
    }],
  });

  if (response.stop_reason === "refusal") return json({ error: "Lecture refusée. Soulignez ou encadrez le passage voulu au crayon et reprenez la photo, ou utilisez 📋 Coller." }, 422);
  if (response.stop_reason === "max_tokens") return json({ error: "Texte trop long pour une seule photo." }, 422);

  const textBlock = response.content.find((b) => b.type === "text");
  if (!textBlock || textBlock.type !== "text") return json({ error: "Réponse vide" }, 502);
  const result = parseJson(textBlock.text);
  return json({ texte: result.texte ?? "", page: result.page ?? "" });
}
