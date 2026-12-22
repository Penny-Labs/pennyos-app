<script setup lang="ts">
import Button from 'primevue/button'

const value = defineModel<string>({ default: '' })
const book = useBook()
const id = useId()
const input = ref<HTMLInputElement>()
const menu = ref<HTMLUListElement>()
const open = ref(false)
const active = ref(-1)
const { directory, load } = useInstitutionDirectory()
const showIcons = ref(false)
// Avoid sending requests for every suggested site while the user types.
watch([open, value], ([visible, text], _, onCleanup) => {
  showIcons.value = false
  if (!visible || text.trim().length < 2) return
  const timer = setTimeout(() => { showIcons.value = true }, 250)
  onCleanup(() => clearTimeout(timer))
})
const saved = computed(() => book.accounts.value.flatMap(a => a.institution ? [a.institution] : []))
const index = computed(() => institutionIndex(saved.value, directory.value?.names ?? []))
const options = computed(() => {
  const matches = searchInstitutions(index.value, value.value)
  const typed = value.value.trim()
  const choices = matches.map(name => ({ name, manual: false }))
  if (typed && !matches.includes(typed)) choices.push({ name: typed, manual: true })
  return choices
})

function show() {
  if (open.value) return
  open.value = true
  load()
}

function reset() {
  active.value = -1
  if (menu.value) menu.value.scrollTop = 0
}

function search() {
  reset()
  show()
}

function close() {
  open.value = false
  reset()
}

function choose(name: string) {
  value.value = name
  close()
}

function clear() {
  value.value = ''
  input.value?.focus()
  search()
}

function navigate(event: KeyboardEvent) {
  if (event.isComposing) return
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    show()
    const count = options.value.length
    if (event.key === 'ArrowDown') active.value = (active.value + 1) % count
    else active.value = active.value <= 0 ? count - 1 : active.value - 1
    nextTick(() => menu.value?.children[active.value]?.scrollIntoView({ block: 'nearest' }))
  }
  else if (open.value && event.key === 'Enter') {
    event.preventDefault()
    choose(options.value[active.value]?.name ?? value.value.trim())
  }
  else if (open.value && event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    close()
  }
}
</script>

<template>
  <div class="institution-field">
    <label :for="id"><span>Bank or institution <span class="muted">(optional)</span></span></label>
    <div class="picker-control">
      <BankIcon v-if="value.trim()" class="leading" :name="value" />
      <svg v-else class="leading" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
        <circle cx="10" cy="10" r="6.5" /><path d="m15 15 6 6" />
      </svg>
      <input
        :id="id" ref="input" v-model="value" role="combobox" aria-autocomplete="list" autocomplete="off" spellcheck="false"
        placeholder="Search or type a name" maxlength="120"
        :aria-expanded="open" :aria-controls="open ? id + '-list' : undefined"
        :aria-activedescendant="open && active >= 0 ? id + '-' + active : undefined"
        @focus="show" @click="show" @input="search" @keydown="navigate" @blur="close"
      >
      <Button v-if="value" type="button" class="link clear" aria-label="Clear institution" @mousedown.prevent @click="clear">
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </Button>
      <ul v-if="open" :id="id + '-list'" ref="menu" role="listbox" aria-label="Institutions">
        <li
          v-for="(option, i) in options" :id="id + '-' + i" :key="option.name"
          role="option" :aria-selected="active === i" :class="{ manual: option.manual }"
          @mousedown.prevent @click="choose(option.name)"
        >
          <BankIcon :name="option.name" :defer-lookup="option.manual || !showIcons" />
          <span v-if="option.manual">Use “{{ option.name }}”</span>
          <span v-else>{{ option.name }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.institution-field { display: grid; align-content: start; gap: 6px; min-width: 0; }
.picker-control { position: relative; min-width: 0; }
.leading { position: absolute; left: 22px; top: 50%; transform: translate(-50%, -50%); pointer-events: none; --bank-size: 26px; color: var(--muted); }
.penny .picker-control input { padding-left: 44px; font-size: 16px; }
.penny .picker-control input:not(:placeholder-shown) { padding-right: 44px; }
.penny .picker-control .clear { position: absolute; top: 0; right: 0; width: 44px; display: grid; place-items: center; color: var(--muted); }
.picker-control ul {
  position: absolute;
  z-index: 5;
  inset: calc(100% + 7px) 0 auto;
  max-height: min(292px, 40dvh);
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 4px;
  border: 1px solid var(--outline);
  border-radius: 10px;
  background: var(--panel);
  box-shadow: 0 10px 26px #0005;
  list-style: none;
  --bank-size: 28px;
}
.picker-control li { display: flex; align-items: center; gap: 10px; min-height: 46px; padding: 8px; border-radius: 6px; cursor: pointer; }
.picker-control li:hover, .picker-control li[aria-selected=true] { background: var(--raised); }
.picker-control li[aria-selected=true] { outline: 2px solid var(--focus); outline-offset: -2px; }
.picker-control ul:has(.manual) { scroll-padding-bottom: 46px; }
.picker-control .manual { position: sticky; bottom: 0; background: var(--panel); color: var(--focus); }
.picker-control li + .manual { box-shadow: 0 -1px var(--line); }
.picker-control .manual span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
</style>
