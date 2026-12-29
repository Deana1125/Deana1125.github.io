// Everything that changes often lives here. Links with an empty url are hidden.
const SITE = {
  links: [
    { name: "X", url: "https://x.com/Deanayang_1125" },
    { name: "GitHub", url: "https://github.com/Deana1125" },
    { name: "LinkedIn", url: "" },
    { name: "Email", url: "" } // e.g. "mailto:name@example.com"
  ],

  // Public projects, newest first: { name, summary, stack, url, demo }
  // summary: lead with the question it answers. Quote only results the repository can reproduce.
  projects: [],

  // Short notes. sources: [label, url]
  takes: [
    {
      say: "Why is AI so slow on a phone?",
      why: "Mostly memory. A model has to read almost all of its weights for every token, and a phone can move about 85 GB a second, so there’s a ceiling no matter how fast the NPU is. What I find interesting is that this forces real product decisions. You can’t just throw a bigger model at everything. Memory also got much more expensive this year, so I wonder how the cheap AI gadgets are supposed to work.",
      sources: [["DRAM prices, Wccftech", "https://wccftech.com/roundup/memory-crisis/"]]
    },
    {
      say: "Is an agent ready if it works half the time?",
      why: "METR’s famous chart shows how long a task an agent can finish with a 50% success rate. I wouldn’t hand real work to something that fails every other time, so what does the chart look like at 99%? METR says it would need a much bigger benchmark to measure that. Then what is everyone going by when they say an agent is ready?",
      sources: [["METR on how to read the chart", "https://metr.org/notes/2026-01-22-time-horizon-limitations/"]]
    },
    {
      say: "What is the extra layer for?",
      why: "Sometimes I look at an agent architecture diagram and wonder how much of it solves a real problem, and how much is there because the framework makes it easy to add. If the agent already has the right tools and context, what is the orchestration layer doing?",
      sources: []
    },
    {
      say: "Who is actually driving the robot?",
      why: "Robot demos are fascinating, but I’m more curious about what happens after the demo. Does it break? Who maintains it? Do the economics work? And how much of the time is a person controlling it remotely? The companies don’t publish that number, and I’d like to know why.",
      sources: [["What has been published, Orion Five", "https://orionfive.ai/insights/humanoid-robots-in-production-2024-2026"]]
    },
    {
      say: "Why does the landing page start with the architecture?",
      why: "Some startups explain their whole system before they say what problem it solves. I don’t think sounding more complicated makes a product more impressive. Usually I just can’t tell who it’s for. The pages I like let me try the thing, or at least check the claim myself.",
      sources: []
    }
  ]
};
