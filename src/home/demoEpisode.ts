import { PlayableEpisode } from "@/player/EpisodePlayer";

/** The essay the demo episode talks about. */
export const DEMO_SOURCE = {
  title: "Putting Ideas into Words",
  author: "Paul Graham",
  url: "https://www.paulgraham.com/words.html",
};

/**
 * An unedited episode made with the app. It ships with the site, so the demo
 * plays on a new deployment and costs nothing to run.
 */
export const DEMO_EPISODE: PlayableEpisode = {
  title: "Writing as a Test of Your Ideas",
  src: "/demo/putting-ideas-into-words.mp3",
  language: "en",
  duration: 286.03,
  turnStarts: [
    0.0, 17.29, 24.53, 43.58, 49.62, 64.99, 70.66, 88.13, 96.91, 116.46, 123.19,
    143.92, 151.54, 178.24, 184.46, 206.49, 211.51, 231.96, 234.56, 253.34,
    256.95,
  ],
  // prettier-ignore
  levels: [
    0.67, 0.53, 0.52, 0.52, 0.56, 0.37, 0.37, 0.32, 0.23, 0.95, 0.66, 0.87, 0.38, 0.57,
    0.34, 0.37, 0.39, 0.41, 0.48, 0.72, 0.7, 0.5, 0.54, 0.73, 0.22, 0.74, 0.67, 0.48,
    0.43, 0.48, 0.32, 0.24, 0.9, 0.57, 0.35, 0.36, 0.33, 0.71, 0.79, 0.66, 0.43, 0.53,
    0.44, 1.0, 0.69, 0.67, 0.58, 0.42, 0.87, 0.54, 0.67, 0.56, 0.45, 0.51, 0.6, 0.48,
    0.38, 0.72, 0.54, 0.52, 0.55, 0.72, 0.5, 0.43, 0.74, 0.5, 0.63, 0.62, 0.64, 0.36,
    0.4, 0.81, 0.61, 0.95, 0.71, 0.63, 0.78, 0.65, 1.0, 0.46, 0.56, 0.55, 0.5, 0.56,
    0.74, 0.41, 0.58, 0.79, 0.8, 0.81, 0.4, 0.83, 0.48, 0.51, 0.76, 0.52, 0.86, 0.66,
    0.46, 0.56, 0.39, 0.79, 0.8, 0.41, 0.54, 0.52, 0.46, 0.38, 0.77, 0.66, 0.61, 0.57,
    0.53, 0.42, 0.69, 0.69, 0.56, 0.71, 0.53, 0.68, 0.31, 0.69, 0.7, 0.35, 0.74, 0.54,
    0.55, 0.73, 0.33, 0.93, 0.61, 0.39, 0.65, 0.51, 0.54, 0.61, 0.8, 0.72, 0.66, 0.53,
  ],
  turns: [
    {
      speaker: "host",
      text: "An idea can feel completely clear right up until you try to explain it. Then you discover gaps, awkward qualifications, and maybe even a flaw that undoes the whole thing. That is the starting point of Paul Graham’s essay, Putting Ideas into Words, on paulgraham.com.",
    },
    {
      speaker: "cohost",
      text: "So this isn’t just about becoming a better writer. It’s about what happens to an idea when you try to write it down?",
    },
    {
      speaker: "host",
      text: "Exactly. Graham argues that writing is not simply a way to report thoughts you already had. It changes those thoughts. The first words you choose are often wrong, he says, and the ideas themselves turn out to be incomplete. Some of the ideas in an essay only appear while you’re working on it.",
    },
    {
      speaker: "cohost",
      text: "And once the essay is published, the reader sees a finished argument and might assume the author had it all worked out beforehand.",
    },
    {
      speaker: "host",
      text: "Right. But Graham says the writer knows otherwise. Some ideas were reshaped through the process, and others were discarded because they turned out to be too broken to fix. The finished essay hides that process of discovery and rejection.",
    },
    {
      speaker: "cohost",
      text: "What makes writing such a demanding test? Is it just that you have to choose specific words?",
    },
    {
      speaker: "host",
      text: "That’s part of it. But for Graham, the real test comes when you read what you’ve written. He tries to imagine a neutral stranger who knows nothing about what was in his head, only what appears on the page. Does the argument seem correct to that reader? Is it complete?",
    },
    {
      speaker: "cohost",
      text: "I like that the stranger can’t fill in the missing pieces for you. The writer might think, well, obviously that’s what I meant. But the sentence has to carry it.",
    },
    {
      speaker: "host",
      text: "Yes, and Graham says it takes him many cycles to get an essay past that imagined reader. If the stranger needs a missing point or a qualification, he adds it. Sometimes that means sacrificing a nice sentence. The goal is to make the writing as good as possible while still satisfying the stranger.",
    },
    {
      speaker: "cohost",
      text: "He makes it sound as though a thought that seems finished in your head might just be a promise to do the real work later.",
    },
    {
      speaker: "host",
      text: "That’s close to his movie example. Someone claims to have a plan for a difficult task, taps their head, and says it’s all up here. Graham says viewers recognize the problem: at best the plan is vague and incomplete. There may even be an undiscovered flaw. At best, he calls it a plan for a plan.",
    },
    {
      speaker: "cohost",
      text: "But surely people can do some serious thinking without writing it down. What about a chess player thinking through moves?",
    },
    {
      speaker: "host",
      text: "Graham makes room for that. He says people can play chess in their heads, and mathematicians can do some math mentally, though he notes they don’t seem sure of longer proofs until they write them down. He suggests this kind of complete mental work is possible in precisely defined domains, using formal languages. He also says he sometimes composes paragraphs mentally, but considers that the mental part of writing.",
    },
    {
      speaker: "cohost",
      text: "What about a subject you already know inside out? Does he think writing about it still teaches you something?",
    },
    {
      speaker: "host",
      text: "He does. Graham points to his own experience writing about Lisp hacking and startups. He says that, despite knowing both subjects well, he learned a lot by trying to explain them. Some things he knew only became conscious when he had to put them into words. In his view, experts may have an especially high proportion of unconscious knowledge.",
    },
    {
      speaker: "cohost",
      text: "He’s not saying writing has to replace every other way of exploring an idea, though.",
    },
    {
      speaker: "host",
      text: "No. He suggests that for ideas about architecture, building actual buildings is presumably the best way to explore them. His claim is that even after learning through other activities, you can still learn something new by writing. And although talking also puts ideas into words, he considers writing the stricter test.",
    },
    { speaker: "cohost", text: "Because you can revise it more carefully?" },
    {
      speaker: "host",
      text: "That, and because less can go unsaid without tone of voice. Graham says writing makes you commit to a single sequence of words, and lets you focus in a way that would feel excessive in conversation. He says he often spends two weeks on an essay and rereads drafts fifty times.",
    },
    {
      speaker: "cohost",
      text: "And all of that leads him to a pretty strong conclusion, doesn’t it?",
    },
    {
      speaker: "host",
      text: "It does. Graham argues that if writing always makes ideas more precise and complete, then someone who hasn’t written about a nontrivial topic hasn’t fully formed their ideas about it. He also stresses that putting ideas into words does not guarantee they’re right. For him, it’s necessary, not sufficient. The idea worth remembering is that writing doesn’t merely display your thinking; it can reveal what your thinking is still missing.",
    },
  ],
};
