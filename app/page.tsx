"use client"

import * as React from "react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type WordType = "noun" | "verb" | "adjective" | "adverb" | "mixed"

const wordTypes: Array<{ label: string; value: WordType }> = [
  { label: "Noun", value: "noun" },
  { label: "Verb", value: "verb" },
  { label: "Adjective", value: "adjective" },
  { label: "Adverb", value: "adverb" },
  { label: "Mixed", value: "mixed" },
]

const maxWords = 48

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
    "harbor",
    "kernel",
    "lantern",
    "meadow",
    "orbit",
    "paradox",
    "quartz",
    "ribbon",
    "signal",
    "thread",
    "vertex",
    "window",
    "garden",
    "invoice",
    "marker",
    "number",
    "packet",
    "planet",
    "studio",
    "valley",
  ],
  verb: [
    "assemble",
    "balance",
    "brighten",
    "compose",
    "distill",
    "drift",
    "gather",
    "glide",
    "invent",
    "listen",
    "measure",
    "polish",
    "render",
    "resolve",
    "shape",
    "sketch",
    "spark",
    "trace",
    "unfold",
    "wander",
    "align",
    "borrow",
    "calculate",
    "deliver",
    "edit",
    "forecast",
    "merge",
    "translate",
  ],
  adjective: [
    "brisk",
    "calm",
    "clear",
    "curious",
    "electric",
    "faint",
    "fluent",
    "gentle",
    "honest",
    "lean",
    "lucid",
    "nimble",
    "quiet",
    "radial",
    "sharp",
    "solar",
    "steady",
    "tidy",
    "vivid",
    "wild",
    "amber",
    "compact",
    "direct",
    "level",
    "modern",
    "plain",
    "precise",
    "useful",
  ],
  adverb: [
    "boldly",
    "cleanly",
    "closely",
    "daily",
    "evenly",
    "freely",
    "gently",
    "lightly",
    "neatly",
    "openly",
    "quickly",
    "rarely",
    "softly",
    "surely",
    "tidily",
    "truly",
    "warmly",
    "wisely",
    "almost",
    "briefly",
    "clearly",
    "exactly",
    "firmly",
    "inside",
    "mostly",
    "simply",
  ],
}

function randomItem(items: string[]) {
  return items[Math.floor(Math.random() * items.length)]
}

// Fisher-Yates: every ordering is equally likely. Sorting with a random
// comparator is not uniform and favours words near the start of each list.
function shuffle(items: string[]) {
  const shuffled = [...items]

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    const current = shuffled[index]
    shuffled[index] = shuffled[swapIndex]
    shuffled[swapIndex] = current
  }

  return shuffled
}

function generateWords(count: number, type: WordType) {
  const pool = type === "mixed" ? Object.values(words).flat() : words[type]
  const shuffled = shuffle(pool)

  return Array.from(
    { length: count },
    (_, index) => shuffled[index] ?? randomItem(pool)
  )
}

export default function Page() {
  const [count, setCount] = React.useState(8)
  const [type, setType] = React.useState<WordType>("noun")
  const [generated, setGenerated] = React.useState(() => words.noun.slice(0, 8))

  function onGenerate() {
    setGenerated(generateWords(count, type))
  }

  function updateCount(value: string) {
    const nextCount = Number(value)

    setCount(
      Number.isNaN(nextCount) ? 1 : Math.min(maxWords, Math.max(1, nextCount))
    )
  }

  return (
    <main className="min-h-svh bg-background px-5 py-6 text-foreground sm:px-8 sm:py-8">
      <section className="mx-auto flex min-h-[calc(100svh-3rem)] w-full max-w-5xl flex-col justify-center gap-7">
        <div className="space-y-4">
          <p className="text-xs tracking-[0.22em] text-muted-foreground uppercase">
            random word generator
          </p>
          <h1 className="max-w-3xl text-4xl leading-tight font-semibold sm:text-6xl">
            words, on demand.
          </h1>
        </div>

        <div className="grid gap-4 border-y border-border py-5 md:grid-cols-[190px_1fr_auto] md:items-end">
          <label className="grid gap-2 text-sm">
            <span className="flex items-center justify-between text-muted-foreground">
              <span>Words</span>
              <span>{count}</span>
            </span>
            <input
              className="h-11 w-full rounded-md border border-input bg-background px-3 text-base transition outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20"
              min="1"
              max={maxWords}
              type="number"
              value={count}
              onChange={(event) => updateCount(event.target.value)}
            />
          </label>

          <fieldset className="grid gap-2 text-sm">
            <legend className="text-muted-foreground">Type</legend>
            <div className="grid grid-cols-2 rounded-md border border-border bg-muted/50 p-1 sm:grid-cols-5">
              {wordTypes.map((wordType) => (
                <button
                  className={cn(
                    "h-10 rounded-[calc(var(--radius)-2px)] px-3 text-sm transition hover:bg-background focus-visible:ring-[3px] focus-visible:ring-ring/20 focus-visible:outline-none",
                    type === wordType.value &&
                      "bg-background text-foreground shadow-xs hover:bg-background"
                  )}
                  key={wordType.value}
                  onClick={() => setType(wordType.value)}
                  type="button"
                >
                  {wordType.label}
                </button>
              ))}
            </div>
          </fieldset>

          <Button className="h-11 md:w-34" onClick={onGenerate}>
            Generate
          </Button>
        </div>

        <output className="grid min-h-56 content-start gap-3 rounded-md border border-border bg-muted/40 p-4 text-lg leading-relaxed sm:grid-cols-2 sm:p-5 md:grid-cols-3 lg:grid-cols-4">
          {generated.map((word, index) => (
            <span
              className="min-w-0 rounded border border-border bg-background px-3 py-2"
              key={`${word}-${index}`}
            >
              {word}
            </span>
          ))}
        </output>
      </section>
    </main>
  )
}
