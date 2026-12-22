<script setup lang="ts">
import type { CreditScore, CreditHistory } from '~/utils/credit'

const book = useBook()
const { data, busy, stale, error, load, save } = usePlanSection<CreditHistory>('credit')
const today = todayUTC()
const selection = ref('')
const history = computed(() => data.value ? scoreSeries(data.value) : [])
const series = computed(() => history.value.find(item => item.key === selection.value) ?? history.value[0])
const points = computed(() => series.value?.scores.toReversed().map(s => ({ date: s.date, value: s.score + '.00' })) ?? [])
const reminders = computed(() => data.value ? creditAlerts(data.value, today) : [])
const draft = ref<{ source: string, model: string, date: string, score: number | '' }>()
const original = shallowRef<CreditScore>()
const removing = shallowRef<CreditScore>()
const review = ref('')
const threshold = ref<number | ''>('')
const message = ref('')
const personal = book.views === 'personal'

function edit(score?: CreditScore) {
  error.value = message.value = ''
  original.value = score
  draft.value = score ? { ...score } : {
    source: series.value?.current.source ?? '', model: series.value?.current.model ?? '', date: today, score: '',
  }
}

async function refresh() {
  message.value = ''
  if (await load()) {
    review.value = data.value!.reviewOn
    threshold.value = data.value!.dropThreshold || ''
  }
}

async function update(scores: CreditScore[], observation?: CreditScore) {
  message.value = ''
  if (await save({ ...data.value!, scores })) {
    if (observation) selection.value = scoreKey(observation)
    message.value = observation ? 'Score saved.' : 'Score removed.'
    draft.value = removing.value = undefined
  }
}

function submitScore() {
  const value = draft.value!
  const record = { ...value, score: Number(value.score) }
  const remaining = data.value!.scores.filter(item => item !== original.value)
  return update([...remaining, record], record)
}

async function saveReminder() {
  message.value = ''
  if (await save({ ...data.value!, reviewOn: review.value, dropThreshold: Number(threshold.value) })) {
    message.value = 'Reminders saved.'
  }
}

onMounted(() => { if (personal) void refresh() })
</script>

<template>
  <section v-if="!personal" class="panel stack">
    <h2>Personal view only</h2>
    <WorkspaceLink :to="book.link('credit', { views: 'personal', accounts: undefined })">Open Personal credit history</WorkspaceLink>
  </section>
  <template v-else>
    <div class="row">
      <small>Personal · Enter scores from a report you already have. PennyOS does not check your credit.</small>
      <div class="actions">
        <button class="link" :disabled="busy" @click="refresh">Refresh</button>
        <button v-if="data" :disabled="busy || stale" @click="edit()">Add score</button>
      </div>
    </div>
    <p v-if="error && !draft && !removing" role="alert" class="error">{{ error }}</p>
    <p v-if="message" role="status" class="positive">{{ message }}</p>
    <p v-if="busy && !data" role="status">Loading credit history…</p>
    <div v-if="data" class="columns panels">
      <section v-if="series" class="panel stack" aria-label="Score history">
        <div class="row">
          <h2>Score history</h2>
          <select v-if="history.length > 1" :value="series.key" aria-label="Source and model" @change="selection = ($event.target as HTMLSelectElement).value">
            <option v-for="s in history" :key="s.key" :value="s.key">{{ s.label }}</option>
          </select>
        </div>
        <div class="row">
          <div>
            <strong class="score">{{ series.current.score }}</strong>
            <small>{{ series.label }} · {{ series.current.date }}</small>
          </div>
          <div v-if="series.change !== null">
            <strong :class="{ positive: series.change > 0, error: series.change < 0 }">{{ series.change > 0 ? '+' : '' }}{{ series.change }} points</strong>
            <small>Since {{ series.prior!.date }}</small>
          </div>
        </div>
        <LazyMoneyChart v-if="points.length > 1" :points="points" label="Recorded credit scores" units="points" />
        <small v-else>Add another date with the same source and model to see the change.</small>
        <div v-for="score in series.scores" :key="score.date" class="row entry">
          <div><strong>{{ score.score }}</strong> · {{ score.date }}</div>
          <div class="actions">
            <button class="link" :disabled="busy || stale" :aria-label="'Edit score for ' + score.date" @click="edit(score)">Edit</button>
            <button class="link danger" :disabled="busy || stale" :aria-label="'Remove score for ' + score.date" @click="error = ''; removing = score">Remove</button>
          </div>
        </div>
      </section>
      <section v-else class="panel stack">
        <h2>Track a score over time</h2>
        <p>Choose Add score and enter the date, source and scoring model shown on your report. Each model has its own history.</p>
      </section>
      <form class="panel form" @submit.prevent="saveReminder">
        <h2>Credit reminders</h2>
        <p v-for="alert in reminders" :key="alert" class="notice">{{ alert }}</p>
        <label>Next review<input v-model="review" type="date" max="9999-12-31"></label>
        <label>Alert when a score falls by at least<input v-model.number="threshold" type="number" inputmode="numeric" min="1" max="9999" placeholder="Points"></label>
        <small>Alerts compare the latest two entries for each source and model. Leave a field blank to turn off its reminder.</small>
        <button :disabled="busy || stale">Save reminders</button>
        <WorkspaceLink :to="book.link('alerts')">Review all alerts</WorkspaceLink>
      </form>
    </div>
    <EditDialog v-if="draft" :title="original ? 'Edit score' : 'Add score'" :busy="busy" :error="error" :disabled="stale" submit="Save score" @cancel="draft = undefined" @confirm="submitScore">
      <label>Score<input v-model.number="draft.score" type="number" inputmode="numeric" required min="1" max="9999"></label>
      <label>Report date<input v-model="draft.date" type="date" required :max="today"></label>
      <label>Source<input v-model.trim="draft.source" required maxlength="80" placeholder="Provider name"></label>
      <label>Scoring model<input v-model.trim="draft.model" required maxlength="80" placeholder="Model shown on report"></label>
      <small>Keep account numbers and other identifying information out of the labels.</small>
    </EditDialog>
    <ConfirmRemoval v-if="removing" title="Remove this score?" action="Remove score" :busy="busy" :error="error" @cancel="removing = undefined" @confirm="update(data!.scores.filter(s => s !== removing))">
      <p>{{ removing.source }} · {{ removing.model }} · {{ removing.score }} on {{ removing.date }}</p>
    </ConfirmRemoval>
  </template>
</template>

<style scoped>
.score { font-size: 38px; letter-spacing: -.04em; }
.penny select { width: auto; max-width: 100%; }
</style>
