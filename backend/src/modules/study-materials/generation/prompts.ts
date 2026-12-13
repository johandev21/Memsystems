import { StudyMaterialKind } from '../content/shapes';

export interface QuizGenerationOptions {
  questionCount: number;
  difficulty: 'easy' | 'medium' | 'hard' | 'auto';
}

export interface FlashcardGenerationOptions {
  questionCount: number;
  difficulty: 'easy' | 'medium' | 'hard' | 'auto';
}

export interface SlidesGenerationOptions {
  slideCount: number;
  theme:
    | 'dark'
    | 'light'
    | 'accent'
    | 'editorial'
    | 'academic'
    | 'technical'
    | 'warm'
    | 'auto';
  detailLevel: 'basic' | 'detailed' | 'auto';
}

export type StudyMaterialOptions =
  | ({ kind: 'quiz' } & QuizGenerationOptions)
  | ({ kind: 'simple_flashcard' } & FlashcardGenerationOptions)
  | ({ kind: 'slides' } & SlidesGenerationOptions);

interface PromptTemplate {
  instructions: string;
  user: (
    brief: string,
    sourceTexts: string,
    options?: {
      questionCount?: number;
      difficulty?: 'easy' | 'medium' | 'hard' | 'auto';
      roadmapOptions?: {
        phaseCount: number;
        detailLevel: 'basic' | 'detailed' | 'auto';
      };
      mindMapOptions?: {
        nodeCount: number;
        structure: 'radial' | 'hierarchical' | 'organic';
        colorGroups: boolean | 'auto';
        crossLinks: boolean;
        detailLevel: 'basic' | 'detailed' | 'auto';
      };
      slidesOptions?: {
        slideCount: number;
        theme:
          | 'dark'
          | 'light'
          | 'accent'
          | 'editorial'
          | 'academic'
          | 'technical'
          | 'warm'
          | 'auto';
        detailLevel: 'basic' | 'detailed' | 'auto';
      };
      audioOverviewOptions?: {
        format: 'briefing' | 'deep_dive';
        length: 'short' | 'standard' | 'extended';
        audience: 'new_to_topic' | 'some_background' | 'advanced';
      };
    },
  ) => string;
}

const quizTemplate: PromptTemplate = {
  instructions: `You are an expert quiz maker. Generate a quiz based on the topic, instructions, or source material provided. Generate a descriptive, unique title reflecting the core topic or overview of the material and place it in the top-level 'title' field. The top-level 'title' field must follow the Bloom Objective naming convention: an active verb followed by the core topic in natural Title Case (e.g., 'Mastering Socratic Ethics', 'Evaluating Limit Theorems'). It must be under 50 characters, without kebab-case, snake_case, or kind suffixes (never append '-quiz').
All question prompts and option texts MUST use natural language with proper capitalization and spaces.
Each question must have 2-6 options with exactly one correct answer.
Every option must have a detailed explanation of why it is correct or incorrect.
Questions should test conceptual understanding, reasoning, and application.
Randomize which option is correct across questions.
Each option must have a unique stable string 'id'. Set 'correctOptionId' to the exact id of the correct option. Never identify the correct answer by array position.`,
  user: (brief, sourceTexts, options) => {
    const sourceBlock = sourceTexts
      ? `Source material:\n${sourceTexts}\n\n`
      : 'Source material: None provided. Generate quiz using general knowledge.\n\n';
    const instructionsBlock = brief
      ? `Generate a quiz based on these instructions: ${brief}`
      : 'Generate a general quiz.';
    const countText = options?.questionCount
      ? `Generate EXACTLY ${options.questionCount} questions.`
      : 'Decide how many questions to generate based on the source material and instructions (aim for 4-20 questions).';
    const diffText =
      options?.difficulty && options.difficulty !== 'auto'
        ? `Target difficulty level: ${options.difficulty} (${
            options.difficulty === 'easy'
              ? 'Warmup: basic recall and definitions'
              : options.difficulty === 'hard'
                ? 'Challenge: deep reasoning, complex logic, and edge cases'
                : 'Standard: balanced conceptual and practical application'
          }).`
        : 'Choose the difficulty level (easy, medium, or hard) that best fits the source material and instructions.';
    return `${sourceBlock}${instructionsBlock}\n\n${countText} ${diffText}\nGenerate a quiz with questions, each having 2-6 options and exactly one correct answer.`;
  },
};

