import { useState } from "preact/hooks";

type WordType = "noun" | "verb" | "adjective" | "adverb" | "mixed";

const maxWords = 48;

const wordTypes: Array<{ label: string; value: WordType }> = [
  { label: "Noun", value: "noun" },
  { label: "Verb", value: "verb" },
  { label: "Adjective", value: "adjective" },
  { label: "Adverb", value: "adverb" },
  { label: "Mixed", value: "mixed" }
];

const words: Record<Exclude<WordType, "mixed">, string[]> = {
  noun: [
    "anchor",
    "archive",
    "atlas",
    "beacon",
    "bloom",
    "cipher",
    "compass",
    "delta",
    "ember",
    "fable",
    "garden",
    "harbor",
    "invoice",
    "kernel",
    "lantern",
    "marker",
    "meadow",
    "number",
    "orbit",
    "packet",
    "paradox",
    "planet",
    "quartz",
    "ribbon",
    "signal",
    "studio",
    "thread",
    "valley",
    "vertex",
    "window"
  ],
  verb: [
    "align",
    "assemble",
    "balance",
    "borrow",
    "brighten",
    "calculate",
    "compose",
    "deliver",
    "distill",
    "drift",
    "edit",
    "forecast",
    "gather",
    "glide",
    "invent",
    "listen",
    "measure",
    "merge",
    "polish",
    "render",
    "resolve",
    "shape",
    "sketch",
    "spark",
    "trace",
    "translate",
    "unfold",
    "wander"
  ],
  adjective: [
    "amber",
    "brisk",
    "calm",
    "clear",
    "compact",
    "curious",
    "direct",
    "electric",
    "faint",
    "fluent",
    "gentle",
    "honest",
    "lean",
    "level",
    "lucid",
    "modern",
    "nimble",
    "plain",
    "precise",
    "quiet",
    "radial",
    "sharp",
    "solar",
    "steady",
    "tidy",
    "useful",
    "vivid",
    "wild"
  ],
  adverb: [
    "almost",
    "boldly",
    "briefly",
    "cleanly",
    "clearly",
    "closely",
    "daily",
    "evenly",
    "exactly",
    "firmly",
    "freely",
    "gently",
    "inside",
    "lightly",
    "mostly",
    "neatly",
    "openly",
    "quickly",
    "rarely",
    "simply",
    "softly",
    "surely",
    "tidily",
    "truly",
    "warmly",
    "wisely"
  ]
};

function randomItem(items: string[]) {
  return items[Math.floor(Math.random() * items.length)] ?? items[0];
}

// Fisher-Yates: every ordering is equally likely. Sorting with a random
// comparator is not uniform and favours words near the start of each list.
function shuffle(items: string[]) {
  const shuffled = [...items];

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    const current = shuffled[index];
    shuffled[index] = shuffled[swapIndex];
    shuffled[swapIndex] = current;
  }

  return shuffled;
}

function generateWords(count: number, type: WordType) {
  const pool = type === "mixed" ? Object.values(words).flat() : words[type];
  const shuffled = shuffle(pool);

  return Array.from({ length: count }, (_, index) => shuffled[index] ?? randomItem(pool));
}

export function App() {
  const [count, setCount] = useState(8);
  const [type, setType] = useState<WordType>("noun");
  const [generated, setGenerated] = useState(() => words.noun.slice(0, 8));

  function updateCount(value: string) {
    const nextCount = Number(value);
    setCount(Number.isNaN(nextCount) ? 1 : Math.min(maxWords, Math.max(1, nextCount)));
  }

  function onGenerate() {
    setGenerated(generateWords(count, type));
  }

  return (
    <main className="min-h-screen bg-[#050505] px-5 py-6 text-neutral-100 sm:px-8 sm:py-8" style={{ fontFamily: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace' }}>
      <style>{'@import url("https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&display=swap");'}</style>
      <section className="mx-auto flex min-h-[calc(100vh-3rem)] w-full max-w-5xl flex-col justify-center gap-7">
        <div className="space-y-4">
          <p className="text-xs uppercase tracking-[0.22em] text-neutral-500">random word generator</p>
          <h1 className="max-w-3xl text-4xl font-semibold leading-tight tracking-normal text-neutral-50 sm:text-6xl">
            words, on demand.
          </h1>
        </div>

        <div className="grid gap-4 border-y border-neutral-800 py-5 md:grid-cols-[190px_1fr_auto] md:items-end">
          <label className="grid gap-2 text-sm">
            <span className="flex items-center justify-between text-neutral-500">
              <span>Words</span>
              <span>{count}</span>
            </span>
            <input
              className="h-11 w-full rounded-md border border-neutral-800 bg-[#050505] px-3 text-base text-neutral-100 outline-none transition focus:border-neutral-500 focus:ring-4 focus:ring-neutral-700/30"
              min="1"
              max={maxWords}
              type="number"
              value={count}
              onInput={(event) => updateCount(event.currentTarget.value)}
            />
          </label>

          <fieldset className="grid gap-2 text-sm">
            <legend className="text-neutral-500">Type</legend>
            <div className="grid grid-cols-2 rounded-md border border-neutral-800 bg-neutral-900 p-1 sm:grid-cols-5">
              {wordTypes.map((wordType) => (
                <button
                  className={[
                    "h-10 rounded px-3 text-sm transition hover:bg-[#050505] focus:outline-none focus:ring-4 focus:ring-neutral-700/30",
                    type === wordType.value ? "bg-[#050505] text-neutral-50 shadow-sm" : "text-neutral-300"
                  ].join(" ")}
                  key={wordType.value}
                  onClick={() => setType(wordType.value)}
                  type="button"
                >
                  {wordType.label}
                </button>
              ))}
            </div>
          </fieldset>

          <button
            className="h-11 rounded-md bg-[#2f6f8d] px-5 text-sm font-medium text-white transition hover:bg-[#3b83a4] focus:outline-none focus:ring-4 focus:ring-[#2f6f8d]/35 md:w-34"
            onClick={onGenerate}
            type="button"
          >
            Generate
          </button>
        </div>

        <output className="grid min-h-56 content-start gap-3 rounded-md border border-neutral-800 bg-neutral-900/75 p-4 text-lg leading-relaxed sm:grid-cols-2 sm:p-5 md:grid-cols-3 lg:grid-cols-4">
          {generated.map((word, index) => (
            <span className="min-w-0 rounded border border-neutral-800 bg-[#050505] px-3 py-2" key={`${word}-${index}`}>
              {word}
            </span>
          ))}
        </output>
      </section>
    </main>
  );
}
