const SUBJECT_PROMPTS = {
  "AI & Data Science": [
    "Explain gradient descent and learning rate in simple terms",
    "Summarize overfitting vs underfitting in machine learning",
    "Give an example of precision vs recall in classification",
    "How does backpropagation work step by step?",
  ],
  DBMS: [
    "Explain 1NF, 2NF, and 3NF normalization with an example",
    "Summarize ACID properties in database transactions",
    "How does database indexing speed up queries?",
    "What is the difference between INNER JOIN and LEFT JOIN?",
  ],
  Algorithms: [
    "Explain binary search and its time complexity",
    "Summarize divide and conquer vs dynamic programming",
    "Give an example of Breadth-First Search vs Depth-First Search",
    "How does merge sort achieve O(n log n) worst-case time?",
  ],
  "Web Development": [
    "Explain how React state and hooks trigger re-renders",
    "Summarize the difference between localStorage and sessionStorage",
    "Give an example of controlled vs uncontrolled forms in React",
    "How does React Router handle client-side navigation?",
  ],
};

export function getSuggestedQuestions(subject = "AI & Data Science") {
  return (
    SUBJECT_PROMPTS[subject] || [
      `Explain the core concepts of ${subject}`,
      `Summarize key exam revision points for ${subject}`,
      `Give a practical example in ${subject}`,
      `How can I study ${subject} more effectively?`,
    ]
  );
}

function extractTopic(prompt) {
  const cleaned = String(prompt || "")
    .replace(
      /^(please\s+)?(can you\s+)?(explain|what is|what are|how does|how do|summarize|summary of|give an example of|example of)\s+/i,
      ""
    )
    .replace(/[?!.]+$/g, "")
    .trim();
  return cleaned || "this study topic";
}

export function generateStudyResponse(question, subject = "AI & Data Science") {
  const q = String(question || "").trim();
  const lower = q.toLowerCase();
  const topic = extractTopic(q);

  if (
    lower.includes("summarize") ||
    lower.includes("summary") ||
    lower.includes("key points") ||
    lower.includes("tldr")
  ) {
    return [
      `Key Points Summary — ${topic} (${subject}):`,
      `• Core Idea: ${topic} focuses on breaking complex behavior into clear, repeatable rules or components.`,
      `• When It Matters: Helps you reason about edge cases, trade-offs, and real-world constraints during problem solving.`,
      `• Exam Takeaway: Know the definition, primary conditions where it applies, and its main limitation or cost.`,
    ].join("\n");
  }

  if (lower.includes("example") || lower.includes("for instance") || lower.includes("use case")) {
    return [
      `Practical Example — ${topic} (${subject}):`,
      `• Scenario: Imagine you are working on a ${subject} problem involving ${topic} with a small dataset or input set.`,
      `• Step-by-Step Trace: Start with a clear input, apply the rule one step at a time, and check how state or output changes at each stage.`,
      `• Why This Example Helps: Tracing a concrete small case makes abstract definitions much easier to recall and verify.`,
    ].join("\n");
  }

  if (
    lower.includes("explain") ||
    lower.includes("what is") ||
    lower.includes("what are") ||
    lower.includes("how does") ||
    lower.includes("how do") ||
    lower.includes("why")
  ) {
    return [
      `Structured Explanation — ${topic} (${subject}):`,
      `1. Overview: In ${subject}, ${topic} is a foundational concept used to structure solutions reliably and predictably.`,
      `2. How It Works: Inputs move through well-defined steps where intermediate results are evaluated and refined toward the target outcome.`,
      `3. Key Trade-Off to Watch: Pay attention to assumptions, performance/time trade-offs, and edge cases when applying ${topic}.`,
    ].join("\n");
  }

  return [
    `Study Guide — ${topic} (${subject}):`,
    `• Direct Answer: Focus first on what ${topic} solves and what inputs/conditions it requires in ${subject}.`,
    `• Active Recall Check: Try explaining ${topic} out loud in 2–3 sentences without looking at your notes.`,
    `• Next Step: Ask for a concrete example or a bulleted summary if you want to lock it in for revision.`,
  ].join("\n");
}

export function generateNoteSummary(note) {
  const title = (note?.title || "Study Note").trim();
  const category = (note?.category || note?.subject || "General").trim();
  const rawContent = (note?.content || "").trim();

  const sentences = rawContent
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const highlights = sentences.slice(0, 3);
  if (highlights.length === 0) {
    highlights.push(rawContent.slice(0, 140) || "Concise study note.");
  }

  const bulletLines = highlights.map((line) => {
    const clipped = line.length > 130 ? `${line.slice(0, 127).trim()}...` : line;
    return `• ${clipped}`;
  });

  return `Summary (${category} · ${title}):\n${bulletLines.join("\n")}`;
}

