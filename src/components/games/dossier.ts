import type { YarbaPortfolioContent } from "../../types/yarba";
import type { TriviaQuestion } from "./MujaTrivia";

// The personal rounds use owner-confirmed facts and github.com/mujakayadan.
// Project rounds are enabled only when their subjects exist in the public profile.
type Card = [string, string, string, string, string, string, string];
const personal: Card[] = [
  [
    "Feathered friends",
    "The owl got the logo. Which animal actually has my heart?",
    "Chickens",
    "Owls",
    "Penguins",
    "Rubber ducks",
    "Chickens. The owl has an excellent agent.",
  ],
  [
    "Passport control",
    "If each country I’ve lived in were a tab, how many tabs would I have open?",
    "Seven",
    "Three",
    "Eleven",
    "Thirty",
    "I’ve lived in seven countries and visited more than thirty. The browser is holding up.",
  ],
  [
    "Museum piece",
    "I made a tool to convert text into a much older script. Which one?",
    "Old Turkic",
    "Morse code",
    "Linear B",
    "Wingdings",
    "The Old Turkic alphabet converter is on my GitHub. The script predates Unicode by a bit.",
  ],
  [
    "Night shift",
    "The logo has wings. Whose eyes are watching the build?",
    "An owl",
    "A falcon",
    "A penguin",
    "A very serious bat",
    "The owl works the night shift.",
  ],
  [
    "Travel",
    "My GitHub travel map marks places I’ve called home. What do the other pins count?",
    "Countries I’ve visited",
    "Servers I’ve rebooted",
    "Chess pieces I’ve lost",
    "Airports with decent Wi-Fi",
    "More than 30 countries visited. Sadly, no public Wi-Fi benchmark.",
  ],
];
const subjects: [RegExp, Card][] = [
  [
    /Iowa Reserve/i,
    [
      "Endgame",
      "I once won an Iowa championship sitting almost completely still. What was I playing?",
      "Chess",
      "Competitive debugging",
      "Poker",
      "Speed typing",
      "I won the 68th Iowa Reserve Chess Championship. No GPU on the board.",
    ],
  ],
  [
    /Egg Shape/i,
    [
      "Peer review",
      "We studied whether you could predict a chick’s sex before it hatched. What did we measure?",
      "Its shape",
      "Its color",
      "Its barcode",
      "Its terminal velocity",
      "We studied whether egg shape could help predict a chick’s sex before hatching.",
    ],
  ],
  [
    /Wild Boar/i,
    [
      "Night shift",
      "Who was sneaking into the cornfields that made me reach for a Raspberry Pi?",
      "Wild boars",
      "Raccoons",
      "Deer",
      "The QA team",
      "I built a wild boar detection system. A very literal edge deployment.",
    ],
  ],
  [
    /Kinect/i,
    [
      "Input devices",
      "I wanted to play a fighting game without a conventional controller. What became the controller?",
      "My body",
      "A soldering iron",
      "A chess clock",
      "A drone",
      "Kinect tracked my movements. Finally, a reason to stand up while gaming.",
    ],
  ],
  [
    /Most Wanted/i,
    [
      "Driving test",
      "Where did I let a neural network drive without worrying about the insurance?",
      "Need for Speed",
      "An airport runway",
      "My driveway",
      "A tractor dealership",
      "I built a self-driving car in Need for Speed using OpenCV and TensorFlow.",
    ],
  ],
  [
    /LLM Chess/i,
    [
      "Illegal instruction",
      "A model has three attempts to play a legal move. All three are illegal. What happens next?",
      "It forfeits",
      "It gets a new queen",
      "It appeals to Stockfish",
      "The board gets wider",
      "The tournament sets the attempt limit. The model forfeits when it runs out of tries.",
    ],
  ],
  [
    /Scan-to-BIM/i,
    [
      "Negative space",
      "My laser scanner found a hole in a wall. What might I need to model instead of patching it?",
      "A doorway",
      "A load balancer",
      "A support ticket",
      "A shadow",
      "A gap in a point cloud can be a real architectural opening. Filling every gap erases the doors.",
    ],
  ],
  [
    /EnvMasker/i,
    [
      "Screen share",
      "I open a .env file during a demo. Which of my projects should be on duty?",
      "EnvMasker",
      "URL Locker",
      "Esty Mate",
      "EU Lens",
      "EnvMasker hides secrets on screen in JetBrains IDEs. You still need to keep them out of Git.",
    ],
  ],
  [
    /RF Energy/i,
    [
      "Free lunch",
      "What did I try to turn into usable electricity with an antenna and a rectifier?",
      "Radio waves",
      "Keyboard clicks",
      "Coffee steam",
      "Rejected pull requests",
      "My RF energy harvesting circuit runs on radio signals. The pull request prototype remains theoretical.",
    ],
  ],
  [
    /Dopple/i,
    [
      "Team topology",
      "At Dopple I led five engineers. What was the most awkward dependency to schedule?",
      "Time zones",
      "A compiler license",
      "The office microwave",
      "The full moon",
      "Three developers were offshore. Good handoffs let people sleep.",
    ],
  ],
  [
    /Orsan/i,
    [
      "Factory floor",
      "At a Mercedes-Benz supplier, what did I teach a neural network to inspect?",
      "Welds",
      "Cup holders",
      "Car playlists",
      "Parking tickets",
      "I used U-Net to locate welding defects down to the pixel.",
    ],
  ],
  [
    /Athene/i,
    [
      "Time travel",
      "What would make my sales model suspiciously good at predicting the future?",
      "Features from tomorrow",
      "A smaller batch size",
      "More unit tests",
      "A faster SSD",
      "At Athene I restricted features to what was known at prediction time. Future data leaks answers.",
    ],
  ],
  [
    /AncestryShare/i,
    [
      "Graph theory",
      "I built a platform for a tree that can grow new branches at a family reunion. What does it track?",
      "Relatives",
      "Git merges",
      "Houseplants",
      "Decision boundaries",
      "AncestryShare lets people build a family tree together. Merge conflicts may predate Git.",
    ],
  ],
  [
    /Tesla/i,
    [
      "Teacher’s pet",
      "At Tesla, who labeled point-cloud frames for my student detector?",
      "Another model",
      "A chess engine",
      "A CAPTCHA service",
      "A GPS receiver",
      "A YOLO teacher trained on intensity data supplied labels for the student detector.",
    ],
  ],
];