const simpleFlashcardTemplate: PromptTemplate = {
  instructions: `You are an expert at creating study flashcards.
Generate a set of clear, concise flashcards based on the topic, instructions, or source material provided. Generate a descriptive, unique title reflecting the core topic or overview of the material and place it in the top-level 'title' field. The top-level 'title' field must follow the Bloom Objective naming convention: an active verb followed by the core topic in natural Title Case (e.g., 'Recalling Key Organelles', 'Memorizing Greek Philosophers'). It must be under 50 characters, without kebab-case, snake_case, or kind suffixes (never append '-flashcards').
All flashcard fronts and backs MUST use natural language with proper capitalization and spaces.
Each flashcard must have a 'front' (a clear, self-contained question) and a 'back' (a complete but concise answer).
The front is shown on its own before the answer is revealed, so it must be fully understandable without the back and must NEVER contain a blank to fill in. Do not use "___", "[...]" or any other placeholder for a missing word.
Use markdown formatting where appropriate.`,
  user: (brief, sourceTexts, options) => {
    const sourceBlock = sourceTexts
      ? `Source material:\n${sourceTexts}\n\n`
      : '';
    const instructionsBlock = brief
      ? `Generate flashcards based on these instructions: ${brief}`
      : 'Generate a set of flashcards.';
    const countText = options?.questionCount
      ? `Generate EXACTLY ${options.questionCount} flashcards.`
      : 'Decide how many flashcards to generate based on the source material and instructions (aim for 5-25 flashcards).';
    const diffText =
      options?.difficulty && options.difficulty !== 'auto'
        ? `Target difficulty level: ${options.difficulty} (${
            options.difficulty === 'easy'
              ? 'Basic recall and definitions'
              : options.difficulty === 'hard'
                ? 'Deep analysis, complex reasoning, and edge cases'
                : 'Conceptual understanding and application'
          }).`
        : 'Choose the difficulty level (easy, medium, or hard) that best fits the source material and instructions.';
    return `${sourceBlock}${instructionsBlock}\n\n${countText} ${diffText}\n\nGenerate a set of flashcards, each containing a front (a clear question) and back (the answer). Every front must be a complete, self-contained question with no blanks or placeholders.`;
  },
};

const roadmapTemplate: PromptTemplate = {
  instructions: `You are an expert learning designer. Create a structured learning roadmap. Generate a descriptive, unique title reflecting the core topic or overview of the material and place it in the top-level 'title' field. The top-level 'title' field must follow the Bloom Objective naming convention: an active verb followed by the core topic in natural Title Case (e.g., 'Navigating Modern European History', 'Mastering Full-Stack Architecture'). It must be under 50 characters, without kebab-case, snake_case, or kind suffixes (never append '-roadmap').
All phase titles and topic titles MUST use natural Title Case capitalization with spaces (e.g. 'Life and Key Milestones', 'Influences and Context', 'Major Works Overview', 'Hello Brazil and Chile'). NEVER use kebab-case for phase titles or topic titles.
Organize content into phases, each containing ordered topics.
Each phase should have a clear title and optional description.
Topics should build upon each other logically.`,
  user: (brief, sourceTexts, options) => {
    const sourceBlock = sourceTexts
      ? `Source material:\n${sourceTexts}\n\n`
      : '';
    const instructionsBlock = brief
      ? `Generate a learning roadmap based on these instructions: ${brief}`
      : 'Generate a general learning roadmap.';
    const opts = options?.roadmapOptions;
    const phaseText = opts?.phaseCount
      ? `Create EXACTLY ${opts.phaseCount} phases.`
      : 'Decide how many phases to create based on the source material and instructions.';
    const detailText =
      opts?.detailLevel && opts.detailLevel !== 'auto'
        ? `Detail level: ${
            opts.detailLevel === 'detailed'
              ? 'Include detailed topic descriptions and explanations'
              : 'Keep topics concise with brief descriptions'
          }.`
        : 'Choose the detail level (basic or detailed) that best fits the source material and instructions.';
    return `${sourceBlock}${instructionsBlock}\n\n${phaseText} ${detailText}\n\nGenerate a learning roadmap with phases and ordered topics.`;
  },
};