export function generateStudyPlan(notes = [], subject = "General", days = 3) {
  const totalDays = Math.min(Math.max(Number(days) || 3, 1), 14);
  const matchingNotes = notes.filter((n) =>
    !subject || subject === "All"
      ? true
      : (n.subject || n.category || "General").toLowerCase().includes(subject.toLowerCase())
  );
  const pool = matchingNotes.length > 0 ? matchingNotes : notes;

  return Array.from({ length: totalDays }, (_, idx) => {
    const dayNum = idx + 1;
    const assigned =
      pool.length > 0
        ? pool.filter((_, i) => i % totalDays === idx % Math.min(totalDays, pool.length))
        : [];
    const fallbackNote = pool.length > 0 ? pool[idx % pool.length] : null;
    const topics =
      assigned.length > 0
        ? assigned.map((n) => n.title)
        : fallbackNote
        ? [fallbackNote.title]
        : [`Core revision for ${subject}`];

    return {
      day: dayNum,
      focus: dayNum === totalDays ? `Full Recap & Practice Quiz (${subject})` : `Day ${dayNum}: ${topics.join(", ")}`,
      topics,
      tasks: [
        `Review notes: ${topics.join(" and ")}`,
        "Write a 5-line summary from memory and verify key definitions",
        dayNum === totalDays ? "Complete self-test flashcards and weak-area review" : "Generate 3–5 practice questions to check retention"
      ]
    };
  });
}

export function generateQuestionBank(notes = [], subject = "General", count = 6) {
  const matchingNotes = notes.filter((n) =>
    !subject || subject === "All"
      ? true
      : (n.subject || n.category || "General").toLowerCase().includes(subject.toLowerCase())
  );
  const sourceNotes = matchingNotes.length > 0 ? matchingNotes : notes;
  const targetCount = Math.min(Math.max(Number(count) || 6, 2), 10);

  if (sourceNotes.length === 0) {
    return [
      {
        id: "q-fallback-1",
        type: "mcq",
        question: `Which practice habit best reinforces ${subject} concepts?`,
        options: [
          "Active recall and explaining concepts in your own words",
          "Passive re-reading without testing understanding",
          "Skipping edge cases and definitions",
          "Cramming only untitled notes"
        ],
        answerIndex: 0,
        explanation: "Active recall forces retrieval and highlights gaps early."
      },
      {
        id: "q-fallback-2",
        type: "short",
        question: `List two core concepts or trade-offs you want to master in ${subject}.`,
        sampleAnswer: `Define both concepts clearly, compare when each applies, and note one trade-off.`
      }
    ];
  }

  const questions = [];
  for (let i = 0; i < targetCount; i += 1) {
    const note = sourceNotes[i % sourceNotes.length];
    const cleanExcerpt = String(note.content || "")
      .replace(/\s+/g, " ")
      .trim();
    const snippet = cleanExcerpt.slice(0, 140) || `Core principles of ${note.title}`;

    if (i % 2 === 0) {
      const distractors = [
        "It applies only to static files with no state changes.",
        "It eliminates all trade-offs regardless of workload size.",
        "It requires disabling validation and error handling."
      ];
      const options = [snippet, ...distractors];
      questions.push({
        id: `q-mcq-${i + 1}`,
        type: "mcq",
        noteTitle: note.title,
        question: `Based on "${note.title}" (${note.subject || subject}), which statement is most accurate?`,
        options,
        answerIndex: 0,
        explanation: `From "${note.title}": ${snippet}`
      });
    } else {
      questions.push({
        id: `q-short-${i + 1}`,
        type: "short",
        noteTitle: note.title,
        question: `Explain "${note.title}" in your own words and state when it is used.`,
        sampleAnswer: snippet
      });
    }
  }

  return questions;
}

export function explainNoteDifference(noteA, noteB) {
  if (!noteA || !noteB) {
    return {
      title: "Note Comparison",
      summary: "Select two notes to compare their core focus, subject area, and key points."
    };
  }

  const wordsA = new Set(
    String(`${noteA.title} ${noteA.content}`)
      .toLowerCase()
      .match(/[a-z0-9]{4,}/g) || []
  );
  const wordsB = new Set(
    String(`${noteB.title} ${noteB.content}`)
      .toLowerCase()
      .match(/[a-z0-9]{4,}/g) || []
  );

  const sharedTerms = [...wordsA].filter((w) => wordsB.has(w)).slice(0, 6);
  const onlyATerms = [...wordsA].filter((w) => !wordsB.has(w)).slice(0, 5);
  const onlyBTerms = [...wordsB].filter((w) => !wordsA.has(w)).slice(0, 5);

  return {
    title: `${noteA.title} vs. ${noteB.title}`,
    noteASubject: noteA.subject || "General",
    noteBSubject: noteB.subject || "General",
    sharedTerms,
    onlyATerms,
    onlyBTerms,
    comparisonText: [
      `Comparison: "${noteA.title}" vs. "${noteB.title}"`,
      `• Note A (${noteA.subject || "General"}): ${String(noteA.content || "").slice(0, 180)}`,
      `• Note B (${noteB.subject || "General"}): ${String(noteB.content || "").slice(0, 180)}`,
      `• Shared Keywords: ${sharedTerms.length > 0 ? sharedTerms.join(", ") : "Minimal direct overlap"}`,
      `• Distinct Focus in Note A: ${onlyATerms.length > 0 ? onlyATerms.join(", ") : "Covered broadly"}`,
      `• Distinct Focus in Note B: ${onlyBTerms.length > 0 ? onlyBTerms.join(", ") : "Covered broadly"}`
    ].join("\n")
  };
}