export function buildTriviaQuestions(
  content: YarbaPortfolioContent | null,
  round = 0,
): TriviaQuestion[] {
  if (!content) return [];
  const names = [
    ...content.projects.map((p) => p.name),
    ...content.work_experience.map((w) => w.company),
    ...content.awards.map((a) => a.name),
    ...content.publications.map((p) => p.name),
  ].join("\n");
  const cards: Card[] =
    content.personal.full_name === "Muja Kayadan"
      ? [...personal, ...subjects.filter(([test]) => test.test(names)).map(([, card]) => card)]
      : [];
  if (!cards.length) {
    for (const job of content.work_experience) {
      if (!job.company || !job.job_title) continue;
      const other = ["Babbage & Sons", "The Byte Factory", "Syntax Labs", "Stack & Co"].filter(
        (n) => !names.includes(n),
      );
      if (other.length >= 3)
        cards.push([
          "Office hours",
          `Where did I work as ${job.job_title}?`,
          job.company,
          other[0],
          other[1],
          other[2],
          `${job.company} · ${job.time}`,
        ]);
    }
  }
  // Coprime stride visits every card before repeating. Keep the opener on the first deal.
  const stride = cards.length % 3 === 0 ? cards.length - 1 : 3;
  return Array.from({ length: Math.min(8, cards.length) }, (_, i) => {
    const index = ((round * 8 + i) * stride) % cards.length;
    const [tag, prompt, answer, b, c, d, fact] = cards[index];
    const correctIndex = (index * 7 + i * 2 + round + 2) % 4;
    const options = [b, c, d];
    options.splice(correctIndex, 0, answer);
    return {
      id: String(index),
      tag,
      prompt,
      options: options as TriviaQuestion["options"],
      correctIndex,
      quipCorrect: "You got it.",
      quipWrong: `The answer was ${answer}.`,
      fact,
    };
  });
}
