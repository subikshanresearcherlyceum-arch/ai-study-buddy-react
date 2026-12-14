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
  const cleaned = prompt
    .replace(/^(please\s+)?(can you\s+)?(explain|what is|what are|how does|how do|summarize|summary of|give an example of|example of)\s+/i, "")
    .replace(/[?!.]+$/g, "")
    .trim();
  return cleaned || "this study topic";
}

export function generateStudyResponse(question, subject = "AI & Data Science") {
  const q = question.trim();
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
  const category = (note?.category || "General").trim();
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