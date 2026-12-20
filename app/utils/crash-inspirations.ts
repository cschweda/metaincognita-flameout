// The real-money crash games Flameout is modelled on. Named on the Learn
// page, on the setup page, and in the page metadata (app.vue), so someone
// searching for one of them by name can find the simulator. Flameout is not
// affiliated with any of them and uses none of their art or code.
export interface CrashInspiration {
  name: string
  maker: string
  note: string
}

export const CRASH_INSPIRATIONS: CrashInspiration[] = [
  { name: 'MoneyPot', maker: 'Eric Springer, 2014', note: 'The original: a bare line chart on the Bitcointalk forum, with shared rounds and a provably fair hash chain.' },
  { name: 'Bustabit', maker: 'Ryan Havar, 2015', note: 'MoneyPot rebranded. Its 1% edge, public seed chain and scripted betting bots became the template for crypto crash games.' },
  { name: 'Aviator', maker: 'Spribe', note: 'The little red plane. Mobile-first, and the most played crash game in the world.' },
  { name: 'JetX', maker: 'SmartSoft Gaming', note: 'A jet that climbs until it explodes, with the same cash-out-before-the-end decision.' },
  { name: 'Spaceman', maker: 'Pragmatic Play', note: 'An astronaut instead of a plane, with the option to cash out half the bet and let the rest ride.' },
  { name: 'Cash or Crash', maker: 'Evolution', note: 'The idea adapted into a live game show.' },
  { name: 'Aviatrix', maker: 'Aviatrix', note: 'Crash with customizable NFT aircraft.' },
  { name: 'Rocket', maker: 'DraftKings', note: 'A crash game built for regulated online casinos in the United States.' }
]

export const CRASH_INSPIRATION_NAMES = CRASH_INSPIRATIONS.map(game => game.name)