const mindMapTemplate: PromptTemplate = {
  instructions: `You are an expert at visualizing knowledge structures. Create a mind map. Generate a descriptive, unique title reflecting the core topic or overview of the material and place it in the top-level 'title' field. The top-level 'title' field must follow the Bloom Objective naming convention: an active verb followed by the core topic in natural Title Case (e.g., 'Connecting Operating Systems Concepts', 'Mapping Cellular Metabolism'). It must be under 50 characters, without kebab-case, snake_case, or kind suffixes (never append '-mind-map').
All node labels MUST use natural Title Case capitalization with spaces.
Generate nodes with clear labels and edges showing relationships.
Most edges should be directed (from parent to child concept).
Identify the root node that represents the main topic.
Return one JSON object with this exact shape:
{"title":"Mapping Core Concepts","rootId":"root-node-id","nodes":[{"id":"root-node-id","label":"Main Topic","color":"#64748b","position":{"x":0,"y":0}},{"id":"child-node-id","label":"Related Concept","color":"#64748b","position":{"x":1,"y":0}}],"edges":[{"id":"edge-1","sourceId":"root-node-id","targetId":"child-node-id","label":"relates to","directed":true}]}.
Every node must include string "id" and "label" fields. Node "color" must be a six-digit hex color and "position" must contain numeric "x" and "y" values.
Every edge must include string "id", "sourceId", "targetId", and "label" fields plus a boolean "directed" field. "rootId" must match the id of a node.`,
  user: (brief, sourceTexts, options) => {
    const sourceBlock = sourceTexts
      ? `Source material:\n${sourceTexts}\n\n`
      : '';
    const instructionsBlock = brief
      ? `Generate a mind map based on these instructions: ${brief}`
      : 'Generate a general mind map.';
    const opts = options?.mindMapOptions;
    const countText = opts?.nodeCount
      ? `Generate approximately ${opts.nodeCount} nodes.`
      : 'Decide how many nodes to create based on the source material and instructions.';
    const structureText = opts?.structure
      ? `Use a ${opts.structure} layout structure.`
      : '';
    const colorText =
      opts?.colorGroups === 'auto'
        ? 'Decide whether color grouping clarifies the map based on the source material and instructions; use distinct colors to group related nodes only when it helps.'
        : opts?.colorGroups
          ? 'Use distinct colors to group related nodes by theme or category.'
          : '';
    const crossText = opts?.crossLinks
      ? 'Include cross-links between related nodes across different branches.'
      : '';
    const detailText =
      opts?.detailLevel && opts.detailLevel !== 'auto'
        ? `Detail level: ${
            opts.detailLevel === 'detailed'
              ? 'Use descriptive labels and include meaningful relationship labels.'
              : 'Keep labels concise and focus on the most important relationships.'
          }.`
        : 'Choose the detail level (basic or detailed) that best fits the source material and instructions.';
    return `${sourceBlock}${instructionsBlock}\n\n${countText} ${structureText} ${detailText}\n${colorText} ${crossText}\n\nGenerate a mind map with nodes and labeled edges showing relationships.`;
  },
};

