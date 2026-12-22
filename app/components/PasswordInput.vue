<script setup lang="ts">
defineProps<{ creating?: boolean }>()
const value = defineModel<string>({ required: true })
const visible = ref(false)
const id = useId()
</script>

<template>
  <div class="password">
    <label :for="id">{{ creating ? 'New password' : 'Password' }}</label>
    <div>
      <input
        :id="id" v-model="value" :type="visible ? 'text' : 'password'" required
        :autocomplete="creating ? 'new-password' : 'current-password'" :minlength="creating ? 15 : undefined"
        :maxlength="creating ? 512 : undefined" :aria-describedby="creating ? id + '-hint' : undefined"
        autocapitalize="off" spellcheck="false">
      <button
        type="button" class="link" :aria-controls="id"
        :aria-label="visible ? 'Hide password' : 'Show password'" @click="visible = !visible"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
          <path v-if="visible" d="M3 3l18 18" />
        </svg>
      </button>
    </div>
    <small v-if="creating" :id="id + '-hint'">Use at least 15 characters.</small>
  </div>
</template>

<style scoped>
.password { display: grid; gap: 6px; min-width: 0; }
.password > div { position: relative; }
.penny .password input { padding-right: 50px; font-size: 16px; }
.penny .password button { position: absolute; inset: 0 0 0 auto; width: 44px; display: grid; place-items: center; }
</style>
