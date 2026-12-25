import type { GameChoice } from '~/types/flameout'

/** The real history behind each game. Where sources disagree, it says less. */
export interface GameStory {
  title: string
  /** Where the idea comes from */
  roots: string[]
  /** What it does to the person playing */
  hook: string
  /** Something to go and see for yourself in the Lab */
  experiment: string
}

export const GAME_STORIES: Record<GameChoice, GameStory> = {
  classic: {
    title: 'A line that goes up',
    roots: [
      'In 2014 a game called MoneyPot appeared on the Bitcointalk forum. It was a bare line chart. The line climbed, everyone watched the same one, and at some point it stopped. It was renamed Bustabit the next year, and nearly every crash game since has copied it.',
      'Spribe\'s Aviator put a little red plane on the end of the line, made it work on a phone, and took the game around the world. The plane, the jet and the astronaut are all paint. Underneath is the same curve.'
    ],
    hook: 'A slot machine tells you that you lost. A crash game shows you the exact moment you should have got out. There always was one, so every loss feels like a mistake you could fix next time.',
    experiment: 'Run 1.5× against 10×. The two rides look nothing alike, and the average loss comes out the same.'
  },
  double: {
    title: 'The bet that covers the other bet',
    roots: [
      'Some crash games let you split your money on one flight, and there is a popular plan for it: cash one early to pay for both, and let the other fly.',
      'It is much older than crash games. Craps players place "hedge" bets to protect the ones they already have, and roulette players cover both a color and a number. Each extra bet comes with its own house edge.'
    ],
    hook: 'One of your two bets wins often, and it feels like progress. On the starting settings, the most common result is that the safe bet pays and you still lose $5.',
    experiment: 'Run the split plan against both halves on 2×. Splitting changes the shape of the results, and the cost per dollar stays put.'
  },
  short: {
    title: 'Rooting for the crash',
    roots: [
      'In 1609 Isaac Le Maire, a merchant who had fallen out with the Dutch East India Company, led a group that sold its shares short, betting the price would fall. It is often called the first great short sale. The authorities restricted the practice the next year.',
      'Casinos have their own version. At a craps table you can bet "don\'t pass", against the person throwing the dice. The odds are very slightly better than betting with them, and other players may not thank you for it.'
    ],
    hook: 'Being the one who bets against the crowd feels like knowing something. Here it is the same draw seen from the other side, at the same price.',
    experiment: 'Run a 1.5× target against 5×. One loses often and one wins often. Compare what they cost.'
  },
  ladder: {
    title: 'When to stop',
    roots: [
      'Most casino games forget. A roulette wheel does not know what it did last time. A bag of balls does: every green ball you take out leaves the reds with a bigger share of what is left.',
      'That is why blackjack can be counted. In 1962 the mathematician Edward Thorp published Beat the Dealer, which showed that cards already dealt change the odds on the ones to come. Casinos answered with more decks and earlier shuffles.'
    ],
    hook: 'The top rung is the one you look at, and it is priced for people who look at it. Each climb also makes the next one feel owed to you, just as the bag is turning against you.',
    experiment: 'Run rung 4 against rung 12. This is the one game here where the moment you stop changes the price.'
  },
  predictor: {
    title: 'The man who knows',
    roots: [
      'Wherever there is a race there is someone selling tips on it. An old trick needs no knowledge at all: send half your list one prediction and the other half the opposite, then write again only to the half that saw you get it right. After a few rounds the people left think you are a genius.',
      'Crash games brought the trick back as "predictor" apps and paid signal groups. Security researchers have found fake predictor downloads carrying malware that steals cryptocurrency. In a fair game the crash point is locked away before the round, so there is nothing for an app to read.'
    ],
    hook: 'A call that comes true is remembered, and one that fails has an excuse. Targets near 1.5× come true most of the time all by themselves, which is all the proof a tipster needs.',
    experiment: 'Run the VIP calls against always cashing out at 2×. The gap is about $25: the price of VIP.'
  },
  gauntlet: {
    title: 'Skill, sort of',
    roots: [
      'Slot players were getting older, and casinos wanted people who had grown up with video games. In 2015 Nevada passed a law, backed by the companies that make the machines, allowing gambling machines where skill can affect the result.',
      'The hard part is that real skill costs the casino money. One answer is to give you something to do that decides how much you play, and leave what you win to the random number generator. That is what the crates here do.'
    ],
    hook: 'You steer, you dodge, you hit what you aimed at. All of it is real, except the link between what you did and what you got.',
    experiment: 'Run every crate against none at all. Opening them all is the busier way to lose more.'
  },
  jackpot: {
    title: 'Three reels in the sky',
    roots: [
      'Charles Fey of San Francisco built the Liberty Bell in the late 1890s: three reels, a few symbols, and a top prize of 50 cents that the machine could pay out by itself.',
      'In 1984 Inge Telnaes was granted a patent that let a computer pick the stop from a far longer list than the reel shows. Jackpots could be much rarer than they looked. Flameout\'s sister site, Metaincognita Slots, takes those machines apart.'
    ],
    hook: 'Two sevens and a cherry pays as a pair and feels like nearly a jackpot. The clock stops while the reels turn, so for a moment nothing else exists.',
    experiment: 'Run every trigger against none. The averages match, because these spins are fair. Look at how much wider the results spread.'
  },
  pigeon: {
    title: 'Superstition in the pigeon',
    roots: [
      'In 1948 the psychologist B. F. Skinner gave hungry pigeons food on a timer. Nothing they did made any difference. Six of the eight developed a ritual anyway: one turned in circles, others swung their heads like a pendulum, as if it brought the food. He called the paper "\'Superstition\' in the pigeon". Later researchers questioned his explanation, but the title stuck.',
      'Then pigeons took up gambling. Thomas Zentall and Jessica Stagner offered them a choice: three pellets every time, or ten pellets one time in five. The second is worth only two on average. The birds preferred it, as long as a signal told them when the big one was coming.',
      'The fountains are a wink at the ones outside the Bellagio in Las Vegas, which opened with the hotel in October 1998 and have more than a thousand nozzles. No pigeon has ever been known to beat them.'
    ],
    hook: 'The gurgling is our timer. Wait for quiet, get past, and the waiting feels like it worked. You are doing what the pigeons did.',
    experiment: 'Run calm weather and one fountain against a storm and five. Then play, and watch the quiet and gurgling scores drift together.'
  }
}