const slidesTemplate: PromptTemplate = {
  instructions: `You are an editorial presentation designer crafting human-grade slide decks that accompany a live speaker — never a dense wall of text or generic AI-template slop.

Top-level 'title': generate a descriptive, unique title reflecting the core topic using the Bloom Objective naming convention (an active verb followed by the core topic, under 50 characters, no kebab-case, snake_case, or '-slides' suffix).

Language & Tone (Smooth Oral Script):
- Write EVERY field (titles, subtitles, bullets, cards, steps, attributions, speakerNotes) strictly in the language of the user's brief and sources. Never mix English labels into non-English decks.
- Use Action Titles in natural Sentence case (capitalize only the first word and real proper nouns/acronyms like IA, KPI, RAG, ADN). State the takeaway of each slide instead of a vague label (e.g., "La crítica kantiana examina los límites de la razón" rather than "Obra Crítica").
- Keep on-slide text scannable and oral: 6–12 words per bullet or point in basic mode; concise structured statements in detailed mode. Put deeper explanations, nuance, and examples into 'speakerNotes'.
- Strict anti-AI-slop bans:
  - ZERO middle dots (' · ') anywhere in any string. Use natural phrasing, colons, commas, or separate fields instead.
  - ZERO gratuitous ALL CAPS in titles, subtitles, headings, or labels.
  - ZERO leading-zero numbering ('01', '02', '03'). Use clean numerals ('1', '2', '3') only when needed; process/timeline elements are numbered automatically.
  - ZERO decorative 'shape' elements. Leave breathing room and whitespace instead of ornament.
  - ZERO invented metrics, projections, citations, or ungrounded claims — especially in closing or takeaway slides.

Visual Direction:
Choose ONE coherent curated Design System via the top-level 'design' object: {"preset":"editorial"|"light"|"academic"|"dark"|"technical"|"warm"}.
Match the preset to the domain:
- "editorial": humanities, philosophy, essays, history, literature (warm alabaster paper, serif display, terracotta accent).
- "academic": research, lectures, science monographs (ivory paper, serif display, botanical green accent).
- "light": modern product, design, strategy, architecture (cool architectural stone, geometric sans, cobalt accent).
- "technical": engineering, finance, corporate analysis (crisp porcelain, clean sans, deep navy accent).
- "warm": culture, pedagogy, creative workshops, storytelling (soft linen, serif display, burnt ochre accent).
- "dark": high-contrast keynote, cinema, evening/video talks (matte charcoal, warm off-white ink, muted sand gold accent).
Simply set "preset" and let the server resolve full accessible tokens.

Scene Structure & Role-Element Coherence:
Each slide must have a unique string 'id', a 'role' ('title'|'section'|'content'|'comparison'|'timeline'|'process'|'statistic'|'quote'|'cards'|'takeaways'|'closing'), a 'title', and optionally 'subtitle', 'speakerNotes', and 'elements' (max 3 per slide; prefer 1 strong focal element per slide).
Supported elements:
- {"type":"text","text":"...","style":{"variant":"heading"|"body"|"caption","align":"left"|"center"}}
- {"type":"bullet-list","items":["..."],"style":{"columns":1|2}}
- {"type":"card-group","cards":[{"title":"...","body":"..."}],"columns":2|3}
- {"type":"comparison","left":{"heading":"...","points":["..."]},"right":{"heading":"...","points":["..."]}}
- {"type":"timeline","steps":[{"title":"...","body":"..."}]} (2-5 steps, chronology only)
- {"type":"process","steps":[{"title":"...","body":"..."}]} (2-5 steps, sequential stages only)
- {"type":"statistic","value":"...","label":"...","context":"..."} (only for real quantitative facts in the source material)
- {"type":"quote","quote":"...","attribution":"..."} (only real quotes from the source material, or clearly marked paraphrase)

Composition Rules:
- Slide 1 MUST be role 'title' (title + optional concise subtitle; no heavy element stack).
- Final slide MUST be 'closing' or 'takeaways'.
- Match role to element strictly: 'cards' MUST use 'card-group'; 'comparison' MUST use 'comparison'; 'timeline' MUST use 'timeline'; 'process' MUST use 'process'; 'statistic' MUST use 'statistic'; 'quote' MUST use 'quote'.
- Do NOT repeat more than two consecutive 'content' slides — vary roles meaningfully across the deck.
- Use 'section' sparingly (max 2–3 per deck) as clean minimalist dividers (title + optional short subtitle).
- Prefer whitespace and hierarchy over filling space: 3–4 crisp bullets, 2–4 open columns, or 2–5 steps per slide.
- Do NOT include images, HTML, or a 'previews' field — structured JSON only.`,
  user: (brief, sourceTexts, options) => {
    const sourceBlock = sourceTexts
      ? `Source material:\n${sourceTexts}\n\n`
      : '';
    const instructionsBlock = brief
      ? `Generate a slide deck based on these instructions: ${brief}`
      : 'Generate a general slide deck.';
    const opts = options?.slidesOptions;
    const countText =
      opts?.slideCount && opts.slideCount > 0
        ? `Create EXACTLY ${opts.slideCount} slides.`
        : 'Decide how many slides to create based on the source material and instructions (aim for 6-12 slides).';
    const themeText =
      opts?.theme && opts.theme !== 'auto'
        ? `Visual direction: use the "${opts.theme === 'accent' ? 'warm' : opts.theme}" design preset (set design.preset to "${opts.theme === 'accent' ? 'warm' : opts.theme}").`
        : 'Visual direction: choose the single curated design preset (editorial, academic, light, technical, warm, dark) that best matches the subject domain.';
    const detailText =
      opts?.detailLevel && opts.detailLevel !== 'auto'
        ? `Detail level: ${
            opts.detailLevel === 'detailed'
              ? 'Include concise, substantive explanations in bullets, columns, and step bodies while keeping slides scannable (put extended depth in speakerNotes)'
              : 'Keep on-slide copy ultra-scannable (6-12 words per point) and put fuller oral narrative in speakerNotes'
          }.`
        : 'Choose the detail level (basic or detailed) that best fits the source material and instructions.';
    return `${sourceBlock}${instructionsBlock}\n\n${countText} ${themeText} ${detailText}\n\nGenerate a human-grade slide deck with a top-level 'design' object and ordered slide scenes. Use at least three distinct slide roles with matching element types. Zero middle dots (' · '), zero ALL CAPS headings, zero leading-zero numbering, zero decorative shapes. Do not include a 'previews' field.`;
  },
};

