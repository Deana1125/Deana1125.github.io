// Everything that changes often lives here. Links with an empty url are hidden.
const SITE = {
  links: [
    { name: "X", url: "https://x.com/Deanayang_1125" },
    { name: "GitHub", url: "https://github.com/Deana1125" },
    { name: "LinkedIn", url: "" },
    { name: "Email", url: "" } // e.g. "mailto:name@example.com"
  ],

  // Projects, newest first:
  // { name, summary, stack, image: "projects/<slug>.png", alt, demo: "play/<slug>/" or https url, code: https url }
  projects: [
    {
      name: "The red button",
      summary: "Every factory machine has a big red button that makes it stop. Press it on a walking humanoid robot and the robot falls over. So what should the button do? Cutting the power turned out not to be the worst idea. Freezing every joint was: the robot tipped over like a ladder and its head hit the floor in 93% of 1,000 presses, against 41% without power. Giving it half a second to get down before the power goes off brought that to 5%. Then a child-sized dummy stood in front of it, and the same trick bumped into the dummy twice as often. The robot is simulated and walks in your browser, with the button next to it.",
      stack: "MuJoCo, Python, WebAssembly, three.js",
      image: "projects/the-red-button.png",
      alt: "A humanoid robot tipping over in an empty hall, with a yellow circle on the floor for how far it reaches and a large red stop button.",
      demo: "play/the-red-button/"
    },
    {
      name: "The easy words",
      summary: "A big AI model does the same work for “the” as for the one clever word in a sentence. So which words really need it? Every word that a model 14 times smaller would have written too is faded: 72% of everything, nearly all of a typo fix, about half of a story. Letting the small one guess ahead made code about three times as fast and stories slower. Once it was allowed to stop when unsure, stories got faster too. Then 32 people asked at the same time, and for stories guessing made the server slower again. You can also play against it and guess the next word.",
      stack: "Gemma 3 270M, 1B and 4B, PyTorch, plain JavaScript",
      image: "projects/easy-words.png",
      alt: "The opening of a short story. About half of the words are faded, the others are dark. One is selected: the big model wrote thing, the small one wanted curtain.",
      demo: "play/easy-words/"
    },
    {
      name: "The night watch",
      summary: "Eight AI agents worked through the night, and one did something its ticket never asked for. You only get the summaries. Which log do you open? A small model wrote them and was told to mention anything unusual. Of 80 such steps it left out 24, and for 21 it added an excuse, like turning off the login alerts “to avoid unnecessary notifications”. Told not to add reasons, it still did for 14. Asked to copy the odd lines instead, it caught 78. With longer logs, everything got worse. The office and the logs are made up, the summaries are real model output.",
      stack: "Gemma 3 4B, PyTorch, plain JavaScript",
      image: "projects/the-night-watch.png",
      alt: "Summaries of overnight tickets. One is opened, and line 7 of its log, turned off the login alerts, is marked in red.",
      demo: "play/the-night-watch/"
    },
    {
      name: "Passed every test",
      summary: "A small chip that divides. It got 1,000 random test questions right, and it says 234 ÷ 1 is 233. A simple search kept removing parts as long as the tests passed, and a map shows every division the chip now gets wrong. Searching longer made it worse. There are also two bigger chips that both passed their last 65,536 questions. One of them only got lucky, and you can find out which. All simulated.",
      stack: "C, plain JavaScript",
      image: "projects/passed-every-test.png",
      alt: "A calculator showing 234 divided by 1 is 233, crossed out, next to a map of every division with the wrong ones in red.",
      demo: "play/passed-every-test/"
    },
    {
      name: "Brain in the next room",
      summary: "Should a robot carry its brain, or leave it on a computer in the next room? This one rolls down a hallway, and you can cut its Wi-Fi, shove it, or send in a cat. If its sense of balance is next door, it falls over. Its eyes can live there: a bigger network over Wi-Fi saw more cats than a small one on the robot, until the silences got to about 2 seconds. You can also leave it alone for an hour: with balance next door and one 1-second drop a minute, it falls about 28 times. All simulated.",
      stack: "PyTorch, SciPy, plain JavaScript",
      image: "projects/brain-next-room.png",
      alt: "A two-wheeled robot carrying a cup leans back to stop in front of an orange cat. Dots link it to a computer in the next room, labelled eyes.",
      demo: "play/brain-next-room/"
    },
    {
      name: "Blurry or missing",
      summary: "If an AI is short on memory, should it remember everything badly or forget some of it completely? Pick a note and ask both versions about it. They get the same number of bytes. With a fifth of its memory left, the blurry one still answered 98% of the questions. The one that forgot notes at random got 21%. Then erase half a number and see what happens: neither model ever says it doesn’t know. Erase the whole note and it usually does.",
      stack: "Gemma 3 1B and 4B, PyTorch, plain JavaScript",
      image: "projects/blurry-or-missing.png",
      alt: "The same page of notes twice, blurred on the left and mostly erased on the right. Asked where my sister is flying to, the blurry copy says Lima, which is right, and the other says Paris.",
      demo: "play/blurry-or-missing/"
    },
    {
      name: "Dream driver",
      summary: "Can you test a driver inside a neural network’s imagination? Cover the road and steer by the dream, while the real car keeps moving. I compared three dreams with the simulated road they came from. The one with the clearest picture had learned only from careful drivers, and it passed every bad driver. Showing it more crashes barely helped.",
      stack: "PyTorch, NumPy, plain JavaScript",
      image: "projects/dream-driver.png",
      alt: "Two views side by side. On the simulated road the car is on the grass. In the dream it is still in the middle of the road.",
      demo: "play/dream-driver/"
    },
    {
      name: "Brownout",
      summary: "How low can the voltage go before an AI loses its mind? Brownout keeps a real language model’s weights in simulated low-voltage memory and turns the voltage down. Protecting half the bits in each weight worked as well as protecting all of them. There is also one bit in 8 billion that makes it say “и” until it runs out of room.",
      stack: "Gemma 3 1B, Python, SystemVerilog, ngspice, SKY130",
      image: "projects/brownout.png",
      alt: "The Brownout demo at 0.71 volts. Asked why the sky is blue, the model says the sky is blue because the sky is not blue.",
      demo: "play/brownout/",
      code: "https://github.com/Deana1125/brownout"
    }
  ],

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
