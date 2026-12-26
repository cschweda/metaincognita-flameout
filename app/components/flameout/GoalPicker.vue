<!-- What you'd like to go home with, and how often people manage it. -->
<script setup lang="ts">
import type { GameChoice } from '~/types/flameout'
import { GOAL_PLANS, MOST_FOR_ODDS, createGoalRun } from '~/utils/goal-odds'
import type { GoalOdds } from '~/utils/goal-odds'
import { GOAL_MULTIPLES, goalCents, openingBet } from '~/utils/session-goal'

const props = defineProps<{ game: GameChoice, edge: number, /** cents */ bankroll: number }>()
const multiple = defineModel<number | null>({ required: true })

const PEOPLE = 2000
/** How long to simulate before letting the page paint and take input. */
const SLICE_MS = 12

const dollars = (cents: number) => `$${(cents / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}`
const plans = computed(() => GOAL_PLANS[props.game])
const tooRich = computed(() => props.bankroll > MOST_FOR_ODDS)

// One run answers for all three goals, so choosing another is instant
const done = new Map<string, GoalOdds[]>()
const odds = ref<(GoalOdds[] | null)[]>([])
let runId = 0
let waiting: ReturnType<typeof setTimeout> | undefined

async function work() {
  const id = ++runId
  const { game, edge, bankroll } = props
  const keys = plans.value.map((_, i) => `${game}/${i}/${edge}/${bankroll}`)
  odds.value = keys.map(key => done.get(key) ?? null)
  if (tooRich.value) return
  for (const [i, [, plan]] of plans.value.entries()) {
    if (odds.value[i]) continue
    const run = createGoalRun(game, plan, edge, bankroll)
    while (run.people() < PEOPLE) {
      const until = performance.now() + SLICE_MS
      do run.playOne()
      while (run.people() < PEOPLE && performance.now() < until)
      await new Promise(resolve => setTimeout(resolve))
      if (id !== runId) return
    }
    done.set(keys[i]!, run.results())
    odds.value[i] = run.results()
  }
}
onMounted(() => {
  void work()
  // Someone may still be typing the number
  watch(() => [props.game, props.edge, props.bankroll], () => {
    runId++
    odds.value = []
    clearTimeout(waiting)
    waiting = setTimeout(work, 200)
  })
})
onBeforeUnmount(() => {
  runId++
  clearTimeout(waiting)
})

const rows = computed(() => {
  const which = GOAL_MULTIPLES.findIndex(m => m === multiple.value)
  return plans.value.map(([name], i) => ({ name, odds: odds.value[i]?.[which] ?? null }))
})
</script>

<template>
  <fieldset class="goal">
    <legend>What would you like to go home with?</legend>
    <div class="flex flex-wrap items-center gap-2">
      <button
        v-for="m in GOAL_MULTIPLES"
        :key="m"
        type="button"
        class="chunky"
        :aria-pressed="multiple === m"
        @click="multiple = m"
      >
        {{ dollars(goalCents(bankroll, m)!) }}
      </button>
      <button
        type="button"
        class="chunky"
        :aria-pressed="multiple === null"
        @click="multiple = null"
      >
        No goal
      </button>
    </div>
    <p v-if="multiple === null">
      Practice: play as long as you like, and re-buy when the money runs out.
    </p>
    <p v-else-if="tooRich">
      The biggest bet is $1,000, so with this much money getting there would take a very long time. The odds are worked out for up to {{ dollars(MOST_FOR_ODDS) }}.
    </p>
    <template v-else>
      <table>
        <caption class="sr-only">
          Of 100 people who play each plan until they reach the goal or run out of money
        </caption>
        <thead>
          <tr>
            <th scope="col">
              Out of 100 people
            </th>
            <th scope="col">
              Make it
            </th>
            <th scope="col">
              Go broke
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in rows"
            :key="row.name"
          >
            <th scope="row">
              {{ row.name }}
              <small>{{ row.odds ? `about ${row.odds.rounds.toLocaleString('en-US')} rounds` : 'working it out' }}</small>
            </th>
            <td class="made">
              {{ row.odds?.made ?? '…' }}
            </td>
            <td class="broke">
              {{ row.odds ? 100 - row.odds.made : '…' }}
            </td>
          </tr>
        </tbody>
      </table>
      <p>
        From playing {{ PEOPLE.toLocaleString('en-US') }} people through each plan at {{ dollars(openingBet(bankroll)) }} a round. Even with no house edge, no plan could get more than {{ Math.floor(100 / multiple) }} there.
      </p>
    </template>
  </fieldset>
</template>

<style scoped>
legend { margin-bottom: 0.5rem; color: #fff; font-weight: 800; font-size: 0.95rem; }
.chunky { padding: 0.45rem 0.8rem; border-radius: 6px; background: #41299a; box-shadow: 0 4px 0 #140a37; color: #fff; font-weight: 700; font-size: 0.9rem; cursor: pointer; transition: transform 80ms, box-shadow 80ms; }
.chunky:hover { background: #5135b8; }
.chunky:active, .chunky[aria-pressed='true'] { transform: translateY(3px); box-shadow: 0 1px 0 #140a37; }
.chunky[aria-pressed='true'] { background: var(--game); color: #140a37; }
.chunky:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
p { margin-top: 0.65rem; color: #d3c8ff; font-size: 0.8rem; }
table { width: 100%; margin-top: 0.85rem; background: #140a37; border-radius: 8px; color: #fff; font-size: 0.9rem; }
th, td { padding: 0.35rem 0.8rem; text-align: right; }
th:first-child { text-align: left; }
thead th { padding-top: 0.6rem; color: #d3c8ff; font-size: 0.78rem; font-weight: 600; }
tbody th { font-weight: 700; }
tbody tr:last-child > * { padding-bottom: 0.65rem; }
small { display: block; color: #d3c8ff; font-size: 0.75rem; font-weight: 400; }
td { font-size: 1.25rem; font-weight: 900; font-variant-numeric: tabular-nums; }
.made { color: #9df06a; }
.broke { color: #ff9aa8; }
</style>