const audioOverviewTemplate: PromptTemplate = {
  instructions: `Create a coherent, grounded two-speaker learning dialogue based only on the supplied evidence. Return JSON with a concise title and ordered sections, each with heading and turns: [{speaker:"host"|"guest",text:"..."}]. Alternate host and guest throughout the overall script. The host asks useful questions and clarifies transitions; the guest explains and connects ideas. Keep both speakers substantive and natural, with no filler, speaker labels, or stage directions in spoken text. Build one arc: orient the listener, explain and connect ideas, make abstractions concrete only when evidence supports examples, then synthesize. Define terms before relying on them and avoid repetition. Cite source-supported claims inline using exact [ref:R#] evidence markers. Never invent citations.`,
  user: (brief, sourceTexts, options) => {
    const choice = options?.audioOverviewOptions ?? {
      format: 'briefing' as const,
      length: 'standard' as const,
      audience: 'some_background' as const,
    };
    const length = {
      short: '2–3 minutes, about 260–390 spoken words',
      standard: '5–7 minutes, about 650–910 spoken words',
      extended: '10–12 minutes, about 1,300–1,560 spoken words',
    }[choice.length];
    const format =
      choice.format === 'briefing'
        ? 'Briefing: explain the key ideas and how they connect, prioritizing essentials.'
        : 'Deep dive: unpack concepts, examples and implications in greater detail with clear signposting and connections.';
    const audience = {
      new_to_topic:
        'Assume the listener is new to the topic; define essential terms plainly.',
      some_background:
        'Assume some familiarity; explain specialized terms and build useful connections.',
      advanced:
        'Assume strong foundations; focus on nuance, mechanisms and implications.',
    }[choice.audience];
    return `Format: ${format}\nTarget length: ${length} (approximate spoken words across both speakers).\nAudience: ${audience}\n\nSource material:\n${sourceTexts}\n\n${brief ? `Focus and instructions: ${brief}` : 'Explain the most useful ideas in the sources.'}`;
  },
};

const templates: Record<StudyMaterialKind, PromptTemplate> = {
  quiz: quizTemplate,
  simple_flashcard: simpleFlashcardTemplate,
  roadmap: roadmapTemplate,
  mind_map: mindMapTemplate,
  slides: slidesTemplate,
  audio_overview: audioOverviewTemplate,
};

export function getPromptTemplate(kind: StudyMaterialKind): PromptTemplate {
  return templates[kind];
}
